import * as THREE from '/three/build/three.module.js';
import { mergeStaticGroup, collectRefsIntoSet } from './perf_utils.js';

export class CozyWorld {
  constructor(scene) {
    this.scene = scene;
    this.animTime = 0;
    this.trees = [];
    this.islandTreesFoliage = [];
    this.islandFlowers = [];
    this.islandCloudMat = null;
    this.clouds = [];
    this.fireflies = [];
    this.currentRoom = 'island';
    this.sitSpots = [];
    this.islandSitMeshes = [];
    this.islandColliders = [];
    this.isPlayerOnSwing = false;
    this.bouncers = [];
    this.mushroomCaps = [];
    this.activeSplashes = [];
    this.npcs = [];

    this.buildSkyAndLights();
    this.islandRadius = 64.0;
    this.pondCenter = { x: -19.5, z: 14.5, radius: 8.4 };
    this.portalPos = { x: 34.0, y: 0, z: 0.0 };
    this.buildIsland();
    this.buildCampfire();
    this.buildSwing();
    this.buildPond();
    this.buildRaftPortal();
    this.buildPicnicArea();
    this.buildLookoutDeck();
    this.buildSteppingStones();
    this.buildLanterns();
    this.buildDecorations();
    this.buildIslandExpandedScenery();
    this.buildClouds();
    this.buildIslandWeatherSystem();
    this.buildClickMarker();

    // 3D Multi-Room Spaces & AI NPCs (Game Lounge retired)
    this.buildStudyRoom();
    this.optimizeLightsAndShadows();
    this.batchStaticWorldMeshes();
  }

  /** Giữ lại tối đa 2-3 PointLight chủ đạo mỗi khu vực & tắt castShadow trên đèn/vật thể nhỏ để tránh compile shader nặng & giảm shadow passes. */
  optimizeLightsAndShadows() {
    const keepLights = new Set([this.fireLight, this.portalLight, this.libraryFireLight].filter(Boolean));
    let keptStudyFill = false;
    const processGroup = (rootGroup, isStudy = false) => {
      if (!rootGroup) return;
      const toRemove = [];
      rootGroup.traverse((obj) => {
        if (obj.isPointLight) {
          obj.castShadow = false;
          if (keepLights.has(obj)) return;
          if (isStudy && !keptStudyFill && obj.distance >= 20) {
            keptStudyFill = true;
            return;
          }
          toRemove.push(obj);
        } else if (obj.isMesh && obj.castShadow && obj.geometry) {
          if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
          const bs = obj.geometry.boundingSphere;
          if (bs && bs.radius < 0.45) {
            obj.castShadow = false;
          }
        }
      });
      toRemove.forEach((l) => { if (l.parent) l.parent.remove(l); });
    };
    processGroup(this.islandGroup, false);
    processGroup(this.studyRoomGroup, true);
    processGroup(this.loungeRoomGroup, false);
  }

  /** Gộp các mesh cảnh quan tĩnh trên Đảo & Phòng học (giữ nguyên toàn bộ đối tượng động, mùa, và raycast tương tác). */
  batchStaticWorldMeshes() {
    const addRefs = (targetSet, items) => {
      for (const item of items) {
        if (!item) continue;
        if (Array.isArray(item)) collectRefsIntoSet(item, targetSet);
        else if (item.isObject3D) targetSet.add(item);
      }
    };

    if (this.islandGroup) {
      const islandSkip = new Set();
      addRefs(islandSkip, [
        this.windmillRotor, this.lighthouseBeacon, this.portalVortexMesh,
        this.raftPortalGroup, this.parkourPortalGroup, this.portalGroup,
        this.swingPivot1, this.swingPivot2, this.flameMesh, this.innerFlame,
        this.waterMesh, this.clickMarker, this.waterfallFoamDisc,
        this.waterfallOuterRipple, this.emberPoints, this.grassMesh,
        this.islandSakuraGroup, this.islandSummerMotes, this.islandRainLines,
        this.islandAutumnGroup, this.islandSnowPoints,
        this.islandNPCGroup, this.mushroomNPCGroup,
        this.trees, this.islandFlowers, this.clouds, this.fountainJets,
        this.bouncers, this.waterfallPuffs, this.waterfallSideFoams,
        this._autumnLeaves, this._rainRipples, this.lakeFishPopulation,
        this.islandSitMeshes, this.shoreMesh, this.dockMesh, this.pierPlatformMesh
      ]);
      mergeStaticGroup(this.islandGroup, { skipSet: islandSkip });
      // Note: Do not merge this.clouds so all clouds keep sharing this.islandCloudMat for seasonal tinting.
    }

    if (this.studyRoomGroup) {
      const studySkip = new Set();
      addRefs(studySkip, [
        this.owlNPCGroup, this.studyPomodoroMesh, this.studyTVRemoteHolo,
        this.libraryFireOuter, this.libraryFireInner, this.librarySleepingCat,
        this.libraryCatTail, this.libraryRainPoints, this.librarySnowPoints,
        this.studyTVGroup, this.studyTVRemoteGroup, this.studyTVScreenMesh,
        this.studyTVRemoteMesh,
        this.librarySteamPuffs, this.studyChairs, this.studyNPCMeshes,
        this.studyCorkboardMeshes, this.studyLeaderboardMeshes,
        this.studyBookshelves, this.studyCamOccluders,
        this.libraryCelestialMesh, this.studyFloor
      ]);
      mergeStaticGroup(this.studyRoomGroup, { skipSet: studySkip });
      if (Array.isArray(this.studyBookshelves)) {
        const mergedShelves = new Set();
        for (const sh of this.studyBookshelves) {
          if (sh?.isGroup && !mergedShelves.has(sh)) {
            mergedShelves.add(sh);
            mergeStaticGroup(sh);
          }
        }
      }
    }
  }

  addIslandCircleCollider(x, z, radius, spotId = null) {
    this.islandColliders.push({ shape: 'circle', x, z, radius, spotId });
  }

  addIslandBoxCollider(x, z, halfW, halfD, rot = 0, spotId = null) {
    this.islandColliders.push({ shape: 'box', x, z, halfW, halfD, rot, spotId });
  }

  buildSkyAndLights() {
    // 1. Soft Ambient Sky Light
    this.hemiLight = new THREE.HemisphereLight(0xffecd2, 0x8cb369, 0.75);
    this.scene.add(this.hemiLight);

    // 2. Warm Sun Light (Expanded coverage for 64m paradise island)
    this.dirLight = new THREE.DirectionalLight(0xfffae6, 0.98);
    this.dirLight.position.set(48, 72, 38);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    this.dirLight.shadow.camera.near = 0.5;
    this.dirLight.shadow.camera.far = 220;
    const d = 74;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    // Soft distant atmospheric fog for 64m paradise depth
    this.scene.fog = new THREE.FogExp2(0xd6ecec, 0.0052);
  }

  buildIsland() {
    this.islandGroup = new THREE.Group();
    this.scene.add(this.islandGroup);

    const R = this.islandRadius || 36.0;
    const pc = this.pondCenter || { x: -14.5, z: 11.5, radius: 4.8 };

    // 1. Top Green Grass Plateau (Expanded Radius 36m) with recessed pond cutout
    const islandShape = new THREE.Shape();
    islandShape.absarc(0, 0, R, 0, Math.PI * 2, false);

    const pondHole = new THREE.Path();
    pondHole.absarc(pc.x, pc.z, pc.radius, 0, Math.PI * 2, true);
    islandShape.holes.push(pondHole);

    const grassGeo = new THREE.ExtrudeGeometry(islandShape, {
      depth: 1.6,
      bevelEnabled: false,
      curveSegments: 64
    });
    grassGeo.rotateX(Math.PI / 2);
    const grassMat = new THREE.MeshToonMaterial({
      color: 0x7bc038,
      roughness: 0.8
    });
    this.grassMesh = new THREE.Mesh(grassGeo, grassMat);
    this.grassMesh.position.y = 0;
    this.grassMesh.receiveShadow = true;
    this.islandGroup.add(this.grassMesh);

    // Soft Dirt / Cliff Base tapering downward
    const cliffGeo = new THREE.ConeGeometry(R - 0.8, 22, 42);
    const cliffMat = new THREE.MeshToonMaterial({
      color: 0x9c6644,
      roughness: 0.9
    });
    const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
    cliffMesh.rotation.x = Math.PI;
    cliffMesh.position.y = -13.5;
    cliffMesh.receiveShadow = true;
    this.islandGroup.add(cliffMesh);

    // Stone rim segments on edges (68 rocks around expanded 64m perimeter)
    const rimMat = new THREE.MeshToonMaterial({ color: 0x8a8f98 });
    for (let i = 0; i < 68; i++) {
      const angle = (i / 68) * Math.PI * 2;
      const r = (R - 0.5) + Math.random() * 0.9;
      const rockGeo = new THREE.DodecahedronGeometry(0.75 + Math.random() * 0.65, 0);
      const rock = new THREE.Mesh(rockGeo, rimMat);
      rock.position.set(Math.cos(angle) * r, -0.45, Math.sin(angle) * r);
      rock.rotation.set(Math.random(), Math.random(), Math.random());
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.islandGroup.add(rock);
    }
  }

  buildCampfire() {
    this.campfireGroup = new THREE.Group();
    this.campfireGroup.position.set(0, 0, 0); // Island center
    this.islandGroup.add(this.campfireGroup);

    // Campfire ash ground circle
    const ashGeo = new THREE.CircleGeometry(1.8, 24);
    const ashMat = new THREE.MeshBasicMaterial({ color: 0x3d312a });
    const ash = new THREE.Mesh(ashGeo, ashMat);
    ash.rotation.x = -Math.PI / 2;
    ash.position.y = 0.01;
    this.campfireGroup.add(ash);

    // River stones ring around fire
    const stoneMat = new THREE.MeshToonMaterial({ color: 0x8d99ae });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const stoneGeo = new THREE.DodecahedronGeometry(0.26, 0);
      const stone = new THREE.Mesh(stoneGeo, stoneMat);
      stone.position.set(Math.cos(a) * 1.1, 0.12, Math.sin(a) * 1.1);
      stone.rotation.set(Math.random(), Math.random(), Math.random());
      stone.castShadow = true;
      this.campfireGroup.add(stone);
    }

    // Wooden logs criss-crossed
    const logMat = new THREE.MeshToonMaterial({ color: 0x582f0e });
    for (let i = 0; i < 4; i++) {
      const logGeo = new THREE.CylinderGeometry(0.1, 0.12, 1.3, 8);
      const log = new THREE.Mesh(logGeo, logMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i * Math.PI) / 4;
      log.position.y = 0.15;
      log.castShadow = true;
      this.campfireGroup.add(log);
    }

    // Cozy Fire Mesh (Animated Warm Glow)
    const flameGeo = new THREE.ConeGeometry(0.4, 0.8, 8);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
    this.flameMesh = new THREE.Mesh(flameGeo, flameMat);
    this.flameMesh.position.y = 0.5;
    this.campfireGroup.add(this.flameMesh);

    // Inner hotter flame
    const innerFlameGeo = new THREE.ConeGeometry(0.22, 0.5, 8);
    const innerFlameMat = new THREE.MeshBasicMaterial({ color: 0xffffaa });
    this.innerFlame = new THREE.Mesh(innerFlameGeo, innerFlameMat);
    this.innerFlame.position.y = 0.4;
    this.campfireGroup.add(this.innerFlame);

    // Warm Flickering Campfire Light
    this.fireLight = new THREE.PointLight(0xff8833, 2.4, 18, 1.8);
    this.fireLight.position.set(0, 0.9, 0);
    this.fireLight.castShadow = false;
    this.campfireGroup.add(this.fireLight);

    // Rising Embers
    this.buildEmbers();

    // 4 Cozy Sitting Logs around the fire (Interactive & Solid Collision, 2-Seat Support)
    const sitLogMat = new THREE.MeshToonMaterial({ color: 0x7f4f24 });
    const logDistances = [
      { x: 0, z: -2.6, rot: 0 },             // 0: North
      { x: 2.6, z: 0, rot: Math.PI / 2 },    // 1: East
      { x: 0, z: 2.6, rot: 0 },             // 2: South
      { x: -2.6, z: 0, rot: Math.PI / 2 }     // 3: West
    ];

    this.campfireLogConfigs = logDistances.map((pos, idx) => ({
      ...pos,
      benchIdx: idx,
      isAlongX: (pos.rot === 0)
    }));

    logDistances.forEach((pos, idx) => {
      const benchGeo = new THREE.CylinderGeometry(0.25, 0.28, 2.0, 10);
      const bench = new THREE.Mesh(benchGeo, sitLogMat);
      bench.rotation.z = Math.PI / 2;
      bench.rotation.y = pos.rot;
      bench.position.set(pos.x, 0.22, pos.z);
      bench.castShadow = true;
      bench.receiveShadow = true;
      this.campfireGroup.add(bench);

      const spotData = {
        id: `fire-bench-${idx}`,
        benchIdx: idx,
        isCampfireBench: true,
        maxSlots: 2,
        x: pos.x,
        y: 0.44,
        floorY: 0,
        z: pos.z,
        rot: pos.rot,
        lookX: 0,
        lookZ: 0,
        isChair: true,
        sitStyle: 'chair',
        label: 'Khúc gỗ bên lửa trại 🔥'
      };
      this.sitSpots.push(spotData);

      bench.userData = { spot: spotData, isSitSpot: true };
      this.islandSitMeshes.push(bench);

      // Generous invisible click proxy for easy clicking on mobile / desktop
      const isAlongX = pos.rot === 0;
      const proxyGeo = new THREE.BoxGeometry(
        isAlongX ? 2.4 : 1.0,
        0.8,
        isAlongX ? 1.0 : 2.4
      );
      const proxy = new THREE.Mesh(proxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
      proxy.position.set(pos.x, 0.25, pos.z);
      proxy.userData = { spot: spotData, isSitSpot: true };
      this.campfireGroup.add(proxy);
      this.islandSitMeshes.push(proxy);
    });
  }

  buildEmbers() {
    const emberCount = 36;
    const emberGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(emberCount * 3);
    this.emberSpeeds = [];

    for (let i = 0; i < emberCount; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 0.8;
      positions[i * 3 + 1] = 0.3 + Math.random() * 2.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.8;

      this.emberSpeeds.push({
        speedY: 0.5 + Math.random() * 0.8,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 2 + Math.random() * 3
      });
    }

    emberGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const emberMat = new THREE.PointsMaterial({
      color: 0xffe066,
      size: 0.14,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending
    });

    this.emberPoints = new THREE.Points(emberGeo, emberMat);
    this.campfireGroup.add(this.emberPoints);
  }


  // ==========================================
  // COZY WOODEN A-FRAME SWING (XÍCH ĐU THƠ MỘNG BÊN HỒ)
  // ==========================================
  // ==========================================
  // COZY WOODEN A-FRAME DOUBLE SWING (XÍCH ĐU ĐÔI 2 CHỖ NGỒI)
  // Moved to scenic East Meadow (8.5, 1.5) facing campfire (0, 0), far from pond
  // Features 2 independent swing slots side-by-side for 2 players to sit together
  // ==========================================
  buildSwing() {
    const swingGroup = new THREE.Group();
    const swingX = 14.0;
    const swingZ = 9.0;
    const swingRot = -2.15; // Gently angled toward center campfire meadow
    swingGroup.position.set(swingX, 0, swingZ);
    swingGroup.rotation.y = swingRot;
    this.islandGroup.add(swingGroup);

    const woodMat = new THREE.MeshToonMaterial({ color: 0x8b5a2b });
    const darkWoodMat = new THREE.MeshToonMaterial({ color: 0x5c3a21 });
    const ropeMat = new THREE.MeshToonMaterial({ color: 0xd4a373 });
    const leafMat = new THREE.MeshToonMaterial({ color: 0x52b788 });
    const flowerMat = new THREE.MeshToonMaterial({ color: 0xffcad4 });
    const mustardMat = new THREE.MeshToonMaterial({ color: 0xffd166 });
    const lavenderMat = new THREE.MeshToonMaterial({ color: 0xc8b6ff });

    // 1. Two Sturdy A-Frame Side Supports (Left & Right - wider 3.6m span for 2 swings)
    const postGeo = new THREE.CylinderGeometry(0.09, 0.10, 2.65, 8);
    const braceGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.95, 8);

    [-1.75, 1.75].forEach(sideX => {
      // Front leg
      const frontLeg = new THREE.Mesh(postGeo, woodMat);
      frontLeg.position.set(sideX, 1.25, 0.48);
      frontLeg.rotation.x = -0.22;
      frontLeg.castShadow = true;
      swingGroup.add(frontLeg);

      // Back leg
      const backLeg = new THREE.Mesh(postGeo, woodMat);
      backLeg.position.set(sideX, 1.25, -0.48);
      backLeg.rotation.x = 0.22;
      backLeg.castShadow = true;
      swingGroup.add(backLeg);

      // Horizontal A-brace
      const brace = new THREE.Mesh(braceGeo, darkWoodMat);
      brace.position.set(sideX, 0.75, 0);
      brace.rotation.x = Math.PI / 2;
      brace.castShadow = true;
      swingGroup.add(brace);

      // Ground anchor stones
      [-0.48, 0.48].forEach(legZ => {
        const stoneGeo = new THREE.DodecahedronGeometry(0.15, 0);
        const stoneMat = new THREE.MeshToonMaterial({ color: 0x94a3b8 });
        const stone = new THREE.Mesh(stoneGeo, stoneMat);
        stone.position.set(sideX, 0.07, legZ);
        swingGroup.add(stone);
      });
    });

    // 2. Wide Top Crossbeam (3.9m long)
    const beamGeo = new THREE.CylinderGeometry(0.10, 0.10, 3.9, 8);
    const beam = new THREE.Mesh(beamGeo, woodMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, 2.45, 0);
    beam.castShadow = true;
    swingGroup.add(beam);

    // Decorative end caps
    [-1.95, 1.95].forEach(capX => {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 8), darkWoodMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(capX, 2.45, 0);
      swingGroup.add(cap);
    });

    // 3. Leafy Ivy Vines & Blossom Flowers across the crossbeam
    for (let i = 0; i < 15; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), leafMat);
      leaf.position.set(-1.6 + i * 0.23, 2.48 + (i % 2 === 0 ? 0.04 : -0.04), (i % 3 - 1) * 0.06);
      swingGroup.add(leaf);

      if (i % 2 === 0) {
        const flw = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05, 0), flowerMat);
        flw.position.set(-1.6 + i * 0.23, 2.54, 0.08);
        swingGroup.add(flw);
      }
    }

    // 4. Two Warm Fairy Lanterns (One above each swing seat)
    [-0.75, 0.75].forEach(lx => {
      const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.25, 6), darkWoodMat);
      lanternPost.position.set(lx, 2.32, 0);
      swingGroup.add(lanternPost);

      const lanternMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
      lanternMesh.position.set(lx, 2.18, 0);
      swingGroup.add(lanternMesh);

      const lanternLight = new THREE.PointLight(0xffb703, 0.7, 5, 2);
      lanternLight.position.set(lx, 2.18, 0);
      swingGroup.add(lanternLight);
    });

    const ropeLen = 1.95;
    const ropeGeo = new THREE.CylinderGeometry(0.016, 0.016, ropeLen, 6);

    // ==========================================
    // SLOT 1: SWING 1 (LEFT SEAT - Mustard Cushion)
    // ==========================================
    this.swingPivot1 = new THREE.Group();
    this.swingPivot1.position.set(-0.75, 2.42, 0);
    swingGroup.add(this.swingPivot1);

    [-0.32, 0.32].forEach(rx => {
      const rope = new THREE.Mesh(ropeGeo, ropeMat);
      rope.position.set(rx, -ropeLen / 2, 0);
      rope.castShadow = true;
      this.swingPivot1.add(rope);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 12), darkWoodMat);
      ring.position.set(rx, 0, 0);
      this.swingPivot1.add(ring);
    });

    this.swingSeatGroup1 = new THREE.Group();
    this.swingSeatGroup1.position.set(0, -ropeLen, 0);
    this.swingPivot1.add(this.swingSeatGroup1);

    const seatPlank1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.05, 0.44), darkWoodMat);
    seatPlank1.castShadow = true;
    seatPlank1.receiveShadow = true;
    this.swingSeatGroup1.add(seatPlank1);

    const backPlank1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.04), woodMat);
    backPlank1.position.set(0, 0.22, -0.20);
    backPlank1.rotation.x = -0.12;
    backPlank1.castShadow = true;
    this.swingSeatGroup1.add(backPlank1);

    [-0.40, 0.40].forEach(ax => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.38), woodMat);
      arm.position.set(ax, 0.10, 0);
      arm.castShadow = true;
      this.swingSeatGroup1.add(arm);
    });

    const cushion1 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.38), mustardMat);
    cushion1.position.set(0, 0.04, 0);
    this.swingSeatGroup1.add(cushion1);

    // ==========================================
    // SLOT 2: SWING 2 (RIGHT SEAT - Lavender Cushion)
    // ==========================================
    this.swingPivot2 = new THREE.Group();
    this.swingPivot2.position.set(0.75, 2.42, 0);
    swingGroup.add(this.swingPivot2);

    [-0.32, 0.32].forEach(rx => {
      const rope = new THREE.Mesh(ropeGeo, ropeMat);
      rope.position.set(rx, -ropeLen / 2, 0);
      rope.castShadow = true;
      this.swingPivot2.add(rope);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 12), darkWoodMat);
      ring.position.set(rx, 0, 0);
      this.swingPivot2.add(ring);
    });

    this.swingSeatGroup2 = new THREE.Group();
    this.swingSeatGroup2.position.set(0, -ropeLen, 0);
    this.swingPivot2.add(this.swingSeatGroup2);

    const seatPlank2 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.05, 0.44), darkWoodMat);
    seatPlank2.castShadow = true;
    seatPlank2.receiveShadow = true;
    this.swingSeatGroup2.add(seatPlank2);

    const backPlank2 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.04), woodMat);
    backPlank2.position.set(0, 0.22, -0.20);
    backPlank2.rotation.x = -0.12;
    backPlank2.castShadow = true;
    this.swingSeatGroup2.add(backPlank2);

    [-0.40, 0.40].forEach(ax => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.38), woodMat);
      arm.position.set(ax, 0.10, 0);
      arm.castShadow = true;
      this.swingSeatGroup2.add(arm);
    });

    const cushion2 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.38), lavenderMat);
    cushion2.position.set(0, 0.04, 0);
    this.swingSeatGroup2.add(cushion2);

    // ==========================================
    // REGISTER INTERACTION & SIT SPOTS FOR BOTH SLOTS
    // ==========================================
    // World coordinates for Slot 1 (Left) and Slot 2 (Right)
    const swingCos = Math.cos(swingRot);
    const swingSin = Math.sin(swingRot);
    const spot1 = {
      id: 'island-swing-1',
      slot: 1,
      x: swingX + (-0.75) * swingCos,
      y: 0.59,
      floorY: 0,
      z: swingZ - (-0.75) * swingSin,
      rot: swingRot,
      standStepDist: 0.95,
      isChair: true,
      isSwing: true,
      sitStyle: 'swing',
      label: 'Xích đu 1 (bên trái) 🌸',
      swingPivot: this.swingPivot1,
      swingSeatGroup: this.swingSeatGroup1
    };

    const spot2 = {
      id: 'island-swing-2',
      slot: 2,
      x: swingX + 0.75 * swingCos,
      y: 0.59,
      floorY: 0,
      z: swingZ - 0.75 * swingSin,
      rot: swingRot,
      standStepDist: 0.95,
      isChair: true,
      isSwing: true,
      sitStyle: 'swing',
      label: 'Xích đu 2 (bên phải) 🌸',
      swingPivot: this.swingPivot2,
      swingSeatGroup: this.swingSeatGroup2
    };

    // Click proxy for Slot 1
    const clickBox1 = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 2.5, 1.4),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })
    );
    clickBox1.position.set(-0.75, 1.15, 0);
    clickBox1.userData = { spot: spot1, isSitSpot: true };
    swingGroup.add(clickBox1);

    // Click proxy for Slot 2
    const clickBox2 = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 2.5, 1.4),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })
    );
    clickBox2.position.set(0.75, 1.15, 0);
    clickBox2.userData = { spot: spot2, isSitSpot: true };
    swingGroup.add(clickBox2);

    // Assign userData to seat components
    [seatPlank1, backPlank1, cushion1].forEach(m => {
      m.userData = { spot: spot1, isSitSpot: true };
    });
    [seatPlank2, backPlank2, cushion2].forEach(m => {
      m.userData = { spot: spot2, isSitSpot: true };
    });

    this.islandSitMeshes.push(clickBox1, seatPlank1, cushion1, clickBox2, seatPlank2, cushion2);
    this.sitSpots.push(spot1, spot2);

    // Backwards compatibility references
    this.swingPivot = this.swingPivot1;
    this.swingSeatGroup = this.swingSeatGroup1;
    this.swingConfig = {
      x: swingX,
      z: swingZ,
      rot: swingRot,
      spot1,
      spot2
    };
  }

  createWaterfallTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    // 1. Silky turquoise water background gradient
    const bg = ctx.createLinearGradient(0, 0, 512, 0);
    bg.addColorStop(0.00, '#0369a1'); // Deep ocean cerulean
    bg.addColorStop(0.15, '#0284c7'); // Rich blue
    bg.addColorStop(0.35, '#0ea5e9'); // Radiant sky cyan
    bg.addColorStop(0.50, '#38bdf8'); // Bright sunlight shimmer
    bg.addColorStop(0.65, '#0ea5e9');
    bg.addColorStop(0.85, '#0284c7');
    bg.addColorStop(1.00, '#0369a1');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 1024);

    // 2. Stylized cascading white foam ribbons & rapids (seamlessly periodic in Y)
    // Period = 1024 so it tiles seamlessly when offset.y scrolls!
    const ribbons = [
      { x: 55,  w: 16, k: 1, p: 0.3, col: 'rgba(255,255,255,0.85)', glow: 'rgba(186,230,253,0.45)' },
      { x: 105, w: 24, k: 2, p: 1.2, col: 'rgba(255,255,255,0.92)', glow: 'rgba(224,242,254,0.60)' },
      { x: 160, w: 14, k: 3, p: 2.1, col: 'rgba(255,255,255,0.78)', glow: 'rgba(186,230,253,0.35)' },
      { x: 210, w: 34, k: 1, p: 3.4, col: 'rgba(255,255,255,0.96)', glow: 'rgba(240,249,255,0.70)' },
      { x: 270, w: 20, k: 2, p: 0.8, col: 'rgba(255,255,255,0.90)', glow: 'rgba(224,242,254,0.55)' },
      { x: 325, w: 32, k: 1, p: 4.5, col: 'rgba(255,255,255,0.95)', glow: 'rgba(240,249,255,0.68)' },
      { x: 385, w: 18, k: 3, p: 1.7, col: 'rgba(255,255,255,0.82)', glow: 'rgba(186,230,253,0.40)' },
      { x: 445, w: 22, k: 2, p: 2.9, col: 'rgba(255,255,255,0.88)', glow: 'rgba(224,242,254,0.50)' }
    ];

    ribbons.forEach(r => {
      // Glow envelope
      ctx.strokeStyle = r.glow;
      ctx.lineWidth = r.w * 1.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let y = 0; y <= 1024; y += 16) {
        const u = y / 1024;
        const xOffset = Math.sin(u * Math.PI * 2 * r.k + r.p) * 18 + Math.cos(u * Math.PI * 4 + r.p) * 6;
        const nx = r.x + xOffset;
        if (y === 0) ctx.moveTo(nx, y);
        else ctx.lineTo(nx, y);
      }
      ctx.stroke();

      // Sharp white foam stream
      ctx.strokeStyle = r.col;
      ctx.lineWidth = r.w;
      ctx.beginPath();
      for (let y = 0; y <= 1024; y += 16) {
        const u = y / 1024;
        const xOffset = Math.sin(u * Math.PI * 2 * r.k + r.p) * 18 + Math.cos(u * Math.PI * 4 + r.p) * 6;
        const nx = r.x + xOffset;
        if (y === 0) ctx.moveTo(nx, y);
        else ctx.lineTo(nx, y);
      }
      ctx.stroke();
    });

    // 3. Stylized foam specks & bubbles
    for (let i = 0; i < 110; i++) {
      const bx = 30 + ((i * 47) % 452);
      const by = (i * 89) % 1024;
      const rad = 2.0 + (i % 3) * 1.6;
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : 'rgba(224,242,254,0.85)';
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Soft lateral alpha falloff
    const fadeGrad = ctx.createLinearGradient(0, 0, 512, 0);
    fadeGrad.addColorStop(0.00, 'rgba(0,0,0,1)');
    fadeGrad.addColorStop(0.06, 'rgba(0,0,0,0)');
    fadeGrad.addColorStop(0.94, 'rgba(0,0,0,0)');
    fadeGrad.addColorStop(1.00, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = fadeGrad;
    ctx.fillRect(0, 0, 512, 1024);
    ctx.globalCompositeOperation = 'source-over';

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    return tex;
  }

  createFoamPoolTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const cx = 128, cy = 128;

    // Center splash burst
    const coreGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 95);
    coreGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
    coreGrad.addColorStop(0.35, 'rgba(240, 249, 255, 0.88)');
    coreGrad.addColorStop(0.65, 'rgba(186, 230, 253, 0.50)');
    coreGrad.addColorStop(1.0, 'rgba(186, 230, 253, 0.0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 95, 0, Math.PI * 2);
    ctx.fill();

    // Concentric foaming ripples
    [80, 102, 118].forEach((r, idx) => {
      ctx.strokeStyle = idx === 0 ? 'rgba(255,255,255,0.9)' : 'rgba(125,211,252,0.6)';
      ctx.lineWidth = 5 - idx * 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    const tex = new THREE.CanvasTexture(canvas);
    return tex;
  }

  buildPond() {
    this.pondGroup = new THREE.Group();
    const pc = this.pondCenter || { x: -19.5, z: 14.5, radius: 8.4 };
    const PR = pc.radius || 8.4;
    this.pondGroup.position.set(pc.x, 0, pc.z);
    this.islandGroup.add(this.pondGroup);

    // =========================================================================
    // 1. GRAND EXPANDED SCENIC LAKE (Radius 8.4m) WITH GLSL SHIMMERING WATER!
    // =========================================================================
    const shoreGeo = new THREE.RingGeometry(PR - 0.05, PR + 2.1, 64);
    const shoreMat = new THREE.MeshToonMaterial({
      color: 0xf0dfc0,
      roughness: 0.9,
      side: THREE.DoubleSide
    });
    this.shoreMesh = new THREE.Mesh(shoreGeo, shoreMat);
    this.shoreMesh.rotation.x = -Math.PI / 2;
    this.shoreMesh.position.y = 0.02;
    this.shoreMesh.receiveShadow = true;
    this.pondGroup.add(this.shoreMesh);

    const bankGeo = new THREE.CylinderGeometry(PR + 0.2, PR - 0.5, 0.55, 56, 1, true);
    const bankMat = new THREE.MeshToonMaterial({
      color: 0xd4bc92,
      roughness: 0.95,
      side: THREE.DoubleSide
    });
    const bankMesh = new THREE.Mesh(bankGeo, bankMat);
    bankMesh.position.y = -0.22;
    bankMesh.receiveShadow = true;
    this.pondGroup.add(bankMesh);

    const bedGeo = new THREE.CylinderGeometry(PR - 0.4, PR - 1.2, 0.6, 48);
    const bedMat = new THREE.MeshToonMaterial({
      color: 0x0b3554,
      roughness: 0.95
    });
    this.pondBedMesh = new THREE.Mesh(bedGeo, bedMat);
    this.pondBedMesh.position.y = -0.62;
    this.pondBedMesh.receiveShadow = true;
    this.pondGroup.add(this.pondBedMesh);

    // Custom GLSL Crystal-Clear Lake Water Shader (ripples, caustics & frothy rim!)
    this.pondWaterUniforms = {
      uTime: { value: 0.0 },
      uRadius: { value: PR }
    };
    const waterGeo = new THREE.CircleGeometry(PR + 0.12, 64);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.ShaderMaterial({
      uniforms: this.pondWaterUniforms,
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime;
        varying vec2 vLocalXZ;
        void main() {
          vLocalXZ = position.xz;
          vec3 p = position;
          p.y += sin(p.x * 1.4 + uTime * 2.2) * cos(p.z * 1.4 - uTime * 1.8) * 0.025;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uRadius;
        varying vec2 vLocalXZ;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
        }
        void main() {
          float r = length(vLocalXZ) / uRadius;
          float n1 = noise(vLocalXZ * 0.85 + vec2(uTime * 0.35, -uTime * 0.25));
          float n2 = noise(vLocalXZ * 1.65 - vec2(uTime * 0.45, uTime * 0.30));
          float caustic = smoothstep(0.58, 0.85, n1 * 0.55 + n2 * 0.45);
          // Concentric soft ripples radiating from western waterfall plunge!
          float wfDist = length(vLocalXZ - vec2(-uRadius * 0.72, 0.0));
          float ripple = smoothstep(0.82, 0.96, sin(wfDist * 4.2 - uTime * 4.5) * 0.5 + 0.5) * exp(-wfDist * 0.22);
          vec3 deepCol = vec3(0.03, 0.48, 0.74);
          vec3 shallowCol = vec3(0.18, 0.82, 0.85);
          vec3 col = mix(deepCol, shallowCol, smoothstep(0.25, 0.95, r));
          col += vec3(0.22, 0.36, 0.40) * caustic * 0.65;
          float shoreFoam = smoothstep(0.88, 0.98, r + n1 * 0.05) * 0.65;
          float foam = clamp(shoreFoam + ripple * 0.85, 0.0, 1.0);
          col = mix(col, vec3(0.97, 0.99, 1.0), foam);
          gl_FragColor = vec4(col, 0.78);
        }
      `
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.y = -0.15;
    this.pondGroup.add(this.waterMesh);

    // Polished Pebbles, Mossy Rocks & Swaying Reeds along the 8.4m Shore
    const pebbleMat = new THREE.MeshToonMaterial({ color: 0x94a3b8, roughness: 0.8, flatShading: true });
    const sandPebbleMat = new THREE.MeshToonMaterial({ color: 0xd4a373, roughness: 0.85, flatShading: true });
    const reedMat = new THREE.MeshToonMaterial({ color: 0x4d7c0f });
    for (let p = 0; p < 56; p++) {
      const a = (p / 56) * Math.PI * 2;
      const r = PR + 0.2 + Math.random() * 1.45;
      const sx = Math.cos(a) * r;
      const sz = Math.sin(a) * r;
      if (sx > PR - 1.5 && Math.abs(sz) < 2.2) continue; // Keep pier entrance wide open!
      const mat = p % 2 === 0 ? pebbleMat : sandPebbleMat;
      const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + Math.random() * 0.26, 0), mat);
      pebble.position.set(sx, 0.07, sz);
      pebble.rotation.set(Math.random(), Math.random(), Math.random());
      pebble.castShadow = true;
      this.pondGroup.add(pebble);

      if (p % 4 === 0 && sx > -PR + 2.0) {
        for (let k = 0; k < 4; k++) {
          const reed = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.95 + (k % 2) * 0.35, 4), reedMat);
          reed.position.set(sx + (k - 1.5) * 0.16, 0.48, sz + Math.sin(k) * 0.14);
          reed.rotation.z = (k - 1.5) * 0.10;
          this.pondGroup.add(reed);
        }
      }
    }

    // =========================================================================
    // 2. GRAND TOWERING MULTI-TIERED MOUNTAIN WATERFALL (SCALED 1.55x ON WEST RIM!)
    // =========================================================================
    this.waterfallGroup = new THREE.Group();
    this.waterfallGroup.position.set(-(PR - 0.65), 0, 0);
    this.waterfallGroup.scale.set(1.55, 1.55, 1.55);
    this.pondGroup.add(this.waterfallGroup);

    // Procedural Stylized Flowing Water & Splash Canvas Textures
    this.waterfallTex = this.createWaterfallTexture();
    this.foamRingTex = this.createFoamPoolTexture();

    // Natural Earthy Rock & Foliage Materials (Faceted low-poly flat shading)
    const cliffStoneMat = new THREE.MeshToonMaterial({ color: 0x6c757d, roughness: 0.85, flatShading: true });
    const cliffWarmMat = new THREE.MeshToonMaterial({ color: 0x7d7568, roughness: 0.82, flatShading: true });
    const cliffDarkMat = new THREE.MeshToonMaterial({ color: 0x5a6572, roughness: 0.85, flatShading: true });
    const cliffGrassMat = new THREE.MeshToonMaterial({ color: 0x70a028, roughness: 0.78, flatShading: true });
    const mossLedgeMat = new THREE.MeshToonMaterial({ color: 0x4d7c0f, roughness: 0.82, flatShading: true });
    const wetStoneMat = new THREE.MeshToonMaterial({ color: 0x475569, roughness: 0.40, flatShading: true });

    // -------------------------------------------------------------------------
    // A. REAR CLIFF BACKDROP & UPPER RIVER GORGE (Strictly at x <= -1.40)
    // -------------------------------------------------------------------------
    // 1. Rear Mountain Backing Wall (Behind the gorge, completely clear of water)
    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.6, 5.8), cliffDarkMat);
    rearWall.position.set(-1.85, 1.30, 0);
    rearWall.castShadow = true;
    rearWall.receiveShadow = true;
    this.waterfallGroup.add(rearWall);

    const rearGrass = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.20, 5.8), cliffGrassMat);
    rearGrass.position.set(-1.85, 2.62, 0);
    rearGrass.receiveShadow = true;
    this.waterfallGroup.add(rearGrass);

    // 2. Continuous Wet Rock Face behind the waterfall (spans full 5.4m width, no black hollows)
    const wetBackwall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.4, 5.4), wetStoneMat);
    wetBackwall.position.set(-1.40, 1.15, 0);
    this.waterfallGroup.add(wetBackwall);

    // Infill rock shoulders connecting gorge to side bluffs (eliminates any gap in the rock face)
    [-1, 1].forEach(sign => {
      const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.70, 0.82, 1.6, 6), cliffStoneMat);
      shoulder.position.set(-1.25, 0.80, sign * 1.35);
      shoulder.rotation.y = sign * 0.3;
      shoulder.castShadow = true;
      shoulder.receiveShadow = true;
      this.waterfallGroup.add(shoulder);

      const shoulderGrass = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.14, 6), mossLedgeMat);
      shoulderGrass.position.set(-1.25, 1.60, sign * 1.35);
      shoulderGrass.rotation.y = sign * 0.3;
      this.waterfallGroup.add(shoulderGrass);
    });

    // 3. Upper River Creek Bed & Flowing Water Surface (at y = 2.44, flowing to weir at x = -1.10)
    const creekBed = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 2.2), wetStoneMat);
    creekBed.position.set(-1.45, 2.38, 0);
    this.waterfallGroup.add(creekBed);

    const creekWater = new THREE.Mesh(
      new THREE.PlaneGeometry(0.65, 2.1),
      new THREE.MeshBasicMaterial({ map: this.waterfallTex, transparent: true, opacity: 0.92 })
    );
    creekWater.rotation.x = -Math.PI / 2;
    creekWater.rotation.z = Math.PI / 2;
    creekWater.position.set(-1.45, 2.45, 0);
    this.waterfallGroup.add(creekWater);

    // Creek Stepping Stones & River Pebbles
    [-0.85, 0.85].forEach((pz) => {
      for (let s = 0; s < 2; s++) {
        const peb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12 + s * 0.04, 0), cliffStoneMat);
        peb.position.set(-1.35 - s * 0.25, 2.48, pz + (s % 2 === 0 ? 0.06 : -0.06));
        this.waterfallGroup.add(peb);
      }
    });

    // -------------------------------------------------------------------------
    // B. LEFT TERRACED MOUNTAIN BLUFF (Natural organic steps, z <= -1.35)
    // -------------------------------------------------------------------------
    // 1. Left Summit Peak (High rocky lookout)
    const leftPeak = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 2.5, 6), cliffStoneMat);
    leftPeak.position.set(-1.65, 1.35, -2.40);
    leftPeak.rotation.y = 0.4;
    leftPeak.castShadow = true;
    leftPeak.receiveShadow = true;
    this.waterfallGroup.add(leftPeak);

    const leftGrass1 = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.16, 6), cliffGrassMat);
    leftGrass1.position.set(-1.65, 2.60, -2.40);
    leftGrass1.rotation.y = 0.4;
    this.waterfallGroup.add(leftGrass1);

    // 2. Left Mid Mossy Shelf
    const leftMid = new THREE.Mesh(new THREE.CylinderGeometry(0.80, 0.95, 1.35, 6), cliffWarmMat);
    leftMid.position.set(-1.10, 0.70, -2.10);
    leftMid.rotation.y = -0.3;
    leftMid.castShadow = true;
    leftMid.receiveShadow = true;
    this.waterfallGroup.add(leftMid);

    const leftGrass2 = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.14, 6), mossLedgeMat);
    leftGrass2.position.set(-1.10, 1.38, -2.10);
    leftGrass2.rotation.y = -0.3;
    this.waterfallGroup.add(leftGrass2);

    // 3. Left Riverbank Boulder (Framing the outer shore)
    const leftBoulder2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), cliffStoneMat);
    leftBoulder2.position.set(0.18, 0.12, -2.60);
    leftBoulder2.rotation.set(-0.2, 0.4, 0.3);
    this.waterfallGroup.add(leftBoulder2);

    // -------------------------------------------------------------------------
    // C. RIGHT TERRACED MOUNTAIN BLUFF (Natural organic steps, z >= 1.35)
    // -------------------------------------------------------------------------
    // 1. Right Summit Peak
    const rightPeak = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 2.5, 6), cliffWarmMat);
    rightPeak.position.set(-1.65, 1.35, 2.40);
    rightPeak.rotation.y = -0.4;
    rightPeak.castShadow = true;
    rightPeak.receiveShadow = true;
    this.waterfallGroup.add(rightPeak);

    const rightGrass1 = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.16, 6), cliffGrassMat);
    rightGrass1.position.set(-1.65, 2.60, 2.40);
    rightGrass1.rotation.y = -0.4;
    this.waterfallGroup.add(rightGrass1);

    // 2. Right Mid Mossy Shelf
    const rightMid = new THREE.Mesh(new THREE.CylinderGeometry(0.80, 0.95, 1.35, 6), cliffStoneMat);
    rightMid.position.set(-1.10, 0.70, 2.10);
    rightMid.rotation.y = 0.3;
    rightMid.castShadow = true;
    rightMid.receiveShadow = true;
    this.waterfallGroup.add(rightMid);

    const rightGrass2 = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.14, 6), mossLedgeMat);
    rightGrass2.position.set(-1.10, 1.38, 2.10);
    rightGrass2.rotation.y = 0.3;
    this.waterfallGroup.add(rightGrass2);

    // 3. Right Riverbank Boulder (Framing the outer shore)
    const rightBoulder2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), cliffWarmMat);
    rightBoulder2.position.set(0.18, 0.12, 2.60);
    rightBoulder2.rotation.set(0.2, -0.4, -0.3);
    this.waterfallGroup.add(rightBoulder2);

    // -------------------------------------------------------------------------
    // D. PROCEDURAL FLOWING WATERFALL CURTAIN (Smooth Parabolic Low-Poly Sheet)
    // -------------------------------------------------------------------------
    // Parabolic chute profile from upper weir down into the lake
    const chuteProfile = [
      { x: -1.10, y: 2.42, w: 2.10 }, // Gorge mouth spill
      { x: -0.96, y: 2.38, w: 2.20 }, // Rolling crest
      { x: -0.70, y: 2.12, w: 2.32 }, // Free fall curve
      { x: -0.40, y: 1.55, w: 2.45 }, // Accelerating upper mid
      { x: -0.10, y: 0.90, w: 2.58 }, // Lower cascade
      { x:  0.15, y: 0.25, w: 2.68 }, // Splash approach
      { x:  0.30, y: -0.15, w: 2.75 } // Plunge pool immersion
    ];

    const numSlices = chuteProfile.length;
    const numXCols = 8;
    const chuteVerts = [];
    const chuteUvs = [];
    const chuteIndices = [];

    for (let s = 0; s < numSlices; s++) {
      const p = chuteProfile[s];
      const v = s / (numSlices - 1);
      const halfW = p.w / 2;

      for (let c = 0; c <= numXCols; c++) {
        const u = c / numXCols;
        const z = -halfW + u * p.w;
        // Natural gentle arch across waterfall width
        const centerSag = (1.0 - Math.pow((u - 0.5) * 2, 2)) * 0.06;
        chuteVerts.push(p.x + centerSag, p.y, z);
        chuteUvs.push(u, 1.0 - v);
      }
    }

    for (let s = 0; s < numSlices - 1; s++) {
      const row1 = s * (numXCols + 1);
      const row2 = (s + 1) * (numXCols + 1);
      for (let c = 0; c < numXCols; c++) {
        const i0 = row1 + c;
        const i1 = row1 + c + 1;
        const i2 = row2 + c;
        const i3 = row2 + c + 1;
        chuteIndices.push(i0, i2, i1);
        chuteIndices.push(i1, i2, i3);
      }
    }

    const mainChuteGeo = new THREE.BufferGeometry();
    mainChuteGeo.setAttribute('position', new THREE.Float32BufferAttribute(chuteVerts, 3));
    mainChuteGeo.setAttribute('uv', new THREE.Float32BufferAttribute(chuteUvs, 2));
    mainChuteGeo.setIndex(chuteIndices);
    mainChuteGeo.computeVertexNormals();

    const waterfallMainMat = new THREE.MeshBasicMaterial({
      map: this.waterfallTex,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.waterfallMesh = new THREE.Mesh(mainChuteGeo, waterfallMainMat);
    this.waterfallGroup.add(this.waterfallMesh);

    // Inner Volumetric Water Sheet (Deep cyan underlay for water depth)
    const innerVolMat = new THREE.MeshToonMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.50,
      side: THREE.DoubleSide,
      roughness: 0.1
    });
    const innerChuteVerts = [];
    for (let i = 0; i < chuteVerts.length; i += 3) {
      innerChuteVerts.push(chuteVerts[i] - 0.05, chuteVerts[i + 1], chuteVerts[i + 2]);
    }
    const innerGeo = new THREE.BufferGeometry();
    innerGeo.setAttribute('position', new THREE.Float32BufferAttribute(innerChuteVerts, 3));
    innerGeo.setIndex(chuteIndices);
    innerGeo.computeVertexNormals();
    const innerMesh = new THREE.Mesh(innerGeo, innerVolMat);
    this.waterfallGroup.add(innerMesh);

    // -------------------------------------------------------------------------
    // E. TOP WEIR FOAMING CREST & ROCKY GORGE SHOULDERS
    // -------------------------------------------------------------------------
    // Foaming lip rolling smoothly over the crest (rotated along X so it spans across Z!)
    const crestRollGeo = new THREE.CylinderGeometry(0.08, 0.10, 2.22, 12);
    crestRollGeo.rotateX(Math.PI / 2);
    const crestRollMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
    const crestRoll = new THREE.Mesh(crestRollGeo, crestRollMat);
    crestRoll.position.set(-0.96, 2.38, 0);
    this.waterfallGroup.add(crestRoll);

    // Natural Mossy Rock Pillars Framing the Crest Weir
    [-1.22, 1.22].forEach((wz, wIdx) => {
      const weirRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), cliffWarmMat);
      weirRock.position.set(-1.02, 2.28, wz);
      weirRock.rotation.set(0.2, (wIdx === 0 ? 0.5 : -0.5), 0.1);
      this.waterfallGroup.add(weirRock);

      const weirMoss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.40, 0), mossLedgeMat);
      weirMoss.position.set(-1.02, 2.50, wz);
      this.waterfallGroup.add(weirMoss);
    });

    // -------------------------------------------------------------------------
    // E2. TWIN STEPPED SIDE CASCADES (DÒNG CHẢY TỰ NHIÊN 2 BÊN VÁCH ĐÁ - KHÔNG KẼ HỞ)
    // -------------------------------------------------------------------------
    this.waterfallSideFoams = [];
    [-1, 1].forEach(sideSign => {
      // Positioned to overlap seamlessly with the central waterfall chute (zero gap!)
      const sideZCenter = sideSign * 1.78;
      const sideWidth = 1.18;

      // Upper creek spillway on the mid terrace
      const sideSpillGeo = new THREE.PlaneGeometry(0.55, sideWidth * 0.95);
      const sideSpill = new THREE.Mesh(sideSpillGeo, waterfallMainMat);
      sideSpill.rotation.x = -Math.PI / 2;
      sideSpill.position.set(-0.62, 1.39, sideZCenter);
      this.waterfallGroup.add(sideSpill);

      // Smooth parabolic cascade profile flowing from shelf lip down into lake
      const sProfile = [
        { x: -0.62, y: 1.39, w: sideWidth * 0.95 }, // sliding across the mossy shelf
        { x: -0.42, y: 1.37, w: sideWidth * 0.98 }, // approaching brink
        { x: -0.26, y: 1.33, w: sideWidth * 1.02 }, // rolling crest over rock brink
        { x: -0.12, y: 1.05, w: sideWidth * 1.06 }, // accelerating drop
        { x:  0.03, y: 0.55, w: sideWidth * 1.10 }, // mid cascade
        { x:  0.16, y: 0.12, w: sideWidth * 1.14 }, // entering splash zone
        { x:  0.28, y: -0.15, w: sideWidth * 1.18 } // plunging into lake (overlaps central chute)
      ];

      const sVerts = [];
      const sUvs = [];
      const sIndices = [];
      const sCols = 4;

      for (let s = 0; s < sProfile.length; s++) {
        const sp = sProfile[s];
        const sv = s / (sProfile.length - 1);
        const shw = sp.w / 2;
        for (let c = 0; c <= sCols; c++) {
          const su = c / sCols;
          const sz = sideZCenter - shw + su * sp.w;
          const sSag = (1.0 - Math.pow((su - 0.5) * 2, 2)) * 0.04;
          sVerts.push(sp.x + sSag, sp.y, sz);
          const texU = 0.20 + su * 0.60;
          sUvs.push(texU, 1.0 - sv);
        }
      }

      for (let s = 0; s < sProfile.length - 1; s++) {
        const row1 = s * (sCols + 1);
        const row2 = (s + 1) * (sCols + 1);
        for (let c = 0; c < sCols; c++) {
          const i0 = row1 + c;
          const i1 = row1 + c + 1;
          const i2 = row2 + c;
          const i3 = row2 + c + 1;
          sIndices.push(i0, i2, i1);
          sIndices.push(i1, i2, i3);
        }
      }

      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sVerts, 3));
      sGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUvs, 2));
      sGeo.setIndex(sIndices);
      sGeo.computeVertexNormals();

      const sideCascade = new THREE.Mesh(sGeo, waterfallMainMat);
      this.waterfallGroup.add(sideCascade);

      // Inner volume sheet for depth
      const sInnerVerts = [];
      for (let i = 0; i < sVerts.length; i += 3) {
        sInnerVerts.push(sVerts[i] - 0.03, sVerts[i + 1], sVerts[i + 2]);
      }
      const sInnerGeo = new THREE.BufferGeometry();
      sInnerGeo.setAttribute('position', new THREE.Float32BufferAttribute(sInnerVerts, 3));
      sInnerGeo.setIndex(sIndices);
      sInnerGeo.computeVertexNormals();
      const sInnerMesh = new THREE.Mesh(sInnerGeo, innerVolMat);
      this.waterfallGroup.add(sInnerMesh);

      // Foam roll at the shelf weir
      const sRollGeo = new THREE.CylinderGeometry(0.06, 0.07, sideWidth * 1.02, 8);
      sRollGeo.rotateX(Math.PI / 2);
      const sRoll = new THREE.Mesh(sRollGeo, crestRollMat);
      sRoll.position.set(-0.26, 1.33, sideZCenter);
      this.waterfallGroup.add(sRoll);

      // Foot splash foam disc on lake surface for side cascade
      const sideFoamGeo = new THREE.PlaneGeometry(2.2, 2.2);
      const sideFoamMat = new THREE.MeshBasicMaterial({
        map: this.foamRingTex,
        transparent: true,
        opacity: 0.90,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const sideFoam = new THREE.Mesh(sideFoamGeo, sideFoamMat);
      sideFoam.rotation.x = -Math.PI / 2;
      sideFoam.position.set(0.28, -0.13, sideZCenter);
      this.waterfallGroup.add(sideFoam);
      this.waterfallSideFoams.push(sideFoam);

      // Wet river boulder cushioning the outer side cascade foot
      const sideFootRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), wetStoneMat);
      sideFootRock.position.set(0.22, -0.04, sideZCenter + sideSign * 0.65);
      this.waterfallGroup.add(sideFootRock);
    });

    // -------------------------------------------------------------------------
    // F. BASE IMPACT SPLASH BASIN & RIPPLES
    // -------------------------------------------------------------------------
    // Concentric Boiling Foam Apron
    const splashDiscGeo = new THREE.PlaneGeometry(3.4, 3.4);
    const splashDiscMat = new THREE.MeshBasicMaterial({
      map: this.foamRingTex,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.waterfallFoamDisc = new THREE.Mesh(splashDiscGeo, splashDiscMat);
    this.waterfallFoamDisc.rotation.x = -Math.PI / 2;
    this.waterfallFoamDisc.position.set(0.30, -0.13, 0);
    this.waterfallGroup.add(this.waterfallFoamDisc);

    // Outer Expanding Turquoise Ripple Ring
    const outerRingGeo = new THREE.RingGeometry(1.7, 2.7, 24);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.waterfallOuterRipple = new THREE.Mesh(outerRingGeo, outerRingMat);
    this.waterfallOuterRipple.rotation.x = -Math.PI / 2;
    this.waterfallOuterRipple.position.set(0.30, -0.14, 0);
    this.waterfallGroup.add(this.waterfallOuterRipple);

    // Floating Low-Poly Foam Chunks
    for (let c = 0; c < 7; c++) {
      const cAngle = (c / 7) * Math.PI * 2;
      const cDist = 0.5 + (c % 3) * 0.4;
      const chunk = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.08 + (c % 2) * 0.04, 0),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      chunk.position.set(0.30 + Math.cos(cAngle) * cDist, -0.10, Math.sin(cAngle) * cDist);
      chunk.rotation.set(Math.random(), Math.random(), 0);
      this.waterfallGroup.add(chunk);
    }

    // Soft Mist Puffs Rising From Waterfall Impact Foot
    this.waterfallPuffs = [];
    const puffGeo = new THREE.SphereGeometry(0.14, 6, 6);
    for (let p = 0; p < 18; p++) {
      const puffMat = new THREE.MeshBasicMaterial({
        color: p % 2 === 0 ? 0xffffff : 0xe0f2fe,
        transparent: true,
        opacity: 0.40,
        depthWrite: false
      });
      const puff = new THREE.Mesh(puffGeo, puffMat);
      puff.position.set(
        0.30 + (Math.random() - 0.5) * 1.5,
        0.05 + Math.random() * 1.3,
        (Math.random() - 0.5) * 1.8
      );
      this.waterfallGroup.add(puff);
      this.waterfallPuffs.push({
        mesh: puff,
        baseScale: 0.8 + Math.random() * 0.7,
        speedY: 0.45 + Math.random() * 0.35,
        seed: Math.random() * Math.PI * 2
      });
    }

    // -------------------------------------------------------------------------
    // G. LUSH MOUNTAIN VEGETATION & CHARMING DETAILS
    // -------------------------------------------------------------------------
    // 1. Alpine Pines on Mountain Summits
    const pineMat = new THREE.MeshToonMaterial({ color: 0x1b4332, flatShading: true });
    const trunkMat = new THREE.MeshToonMaterial({ color: 0x4a3525, flatShading: true });
    const pineCoords = [
      { x: -2.0, z: -2.35, y: 2.68 },
      { x: -2.0, z:  2.35, y: 2.68 }
    ];
    pineCoords.forEach(pc => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.1, 6), trunkMat);
      trunk.position.set(pc.x, pc.y + 0.55, pc.z);
      trunk.castShadow = true;
      this.waterfallGroup.add(trunk);

      for (let c = 0; c < 3; c++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.72 - c * 0.16, 0.80, 6), pineMat);
        cone.position.set(pc.x, pc.y + 0.95 + c * 0.45, pc.z);
        cone.castShadow = true;
        this.waterfallGroup.add(cone);
      }
    });

    // 2. Cascading Wild Ivy & Drooping Vines over Rock Face
    const vineMat1 = new THREE.MeshToonMaterial({ color: 0x2d6a4f, flatShading: true });
    const vineMat2 = new THREE.MeshToonMaterial({ color: 0x40916c, flatShading: true });
    const vinePositions = [
      { x: -1.15, y: 1.32, z: -1.95, len: 0.65, mat: vineMat1 },
      { x: -0.95, y: 1.25, z: -1.65, len: 0.80, mat: vineMat2 },
      { x: -1.15, y: 1.32, z:  1.95, len: 0.65, mat: vineMat1 },
      { x: -0.95, y: 1.25, z:  1.65, len: 0.80, mat: vineMat2 }
    ];
    vinePositions.forEach(vp => {
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, vp.len, 5), vp.mat);
      vine.position.set(vp.x, vp.y - vp.len / 2, vp.z);
      vine.rotation.z = 0.12;
      this.waterfallGroup.add(vine);

      for (let l = 0; l < 3; l++) {
        const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08, 0), vp.mat);
        leaf.position.set(vp.x + (l % 2 === 0 ? 0.03 : -0.03), vp.y - l * 0.22 - 0.10, vp.z + (l % 2 === 0 ? 0.03 : -0.03));
        this.waterfallGroup.add(leaf);
      }
    });

    // 3. Blooming Alpine Wildflowers & Moss Cushions
    const flowerPink = new THREE.MeshToonMaterial({ color: 0xff70a6, flatShading: true });
    const flowerLavender = new THREE.MeshToonMaterial({ color: 0xc8b6ff, flatShading: true });
    const flowerGold = new THREE.MeshToonMaterial({ color: 0xffd166, flatShading: true });

    const flowerSpots = [
      { x: -1.15, y: 1.45, z: -2.15, mat: flowerPink, rad: 0.28 },
      { x: -0.95, y: 1.42, z: -1.75, mat: flowerGold, rad: 0.22 },
      { x: -1.15, y: 1.45, z:  2.15, mat: flowerLavender, rad: 0.28 },
      { x: -0.95, y: 1.42, z:  1.75, mat: flowerPink, rad: 0.24 }
    ];
    flowerSpots.forEach(fs => {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(fs.rad, 0), fs.mat);
      bush.position.set(fs.x, fs.y, fs.z);
      this.waterfallGroup.add(bush);
    });

    // 4. Cozy Japanese Garden Stone Lanterns (Placed on outer shores framing the scene)
    const stoneLanternMat = new THREE.MeshToonMaterial({ color: 0x8d99ae, flatShading: true });
    [-2.75, 2.75].forEach(lz => {
      const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.35, 6), stoneLanternMat);
      lanternBase.position.set(-0.60, 0.18, lz);
      this.waterfallGroup.add(lanternBase);

      const lanternRoof = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 6), stoneLanternMat);
      lanternRoof.position.set(-0.60, 0.45, lz);
      this.waterfallGroup.add(lanternRoof);

      const lanternGlow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
      lanternGlow.position.set(-0.60, 0.32, lz);
      this.waterfallGroup.add(lanternGlow);

      const light = new THREE.PointLight(0xffdd66, 0.9, 4.5);
      light.position.set(-0.60, 0.32, lz);
      this.waterfallGroup.add(light);
    });

    // =========================================================================
    // 4. EXPANDED GRAND FISHING PIER & PAVILION OVERLOOKING TWIN WATERFALL
    // =========================================================================
    const pierMat = new THREE.MeshToonMaterial({ color: 0x9c6644, roughness: 0.85 });
    const pierTrimMat = new THREE.MeshToonMaterial({ color: 0x7f4f24, roughness: 0.90 });
    const postMat = new THREE.MeshToonMaterial({ color: 0x582f0e, roughness: 0.95 });

    // Extended pier deck reaching from East shore (x = +9.2) out to central viewing deck (x = -0.8)
    const deckGeo = new THREE.BoxGeometry(10.0, 0.14, 2.6);
    const dock = new THREE.Mesh(deckGeo, pierMat);
    dock.position.set(4.2, 0.02, 0);
    dock.castShadow = true;
    dock.receiveShadow = true;
    this.pondGroup.add(dock);
    this.dockMesh = dock;
    this.fishingBridgeMesh = dock;

    for (let b = 0; b < 15; b++) {
      const beamX = -0.6 + b * 0.68;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 2.66), pierTrimMat);
      beam.position.set(beamX, 0.02, 0);
      this.pondGroup.add(beam);
    }

    // Wide Fishing Deck Platform at end of pier (local x = -2.4 to +0.2, z = -2.2 to +2.2)
    const platform = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 4.4), pierMat);
    platform.position.set(-1.1, 0.02, 0);
    platform.castShadow = true;
    platform.receiveShadow = true;
    this.pondGroup.add(platform);
    this.pierPlatformMesh = platform;

    // Charming Timber Shade Pergola / Awning Posts on Pier Entrance
    const pileGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.5, 8);
    [
      { x: -2.2, z: -1.9 }, { x: -2.2, z: 1.9 },
      { x: 0.0,  z: -1.9 }, { x: 0.0,  z: 1.9 },
      { x: 2.2,  z: -1.2 }, { x: 2.2,  z: 1.2 },
      { x: 5.2,  z: -1.2 }, { x: 5.2,  z: 1.2 },
      { x: 8.2,  z: -1.2 }, { x: 8.2,  z: 1.2 }
    ].forEach(loc => {
      const pile = new THREE.Mesh(pileGeo, postMat);
      pile.position.set(loc.x, -0.45, loc.z);
      pile.castShadow = true;
      this.pondGroup.add(pile);
    });

    const railMat = new THREE.MeshToonMaterial({ color: 0x6f4e37 });
    [-1.25, 1.25].forEach(rz => {
      const railBeam = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.08, 0.10), railMat);
      railBeam.position.set(4.6, 0.54, rz);
      this.pondGroup.add(railBeam);
      const midBeam = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.05, 0.06), railMat);
      midBeam.position.set(4.6, 0.29, rz);
      this.pondGroup.add(midBeam);
      for (let p = 0; p < 6; p++) {
        const postMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.68, 6), postMat);
        postMesh.position.set(0.8 + p * 1.52, 0.30, rz);
        postMesh.castShadow = true;
        this.pondGroup.add(postMesh);
      }
    });

    const benchMesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 1.8), pierTrimMat);
    benchMesh.position.set(-1.9, 0.32, 0);
    this.pondGroup.add(benchMesh);
    [-0.7, 0.7].forEach(lz => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.28, 6), postMat);
      leg.position.set(-1.9, 0.14, lz);
      this.pondGroup.add(leg);
    });

    // Warm Glowing Pier Lanterns
    const lanternGeo = new THREE.DodecahedronGeometry(0.20, 0);
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    [
      { x: 8.4, z: -1.35 }, { x: 8.4, z: 1.35 },
      { x: 4.2, z: -1.35 }, { x: 4.2, z: 1.35 },
      { x: -0.1, z: -2.0 }, { x: -0.1, z: 2.0 }
    ].forEach((loc, lIdx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.3, 6), postMat);
      post.position.set(loc.x, 0.62, loc.z);
      this.pondGroup.add(post);
      const lantern = new THREE.Mesh(lanternGeo, lanternMat);
      lantern.position.set(loc.x, 1.28, loc.z);
      this.pondGroup.add(lantern);
      if (lIdx % 2 === 0) {
        const light = new THREE.PointLight(0xffdd66, 1.15, 9.0, 1.5);
        light.position.set(loc.x, 1.25, loc.z);
        this.pondGroup.add(light);
      }
    });

    // =========================================================================
    // 5. BLOOMING LOTUS FLOWERS, WATER LILIES & FLOATING LAKE LANTERNS
    // =========================================================================
    const padGeo = new THREE.CircleGeometry(0.55, 14);
    const padMat = new THREE.MeshToonMaterial({ color: 0x2d6a4f, side: THREE.DoubleSide });
    const flowerColors = [0xff99c8, 0xffffff, 0xffd166, 0xf72585];
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2 + 0.18;
      const dist = 3.2 + (i % 4) * 1.15;
      const lx = Math.cos(angle) * dist;
      const lz = Math.sin(angle) * dist;
      if (lx > -2.8 && Math.abs(lz) < 2.5) continue; // clear of pier
      if (lx < -(PR - 2.6) && Math.abs(lz) < 3.6) continue; // clear of waterfall plunge
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(lx, -0.11, lz);
      this.pondGroup.add(pad);

      const flowerGeo = new THREE.SphereGeometry(0.18, 8, 8);
      flowerGeo.scale(1.2, 0.52, 1.2);
      const flower = new THREE.Mesh(flowerGeo, new THREE.MeshToonMaterial({ color: flowerColors[i % flowerColors.length] }));
      flower.position.set(lx, -0.04, lz);
      this.pondGroup.add(flower);
    }

    const pcSit = this.pondCenter || { x: -19.5, z: 14.5 };
    const pierSitSpot = {
      id: 'dock-sit',
      x: pcSit.x - 1.9,
      y: 0.39,
      floorY: 0.08,
      z: pcSit.z,
      lookX: pcSit.x - 8.0,
      lookZ: pcSit.z,
      standStepDist: -0.82,
      isChair: true,
      sitStyle: 'dock',
      label: 'Ghế ngồi câu cá ngắm thác đôi 🎣'
    };
    this.sitSpots.push(pierSitSpot);
    this.addIslandBoxCollider(pcSit.x - 1.9, pcSit.z, 0.30, 0.92, 0, 'dock-sit');
    benchMesh.userData = { spot: pierSitSpot, isSitSpot: true };
    this.islandSitMeshes.push(benchMesh);

    // =========================================================================
    // 6. PLAY TOGETHER SOFT SLATE-GRAY SWIMMING FISH SILHOUETTES
    // Tự động khởi tạo đàn bóng cá xám tro Play Together bơi lội tự nhiên ngay khi vào hồ
    // TUYỆT ĐỐI KHÔNG CÒN CÁ HÌNH MÁY BAY HAY CÁ THÔ KỆCH CŨ!
    // =========================================================================
    this.initLakeFishPopulation();
  }

    // New Area 1: Cozy Picnic Grove (Khu cắm trại dã ngoại dưới bóng hoa anh đào)
  
  // ==========================================
  // CỔNG BÍ CẢNH: ĐUA BÈ VƯỢT THÁC (MYSTIC RAFT REALM PORTAL)
  // Cổng dịch chuyển huyền bí trên đảo, bước vào là vào thẳng Bí Cảnh Đua Bè Vượt Thác
  // ==========================================
  createPortalVortexTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 250);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.25, 'rgba(56, 189, 248, 0.85)');
    grad.addColorStop(0.65, 'rgba(3, 105, 161, 0.65)');
    grad.addColorStop(0.92, 'rgba(14, 165, 233, 0.35)');
    grad.addColorStop(1, 'rgba(14, 165, 233, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Swirling energy spirals
    ctx.save();
    ctx.translate(256, 256);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 6;
    for (let arm = 0; arm < 4; arm++) {
      ctx.beginPath();
      for (let r = 20; r < 235; r += 4) {
        const theta = (r / 20) + (arm * Math.PI / 2);
        const x = Math.cos(theta) * r;
        const y = Math.sin(theta) * r;
        if (r === 20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    return tex;
  }

  buildRaftPortal() {
    this.raftPortalGroup = new THREE.Group();
    // SINGLE UNIFIED MYSTIC GAME PORTAL — spacious dedicated East Sanctuary (21.5, 0, 0.0) facing center!
    const pp = this.portalPos || { x: 21.5, y: 0, z: 0.0 };
    this.raftPortalPos = { x: pp.x, y: 0, z: pp.z };
    this.raftPortalGroup.position.set(pp.x, 0, pp.z);
    this.raftPortalGroup.rotation.y = -Math.PI / 2;
    this.islandGroup.add(this.raftPortalGroup);

    const stoneMat = new THREE.MeshToonMaterial({ color: 0xe2e8f0 });
    const darkStoneMat = new THREE.MeshToonMaterial({ color: 0x475569 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.6, roughness: 0.25 });
    const crystalMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.2 });

    const portalUserData = {
      isRaftPortal: true,
      label: '🌀 Cổng Bí Cảnh Trò Chơi'
    };

    // 0. Elevated Carved Stone Rune Terrace
    const terrace1 = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 0.22, 16), darkStoneMat);
    terrace1.position.y = 0.11;
    terrace1.receiveShadow = true;
    this.raftPortalGroup.add(terrace1);

    const terrace2 = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 0.18, 16), stoneMat);
    terrace2.position.y = 0.28;
    terrace2.receiveShadow = true;
    this.raftPortalGroup.add(terrace2);

    const runeRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 2.95, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.y = 0.39;
    this.raftPortalGroup.add(runeRing);

    // 1. Twin Ornate Marble & Gold Sanctuary Pillars
    [-1.95, 1.95].forEach(px => {
      const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.95), darkStoneMat);
      baseMesh.position.set(px, 0.52, 0);
      baseMesh.castShadow = true;
      baseMesh.userData = portalUserData;
      this.raftPortalGroup.add(baseMesh);

      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 4.2, 12), stoneMat);
      pillar.position.set(px, 2.7, 0);
      pillar.castShadow = true;
      pillar.userData = portalUserData;
      this.raftPortalGroup.add(pillar);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.055, 8, 18), goldMat);
      collar.position.set(px, 4.1, 0);
      collar.rotation.x = Math.PI / 2;
      this.raftPortalGroup.add(collar);
    });

    // 2. Grand Curved Sanctuary Archway + Crown Crystal
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.26, 12, 32, Math.PI), stoneMat);
    arch.position.set(0, 4.65, 0);
    arch.castShadow = true;
    arch.userData = portalUserData;
    this.raftPortalGroup.add(arch);

    const goldRim = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.08, 8, 32, Math.PI), goldMat);
    goldRim.position.set(0, 4.65, 0.24);
    this.raftPortalGroup.add(goldRim);

    const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), crystalMat);
    crownGem.position.set(0, 6.95, 0);
    this.raftPortalGroup.add(crownGem);

    // 3. Swirling Cosmic Vortex Disc
    this.portalVortexTex = this.createPortalVortexTexture();
    const vortexGeo = new THREE.CircleGeometry(1.72, 32);
    const vortexMat = new THREE.MeshBasicMaterial({
      map: this.portalVortexTex,
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.portalVortexMesh = new THREE.Mesh(vortexGeo, vortexMat);
    this.portalVortexMesh.position.set(0, 2.6, 0);
    this.portalVortexMesh.userData = portalUserData;
    this.raftPortalGroup.add(this.portalVortexMesh);

    this.portalLight = new THREE.PointLight(0x38bdf8, 2.6, 11.0, 1.5);
    this.portalLight.position.set(0, 2.6, 0.5);
    this.raftPortalGroup.add(this.portalLight);

    // 4. Flanking Floating Crystal Lantern Pillars
    [-3.1, 3.1].forEach(lx => {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.1, 6), darkStoneMat);
      ped.position.set(lx, 0.65, 0.9);
      this.raftPortalGroup.add(ped);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crystalMat);
      gem.position.set(lx, 1.55, 0.9);
      this.raftPortalGroup.add(gem);
    });

    // 5. Floating Unified Portal Signboard
    try {
      const c = document.createElement('canvas');
      c.width = 560;
      c.height = 148;
      const ctx = c.getContext('2d');

      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(14, 14, 532, 120, 26);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🌀 CỔNG BÍ CẢNH TRÒ CHƠI', 280, 62);

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('🛶 Đua Thuyền • 🏂 Trượt Tuyết • ⛩️ Parkour', 280, 106);

      const titleTex = new THREE.CanvasTexture(c);
      const spriteMat = new THREE.SpriteMaterial({ map: titleTex, transparent: true });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.position.set(0, 7.9, 0);
      sprite.scale.set(4.2, 1.12, 1.0);
      this.raftPortalGroup.add(sprite);
    } catch (e) {}

    if (!this.islandInteractables) this.islandInteractables = [];
    this.islandInteractables.push(this.portalVortexMesh, arch);

    // Colliders for Unified Portal pillars (portal rotated -PI/2 at pp)
    this.addIslandCircleCollider(pp.x, pp.z - 1.95, 0.52);
    this.addIslandCircleCollider(pp.x, pp.z + 1.95, 0.52);
    this.addIslandCircleCollider(pp.x - 0.9, pp.z - 3.1, 0.42);
    this.addIslandCircleCollider(pp.x - 0.9, pp.z + 3.1, 0.42);
  }

  // ==========================================
  // CỔNG BÍ CẢNH: THÁP MÂY PARKOUR (SKY TOWER PARKOUR PORTAL)
  // Đặt tại bãi cỏ phía Đông đảo (14.5, 0, 0.0), nhìn thẳng về lửa trại trung tâm!
  // ==========================================
  buildParkourPortal() {
    this.parkourPortalGroup = new THREE.Group();
    this.parkourPortalPos = { x: 14.5, y: 0, z: 0.0 };
    this.parkourPortalGroup.position.set(14.5, 0, 0.0);
    this.parkourPortalGroup.rotation.y = -Math.PI / 2; // Hướng mặt về phía Tây (lửa trại)
    this.islandGroup.add(this.parkourPortalGroup);

    const marbleMat = new THREE.MeshToonMaterial({ color: 0xf8fafc, roughness: 0.25 });
    const goldMat = new THREE.MeshToonMaterial({ color: 0xf59e0b, roughness: 0.2 });
    const rainbowMat = new THREE.MeshToonMaterial({ color: 0x8b5cf6, roughness: 0.3 }); // Royal purple

    const portalUserData = {
      isParkourPortal: true,
      label: '☁️ Cổng Bí Cảnh: Tháp Mây Parkour [E]'
    };

    // 1. Hai cột thạch anh trắng viền vàng
    [-1.75, 1.75].forEach(px => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.85), marbleMat);
      base.position.set(px, 0.175, 0);
      base.castShadow = true;
      base.userData = portalUserData;
      this.parkourPortalGroup.add(base);

      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 4.0, 16), marbleMat);
      pillar.position.set(px, 2.15, 0);
      pillar.castShadow = true;
      pillar.userData = portalUserData;
      this.parkourPortalGroup.add(pillar);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.05, 8, 20), goldMat);
      collar.position.set(px, 3.4, 0);
      collar.rotation.x = Math.PI / 2;
      this.parkourPortalGroup.add(collar);
    });

    // 2. Mái vòm cánh cung thiên đường
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.24, 12, 32, Math.PI), rainbowMat);
    arch.position.set(0, 4.15, 0);
    this.parkourPortalGroup.add(arch);

    // Viên ngọc phát sáng trên đỉnh cổng
    const topGem = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    topGem.position.set(0, 6.0, 0);
    this.parkourPortalGroup.add(topGem);

    // 3. Vòng xoáy mây xanh huyền ảo ở giữa cổng
    const vortexGeo = new THREE.RingGeometry(0.2, 1.55, 32);
    const vortexMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.80,
      side: THREE.DoubleSide
    });
    this.parkourVortexMesh = new THREE.Mesh(vortexGeo, vortexMat);
    this.parkourVortexMesh.position.set(0, 2.1, 0);
    this.parkourVortexMesh.userData = portalUserData;
    this.parkourPortalGroup.add(this.parkourVortexMesh);

    // Ánh sáng phát ra từ cổng
    const portalLight = new THREE.PointLight(0x38bdf8, 2.2, 8.5);
    portalLight.position.set(0, 2.1, 0.2);
    this.parkourPortalGroup.add(portalLight);

    // 4. Biển hiệu Canvas 3D
    try {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 140;
      const ctx = c.getContext('2d');

      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.roundRect(10, 10, 492, 120, 24);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('☁️ BÍ CẢNH: THÁP MÂY PARKOUR', 256, 62);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('🏃 Bấm [E] hoặc [F] để vào leo tháp', 256, 102);

      const titleTex = new THREE.CanvasTexture(c);
      const spriteMat = new THREE.SpriteMaterial({ map: titleTex, transparent: true });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.position.set(0, 5.5, 0);
      sprite.scale.set(3.4, 0.95, 1.0);
      this.parkourPortalGroup.add(sprite);
    } catch (e) {}

    // Bậc thềm mây trắng đón chân người chơi
    for (let c = 0; c < 3; c++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + c * 0.1, 1), new THREE.MeshToonMaterial({ color: 0xffffff, roughness: 0.9 }));
      puff.position.set(-1.2 + c * 1.2, 0.2, 0.6);
      this.parkourPortalGroup.add(puff);
    }

    if (!this.islandInteractables) this.islandInteractables = [];
    this.islandInteractables.push(this.parkourVortexMesh, arch);
  }

  buildPicnicArea() {
    const picnicGroup = new THREE.Group();
    const picX = 26.0, picZ = -24.0;
    picnicGroup.position.set(picX, 0, picZ);
    this.islandGroup.add(picnicGroup);

    // Checkered Picnic Blanket
    const matGeo = new THREE.BoxGeometry(3.6, 0.04, 3.6);
    const matMat = new THREE.MeshToonMaterial({ color: 0xffcad4 });
    const blanket = new THREE.Mesh(matGeo, matMat);
    blanket.position.y = 0.02;
    picnicGroup.add(blanket);

    // Cute border on blanket
    const borderGeo = new THREE.BoxGeometry(3.8, 0.03, 3.8);
    const borderMat = new THREE.MeshToonMaterial({ color: 0xffffff });
    const border = new THREE.Mesh(borderGeo, borderMat);
    border.position.y = 0.01;
    picnicGroup.add(border);

    // Low Wooden Tea Table
    const tableGeo = new THREE.CylinderGeometry(0.8, 0.85, 0.35, 12);
    const tableMat = new THREE.MeshToonMaterial({ color: 0xd4a373 });
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.position.y = 0.2;
    table.castShadow = true;
    picnicGroup.add(table);

    // Teapot & Cups
    const potGeo = new THREE.SphereGeometry(0.14, 8, 8);
    const potMat = new THREE.MeshToonMaterial({ color: 0xffffff });
    const teapot = new THREE.Mesh(potGeo, potMat);
    teapot.position.set(0, 0.45, 0);
    picnicGroup.add(teapot);

    const cupMat = new THREE.MeshToonMaterial({ color: 0x90e0ef });
    for (let c = 0; c < 3; c++) {
      const a = (c / 3) * Math.PI * 2;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 8), cupMat);
      cup.position.set(Math.cos(a) * 0.45, 0.42, Math.sin(a) * 0.45);
      picnicGroup.add(cup);
    }

    // Fruit plate
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.04, 12), new THREE.MeshToonMaterial({ color: 0xffffff }));
    plate.position.set(0.35, 0.39, 0.35);
    picnicGroup.add(plate);

    // 2 Sit spots on the picnic blanket (Cross-legged sitting on blanket!)
    this.sitSpots.push({
      id: 'picnic-sit-1',
      x: 24.7,
      y: 0.09,
      floorY: 0.04,
      z: -24.0,
      lookX: 26.0,
      lookZ: -24.0,
      standStepDist: -0.65,
      isGround: true,
      sitStyle: 'cross_legged',
      label: 'Thảm dã ngoại hoa anh đào'
    });
    this.sitSpots.push({
      id: 'picnic-sit-2',
      x: 27.3,
      y: 0.09,
      floorY: 0.04,
      z: -24.0,
      lookX: 26.0,
      lookZ: -24.0,
      standStepDist: -0.65,
      isGround: true,
      sitStyle: 'cross_legged',
      label: 'Thảm dã ngoại hoa anh đào'
    });
    this.addIslandCircleCollider(26.0, -24.0, 0.88);

    // 3 Blooming Cherry Blossom Trees around picnic
    const cherryColors = [0xffb7b2, 0xffccd5, 0xffc6ff];
    const cherryPos = [
      { x: -3.2, z: -1.8 },
      { x: 3.0, z: -2.2 },
      { x: 0.6, z: 3.2 }
    ];
    cherryPos.forEach((p, idx) => {
      const tree = this.createTree('puff', cherryColors[idx]);
      tree.position.set(26.0 + p.x, 0, -24.0 + p.z);
      this.islandGroup.add(tree);
      this.trees.push(tree);
      this.addIslandCircleCollider(26.0 + p.x, -24.0 + p.z, 0.42);
    });
  }

  // New Area 2: Cloud Lookout Deck (Đài vọng cảnh biển mây thơ mộng)
  buildLookoutDeck() {
    const deckGroup = new THREE.Group();
    deckGroup.position.set(30.0, 0, 26.0);
    this.islandGroup.add(deckGroup);

    // Wooden Overlook Platform
    const deckMat = new THREE.MeshToonMaterial({ color: 0xa67c52 });
    const deckGeo = new THREE.BoxGeometry(4.2, 0.14, 3.2);
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = 0.1;
    deck.castShadow = true;
    deck.receiveShadow = true;
    deckGroup.add(deck);

    // Wooden Railings
    const railMat = new THREE.MeshToonMaterial({ color: 0x7f4f24 });
    const railPostGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.9, 6);
    
    // Perimeter posts
    const postOffsets = [
      { x: -2.0, z: -1.5 }, { x: 0, z: -1.5 }, { x: 2.0, z: -1.5 },
      { x: 2.0, z: 1.5 }, { x: -2.0, z: 1.5 }
    ];
    postOffsets.forEach(pos => {
      const p = new THREE.Mesh(railPostGeo, railMat);
      p.position.set(pos.x, 0.5, pos.z);
      deckGroup.add(p);
    });

    // Rail bars
    const barGeo = new THREE.BoxGeometry(4.2, 0.06, 0.06);
    const bar = new THREE.Mesh(barGeo, railMat);
    bar.position.set(0, 0.85, -1.5);
    deckGroup.add(bar);

    // Lantern on post
    const lantern = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: 0xffdd55 }));
    lantern.position.set(2.0, 0.95, -1.5);
    deckGroup.add(lantern);

    const light = new THREE.PointLight(0xffcc44, 0.9, 8);
    light.position.copy(lantern.position);
    deckGroup.add(light);

    // 2 Wooden Lounge Benches facing the clouds
    const benchMat = new THREE.MeshToonMaterial({ color: 0x582f0e });
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 0.5), benchMat);
    b1.position.set(-0.8, 0.25, 0.4);
    deckGroup.add(b1);

    const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 0.5), benchMat);
    b2.position.set(1.0, 0.25, 0.4);
    deckGroup.add(b2);

    // Sit spots on lookout deck
    this.sitSpots.push({
      id: 'lookout-sit-1',
      x: 29.2,
      y: 0.39,
      floorY: 0.17,
      z: 26.4,
      lookX: 35,
      lookZ: 31,
      standStepDist: 0.62,
      isChair: true,
      sitStyle: 'bench',
      label: 'Đài vọng cảnh biển mây'
    });
    this.sitSpots.push({
      id: 'lookout-sit-2',
      x: 31.0,
      y: 0.39,
      floorY: 0.17,
      z: 26.4,
      lookX: 35,
      lookZ: 31,
      standStepDist: 0.62,
      isChair: true,
      sitStyle: 'bench',
      label: 'Đài vọng cảnh biển mây'
    });
    this.addIslandBoxCollider(30.0, 24.5, 2.1, 0.16);
    this.addIslandBoxCollider(29.2, 26.4, 0.82, 0.28, 0, 'lookout-sit-1');
    this.addIslandBoxCollider(31.0, 26.4, 0.82, 0.28, 0, 'lookout-sit-2');
    this.addIslandCircleCollider(28.0, 27.5, 0.16);
    this.addIslandCircleCollider(32.0, 27.5, 0.16);
  }

  // Stepping Stones connecting Campfire to all spaced-out 50m island zones
  buildSteppingStones() {
    const stoneMat = new THREE.MeshToonMaterial({ color: 0xd6ccc2, roughness: 0.9 });
    const stoneGeo = new THREE.CylinderGeometry(0.45, 0.50, 0.05, 10);

    const addPath = (x1, z1, x2, z2, steps) => {
      for (let i = 1; i <= steps; i++) {
        const t = i / (steps + 1);
        const stone = new THREE.Mesh(stoneGeo, stoneMat);
        stone.position.set(
          THREE.MathUtils.lerp(x1, x2, t) + (Math.random() - 0.5) * 0.28,
          0.02,
          THREE.MathUtils.lerp(z1, z2, t) + (Math.random() - 0.5) * 0.28
        );
        stone.rotation.y = Math.random() * Math.PI;
        stone.receiveShadow = true;
        this.islandGroup.add(stone);
      }
    };

    addPath(-2.2, 2.2, -10.3, 14.5, 8);    // To Grand Waterfall Lake & Pier Entrance
    addPath(3.5, 0.0, 28.5, 0.0, 12);      // To Unified Mystic Game Portal (34, 0)
    addPath(0.0, -3.8, 0.0, -29.5, 11);    // To North Windmill & Alpine Cottage
    addPath(3.0, -3.0, 23.0, -21.0, 11);   // Through Sakura Torii Avenue to Picnic Grove
    addPath(3.2, 3.2, 15.0, 18.8, 8);      // To Marble Botanical Fountain Plaza (18, 22)
    addPath(21.2, 23.2, 27.5, 25.0, 4);    // Fountain Plaza -> Cloud Lookout Deck
    addPath(-3.0, -2.6, -24.5, -19.5, 11); // To Glamping Cabana (-28, -22)
    addPath(-3.5, -0.8, -30.5, -9.2, 11);  // To Coastal Lighthouse (-35, -10)
    addPath(0.0, 3.8, -1.0, 30.2, 11);     // To South Blossom Gazebo (-1, 34)
    addPath(29.2, -23.0, 33.0, -21.0, 3);  // Picnic Grove -> Mushroom Trampoline Grove!
  }

  // Cozy Lantern Posts lighting up the expanded 64m walking avenues
  buildLanterns() {
    const postMat = new THREE.MeshToonMaterial({ color: 0x6f4e37 });
    const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.2, 8);
    const lanternGeo = new THREE.DodecahedronGeometry(0.2, 0);
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });

    const lanternLocations = [
      { x: -6.8, z: 8.5 },
      { x: 11.5, z: -2.0 },
      { x: 24.5, z: -2.0 },
      { x: 11.8, z: -15.2 },
      { x: 20.5, z: -18.5 },
      { x: 11.5, z: 14.0 },
      { x: 23.5, z: 22.8 },
      { x: -14.0, z: -11.2 },
      { x: -20.0, z: -6.5 },
      { x: -2.2, z: -16.0 },
      { x: -2.2, z: -26.5 },
      { x: 1.8, z: 17.0 },
      { x: 1.8, z: 27.0 }
    ];

    lanternLocations.forEach(loc => {
      const group = new THREE.Group();
      group.position.set(loc.x, 0, loc.z);
      this.addIslandCircleCollider(loc.x, loc.z, 0.16);

      const post = new THREE.Mesh(postGeo, postMat);
      post.position.y = 1.1;
      post.castShadow = true;
      group.add(post);

      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.08), postMat);
      cross.position.set(0.18, 2.05, 0);
      group.add(cross);

      const lantern = new THREE.Mesh(lanternGeo, lanternMat);
      lantern.position.set(0.38, 1.85, 0);
      group.add(lantern);

      const light = new THREE.PointLight(0xffdd66, 0.85, 8);
      light.position.copy(lantern.position);
      group.add(light);

      this.islandGroup.add(group);
    });
  }

  createFishingBobber(x, z) {
    const group = new THREE.Group();
    group.position.set(x, -0.14, z);

    const topGeo = new THREE.SphereGeometry(0.08, 8, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const topMat = new THREE.MeshBasicMaterial({ color: 0xff3333 });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    group.add(topMesh);

    const botGeo = new THREE.SphereGeometry(0.08, 8, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const botMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const botMesh = new THREE.Mesh(botGeo, botMat);
    group.add(botMesh);

    const ringGeo = new THREE.RingGeometry(0.12, 0.22, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe0f7ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    ring.renderOrder = 10;
    group.add(ring);

    this.scene.add(group);
    return { group, ring };
  }

  spawnFishingSplash(x, z, count = 16, power = 1.0) {
    const splashGroup = new THREE.Group();
    splashGroup.position.set(x, -0.14, z);

    // 1. Water droplet burst
    const splashGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocities = [];

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const speed = (0.7 + Math.random() * 1.5) * power;
      positions[i * 3 + 0] = (Math.random() - 0.5) * 0.1;
      positions[i * 3 + 1] = 0.02;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.1;

      velocities.push({
        vx: Math.cos(angle) * speed,
        vy: (2.2 + Math.random() * 2.8) * power,
        vz: Math.sin(angle) * speed
      });
    }

    splashGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const splashMat = new THREE.PointsMaterial({
      color: 0xcae9ff,
      size: 0.15 * Math.sqrt(power),
      transparent: true,
      opacity: 0.95
    });
    const points = new THREE.Points(splashGeo, splashMat);
    splashGroup.add(points);

    // 2. Foaming water shockwave ring
    const ringGeo = new THREE.RingGeometry(0.08, 0.22, 20);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    splashGroup.add(ring);

    this.scene.add(splashGroup);

    this.activeSplashes.push({
      group: splashGroup,
      geo: splashGeo,
      mat: splashMat,
      ring: ring,
      ringMat: ringMat,
      velocities: velocities,
      time: 0,
      duration: 0.58
    });
  }

  // ==========================================
  // PLAY TOGETHER REALISTIC SOFT SLATE-GRAY UNDERWATER FISH SILHOUETTE
  // 100% chuẩn Play Together: Dáng cá hữu cơ thuôn mượt, đuôi quẫy tự nhiên, uốn lượn hình sin toàn thân
  // TUYỆT ĐỐI KHÔNG CÓ CÁNH MÁY BAY / KHÔNG NHỌN NHƯ PHI CƠ TIÊM KÍCH!
  // ==========================================
  buildSingleFishShadowMesh(fishData) {
    const group = new THREE.Group();
    const shadowScale = fishData.shadowScale || 1.0;
    const modelType = fishData.modelType || 'streamlined';

    // Soft aquatic slate-gray material (RGB 71, 85, 105 - Slate 600, opacity 0.46)
    // Tông màu xám tro thủy sinh thanh thoát, mờ ảo dưới làn nước trong, không đen xì
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x334155, // Slate 700: Xám tro thủy sinh thanh lịch, chuẩn Play Together
      transparent: true,
      opacity: 0.78,   // Đậm vừa vặn, nhìn rõ mồn một từng con cá bơi quẫy đuôi, KHÔNG đen xì và KHÔNG mờ tịt
      side: THREE.DoubleSide,
      depthWrite: false
    });

    let bodyMesh, tailGroup;

    if (modelType === 'deep_bodied') {
      // 1. Deep-bodied Fish (Cá mình dẹp bầu bĩnh: Cá Vàng / Cá Đĩa / Cá Chim)
      // Dáng tròn trịa mũm mĩm đáng yêu, KHÔNG có cánh chìa ra ngoài!
      const bodyShape = new THREE.Shape();
      bodyShape.moveTo(0.34, 0); // Mõm cá bo cong tròn mềm mại
      bodyShape.bezierCurveTo(0.34, 0.12, 0.20, 0.21, 0.02, 0.21); // Lưng vồng cao mềm
      bodyShape.bezierCurveTo(-0.14, 0.20, -0.26, 0.11, -0.36, 0.035); // Thon mượt về cuống đuôi
      bodyShape.bezierCurveTo(-0.40, 0.015, -0.42, 0.01, -0.44, 0); // Cuống đuôi
      bodyShape.bezierCurveTo(-0.42, -0.01, -0.40, -0.015, -0.36, -0.035);
      bodyShape.bezierCurveTo(-0.26, -0.11, -0.14, -0.20, 0.02, -0.21); // Bụng tròn mũm mĩm
      bodyShape.bezierCurveTo(0.20, -0.21, 0.34, -0.12, 0.34, 0);

      const bodyGeo = new THREE.ShapeGeometry(bodyShape, 24);
      bodyGeo.rotateX(-Math.PI / 2);
      bodyMesh = new THREE.Mesh(bodyGeo, shadowMat);
      group.add(bodyMesh);

      // Đuôi voan xòe quạt tròn uốn lượn thanh thoát
      tailGroup = new THREE.Group();
      tailGroup.position.set(-0.43, 0, 0);
      const tailShape = new THREE.Shape();
      tailShape.moveTo(0, 0);
      tailShape.bezierCurveTo(-0.06, 0.05, -0.12, 0.10, -0.18, 0.08);
      tailShape.bezierCurveTo(-0.20, 0.04, -0.18, 0.015, -0.13, 0);
      tailShape.bezierCurveTo(-0.18, -0.015, -0.20, -0.04, -0.18, -0.08);
      tailShape.bezierCurveTo(-0.12, -0.10, -0.06, -0.05, 0, 0);
      const tailGeo = new THREE.ShapeGeometry(tailShape, 16);
      tailGeo.rotateX(-Math.PI / 2);
      tailGroup.add(new THREE.Mesh(tailGeo, shadowMat));
      group.add(tailGroup);

    } else if (modelType === 'ancient_giant') {
      // 2. Ancient Giant Sturgeon / Leviathan (Cá Tầm Cổ Đại / Thần Thoại - Cỡ 5)
      // Dáng cá tầm thuôn dài quý phái, bơi lướt sóng mềm mại, TUYỆT ĐỐI KHÔNG CÓ CÁNH MÁY BAY!
      const bodyShape = new THREE.Shape();
      bodyShape.moveTo(0.62, 0); // Mõm cá bo cong tròn elip (KHÔNG nhọn như tên lửa)
      bodyShape.bezierCurveTo(0.62, 0.065, 0.44, 0.12, 0.18, 0.125); // Ngực nở vừa vặn uy nghi
      bodyShape.bezierCurveTo(-0.10, 0.115, -0.38, 0.075, -0.58, 0.035); // Thân dài thon mượt
      bodyShape.bezierCurveTo(-0.64, 0.018, -0.68, 0.008, -0.70, 0); // Cuống đuôi
      bodyShape.bezierCurveTo(-0.68, -0.008, -0.64, -0.018, -0.58, -0.035);
      bodyShape.bezierCurveTo(-0.38, -0.075, -0.10, -0.115, 0.18, -0.125);
      bodyShape.bezierCurveTo(0.44, -0.12, 0.62, -0.065, 0.62, 0);

      const bodyGeo = new THREE.ShapeGeometry(bodyShape, 28);
      bodyGeo.rotateX(-Math.PI / 2);
      bodyMesh = new THREE.Mesh(bodyGeo, shadowMat);
      group.add(bodyMesh);

      // Đuôi vây cá tầm thanh lịch vuốt lướt theo nước
      tailGroup = new THREE.Group();
      tailGroup.position.set(-0.69, 0, 0);
      const tailShape = new THREE.Shape();
      tailShape.moveTo(0, 0);
      tailShape.bezierCurveTo(-0.08, 0.035, -0.18, 0.075, -0.26, 0.055);
      tailShape.bezierCurveTo(-0.20, 0.018, -0.14, 0.008, -0.08, 0);
      tailShape.bezierCurveTo(-0.14, -0.008, -0.18, -0.02, -0.22, -0.045);
      tailShape.bezierCurveTo(-0.16, -0.045, -0.08, -0.025, 0, 0);
      const tailGeo = new THREE.ShapeGeometry(tailShape, 16);
      tailGeo.rotateX(-Math.PI / 2);
      tailGroup.add(new THREE.Mesh(tailGeo, shadowMat));
      group.add(tailGroup);

    } else {
      // 3. Streamlined Standard Fish (Chuẩn Play Together: Cá Chép, Cá Hồi, Cá Vược, Cá Hề)
      // Dáng thuôn mượt giọt nước tự nhiên, liền khối mềm mại, KHÔNG cánh máy bay!
      const bodyShape = new THREE.Shape();
      bodyShape.moveTo(0.44, 0); // Đầu cá tròn tự nhiên
      bodyShape.bezierCurveTo(0.44, 0.08, 0.30, 0.14, 0.14, 0.145); // Thân nở nhẹ cân đối
      bodyShape.bezierCurveTo(0.00, 0.15, -0.16, 0.13, -0.30, 0.08); // Vuốt mượt về đuôi
      bodyShape.bezierCurveTo(-0.38, 0.05, -0.42, 0.02, -0.45, 0); // Cuống đuôi
      bodyShape.bezierCurveTo(-0.42, -0.02, -0.38, -0.05, -0.30, -0.08);
      bodyShape.bezierCurveTo(-0.16, -0.13, 0.00, -0.15, 0.14, -0.145);
      bodyShape.bezierCurveTo(0.30, -0.14, 0.44, -0.08, 0.44, 0);

      const bodyGeo = new THREE.ShapeGeometry(bodyShape, 24);
      bodyGeo.rotateX(-Math.PI / 2);
      bodyMesh = new THREE.Mesh(bodyGeo, shadowMat);
      group.add(bodyMesh);

      // Đuôi 2 thùy én mềm mại (Caudal fin)
      tailGroup = new THREE.Group();
      tailGroup.position.set(-0.44, 0, 0);
      const tailShape = new THREE.Shape();
      tailShape.moveTo(0, 0);
      tailShape.bezierCurveTo(-0.05, 0.035, -0.12, 0.08, -0.20, 0.065);
      tailShape.bezierCurveTo(-0.16, 0.02, -0.11, 0.01, -0.07, 0);
      tailShape.bezierCurveTo(-0.11, -0.01, -0.16, -0.02, -0.20, -0.065);
      tailShape.bezierCurveTo(-0.12, -0.08, -0.05, -0.035, 0, 0);
      const tailGeo = new THREE.ShapeGeometry(tailShape, 16);
      tailGeo.rotateX(-Math.PI / 2);
      tailGroup.add(new THREE.Mesh(tailGeo, shadowMat));
      group.add(tailGroup);
    }

    group.scale.setScalar(shadowScale);
    group.renderOrder = 60;
    group.traverse(child => {
      if (child.isMesh) {
        child.renderOrder = 60;
        child.material = shadowMat;
      }
    });

    return { group, bodyMesh, tailGroup };
  }

  // Khởi tạo đàn cá bơi tự do phân bố dàn đều trong lòng hồ (5 kích cỡ chuẩn Play Together)
  initLakeFishPopulation() {
    if (this.lakeFishPopulation && this.lakeFishPopulation.length) return;
    this.lakeFishPopulation = [];

    // 8 lush swimming fish silhouettes distributed cleanly across the expanded 8.4m lake!
    const sampleFishList = [
      { id: 'clownfish', name: 'Cá Hề Nemo', shadowScale: 0.56, modelType: 'streamlined', fightDist: 16, startAngle: 0.55, orbitRadius: 3.4 },
      { id: 'goldfish', name: 'Cá Chép Vàng', shadowScale: 0.84, modelType: 'deep_bodied', fightDist: 26, startAngle: 1.50, orbitRadius: 4.6 },
      { id: 'black_bass', name: 'Cá Vược Đen', shadowScale: 1.05, modelType: 'streamlined', fightDist: 38, startAngle: 2.35, orbitRadius: 5.5 },
      { id: 'salmon', name: 'Cá Hồi Vàng', shadowScale: 1.28, modelType: 'streamlined', fightDist: 58, startAngle: 3.30, orbitRadius: 4.8 },
      { id: 'ancient_sturgeon', name: 'Cá Tầm Cổ Đại', shadowScale: 1.50, modelType: 'ancient_giant', fightDist: 85, startAngle: 4.10, orbitRadius: 5.8 },
      { id: 'koi_king', name: 'Cá Koi Hoàng Kim', shadowScale: 1.15, modelType: 'deep_bodied', fightDist: 45, startAngle: 5.15, orbitRadius: 4.1 },
      { id: 'silver_carp', name: 'Cá Trắm Bạc', shadowScale: 0.92, modelType: 'streamlined', fightDist: 30, startAngle: 0.95, orbitRadius: 6.2 },
      { id: 'blue_tang', name: 'Cá Đuôi Gai Xanh', shadowScale: 0.68, modelType: 'deep_bodied', fightDist: 22, startAngle: 4.75, orbitRadius: 3.2 }
    ];

    sampleFishList.forEach((fData, idx) => {
      const shadowObj = this.buildSingleFishShadowMesh(fData);
      const group = shadowObj.group;

      const orbitRadius = fData.orbitRadius;
      const startAngle = fData.startAngle;
      const localX = Math.cos(startAngle) * orbitRadius;
      const localZ = Math.sin(startAngle) * orbitRadius;

      // Nằm ngay trên bề mặt nước (y = -0.125), hòa cùng làn nước xanh ngọc trong suốt
      group.position.set(localX, -0.118, localZ);

      if (this.pondGroup) {
        this.pondGroup.add(group);
      } else {
        this.scene.add(group);
      }

      this.lakeFishPopulation.push({
        group,
        bodyMesh: shadowObj.bodyMesh,
        tailGroup: shadowObj.tailGroup,
        fishData: fData,
        state: 'FREE_SWIM', // 'FREE_SWIM', 'APPROACHING_BAIT', 'NIBBLING', 'STRIKE', 'FIGHTING'
        orbitRadius,
        orbitAngle: startAngle,
        swimSpeed: 0.28 + (idx % 3) * 0.06,
        swimTime: Math.random() * 10,
        targetLocalX: 0,
        targetLocalZ: 0,
        nibbleCount: 0,
        nibbleTimer: 0
      });
    });
  }

  // Thu hút bóng cá gần nhất từ xa bơi đến phao câu
  attractFishToBobber(targetWorldX, targetWorldZ, chosenLoot = null) {
    this.initLakeFishPopulation();

    const pondX = (this.pondGroup ? this.pondGroup.position.x : -9.5);
    const pondZ = (this.pondGroup ? this.pondGroup.position.z : 7.5);
    const targetLocalX = targetWorldX - pondX;
    const targetLocalZ = targetWorldZ - pondZ;

    let bestFish = null;
    // Ưu tiên chọn bóng cá ở xa bờ (4.0m - 10.5m) để cá bơi từ tốn lại gần thật hơn
    for (const fish of this.lakeFishPopulation) {
      if (fish.state === 'FREE_SWIM') {
        const dx = fish.group.position.x - targetLocalX;
        const dz = fish.group.position.z - targetLocalZ;
        const d = Math.sqrt(dx * dx + dz * dz);
        if (d >= 4.0 && d <= 10.5) {
          bestFish = fish;
          break;
        }
      }
    }
    if (!bestFish) {
      for (const fish of this.lakeFishPopulation) {
        if (fish.state === 'FREE_SWIM') {
          const dx = fish.group.position.x - targetLocalX;
          const dz = fish.group.position.z - targetLocalZ;
          const d = Math.sqrt(dx * dx + dz * dz);
          if (d >= 1.8 && d <= 12.0) {
            bestFish = fish;
            break;
          }
        }
      }
    }

    if (!bestFish) {
      bestFish = this.lakeFishPopulation.find(f => f.state === 'FREE_SWIM') || this.lakeFishPopulation[0];
    }

    if (chosenLoot) {
      bestFish.fishData = chosenLoot;
      // Giữ rõ sự chênh lệch kích cỡ bóng cá nhỏ - vừa - to - thủy quái dưới hồ
      const scale = Math.min(2.05, Math.max(0.45, chosenLoot.shadowScale ? chosenLoot.shadowScale * 0.78 : 0.90));
      bestFish.group.scale.setScalar(scale);
    }

    bestFish.state = 'APPROACHING_BAIT';
    bestFish.approachSpeed = 0.76 + Math.random() * 0.18;
    bestFish.targetLocalX = targetLocalX;
    bestFish.targetLocalZ = targetLocalZ;
    bestFish.targetX = targetLocalX;
    bestFish.targetZ = targetLocalZ;
    bestFish.nibbleCount = 0;
    bestFish.nibbleTimer = 0;
    bestFish.targetNibbles = 2 + Math.floor(Math.random() * 3);
    bestFish.didFakeOut = false;

    return bestFish;
  }

  // Fallback
  createFishShadow(fishData, targetX, targetZ) {
    return this.attractFishToBobber(targetX, targetZ, fishData);
  }

  // Cập nhật hoạt ảnh bơi lượn của toàn bộ cá trong hồ
  updateLakeFish(delta) {
    if (!this.lakeFishPopulation) return;

    this.lakeFishPopulation.forEach((fish) => {
      fish.swimTime += delta;

      // 1. Quẫy đuôi mềm mại tự nhiên (Caudal fin waggle)
      if (fish.tailGroup) {
        const isFrenzy = (fish.state === 'FIGHTING' && window.game && window.game.fishMood === 'FRENZY');
        const freq = isFrenzy ? 36 : (fish.state === 'FIGHTING' ? 14 : 8.5);
        const amp = isFrenzy ? 0.55 : 0.32;
        fish.tailGroup.rotation.y = Math.sin(fish.swimTime * freq) * amp;
      }

      // 2. Uốn thân mềm mại theo sóng nước (Spine wave tự nhiên như cá thật Play Together)
      if (fish.bodyMesh) {
        const isFrenzy = (fish.state === 'FIGHTING' && window.game && window.game.fishMood === 'FRENZY');
        const freq = isFrenzy ? 36 : (fish.state === 'FIGHTING' ? 14 : 8.5);
        const bodyAmp = isFrenzy ? 0.15 : 0.075;
        fish.bodyMesh.rotation.y = Math.sin(fish.swimTime * freq - 0.75) * bodyAmp;
      }

      if (fish.state === 'FREE_SWIM' || fish.state === 'FLED') {
        if (fish.state === 'FLED') {
          fish.state = 'FREE_SWIM';
        }
        // Tuần tra mềm mại quanh hồ theo quỹ đạo tròn nhẹ nhàng
        fish.orbitAngle += fish.swimSpeed * delta * 0.28;
        const curX = Math.cos(fish.orbitAngle) * fish.orbitRadius;
        const curZ = Math.sin(fish.orbitAngle) * fish.orbitRadius;
        fish.group.position.x = curX;
        fish.group.position.z = curZ;
        fish.group.position.y = -0.118 + Math.sin(fish.swimTime * 2.0) * 0.003;

        // Xoay đầu cá theo tiếp tuyến quỹ đạo bơi
        fish.group.rotation.y = Math.atan2(-Math.cos(fish.orbitAngle), -Math.sin(fish.orbitAngle));
      }
    });
  }

  create3DFishModel(fishData) {
    const group = new THREE.Group();
    const id = fishData?.id || '';
    const type = fishData?.modelType || 'streamlined';
    const rarity = fishData?.rarity || 'common';
    const primaryColor = fishData?.color ?? 0x38bdf8;
    const secondaryColor = fishData?.secondaryColor ?? 0xffffff;
    const bellyColor = fishData?.bellyColor ?? 0xf8fafc;
    const finColor = fishData?.finColor ?? primaryColor;
    const isGlowing = rarity === 'legendary' || rarity === 'epic' || id === 'neon_tetra' || id === 'biolum_squid';

    const mainMat = new THREE.MeshStandardMaterial({
      color: primaryColor,
      roughness: 0.22,
      metalness: rarity === 'legendary' || rarity === 'epic' ? 0.35 : 0.14,
      emissive: isGlowing ? new THREE.Color(primaryColor) : new THREE.Color(0x000000),
      emissiveIntensity: rarity === 'legendary' ? 0.28 : (isGlowing ? 0.16 : 0)
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: bellyColor,
      roughness: 0.32,
      metalness: 0.08
    });
    const secMat = new THREE.MeshStandardMaterial({
      color: secondaryColor,
      roughness: 0.26,
      metalness: 0.16,
      emissive: (id === 'biolum_squid' || id === 'neon_tetra' || rarity === 'legendary') ? new THREE.Color(secondaryColor) : new THREE.Color(0x000000),
      emissiveIntensity: (id === 'biolum_squid' || id === 'neon_tetra') ? 0.45 : (rarity === 'legendary' ? 0.22 : 0)
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: finColor,
      transparent: true,
      opacity: 0.84,
      roughness: 0.18,
      metalness: 0.1,
      side: THREE.DoubleSide,
      emissive: isGlowing ? new THREE.Color(finColor) : new THREE.Color(0x000000),
      emissiveIntensity: isGlowing ? 0.22 : 0
    });
    const scleraMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const eyeSparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 });

    // Helper: add expressive glossy 3D eyes on both sides
    const addGlossyEyes = (x, y, zDist, radius = 0.044) => {
      [-zDist, zDist].forEach(z => {
        const sgn = z >= 0 ? 1 : -1;
        const sclera = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 10), scleraMat);
        sclera.position.set(x, y, z);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.64, 8, 8), pupilMat);
        pupil.position.set(x + radius * 0.28, y + radius * 0.06, z + sgn * radius * 0.48);
        const spark = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.26, 6, 6), eyeSparkMat);
        spark.position.set(x + radius * 0.45, y + radius * 0.34, z + sgn * radius * 0.68);
        group.add(sclera, pupil, spark);
      });
    };

    // Helper: build sculpted organic ShapeGeometry fin
    const makeFinMesh = (pts, mat, depth = 0.012) => {
      const shape = new THREE.Shape();
      shape.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i];
        if (p.length === 4) shape.quadraticCurveTo(p[0], p[1], p[2], p[3]);
        else shape.lineTo(p[0], p[1]);
      }
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 });
      geo.translate(0, 0, -depth * 0.5);
      return new THREE.Mesh(geo, mat);
    };

    // Helper: sculpted forked/veil caudal tail pivot at (0,0,0) pointing -X
    const makeTailPivot = (style = 'forked', mat = finMat) => {
      const pivot = new THREE.Group();
      let pts;
      if (style === 'veil') {
        pts = [
          [0, 0.05],
          [-0.22, 0.36, -0.52, 0.28],
          [-0.44, 0.08, -0.34, 0.0],
          [-0.44, -0.08, -0.52, -0.28],
          [-0.22, -0.36, 0, -0.05]
        ];
      } else if (style === 'fan') {
        pts = [
          [0, 0.05],
          [-0.18, 0.28, -0.40, 0.22],
          [-0.44, 0.0, -0.40, -0.22],
          [-0.18, -0.28, 0, -0.05]
        ];
      } else if (style === 'shark') {
        pts = [
          [0, 0.05],
          [-0.18, 0.24, -0.46, 0.34],
          [-0.30, 0.06, -0.22, -0.02],
          [-0.28, -0.14, -0.34, -0.20],
          [-0.12, -0.14, 0, -0.05]
        ];
      } else {
        pts = [
          [0, 0.055],
          [-0.16, 0.24, -0.36, 0.25],
          [-0.22, 0.06, -0.18, 0.0],
          [-0.22, -0.06, -0.36, -0.25],
          [-0.16, -0.24, 0, -0.055]
        ];
      }
      const mesh = makeFinMesh(pts, mat, 0.014);
      pivot.add(mesh);
      return pivot;
    };

    let tailMesh = null;

    if (id === 'seahorse') {
      // Sculpted S-curved Cute Seahorse (Cá Ngựa Thần Tiên)
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.06, 0.32, 0),
        new THREE.Vector3(0.02, 0.16, 0),
        new THREE.Vector3(0.10, 0.0, 0),
        new THREE.Vector3(0.02, -0.16, 0),
        new THREE.Vector3(-0.08, -0.28, 0),
        new THREE.Vector3(0.02, -0.35, 0),
        new THREE.Vector3(0.10, -0.27, 0)
      ]);
      const bodyTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.078, 10, false), mainMat);
      group.add(bodyTube);

      // Plump golden belly pouch
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 10), bellyMat);
      belly.scale.set(0.95, 1.35, 0.85);
      belly.position.set(0.10, 0.02, 0);
      group.add(belly);

      // Head + tubular snout + royal crown
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), mainMat);
      head.position.set(0.08, 0.33, 0);
      group.add(head);
      const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.042, 0.19, 8), secMat);
      snout.rotation.z = -Math.PI / 2 - 0.18;
      snout.position.set(0.21, 0.30, 0);
      group.add(snout);
      for (let c = 0; c < 3; c++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.09, 5), secMat);
        spike.position.set(0.02 + c * 0.035, 0.43 - c * 0.015, 0);
        spike.rotation.z = 0.35 - c * 0.35;
        group.add(spike);
      }
      addGlossyEyes(0.13, 0.35, 0.075, 0.036);

      // Fluttering dorsal fin
      const dFin = makeFinMesh([[0, 0.06], [-0.14, 0.14, -0.18, 0.0], [-0.14, -0.12, 0, -0.06]], finMat, 0.01);
      dFin.position.set(-0.04, 0.05, 0);
      group.add(dFin);
      tailMesh = dFin;
    } else if (type === 'turtle') {
      // Sculpted Golden-Rimmed Emerald Sea Turtle (Rùa Thần Kim Quy)
      const shellGeo = new THREE.SphereGeometry(0.30, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
      shellGeo.scale(1.22, 0.72, 1.0);
      const shell = new THREE.Mesh(shellGeo, mainMat);
      shell.position.y = -0.02;
      group.add(shell);

      // Underside plastron
      const plastron = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.25, 0.06, 14), bellyMat);
      plastron.scale.set(1.18, 1.0, 0.96);
      plastron.position.y = -0.05;
      group.add(plastron);

      // Golden ornamental rim + hexagonal back crest plates
      const rimGeo = new THREE.TorusGeometry(0.29, 0.034, 8, 20);
      rimGeo.rotateX(Math.PI / 2);
      rimGeo.scale(1.22, 1.0, 1.0);
      const rim = new THREE.Mesh(rimGeo, secMat);
      rim.position.y = -0.02;
      group.add(rim);

      for (let k = -1; k <= 1; k++) {
        const scute = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.03, 6), secMat);
        scute.position.set(k * 0.14, 0.165 - Math.abs(k) * 0.032, 0);
        scute.rotation.z = -k * 0.22;
        group.add(scute);
      }

      // Neck & cute turtle head
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), bellyMat);
      head.scale.set(1.25, 0.88, 0.95);
      head.position.set(0.40, 0.04, 0);
      group.add(head);
      addGlossyEyes(0.47, 0.075, 0.072, 0.032);

      // 4 sculpted flippers (front large, back smaller)
      const frontFlip = makeFinMesh([[0, 0.04], [0.14, 0.24, -0.04, 0.30], [-0.14, 0.16, -0.08, -0.02]], secMat, 0.028);
      frontFlip.rotation.x = Math.PI / 2;
      [-1, 1].forEach(side => {
        const fl = frontFlip.clone();
        fl.scale.y = side;
        fl.position.set(0.18, -0.03, side * 0.22);
        group.add(fl);
        const backFl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), secMat);
        backFl.scale.set(1.3, 0.28, 0.7);
        backFl.position.set(-0.26, -0.04, side * 0.19);
        backFl.rotation.y = side * 0.5;
        group.add(backFl);
      });
      tailMesh = head;
    } else if (type === 'puffer') {
      // Adorable Inflated Spiky Pufferfish (Cá Nóc Phúng Phính)
      const puffGeo = new THREE.SphereGeometry(0.28, 18, 14);
      puffGeo.scale(1.12, 0.98, 1.0);
      group.add(new THREE.Mesh(puffGeo, mainMat));

      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.255, 14, 10), bellyMat);
      belly.scale.set(1.06, 0.72, 0.96);
      belly.position.set(0.02, -0.10, 0);
      group.add(belly);

      // Radial starburst spikes all over the sphere
      const spikeGeo = new THREE.ConeGeometry(0.024, 0.075, 5);
      const dirs = [
        [0, 1, 0], [0.5, 0.85, 0.2], [-0.5, 0.85, -0.2], [0.5, 0.85, -0.2], [-0.5, 0.85, 0.2],
        [0, 0.5, 0.86], [0, 0.5, -0.86], [-0.7, 0.45, 0.55], [-0.7, 0.45, -0.55],
        [0.15, 0.1, 0.98], [0.15, 0.1, -0.98], [-0.45, -0.2, 0.86], [-0.45, -0.2, -0.86],
        [0, -0.85, 0.5], [0, -0.85, -0.5], [-0.6, -0.7, 0], [0.4, -0.8, 0]
      ];
      dirs.forEach(([dx, dy, dz]) => {
        const v = new THREE.Vector3(dx, dy, dz).normalize();
        const spike = new THREE.Mesh(spikeGeo, secMat);
        spike.position.copy(v).multiplyScalar(0.285);
        spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
        group.add(spike);
      });

      // Cute rosy cheeks & little O-mouth
      const cheekMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
      [-0.19, 0.19].forEach(z => {
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), cheekMat);
        cheek.scale.set(0.7, 0.65, 0.5);
        cheek.position.set(0.22, -0.01, z);
        group.add(cheek);
        const sideFin = makeFinMesh([[0, 0.04], [-0.08, 0.10, -0.14, 0.0], [-0.08, -0.10, 0, -0.04]], finMat, 0.012);
        sideFin.position.set(0.04, -0.02, z > 0 ? 0.27 : -0.27);
        sideFin.rotation.y = z > 0 ? -0.4 : 0.4;
        group.add(sideFin);
      });
      const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.014, 6, 12), secMat);
      mouth.rotation.y = Math.PI / 2;
      mouth.position.set(0.305, -0.03, 0);
      group.add(mouth);

      addGlossyEyes(0.22, 0.09, 0.145, 0.054);

      tailMesh = makeTailPivot('fan', finMat);
      tailMesh.scale.setScalar(0.72);
      tailMesh.position.set(-0.29, 0, 0);
      group.add(tailMesh);
    } else if (type === 'cephalopod') {
      // Sculpted Octopus / Bioluminescent Squid
      const isSquid = id === 'biolum_squid';
      const bellGeo = new THREE.SphereGeometry(0.22, 16, 12);
      bellGeo.scale(isSquid ? 1.65 : 1.15, isSquid ? 0.78 : 1.05, isSquid ? 0.78 : 1.05);
      const bell = new THREE.Mesh(bellGeo, mainMat);
      bell.position.x = 0.08;
      group.add(bell);

      // Squid diamond side fins
      if (isSquid) {
        [-1, 1].forEach(s => {
          const sFin = makeFinMesh([[0.18, 0], [0.02, 0.16, -0.12, 0.04], [-0.14, 0]], finMat, 0.014);
          sFin.rotation.x = Math.PI / 2;
          sFin.scale.y = s;
          sFin.position.set(0.26, 0, 0);
          group.add(sFin);
        });
      }

      // Bioluminescent / decorative mantle spots
      const spotPositions = [
        [0.18, 0.14, 0.06], [0.04, 0.16, -0.07], [0.26, 0.08, -0.09],
        [-0.04, 0.11, 0.10], [0.14, -0.08, 0.14], [0.14, -0.08, -0.14]
      ];
      const spotGeo = new THREE.SphereGeometry(0.032, 8, 8);
      spotPositions.forEach(([sx, sy, sz]) => {
        const sp = new THREE.Mesh(spotGeo, secMat);
        sp.position.set(sx, sy, sz);
        group.add(sp);
      });

      addGlossyEyes(isSquid ? -0.12 : 0.04, -0.02, 0.145, 0.052);

      // 8 sculpted curving tentacles
      const tentGroup = new THREE.Group();
      tentGroup.position.set(-0.18, -0.02, 0);
      for (let t = 0; t < 8; t++) {
        const ang = (t / 8) * Math.PI * 2;
        const spreadY = Math.sin(ang) * 0.11;
        const spreadZ = Math.cos(ang) * 0.11;
        const tCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, spreadY * 0.5, spreadZ * 0.5),
          new THREE.Vector3(-0.18, spreadY * 1.1 + Math.sin(t) * 0.04, spreadZ * 1.15),
          new THREE.Vector3(-0.36, spreadY * 0.7 - Math.cos(t) * 0.05, spreadZ * 1.35),
          new THREE.Vector3(-0.50, spreadY * 1.3, spreadZ * 0.95)
        ]);
        const tent = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 10, 0.022, 6, false), finMat);
        tentGroup.add(tent);
      }
      group.add(tentGroup);
      tailMesh = tentGroup;
    } else if (type === 'chest') {
      // Detailed Banded Treasure Chest overflowing with Gold Coins & Gems
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55, metalness: 0.1 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.85, emissive: 0x92400e, emissiveIntensity: 0.25 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.32), woodMat);
      group.add(box);

      // Gold trim bands
      [-0.17, 0, 0.17].forEach(bx => {
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.255, 0.335), goldMat);
        band.position.x = bx;
        group.add(band);
      });

      // Slightly open vaulted lid revealing gold coins & gems!
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.12, -0.15);
      lidPivot.rotation.x = -0.38;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.46, 14, 1, false, 0, Math.PI), woodMat);
      lid.rotation.z = Math.PI / 2;
      lid.position.set(0, 0, 0.15);
      lidPivot.add(lid);
      [-0.17, 0.17].forEach(bx => {
        const lBand = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.045, 14, 1, false, 0, Math.PI), goldMat);
        lBand.rotation.z = Math.PI / 2;
        lBand.position.set(bx, 0, 0.15);
        lidPivot.add(lBand);
      });
      group.add(lidPivot);

      // Pile of gold coins + emerald/sapphire gems glowing inside
      const coinGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.015, 8);
      for (let c = 0; c < 12; c++) {
        const coin = new THREE.Mesh(coinGeo, goldMat);
        coin.position.set(-0.15 + (c % 5) * 0.075, 0.11 + (c % 3) * 0.022, -0.06 + Math.floor(c / 5) * 0.07);
        coin.rotation.set((c % 3) * 0.2, c * 0.6, (c % 2) * 0.25);
        group.add(coin);
      }
      const gemColors = [0x34d399, 0x38bdf8, 0xf43f5e];
      gemColors.forEach((gc, idx) => {
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.048, 0),
          new THREE.MeshStandardMaterial({ color: gc, roughness: 0.1, metalness: 0.3, emissive: gc, emissiveIntensity: 0.55 })
        );
        gem.position.set(-0.09 + idx * 0.09, 0.165, 0.03);
        group.add(gem);
      });

      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.095, 0.045), goldMat);
      lock.position.set(0, 0.04, 0.175);
      group.add(lock);
      tailMesh = lidPivot;
    } else if (type === 'dragon') {
      // Majestic Serpentine Mythical Dragon Fish (Kim Long / Ngân Long / Thủy Quái Hồ Ngọc)
      const spine = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.56, 0.03, 0),
        new THREE.Vector3(0.28, 0.06, 0.03),
        new THREE.Vector3(0.0, 0.02, -0.03),
        new THREE.Vector3(-0.30, -0.02, 0.02),
        new THREE.Vector3(-0.58, 0.0, 0)
      ]);
      const bodyPts = spine.getPoints(18);
      for (let i = 0; i < bodyPts.length - 1; i++) {
        const t = i / (bodyPts.length - 1);
        const r = Math.sin(t * Math.PI * 0.85 + 0.28) * 0.155 + 0.04;
        const seg = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), i % 2 === 0 ? mainMat : secMat);
        seg.scale.set(1.25, 1.05, 0.68);
        seg.position.copy(bodyPts[i]);
        group.add(seg);
      }

      // Sculpted Dragon Head + Jaw + Crown Horns + Flowing Whiskers
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), mainMat);
      snout.scale.set(1.45, 0.88, 0.78);
      snout.position.set(0.58, 0.04, 0);
      group.add(snout);

      const bellyRidge = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 1.05, 10), bellyMat);
      bellyRidge.rotation.z = Math.PI / 2;
      bellyRidge.position.set(0.02, -0.075, 0);
      group.add(bellyRidge);

      // Twin golden/jade dragon horns
      [-0.065, 0.065].forEach(z => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.22, 6), secMat);
        horn.position.set(0.46, 0.18, z);
        horn.rotation.z = 0.65;
        horn.rotation.x = z > 0 ? 0.25 : -0.25;
        group.add(horn);

        // Curved flowing dragon whiskers
        const wCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.70, 0.0, z * 0.9),
          new THREE.Vector3(0.84, -0.05, z * 2.1),
          new THREE.Vector3(0.76, -0.14, z * 3.1)
        ]);
        const whisk = new THREE.Mesh(new THREE.TubeGeometry(wCurve, 8, 0.011, 5, false), secMat);
        group.add(whisk);

        // Flowing dragon pectoral fins
        const pFin = makeFinMesh([[0, 0.03], [-0.12, 0.14, -0.28, 0.06], [-0.16, -0.08, 0, -0.04]], finMat, 0.012);
        pFin.position.set(0.32, -0.06, z > 0 ? 0.11 : -0.11);
        pFin.rotation.y = z > 0 ? -0.55 : 0.55;
        pFin.rotation.x = z > 0 ? 0.35 : -0.35;
        group.add(pFin);
      });

      // Flowing wavy dorsal crest sail along the back
      const dorsalSail = makeFinMesh([
        [0.42, 0.10],
        [0.24, 0.32, 0.04, 0.26],
        [-0.18, 0.34, -0.44, 0.22],
        [-0.56, 0.06],
        [0.40, 0.08]
      ], finMat, 0.016);
      group.add(dorsalSail);

      // Glowing eyes
      addGlossyEyes(0.60, 0.09, 0.095, 0.044);

      // Grand flowing veil tail
      tailMesh = makeTailPivot('veil', finMat);
      tailMesh.scale.setScalar(1.22);
      tailMesh.position.set(-0.56, 0, 0);
      group.add(tailMesh);
    } else if (type === 'misc') {
      if (id === 'message_bottle') {
        const glassMat = new THREE.MeshStandardMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 0.52,
          roughness: 0.08,
          metalness: 0.15
        });
        const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.11, 0.32, 12), glassMat);
        const bottleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.14, 10), glassMat);
        bottleNeck.position.y = 0.22;
        const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.22, 8), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 }));
        const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 12), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }));
        ribbon.rotation.x = Math.PI / 2;
        const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.08, 10), new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.85 }));
        cork.position.y = 0.30;
        const wrap = new THREE.Group();
        wrap.add(bottleBody, bottleNeck, scroll, ribbon, cork);
        wrap.rotation.z = Math.PI / 5;
        group.add(wrap);
        tailMesh = wrap;
      } else {
        // Detailed Old Leather Boot
        const leatherMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78 });
        const soleMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.9 });
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.085, 0.30, 10), leatherMat);
        shaft.position.set(-0.04, 0.10, 0);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.16), leatherMat);
        foot.position.set(0.05, -0.06, 0);
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), leatherMat);
        toe.scale.set(1.1, 0.7, 1.0);
        toe.position.set(0.18, -0.06, 0);
        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.17), soleMat);
        sole.position.set(0.06, -0.125, 0);
        group.add(shaft, foot, toe, sole);
        tailMesh = shaft;
      }
    } else {
      // Upgraded Sculpted Ornamental & Streamlined Fish
      const isBetta = id === 'betta';
      const isKoi = id === 'koifish';
      const isClown = id === 'clownfish';
      const isNeon = id === 'neon_tetra';
      const isSturgeon = id === 'sturgeon';
      const isTrout = id === 'trout';

      // Sculpted hydro-body (tapered nose + curved torso + tail peduncle)
      const bodyGeo = new THREE.SphereGeometry(0.23, 18, 14);
      if (isSturgeon) bodyGeo.scale(2.15, 0.72, 0.56);
      else if (isKoi) bodyGeo.scale(1.90, 0.96, 0.66);
      else if (isClown) bodyGeo.scale(1.55, 1.12, 0.62);
      else if (isBetta) bodyGeo.scale(1.65, 0.88, 0.48);
      else bodyGeo.scale(1.85, 0.94, 0.56);
      group.add(new THREE.Mesh(bodyGeo, mainMat));

      // Smooth silvery/cream belly
      const bellyGeo = new THREE.SphereGeometry(0.205, 14, 10);
      bellyGeo.scale(isSturgeon ? 1.95 : 1.62, 0.58, 0.50);
      const bellyMesh = new THREE.Mesh(bellyGeo, bellyMat);
      bellyMesh.position.y = -0.078;
      group.add(bellyMesh);

      // Species-specific beautiful markings!
      if (isClown) {
        // Crisp Nemo white bands with dark edge rings
        [-0.14, 0.07, 0.22].forEach((sx, i) => {
          const r = i === 1 ? 0.215 : 0.175;
          const stripe = new THREE.Mesh(new THREE.TorusGeometry(r, 0.026, 8, 18), secMat);
          stripe.rotation.y = Math.PI / 2;
          stripe.scale.set(0.65, 1.02, 1.0);
          stripe.position.x = sx;
          group.add(stripe);
          const edge = new THREE.Mesh(new THREE.TorusGeometry(r, 0.030, 6, 18), darkTrimMat);
          edge.rotation.y = Math.PI / 2;
          edge.scale.set(0.65, 1.02, 1.0);
          edge.position.x = sx - 0.012;
          group.add(edge);
        });
      } else if (isKoi) {
        // Royal Kohaku patches (organic red/white/gold spots along back)
        const goldPatchMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25 });
        const patches = [
          [0.18, 0.11, 0, 0.11, secMat],
          [-0.04, 0.12, 0.05, 0.12, secMat],
          [-0.20, 0.09, -0.04, 0.09, goldPatchMat],
          [0.06, 0.04, -0.10, 0.08, goldPatchMat]
        ];
        patches.forEach(([px, py, pz, pr, pm]) => {
          const patch = new THREE.Mesh(new THREE.SphereGeometry(pr, 10, 8), pm);
          patch.scale.set(1.25, 0.65, 0.85);
          patch.position.set(px, py, pz);
          group.add(patch);
        });
      } else if (isNeon) {
        // Electric glowing neon lateral band!
        const neonBand = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.055, 0.26), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
        neonBand.position.set(0.04, 0.04, 0);
        const redTailBand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.25), secMat);
        redTailBand.position.set(-0.18, -0.03, 0);
        group.add(neonBand, redTailBand);
      } else if (isTrout) {
        // Red rainbow lateral stripe & back speckles
        const rStripe = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.045, 0.27), secMat);
        rStripe.position.set(0.0, 0.01, 0);
        group.add(rStripe);
      } else if (isSturgeon) {
        // Prehistoric armored dorsal scutes
        for (let s = 0; s < 6; s++) {
          const scute = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.085, 4), secMat);
          scute.position.set(0.26 - s * 0.11, 0.165 - Math.abs(s - 2.5) * 0.012, 0);
          scute.rotation.z = 0.25;
          group.add(scute);
        }
      }

      // Sculpted Dorsal Fin (high flowing veil for Betta, arched sail for others)
      const dorsalPts = isBetta
        ? [[0.14, 0.14], [0.06, 0.42, -0.24, 0.38], [-0.30, 0.18, -0.22, 0.08]]
        : [[0.12, 0.16], [-0.04, 0.34, -0.22, 0.22], [-0.24, 0.10]];
      const dorsal = makeFinMesh(dorsalPts, finMat, 0.014);
      group.add(dorsal);

      // Sculpted Anal / Pelvic bottom fins
      const analPts = isBetta
        ? [[0.10, -0.14], [-0.06, -0.40, -0.28, -0.34], [-0.26, -0.10]]
        : [[-0.08, -0.14], [-0.18, -0.26, -0.28, -0.16], [-0.24, -0.09]];
      group.add(makeFinMesh(analPts, finMat, 0.012));

      // Swept Pectoral Fins (both sides)
      [-1, 1].forEach(side => {
        const pFin = makeFinMesh([[0, 0.02], [-0.08, 0.10, -0.22, 0.03], [-0.14, -0.08, 0, -0.04]], finMat, 0.01);
        pFin.position.set(0.14, -0.05, side * 0.125);
        pFin.rotation.y = side * -0.52;
        pFin.rotation.x = side * 0.30;
        group.add(pFin);
      });

      // Expressive glossy eyes
      addGlossyEyes(isSturgeon ? 0.36 : 0.26, 0.055, isClown ? 0.115 : 0.105, 0.044);

      // Sculpted Tail Fin
      const tailStyle = isBetta ? 'veil' : (isKoi ? 'fan' : (isSturgeon ? 'shark' : 'forked'));
      tailMesh = makeTailPivot(tailStyle, finMat);
      tailMesh.position.set(isSturgeon ? -0.46 : (isClown ? -0.34 : -0.40), 0, 0);
      group.add(tailMesh);
    }

    // Scale according to fish size category
    const scale = fishData?.shadowScale ? Math.min(1.85, Math.max(0.68, fishData.shadowScale * 0.92)) : 1.0;
    group.scale.setScalar(scale);

    return { group, tailMesh, scale, type };
  }

  buildDecorations() {
    // 1. Lush Forest Ring & Scenic Accents across the grand 50m paradise island!
    const treePositions = [
      // Outer scenic rim (radius 38m - 46m)
      { x: -41.0, z: -18.0, type: 'pine', color: 0x2d6a4f },
      { x: -43.5, z: -4.0,  type: 'puff', color: 0x95d5b2 },
      { x: -41.0, z: 11.0,  type: 'pine', color: 0x40916c },
      { x: -37.0, z: 25.5,  type: 'puff', color: 0xffccd5 },
      { x: -26.0, z: 36.0,  type: 'pine', color: 0x2d6a4f },
      { x: -13.5, z: 42.0,  type: 'puff', color: 0xb7e4c7 },
      { x: 10.5,  z: 42.5,  type: 'pine', color: 0x52b788 },
      { x: 23.0,  z: 38.0,  type: 'puff', color: 0xffb7b2 },
      { x: 37.5,  z: 19.0,  type: 'pine', color: 0x2d6a4f },
      { x: 42.5,  z: 9.0,   type: 'puff', color: 0xffccd5 },
      { x: 42.0,  z: -10.5, type: 'pine', color: 0x40916c },
      { x: 38.0,  z: -24.0, type: 'puff', color: 0xb7e4c7 },
      { x: 24.0,  z: -38.0, type: 'pine', color: 0x52b788 },
      { x: 15.5,  z: -42.5, type: 'puff', color: 0xffb7b2 },
      { x: -11.5, z: -42.0, type: 'pine', color: 0x2d6a4f },
      { x: -24.5, z: -37.0, type: 'puff', color: 0x74c69d },
      { x: -36.5, z: -28.0, type: 'pine', color: 0x40916c },
      // Mid-ring groves (radius 22m - 34m, clear of paths, lake, and landmarks!)
      { x: -32.5, z: 4.0,   type: 'puff', color: 0x74c69d },
      { x: -29.0, z: 26.5,  type: 'pine', color: 0x2d6a4f },
      { x: -15.5, z: 29.0,  type: 'puff', color: 0xffccd5 },
      { x: 8.5,   z: 29.5,  type: 'puff', color: 0x95d5b2 },
      { x: 28.0,  z: 14.0,  type: 'pine', color: 0x40916c },
      { x: 31.0,  z: -12.0, type: 'puff', color: 0x74c69d },
      { x: 16.5,  z: -28.5, type: 'pine', color: 0x2d6a4f },
      { x: -15.5, z: -29.5, type: 'puff', color: 0xffb7b2 },
      { x: -24.0, z: -13.0, type: 'pine', color: 0x52b788 },
      // Gentle inner meadow accents
      { x: -11.5, z: -8.5,  type: 'puff', color: 0xb7e4c7 },
      { x: -8.5,  z: -19.5, type: 'pine', color: 0x40916c },
      { x: 9.5,   z: -19.5, type: 'puff', color: 0xffccd5 },
      { x: 11.5,  z: 19.5,  type: 'pine', color: 0x52b788 },
      { x: -8.5,  z: 24.5,  type: 'puff', color: 0x95d5b2 },
      { x: 21.5,  z: -8.0,  type: 'puff', color: 0x74c69d },
      { x: 22.5,  z: 10.5,  type: 'pine', color: 0x2d6a4f },
      // Expanded 64m outer perimeter grove (radius 48m - 58m)
      { x: -53.0, z: -22.0, type: 'pine', color: 0x2d6a4f },
      { x: -55.0, z: 6.0,   type: 'puff', color: 0xffccd5 },
      { x: -49.0, z: 28.0,  type: 'pine', color: 0x40916c },
      { x: -30.0, z: 48.0,  type: 'puff', color: 0x95d5b2 },
      { x: 2.0,   z: 54.0,  type: 'pine', color: 0x52b788 },
      { x: 32.0,  z: 46.0,  type: 'puff', color: 0xffb7b2 },
      { x: 52.0,  z: 22.0,  type: 'pine', color: 0x2d6a4f },
      { x: 56.0,  z: -8.0,  type: 'puff', color: 0x74c69d },
      { x: 48.0,  z: -32.0, type: 'pine', color: 0x40916c },
      { x: 24.0,  z: -52.0, type: 'puff', color: 0xffccd5 },
      { x: -6.0,  z: -55.0, type: 'pine', color: 0x2d6a4f },
      { x: -34.0, z: -47.0, type: 'puff', color: 0xb7e4c7 }
    ];

    treePositions.forEach((pos) => {
      const tree = this.createTree(pos.type, pos.color);
      tree.position.set(pos.x, 0, pos.z);
      const scale = 0.95 + Math.random() * 0.55;
      tree.scale.set(scale, scale, scale);
      this.islandGroup.add(tree);
      this.trees.push(tree);
      this.addIslandCircleCollider(pos.x, pos.z, 0.42);
    });

    // 2. Spring Trampoline Mushroom Grove (Clear open NE meadow past Picnic Grove, zero tree/gate overlap!)
    this.buildBouncyMushroom(34.5, -21.0, 0xff4d6d, 16.5, 1.35, 1.05);
    this.buildBouncyMushroom(39.0, -18.0, 0x48cae4, 18.5, 1.25, 0.95);
    this.buildBouncyMushroom(42.5, -13.5, 0xa855f7, 20.0, 1.45, 1.15);

    // 3. Patches of cute wildflowers
    this.buildFlowers();
  }

  // =========================================================================
  // NEW EXPANDED ECO ISLAND LANDMARKS: WINDMILL, BLOSSOM GAZEBO & FLOATING ISLETS
  // =========================================================================
  buildIslandExpandedScenery() {
    // 1. Cozy Timber Windmill Village at North Meadow (0, -34)
    const wm = new THREE.Group();
    wm.position.set(0, 0, -34.0);
    this.islandGroup.add(wm);

    const stoneMat = new THREE.MeshToonMaterial({ color: 0xd6cfc2 });
    const plasterMat = new THREE.MeshToonMaterial({ color: 0xfefae0 });
    const roofMat = new THREE.MeshToonMaterial({ color: 0xc85a32 });
    const woodMat = new THREE.MeshToonMaterial({ color: 0x6f4e37 });
    const sailMat = new THREE.MeshToonMaterial({ color: 0xfff8e7, side: THREE.DoubleSide });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 1.6, 10), stoneMat);
    base.position.y = 0.8;
    base.castShadow = true;
    wm.add(base);

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.05, 5.2, 10), plasterMat);
    tower.position.y = 4.2;
    tower.castShadow = true;
    wm.add(tower);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.4, 10), roofMat);
    roof.position.y = 7.9;
    roof.castShadow = true;
    wm.add(roof);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.5, 0.2), woodMat);
    door.position.set(0, 0.85, 2.28);
    wm.add(door);

    // Animated Windmill Sail Rotor facing South (toward campfire)
    const rotor = new THREE.Group();
    rotor.position.set(0, 6.2, 1.78);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.55, 8), woodMat);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);

    for (let i = 0; i < 4; i++) {
      const armGroup = new THREE.Group();
      armGroup.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.8, 0.10), woodMat);
      spar.position.y = 1.9;
      armGroup.add(spar);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.8, 0.04), sailMat);
      cloth.position.set(0.45, 2.25, 0.04);
      armGroup.add(cloth);
      rotor.add(armGroup);
    }
    wm.add(rotor);
    this.windmillRotor = rotor;

    // 2. Scenic South Sunset Blossom Gazebo at (-1.0, 34.0)
    const gz = new THREE.Group();
    gz.position.set(-1.0, 0, 34.0);
    this.islandGroup.add(gz);

    const floor = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 0.28, 8), stoneMat);
    floor.position.y = 0.14;
    floor.receiveShadow = true;
    gz.add(floor);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.1, 8), woodMat);
      const cx = Math.cos(a) * 2.7;
      const cz = Math.sin(a) * 2.7;
      col.position.set(cx, 1.78, cz);
      col.castShadow = true;
      gz.add(col);
      this.addIslandCircleCollider(-1.0 + cx, 34.0 + cz, 0.18);
    }
    const gzRoof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 1.7, 6), new THREE.MeshToonMaterial({ color: 0xe76f51 }));
    gzRoof.position.y = 4.1;
    gzRoof.castShadow = true;
    gz.add(gzRoof);

    const gzLamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
    gzLamp.position.y = 3.0;
    gz.add(gzLamp);
    const gzLight = new THREE.PointLight(0xffdd66, 1.25, 10);
    gzLight.position.set(0, 2.95, 0);
    gz.add(gzLight);

    const gzBench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 0.55), woodMat);
    gzBench.position.set(0, 0.40, -0.6);
    gz.add(gzBench);

    const gzSpot = {
      id: 'gazebo-sit',
      x: -1.0,
      y: 0.52,
      floorY: 0.28,
      z: 33.4,
      lookX: -1.0,
      lookZ: 42.0,
      standStepDist: 0.72,
      isChair: true,
      sitStyle: 'bench',
      label: 'Đình Hóng Gió Hoa Anh Đào 🌸'
    };
    this.sitSpots.push(gzSpot);
    this.addIslandBoxCollider(-1.0, 33.4, 1.08, 0.30, 0, 'gazebo-sit');
    gzBench.userData = { spot: gzSpot, isSitSpot: true };
    this.islandSitMeshes.push(gzBench);

    // 3. Cozy Alpine Cottage Cabin & Sunflower Meadow near North Windmill (8.5, -33.5)
    const cottage = new THREE.Group();
    cottage.position.set(8.5, 0, -33.5);
    cottage.rotation.y = -0.35;
    this.islandGroup.add(cottage);

    const cotBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 3.8), stoneMat);
    cotBase.position.y = 0.175;
    cotBase.receiveShadow = true;
    cottage.add(cotBase);

    const cotWall = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.5, 3.4), plasterMat);
    cotWall.position.y = 1.6;
    cotWall.castShadow = true;
    cotWall.receiveShadow = true;
    cottage.add(cotWall);

    // Pitched warm terracotta cottage roof
    const cotRoof = new THREE.Mesh(new THREE.ConeGeometry(3.45, 2.1, 4), roofMat);
    cotRoof.rotation.y = Math.PI / 4;
    cotRoof.position.y = 3.85;
    cotRoof.castShadow = true;
    cottage.add(cotRoof);

    // Stone chimney
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.0, 0.65), stoneMat);
    chimney.position.set(1.25, 4.1, -0.5);
    chimney.castShadow = true;
    cottage.add(chimney);

    // Wooden door & warm glowing windows
    const cotDoor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.16), woodMat);
    cotDoor.position.set(0, 1.15, 1.72);
    cottage.add(cotDoor);

    const winGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe89e });
    [-1.25, 1.25].forEach(wx => {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.14), woodMat);
      winFrame.position.set(wx, 1.75, 1.70);
      cottage.add(winFrame);
      const winPane = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.58), winGlowMat);
      winPane.position.set(wx, 1.75, 1.78);
      cottage.add(winPane);
    });
    const cotPorchLight = new THREE.PointLight(0xffcc66, 1.35, 10);
    cotPorchLight.position.set(0, 2.3, 2.4);
    cottage.add(cotPorchLight);

    // Sunflower Meadow Patch beside the Windmill (-7.5, -33.0)
    const sfStemMat = new THREE.MeshToonMaterial({ color: 0x386641 });
    const sfPetalMat = new THREE.MeshToonMaterial({ color: 0xffd166 });
    const sfCenterMat = new THREE.MeshToonMaterial({ color: 0x5c3a21 });
    for (let s = 0; s < 16; s++) {
      const sx = -7.5 + ((s % 4) - 1.5) * 1.15 + (Math.random() - 0.5) * 0.35;
      const sz = -33.0 + (Math.floor(s / 4) - 1.5) * 1.15 + (Math.random() - 0.5) * 0.35;
      const h = 0.75 + Math.random() * 0.4;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, h, 5), sfStemMat);
      stem.position.set(sx, h / 2, sz);
      this.islandGroup.add(stem);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 8), sfPetalMat);
      head.rotation.x = Math.PI / 2 - 0.35;
      head.position.set(sx, h, sz + 0.06);
      this.islandGroup.add(head);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), sfCenterMat);
      core.position.set(sx, h, sz + 0.09);
      this.islandGroup.add(core);
    }

    // 4. Tall Red-and-White Coastal Lighthouse with Rotating Golden Beacon at (-35.0, -10.0)
    const lh = new THREE.Group();
    lh.position.set(-35.0, 0, -10.0);
    this.islandGroup.add(lh);

    const lhStoneBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 1.4, 10), stoneMat);
    lhStoneBase.position.y = 0.7;
    lhStoneBase.castShadow = true;
    lhStoneBase.receiveShadow = true;
    lh.add(lhStoneBase);

    const lhRedMat = new THREE.MeshToonMaterial({ color: 0xe63946 });
    const lhWhiteMat = new THREE.MeshToonMaterial({ color: 0xf8fafc });
    for (let b = 0; b < 5; b++) {
      const rBot = 2.05 - b * 0.20;
      const rTop = 1.85 - b * 0.20;
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, 2.0, 14),
        b % 2 === 0 ? lhWhiteMat : lhRedMat
      );
      band.position.y = 2.4 + b * 2.0;
      band.castShadow = true;
      lh.add(band);
    }

    const lhGallery = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.45, 0.32, 14), new THREE.MeshToonMaterial({ color: 0x334155 }));
    lhGallery.position.y = 11.55;
    lh.add(lhGallery);

    const lhGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 1.5, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.78 })
    );
    lhGlass.position.y = 12.45;
    lh.add(lhGlass);

    const lhDome = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.4, 12), lhRedMat);
    lhDome.position.y = 13.85;
    lhDome.castShadow = true;
    lh.add(lhDome);

    // Rotating Lighthouse Golden Volumetric Beam
    const beaconGroup = new THREE.Group();
    beaconGroup.position.y = 12.45;
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    [-1, 1].forEach(dir => {
      const beamCone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 15.0, 12, 1, true), beamMat);
      beamCone.rotation.z = dir * Math.PI / 2;
      beamCone.position.x = dir * 7.8;
      beaconGroup.add(beamCone);
    });
    const beaconLight = new THREE.PointLight(0xffe066, 2.2, 22);
    beaconGroup.add(beaconLight);
    lh.add(beaconGroup);
    this.lighthouseBeacon = beaconGroup;

    // 5. Marble Botanical Fountain Plaza at (18.0, 22.0)
    const fp = new THREE.Group();
    fp.position.set(18.0, 0, 22.0);
    this.islandGroup.add(fp);

    const marbleMat = new THREE.MeshToonMaterial({ color: 0xf1f5f9 });
    const fpTile = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.4, 0.14, 16), new THREE.MeshToonMaterial({ color: 0xe2e8f0 }));
    fpTile.position.y = 0.07;
    fpTile.receiveShadow = true;
    fp.add(fpTile);

    const fpRim = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.26, 10, 24), marbleMat);
    fpRim.rotation.x = Math.PI / 2;
    fpRim.position.y = 0.42;
    fpRim.castShadow = true;
    fp.add(fpRim);

    const fpPool = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 20),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    );
    fpPool.rotation.x = -Math.PI / 2;
    fpPool.position.y = 0.36;
    fp.add(fpPool);

    const fpPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 2.0, 12), marbleMat);
    fpPillar.position.y = 1.2;
    fpPillar.castShadow = true;
    fp.add(fpPillar);

    const fpBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 0.55, 0.42, 14), marbleMat);
    fpBowl.position.y = 2.05;
    fpBowl.castShadow = true;
    fp.add(fpBowl);

    const fpFinial = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.65, roughness: 0.25 }));
    fpFinial.position.y = 2.58;
    fp.add(fpFinial);

    // Animated sparkling fountain jets
    this.fountainJets = [];
    const jetMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.75 });
    for (let j = 0; j < 8; j++) {
      const ja = (j / 8) * Math.PI * 2;
      const jet = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 7), jetMat);
      jet.position.set(Math.cos(ja) * 1.15, 1.4, Math.sin(ja) * 1.15);
      fp.add(jet);
      this.fountainJets.push({ mesh: jet, angle: ja, phase: (j / 8) * Math.PI * 2 });
    }

    // 2 Garden Benches flanking the Fountain Plaza
    [-4.1, 4.1].forEach((bx, bIdx) => {
      const fBench = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.26, 2.0), woodMat);
      fBench.position.set(bx, 0.36, 0);
      fBench.castShadow = true;
      fp.add(fBench);
      const spotId = `fountain-bench-${bIdx + 1}`;
      const fSpot = {
        id: spotId,
        x: 18.0 + bx,
        y: 0.50,
        floorY: 0.14,
        z: 22.0,
        lookX: 18.0,
        lookZ: 22.0,
        standStepDist: -0.60,
        isChair: true,
        sitStyle: 'bench',
        label: 'Ghế Quảng Trường Đài Phun Nước ⛲'
      };
      this.sitSpots.push(fSpot);
      this.addIslandBoxCollider(18.0 + bx, 22.0, 0.35, 1.02, 0, spotId);
      fBench.userData = { spot: fSpot, isSitSpot: true };
      this.islandSitMeshes.push(fBench);
    });

    // 6. Vermilion Sakura Torii Gate Avenue leading toward the Northeast Picnic Grove
    const toriiRedMat = new THREE.MeshToonMaterial({ color: 0xd62828 });
    const toriiCapMat = new THREE.MeshToonMaterial({ color: 0x1e293b });
    [
      { x: 14.2, z: -13.1 },
      { x: 18.5, z: -17.0 },
      { x: 22.2, z: -20.4 }
    ].forEach(tp => {
      const tg = new THREE.Group();
      tg.position.set(tp.x, 0, tp.z);
      const tRot = Math.PI * 0.75; // perpendicular to NE diagonal path
      tg.rotation.y = tRot;
      [-1.35, 1.35].forEach(px => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 3.8, 8), toriiRedMat);
        post.position.set(px, 1.9, 0);
        post.castShadow = true;
        tg.add(post);
        this.addIslandCircleCollider(tp.x + px * Math.cos(tRot), tp.z - px * Math.sin(tRot), 0.24);
      });
      const lowerBar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 0.22), toriiRedMat);
      lowerBar.position.set(0, 3.15, 0);
      tg.add(lowerBar);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.26, 0.34), toriiCapMat);
      topBar.position.set(0, 3.82, 0);
      topBar.castShadow = true;
      tg.add(topBar);
      this.islandGroup.add(tg);
    });

    // 7. Ten Dreamy Floating Satellite Mini-Islets Around the 64m Island Horizon (80m - 92m)
    const satRockMat = new THREE.MeshToonMaterial({ color: 0x9c6644 });
    const satGrassMat = new THREE.MeshToonMaterial({ color: 0x7bc038 });
    const satSpecs = [
      { angle: 0.25, dist: 81, y: 3.0,  r: 5.4, blossom: true },
      { angle: 0.90, dist: 87, y: -1.5, r: 6.0, blossom: false },
      { angle: 1.55, dist: 82, y: 4.5,  r: 5.0, blossom: true },
      { angle: 2.20, dist: 90, y: 1.5,  r: 6.4, blossom: false },
      { angle: 2.85, dist: 84, y: 3.8,  r: 5.2, blossom: true },
      { angle: 3.45, dist: 88, y: -0.8, r: 5.8, blossom: false },
      { angle: 4.10, dist: 81, y: 4.2,  r: 4.9, blossom: true },
      { angle: 4.75, dist: 91, y: 1.0,  r: 6.0, blossom: false },
      { angle: 5.35, dist: 85, y: 3.2,  r: 5.3, blossom: true },
      { angle: 5.95, dist: 80, y: -1.2, r: 5.5, blossom: false }
    ];
    satSpecs.forEach((s) => {
      const ig = new THREE.Group();
      ig.position.set(Math.cos(s.angle) * s.dist, s.y, Math.sin(s.angle) * s.dist);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(s.r, s.r * 1.7, 7), satRockMat);
      cone.rotation.x = Math.PI;
      cone.position.y = -s.r * 0.85;
      ig.add(cone);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(s.r * 1.04, s.r * 0.95, 0.75, 8), satGrassMat);
      top.position.y = 0.2;
      ig.add(top);
      const tr = this.createTree(s.blossom ? 'puff' : 'pine', s.blossom ? 0xffb7b2 : 0x40916c);
      tr.position.set(0, 0.5, 0);
      tr.scale.setScalar(1.2);
      ig.add(tr);
      this.islandGroup.add(ig);
    });
  }

  createTree(type, colorHex) {
    const group = new THREE.Group();
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.32, 1.6, 8);
    const trunkMat = new THREE.MeshToonMaterial({ color: 0x6f4e37 });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.8;
    trunk.castShadow = true;
    group.add(trunk);

    const foliageMat = new THREE.MeshToonMaterial({ color: colorHex });
    if (this.islandTreesFoliage) {
      this.islandTreesFoliage.push({
        mat: foliageMat,
        springColor: new THREE.Color(colorHex),
        type: type,
        idx: this.islandTreesFoliage.length
      });
    }

    if (type === 'puff') {
      const f1 = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10), foliageMat);
      f1.position.y = 2.2;
      f1.castShadow = true;
      group.add(f1);

      const f2 = new THREE.Mesh(new THREE.SphereGeometry(1.0, 10, 8), foliageMat);
      f2.position.set(0.35, 2.9, 0.2);
      f2.castShadow = true;
      group.add(f2);
    } else {
      for (let j = 0; j < 3; j++) {
        const coneGeo = new THREE.ConeGeometry(1.5 - j * 0.35, 1.4, 8);
        const cone = new THREE.Mesh(coneGeo, foliageMat);
        cone.position.y = 1.8 + j * 0.9;
        cone.castShadow = true;
        group.add(cone);
      }
    }

    return group;
  }

  buildBouncyMushroom(x, z, capColor = 0xff4d6d, bouncePower = 16.5, capRadius = 1.3, height = 1.05) {
    const mushGroup = new THREE.Group();
    mushGroup.position.set(x, 0, z);
    this.islandGroup.add(mushGroup);

    // Subtle soft moss cushion pad beneath mushroom
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(capRadius * 1.15, capRadius * 1.25, 0.08, 16),
      new THREE.MeshToonMaterial({ color: 0x52b788 })
    );
    pad.position.y = 0.04;
    pad.receiveShadow = true;
    mushGroup.add(pad);

    // Stem
    const stemGeo = new THREE.CylinderGeometry(0.38, 0.52, height * 0.85, 12);
    const stemMat = new THREE.MeshToonMaterial({ color: 0xfefae0 });
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = (height * 0.85) / 2;
    stem.castShadow = true;
    mushGroup.add(stem);

    // Spring Giant Cap (The trampoline)
    const capGeo = new THREE.SphereGeometry(capRadius, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const capMat = new THREE.MeshToonMaterial({ color: capColor });
    const capMesh = new THREE.Mesh(capGeo, capMat);
    capMesh.position.y = height * 0.85;
    capMesh.castShadow = true;
    mushGroup.add(capMesh);

    // White polka dots
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let d = 0; d < 7; d++) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), dotMat);
      const a = (d / 7) * Math.PI * 2;
      dot.position.set(Math.cos(a) * (capRadius * 0.65), 0.35, Math.sin(a) * (capRadius * 0.65));
      capMesh.add(dot);
    }

    const centerDot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), dotMat);
    centerDot.position.set(0, capRadius * 0.55, 0);
    capMesh.add(centerDot);

    // Register Bouncer interaction
    this.bouncers.push({
      x: x,
      z: z,
      radius: capRadius * 0.75,
      height: height,
      bouncePower: bouncePower,
      capMesh: capMesh,
      squashTimer: 0
    });
  }

  squashMushroom(bouncer) {
    const b = bouncer || this.bouncers[0];
    if (b && b.capMesh) {
      b.capMesh.scale.set(1.3, 0.45, 1.3);
      b.squashTimer = 0.35;
    }
  }

  buildFlowers() {
    const flowerColors = [0xffd166, 0xff70a6, 0x06d6a0, 0x118ab2, 0xff9770, 0xc77dff];
    const flowerGeo = new THREE.DodecahedronGeometry(0.14, 0);
    const pc = this.pondCenter || { x: -19.5, z: 14.5, radius: 8.4 };

    for (let i = 0; i < 320; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 3.8 + Math.random() * 54.5;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      // Clear of expanded 8.4m lake, campfire, portal, fountain, picnic, lookout, glamping, lighthouse, windmill, cottage
      if (Math.hypot(x - pc.x, z - pc.z) < pc.radius + 1.8) continue;
      if (Math.hypot(x, z) < 3.4) continue;
      if (Math.hypot(x - 34.0, z) < 6.0) continue;
      if (Math.hypot(x - 26.0, z - (-24.0)) < 3.2) continue;
      if (Math.hypot(x - 30.0, z - 26.0) < 3.5) continue;
      if (Math.hypot(x - (-28.0), z - (-22.0)) < 4.0) continue;
      if (Math.hypot(x - 18.0, z - 22.0) < 6.2) continue;
      if (Math.hypot(x - (-35.0), z - (-10.0)) < 4.8) continue;
      if (Math.hypot(x, z - (-34.0)) < 4.0) continue;
      if (Math.hypot(x - 8.5, z - (-33.5)) < 4.2) continue;
      if (Math.hypot(x - (-1.0), z - 34.0) < 4.4) continue;

      const col = flowerColors[Math.floor(Math.random() * flowerColors.length)];
      const fMat = new THREE.MeshToonMaterial({ color: col });
      const flower = new THREE.Mesh(flowerGeo, fMat);
      flower.position.set(x, 0.08, z);
      this.islandGroup.add(flower);
      if (this.islandFlowers) this.islandFlowers.push(flower);
    }
  }

  buildClouds() {
    const cloudMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      roughness: 0.2
    });
    this.islandCloudMat = cloudMat;

    // Dreamy clouds drifting outside the 50m radius paradise island
    for (let i = 0; i < 14; i++) {
      const cloudGroup = new THREE.Group();
      const numPuffs = 4 + Math.floor(Math.random() * 5);

      for (let p = 0; p < numPuffs; p++) {
        const puffGeo = new THREE.SphereGeometry(2.0 + Math.random() * 1.6, 10, 8);
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set((p - numPuffs / 2) * 2.1, Math.random() * 0.8, (Math.random() - 0.5) * 1.6);
        cloudGroup.add(puff);
      }

      const angle = (i / 14) * Math.PI * 2;
      const dist = 78 + Math.random() * 24;
      cloudGroup.position.set(
        Math.cos(angle) * dist,
        3.5 + Math.random() * 9.5,
        Math.sin(angle) * dist
      );

      this.clouds.push({
        group: cloudGroup,
        speed: 0.002 + Math.random() * 0.003,
        dist: dist,
        angle: angle
      });

      this.islandGroup.add(cloudGroup);
    }
  }

  buildClickMarker() {
    const ringGeo = new THREE.RingGeometry(0.18, 0.36, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffe66d,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0
    });
    this.clickMarker = new THREE.Mesh(ringGeo, ringMat);
    this.clickMarker.rotation.x = -Math.PI / 2;
    this.clickMarker.position.y = 0.04;
    this.clickMarker.visible = false;
    this.scene.add(this.clickMarker);

    this.markerTimer = 0;
  }

  showClickTarget(x, z, y = 0) {
    this.clickMarker.position.set(x, y + 0.04, z);
    this.clickMarker.scale.set(0.4, 0.4, 0.4);
    this.clickMarker.material.opacity = 0.9;
    this.clickMarker.visible = true;
    this.markerTimer = 0.8;
  }

  // ==========================================
  // GRAND COZY LIBRARY 3D (THƯ VIỆN 3D MỞ RỘNG 32m x 24m)
  // ==========================================
  buildStudyRoom() {
    this.studyRoomGroup = new THREE.Group();
    this.studyRoomGroup.visible = false;
    this.scene.add(this.studyRoomGroup);
    this.studyChairs = [];
    this.studyBookshelves = [];
    this.studyCorkboardMeshes = [];
    this.studyLeaderboardMeshes = [];
    this.studyLaptops = [];
    this.studyLamps = [];
    this.libraryMood = 'sunset';
    this.libraryRainDrops = [];
    this.librarySnowFlakes = [];
    this.librarySteamPuffs = [];
    this.librarySunbeams = [];

    // 1. Grand Warm Oak Parquet Library Floor (32m x 24m)
    const floorGeo = new THREE.BoxGeometry(32, 0.2, 24);
    const floorMat = new THREE.MeshToonMaterial({ color: 0x6f4a2e, roughness: 0.85 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, -0.1, 0);
    floor.receiveShadow = true;
    this.studyRoomGroup.add(floor);
    this.studyFloor = floor;
    this.studyFloorMesh = floor;

    // Ornate Grand Persian Reading Hall Rug under the Central Study Pods
    const rugOuter = new THREE.Mesh(
      new THREE.PlaneGeometry(16.8, 7.6),
      new THREE.MeshToonMaterial({ color: 0x8c2d2d })
    );
    rugOuter.rotation.x = -Math.PI / 2;
    rugOuter.position.set(0, 0.015, -1.0);
    rugOuter.receiveShadow = true;
    this.studyRoomGroup.add(rugOuter);

    const rugInner = new THREE.Mesh(
      new THREE.PlaneGeometry(15.6, 6.4),
      new THREE.MeshToonMaterial({ color: 0xc2934e })
    );
    rugInner.rotation.x = -Math.PI / 2;
    rugInner.position.set(0, 0.018, -1.0);
    this.studyRoomGroup.add(rugInner);

    const rugCore = new THREE.Mesh(
      new THREE.PlaneGeometry(14.8, 5.6),
      new THREE.MeshToonMaterial({ color: 0x6b2128 })
    );
    rugCore.rotation.x = -Math.PI / 2;
    rugCore.position.set(0, 0.021, -1.0);
    this.studyRoomGroup.add(rugCore);

    // Warm Library Ambient & Hanging Brass Chandelier Lights
    this.libraryAmbientLight = new THREE.AmbientLight(0xfff1dc, 0.90);
    this.studyRoomGroup.add(this.libraryAmbientLight);

    this.libraryChandelierLights = [];
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.78, roughness: 0.25 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
    [
      { x: -5.2, z: -1.0 },
      { x:  5.2, z: -1.0 },
      { x:  0.0, z:  6.4 }
    ].forEach((ch) => {
      const cg = new THREE.Group();
      cg.position.set(ch.x, 7.2, ch.z);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), brassMat);
      chain.position.y = 0.75;
      cg.add(chain);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.055, 8, 22), brassMat);
      ring.rotation.x = Math.PI / 2;
      cg.add(ring);
      for (let b = 0; b < 6; b++) {
        const a = (b / 6) * Math.PI * 2;
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bulbMat);
        globe.position.set(Math.cos(a) * 0.85, 0.14, Math.sin(a) * 0.85);
        cg.add(globe);
      }
      const pLight = new THREE.PointLight(0xffe4b5, 1.55, 28);
      pLight.position.y = -0.3;
      cg.add(pLight);
      this.libraryChandelierLights.push(pLight);
      this.studyRoomGroup.add(cg);
    });

    // 2. Classic Grand Library Walls, Timber Pilasters & Ceiling Beams (32m x 24m, H=8.6m)
    this.studyCamOccluders = [];
    const wallMat = new THREE.MeshToonMaterial({ color: 0xefe5d6, roughness: 0.9 });
    const wainscotMat = new THREE.MeshToonMaterial({ color: 0x4b2e1e, roughness: 0.8 });
    const beamMat = new THREE.MeshToonMaterial({ color: 0x3a2315, roughness: 0.85 });

    // North Focal Wall (z = -12)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(32, 8.6, 0.4), wallMat);
    backWall.position.set(0, 4.3, -12);
    this.studyRoomGroup.add(backWall);
    this.studyCamOccluders.push(backWall);

    const backWainscot = new THREE.Mesh(new THREE.BoxGeometry(32, 1.6, 0.46), wainscotMat);
    backWainscot.position.set(0, 0.8, -11.98);
    this.studyRoomGroup.add(backWainscot);
    this.studyCamOccluders.push(backWainscot);

    // West Library Wall (x = -16, behind Mezzanine Loft)
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8.6, 24), wallMat);
    leftWall.position.set(-16, 4.3, 0);
    this.studyRoomGroup.add(leftWall);
    this.studyCamOccluders.push(leftWall);

    const leftWainscot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.6, 24), wainscotMat);
    leftWainscot.position.set(-15.98, 0.8, 0);
    this.studyRoomGroup.add(leftWainscot);
    this.studyCamOccluders.push(leftWainscot);

    // East Wall (x = +16) — Solid corner pillars flanking the 3 GIANT ARCHED WINDOWS (z = -6.4 .. +6.4)!
    [-9.2, 9.2].forEach((ez) => {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8.6, 5.6), wallMat);
      seg.position.set(16, 4.3, ez);
      this.studyRoomGroup.add(seg);
      this.studyCamOccluders.push(seg);
      const segW = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.6, 5.6), wainscotMat);
      segW.position.set(15.98, 0.8, ez);
      this.studyRoomGroup.add(segW);
      this.studyCamOccluders.push(segW);
    });
    // Low window sill wainscot + top cornice beam across the window span (z = -6.4 .. +6.4)
    const winSillWall = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.25, 13.0), wainscotMat);
    winSillWall.position.set(16, 0.625, 0);
    this.studyRoomGroup.add(winSillWall);
    this.studyCamOccluders.push(winSillWall);
    const winTopHeader = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.3, 13.0), wallMat);
    winTopHeader.position.set(16, 7.95, 0);
    this.studyRoomGroup.add(winTopHeader);
    this.studyCamOccluders.push(winTopHeader);

    // Grand Architectural Mahogany Pilasters & Vaulted Timber Ceiling Beams
    [-12, -4, 4, 12].forEach((bx) => {
      const pilN = new THREE.Mesh(new THREE.BoxGeometry(0.48, 8.6, 0.48), beamMat);
      pilN.position.set(bx, 4.3, -11.78);
      this.studyRoomGroup.add(pilN);
    });
    [-8, -2, 4, 10].forEach((bz) => {
      const roofBeam = new THREE.Mesh(new THREE.BoxGeometry(32.2, 0.36, 0.42), beamMat);
      roofBeam.position.set(0, 8.42, bz);
      this.studyRoomGroup.add(roofBeam);
      this.studyCamOccluders.push(roofBeam);
    });

    // 3. Ultra-Wide Smart TV & Interactive Cinema Screen on Grand North Wall (z = -11.75)
    const boardGroup = new THREE.Group();
    boardGroup.position.set(0, 3.4, -11.75);

    // Modern Metallic Titanium TV Bezel
    const tvBezelMat = new THREE.MeshToonMaterial({ color: 0x11161d, roughness: 0.3 });
    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.0, 0.22), tvBezelMat);
    boardGroup.add(boardFrame);

    // Matte Black OLED TV Cavity Backing (Prevents any glowing color bleed behind video)
    const tvBackMat = new THREE.MeshBasicMaterial({ color: 0x050508 });
    const tvBack = new THREE.Mesh(new THREE.PlaneGeometry(6.44, 3.64), tvBackMat);
    tvBack.position.z = 0.11;
    boardGroup.add(tvBack);

    // Slim Cyan Neon Trim Outline (4 slim border rods framing the screen, NOT a solid block)
    const trimMat = new THREE.MeshBasicMaterial({ color: 0x00f2fe });
    const neonTop = new THREE.Mesh(new THREE.BoxGeometry(6.46, 0.035, 0.035), trimMat);
    neonTop.position.set(0, 1.815, 0.12);
    boardGroup.add(neonTop);
    const neonBottom = new THREE.Mesh(new THREE.BoxGeometry(6.46, 0.035, 0.035), trimMat);
    neonBottom.position.set(0, -1.815, 0.12);
    boardGroup.add(neonBottom);
    const neonLeft = new THREE.Mesh(new THREE.BoxGeometry(0.035, 3.66, 0.035), trimMat);
    neonLeft.position.set(-3.215, 0, 0.12);
    boardGroup.add(neonLeft);
    const neonRight = new THREE.Mesh(new THREE.BoxGeometry(0.035, 3.66, 0.035), trimMat);
    neonRight.position.set(3.215, 0, 0.12);
    boardGroup.add(neonRight);

    // Ambient LED Backlight behind TV
    const tvBacklight = new THREE.PointLight(0x00f2fe, 1.6, 9.0);
    tvBacklight.position.set(0, 0, 0.5);
    boardGroup.add(tvBacklight);
    this.studyTVLight = tvBacklight;

    // High-res Dynamic Smart TV Canvas Texture (16:9 standard 1024x576)
    const tvCanvas = document.createElement('canvas');
    tvCanvas.width = 1024;
    tvCanvas.height = 576;
    this.studyTVCanvas = tvCanvas;

    const tvTex = new THREE.CanvasTexture(tvCanvas);
    tvTex.minFilter = THREE.LinearFilter;
    tvTex.magFilter = THREE.LinearFilter;
    this.studyTVTexture = tvTex;

    const tvScreenMat = new THREE.MeshBasicMaterial({ map: tvTex, side: THREE.FrontSide });
    const boardSurface = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.6), tvScreenMat);
    boardSurface.position.z = 0.12;
    boardGroup.add(boardSurface);

    this.studyTVGroup = boardGroup;
    this.studyTVScreenMesh = boardSurface;
    boardSurface.userData = { type: 'tv', label: '📺 Mở Điều Khiển Smart TV [T]' };

    this.studyRoomGroup.add(boardGroup);

    // Initial Live TV State
    this.tvChannel = 'lofi';
    this.tvTitle = 'Lofi Girl 24/7 - Beats to relax/study to';
    this.tvSender = 'Hệ thống';
    this.tvTime = 0;
    this.updateStudyTV(0.016);

    // Wall Clock above Smart TV
    const clockGroup = new THREE.Group();
    clockGroup.position.set(0, 6.0, -11.72);
    const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 24), new THREE.MeshBasicMaterial({ color: 0xfff8eb }));
    clockFace.rotation.x = Math.PI / 2;
    clockGroup.add(clockFace);
    const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 8, 24), brassMat);
    clockGroup.add(clockRim);
    this.studyRoomGroup.add(clockGroup);

    // 4. Stately Tall Open Bookshelves (Repositioned cleanly around the expanded 32m x 24m Grand Library!)
    const shelfWoodMat = new THREE.MeshToonMaterial({ color: 0x3d2314, roughness: 0.7 });
    const bookColors = [
      0x8b0000, 0x1b4965, 0x2d6a4f, 0xb08968, 0x5e503f, 0x4a4e69,
      0x780000, 0x003049, 0xd4a373, 0x386641, 0x6a040f, 0x2b2d42
    ];

    const shelfConfigs = [
      {
        shelfId: 'flashcard',
        type: 'bookshelf_flashcard',
        category: 'flashcard',
        x: -15.2, z: -7.2, rot: 0,
        subject: '📚 Tủ Thẻ Từ Vựng Thông Minh (AI Flashcards)',
        label: '📚 Tủ Thẻ Từ Vựng Thông Minh (AI Flashcards)'
      },
      {
        shelfId: 'poetry_love',
        type: 'bookshelf_poetry',
        category: 'love',
        x: -15.2, z: -1.8, rot: 0,
        subject: '🌸 Thơ Tình & Nhạc Điệu',
        label: '🌸 Kệ Thơ Tình & Nhạc Điệu (Xuân Quỳnh, Hàn Mặc Tử...)'
      },
      {
        shelfId: 'poetry_prose',
        type: 'bookshelf_poetry',
        category: 'prose',
        x: 15.2, z: -8.6, rot: Math.PI,
        subject: '☕ Tản Văn & Lối Sống Lofi',
        label: '☕ Kệ Tản Văn & Lối Sống Lofi (Thạch Lam, Trịnh Công Sơn...)'
      },
      {
        shelfId: 'poetry_philosophy',
        type: 'bookshelf_poetry',
        category: 'philosophy',
        x: 15.2, z: 8.6, rot: Math.PI,
        subject: '✨ Triết Lý Sống & Hoàng Tử Bé',
        label: '✨ Kệ Triết Lý Sống & Danh Ngôn (Hoàng Tử Bé, Cây Cam Ngọt...)'
      }
    ];
    this.studyShelfConfigs = shelfConfigs;

    shelfConfigs.forEach(cfg => {
      const shelfGroup = new THREE.Group();
      shelfGroup.position.set(cfg.x, 0, cfg.z);
      shelfGroup.rotation.y = cfg.rot;
      const underLoft = (cfg.x < 0);
      const totalH = underLoft ? 3.24 : 4.8;

      // 4.1 Back Wall Panel (thin 0.04m board resting flush against room wall; kept under 3.34m below loft!)
      const backGeo = new THREE.BoxGeometry(0.04, totalH, 2.6);
      const backPanel = new THREE.Mesh(backGeo, shelfWoodMat);
      backPanel.position.set(-0.31, totalH / 2, 0);
      backPanel.castShadow = true;
      shelfGroup.add(backPanel);

      // 4.2 Top and Bottom Stately Plinths
      const topPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 2.7), shelfWoodMat);
      topPlinth.position.set(0, totalH - 0.06, 0);
      shelfGroup.add(topPlinth);

      const botPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 2.7), shelfWoodMat);
      botPlinth.position.set(0, 0.08, 0);
      shelfGroup.add(botPlinth);

      // 4.3 Left and Right Upright Columns
      const colH = totalH - 0.20;
      const leftCol = new THREE.Mesh(new THREE.BoxGeometry(0.64, colH, 0.06), shelfWoodMat);
      leftCol.position.set(0, 0.10 + colH / 2, -1.27);
      shelfGroup.add(leftCol);

      const rightCol = new THREE.Mesh(new THREE.BoxGeometry(0.64, colH, 0.06), shelfWoodMat);
      rightCol.position.set(0, 0.10 + colH / 2, 1.27);
      shelfGroup.add(rightCol);

      // 4.4 Horizontal Shelves
      const shelfHeights = underLoft ? [0.4, 1.15, 1.9, 2.6] : [0.4, 1.25, 2.1, 2.95, 3.8];
      shelfHeights.forEach(sy => {
        const hShelf = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 2.5), shelfWoodMat);
        hShelf.position.set(0, sy, 0);
        hShelf.receiveShadow = true;
        shelfGroup.add(hShelf);
      });

      // 4.5 Rows of Real, Varied 3D Books & Ornaments on Every Shelf Level
      shelfHeights.forEach((sy, rowIdx) => {
        const bookBaseY = sy + 0.02;

        // Populate books across shelf from z = -1.1 to +1.1
        let curZ = -1.12;
        let bIdx = 0;
        while (curZ < 1.05) {
          const color = bookColors[(rowIdx * 7 + bIdx) % bookColors.length];
          const bMat = new THREE.MeshToonMaterial({ color });

          // Decorative accent on shelf 2: Mini Potted Plant
          if (rowIdx === 1 && curZ > -0.2 && curZ < 0.2) {
            const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.14, 10), new THREE.MeshToonMaterial({ color: 0xd4a373 }));
            pot.position.set(0.04, bookBaseY + 0.07, curZ);
            shelfGroup.add(pot);

            const succulent = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshToonMaterial({ color: 0x52b788 }));
            succulent.position.set(0.04, bookBaseY + 0.18, curZ);
            shelfGroup.add(succulent);
            curZ += 0.38;
            continue;
          }

          // Decorative accent on top shelf: Vintage Scholar Trophy / Globe
          if (rowIdx === 3 && curZ > 0.4 && curZ < 0.7) {
            const globeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.08, 12), new THREE.MeshToonMaterial({ color: 0x222f3e }));
            globeBase.position.set(0.04, bookBaseY + 0.04, curZ);
            shelfGroup.add(globeBase);

            const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshToonMaterial({ color: 0x38ada9 }));
            sphere.position.set(0.04, bookBaseY + 0.22, curZ);
            shelfGroup.add(sphere);
            curZ += 0.38;
            continue;
          }

          // Horizontal stacked books (laid flat) occasionally
          if (bIdx % 6 === 2) {
            for (let stack = 0; stack < 3; stack++) {
              const flatB = new THREE.Mesh(
                new THREE.BoxGeometry(0.38, 0.055, 0.28),
                new THREE.MeshToonMaterial({ color: bookColors[(rowIdx * 5 + stack) % bookColors.length] })
              );
              flatB.position.set(0.02, bookBaseY + 0.03 + stack * 0.06, curZ + 0.12);
              flatB.castShadow = true;
              shelfGroup.add(flatB);
            }
            curZ += 0.34;
            bIdx++;
            continue;
          }

          // Standing vertical books with varied heights and widths
          const bThick = 0.05 + (bIdx % 4) * 0.025;
          const bHeight = 0.52 + ((bIdx + rowIdx) % 3) * 0.09;
          const bDepth = 0.36 + (bIdx % 3) * 0.03;

          const bookMesh = new THREE.Mesh(new THREE.BoxGeometry(bDepth, bHeight, bThick), bMat);
          bookMesh.position.set(0.02, bookBaseY + bHeight / 2, curZ + bThick / 2);
          bookMesh.castShadow = true;

          // Slightly tilt some books for realistic charm
          if (bIdx % 5 === 4) {
            bookMesh.rotation.x = 0.14;
            bookMesh.position.y -= 0.02;
          }
          shelfGroup.add(bookMesh);

          curZ += bThick + 0.015;
          bIdx++;
        }
      });

      // Interactive tagging on ENTIRE shelfGroup & all books so clicking anywhere opens it!
      shelfGroup.userData = {
        type: cfg.type,
        shelfId: cfg.shelfId,
        category: cfg.category,
        subject: cfg.subject,
        label: cfg.label
      };
      shelfGroup.traverse((child) => {
        if (child.isMesh) {
          child.userData = shelfGroup.userData;
        }
      });
      this.studyBookshelves.push(shelfGroup);
      this.studyRoomGroup.add(shelfGroup);
    });

    // 4.1 3D Corkboard on North Wall (Right of TV: x = 7.4, y = 3.3, z = -11.76) - Shared Todo List
    const corkGroup = new THREE.Group();
    corkGroup.position.set(7.4, 3.3, -11.76);

    const corkFrameMat = new THREE.MeshToonMaterial({ color: 0x8d5b4c });
    const corkFrame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 0.1), corkFrameMat);
    corkGroup.add(corkFrame);

    const corkMat = new THREE.MeshToonMaterial({ color: 0xd4a373 });
    const corkSurface = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2), corkMat);
    corkSurface.position.z = 0.055;
    corkGroup.add(corkSurface);

    // Canvas Texture for Corkboard Header
    const corkCanvas = document.createElement('canvas');
    corkCanvas.width = 512; corkCanvas.height = 128;
    const cCtx = corkCanvas.getContext('2d');
    cCtx.fillStyle = '#17252a'; cCtx.fillRect(0, 0, 512, 128);
    cCtx.fillStyle = '#feffff'; cCtx.font = 'bold 28px Quicksand, sans-serif';
    cCtx.textAlign = 'center'; cCtx.fillText('📋 MỤC TIÊU HỌC TẬP NHÓM', 256, 52);
    cCtx.fillStyle = '#3aafa9'; cCtx.font = 'bold 20px Quicksand, sans-serif';
    cCtx.fillText('Todo List & Sticky Notes • Nhấn chuột để mở', 256, 92);
    const corkTitleTex = new THREE.CanvasTexture(corkCanvas);
    const corkTitleMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.7), new THREE.MeshBasicMaterial({ map: corkTitleTex }));
    corkTitleMesh.position.set(0, 0.72, 0.06);
    corkGroup.add(corkTitleMesh);

    // 5 Decorative 3D Sticky Notes with Colored Pushpins on Corkboard
    const noteConfigs = [
      { x: -1.0, y: -0.15, rot: 0.05, color: 0xfff3b0, pinColor: 0xe63946 }, // Yellow
      { x: 0.0, y: -0.1, rot: -0.04, color: 0xcbf3f0, pinColor: 0x2b7a78 }, // Mint
      { x: 1.0, y: -0.18, rot: 0.06, color: 0xffcbf2, pinColor: 0x9b5de5 }, // Pink
      { x: -0.7, y: -0.68, rot: -0.05, color: 0xe8dff5, pinColor: 0xf15bb5 }, // Lavender
      { x: 0.6, y: -0.65, rot: 0.03, color: 0xfde2e4, pinColor: 0xe76f51 }  // Peach
    ];
    noteConfigs.forEach(nc => {
      const noteMat = new THREE.MeshToonMaterial({ color: nc.color, side: THREE.DoubleSide });
      const noteMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.42), noteMat);
      noteMesh.position.set(nc.x, nc.y, 0.062);
      noteMesh.rotation.z = nc.rot;
      corkGroup.add(noteMesh);

      // Spherical Pushpin at top center
      const pinMat = new THREE.MeshToonMaterial({ color: nc.pinColor });
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), pinMat);
      pin.position.set(nc.x, nc.y + 0.18, 0.08);
      corkGroup.add(pin);
    });

    corkGroup.userData = { type: 'corkboard', label: '📋 Bảng Mục Tiêu Nhóm' };
    corkSurface.userData = { type: 'corkboard', label: '📋 Bảng Mục Tiêu Nhóm' };
    corkFrame.userData = { type: 'corkboard', label: '📋 Bảng Mục Tiêu Nhóm' };
    this.studyCorkboardGroup = corkGroup;
    this.studyCorkboardMeshes.push(corkGroup);
    this.studyRoomGroup.add(corkGroup);

    // 4.2 3D Study Leaderboard Plaque on North Wall (Left of TV: x = -7.4, y = 3.3, z = -11.76)
    const lbGroup = new THREE.Group();
    lbGroup.position.set(-7.4, 3.3, -11.76);

    const lbFrameMat = new THREE.MeshToonMaterial({ color: 0x2d3436 });
    const lbFrame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 0.1), lbFrameMat);
    lbGroup.add(lbFrame);

    // Canvas Texture for Leaderboard
    const lbCanvas = document.createElement('canvas');
    lbCanvas.width = 512; lbCanvas.height = 340;
    const lCtx = lbCanvas.getContext('2d');
    lCtx.fillStyle = '#1e272e'; lCtx.fillRect(0, 0, 512, 340);
    lCtx.fillStyle = '#ffd32a'; lCtx.font = 'bold 28px Quicksand, sans-serif';
    lCtx.textAlign = 'center'; lCtx.fillText('🏆 BẢNG VÀNG SIÊNG NĂNG', 256, 45);
    lCtx.fillStyle = '#0be881'; lCtx.font = 'bold 20px Quicksand, sans-serif';
    lCtx.fillText('Streak Cà Chua & Điểm Tri Thức', 256, 85);

    // Cute Ranking Preview
    lCtx.fillStyle = '#feffff'; lCtx.font = '18px Quicksand, sans-serif';
    lCtx.fillText('🥇 Top 1: Bác Học Siêng Năng (+120 🌟)', 256, 135);
    lCtx.fillText('🥈 Top 2: Thủ Khoa Chăm Chỉ (+95 🌟)', 256, 175);
    lCtx.fillText('🥉 Top 3: Mọt Sách Dễ Thương (+70 🌟)', 256, 215);

    lCtx.fillStyle = '#ff5e57'; lCtx.font = 'bold 18px Quicksand, sans-serif';
    lCtx.fillText('🍅 Đổi phụ kiện: Kính Cận • Mũ Cử Nhân', 256, 275);
    lCtx.fillStyle = '#0fbcf9'; lCtx.font = '16px Quicksand, sans-serif';
    lCtx.fillText('Nhấn chuột vào bảng để xem chi tiết', 256, 310);

    const lbTex = new THREE.CanvasTexture(lbCanvas);
    const lbSurface = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2), new THREE.MeshBasicMaterial({ map: lbTex }));
    lbSurface.position.z = 0.055;
    lbGroup.add(lbSurface);

    this.lbCanvas = lbCanvas;
    this.lCtx = lCtx;
    this.lbTex = lbTex;

    lbGroup.userData = { type: 'leaderboard', label: '🏆 Bảng Vàng Siêng Năng' };
    lbSurface.userData = { type: 'leaderboard', label: '🏆 Bảng Vàng Siêng Năng' };
    lbFrame.userData = { type: 'leaderboard', label: '🏆 Bảng Vàng Siêng Năng' };
    this.studyLeaderboardGroup = lbGroup;
    this.studyLeaderboardMeshes.push(lbGroup);
    this.studyRoomGroup.add(lbGroup);

    // 5. Build 2 Collaborative Study Pods (8 Workstations Total for Multiplayer)
    const tableMat = new THREE.MeshToonMaterial({ color: 0x5a3d28, roughness: 0.8 });
    const chairMat = new THREE.MeshToonMaterial({ color: 0x3d2817 });
    const cushionMat = new THREE.MeshToonMaterial({ color: 0x2b7a78 });

    // Table Clusters: Table A (Left: x = -4.8, z = -1.0) and Table B (Right: x = 4.8, z = -1.0)
    // Chairs tucked close to desk edge (z = -2.02 / +0.02) so seated paws physically rest on & tap the laptop keyboard!
    const podConfigs = [
      {
        podName: 'Bàn Thư Viện A (Nhóm 1)',
        tableX: -4.8,
        tableZ: -1.0,
        seats: [
          { id: 'study-seat-1', x: -6.0, z: -2.02, rot: 0, label: 'Bàn A - Ghế 1' },
          { id: 'study-seat-2', x: -3.6, z: -2.02, rot: 0, label: 'Bàn A - Ghế 2' },
          { id: 'study-seat-3', x: -6.0, z:  0.02, rot: Math.PI, label: 'Bàn A - Ghế 3' },
          { id: 'study-seat-4', x: -3.6, z:  0.02, rot: Math.PI, label: 'Bàn A - Ghế 4' }
        ]
      },
      {
        podName: 'Bàn Thư Viện B (Nhóm 2)',
        tableX: 4.8,
        tableZ: -1.0,
        seats: [
          { id: 'study-seat-5', x: 3.6, z: -2.02, rot: 0, label: 'Bàn B - Ghế 5' },
          { id: 'study-seat-6', x: 6.0, z: -2.02, rot: 0, label: 'Bàn B - Ghế 6' },
          { id: 'study-seat-7', x: 3.6, z:  0.02, rot: Math.PI, label: 'Bàn B - Ghế 7' },
          { id: 'study-seat-8', x: 6.0, z:  0.02, rot: Math.PI, label: 'Bàn B - Ghế 8' }
        ]
      }
    ];

    podConfigs.forEach(pod => {
      // 5.1 Long Study Table (4.8m x 1.6m, Height 0.74m, Thickness 0.04m solid oak)
      const tableTop = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.04, 1.6), tableMat);
      tableTop.position.set(pod.tableX, 0.72, pod.tableZ);
      tableTop.castShadow = true;
      tableTop.receiveShadow = true;
      this.studyRoomGroup.add(tableTop);

      // Table Legs (4 corner legs, 70cm under-desk clearance)
      const legGeo = new THREE.BoxGeometry(0.08, 0.70, 0.08);
      [
        [-2.25, -0.68], [2.25, -0.68],
        [-2.25, 0.68], [2.25, 0.68]
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(legGeo, tableMat);
        leg.position.set(pod.tableX + lx, 0.35, pod.tableZ + lz);
        this.studyRoomGroup.add(leg);
      });

      // 5.2 4 Individual Study Chairs with Cushions & Sit Spots
      pod.seats.forEach(s => {
        const isNorthSeat = s.z < pod.tableZ;
        const chairGroup = new THREE.Group();
        chairGroup.position.set(s.x, 0, s.z);
        chairGroup.rotation.y = s.rot;

        // Ergonomic Scandinavian Study Chair (52cm wide x 48cm deep x 46cm cushion top)
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.48), chairMat);
        seat.position.y = 0.41;
        chairGroup.add(seat);

        // Soft plush teal cushion (top surface at y = 0.46)
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.44), cushionMat);
        cushion.position.y = 0.445;
        chairGroup.add(cushion);

        // Supportive backrest + subtle backrest cushion pad
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.46, 0.045), chairMat);
        back.position.set(0, 0.67, -0.22);
        chairGroup.add(back);

        // 4 Sturdy Chair Legs
        const cLegGeo = new THREE.CylinderGeometry(0.02, 0.016, 0.41, 8);
        [[-0.20, -0.18], [0.20, -0.18], [-0.20, 0.18], [0.20, 0.18]].forEach(([clx, clz]) => {
          const cLeg = new THREE.Mesh(cLegGeo, chairMat);
          cLeg.position.set(clx, 0.205, clz);
          chairGroup.add(cLeg);
        });

        const spotData = {
          id: s.id,
          x: s.x,
          y: 0.46,
          floorY: 0,
          z: s.z + (isNorthSeat ? 0.05 : -0.05),
          rot: s.rot,
          room: 'study',
          isDesk: true,
          isChair: true,
          stepBackOnStand: true,
          sitStyle: 'chair',
          label: s.label
        };

        // Register in Sit Spots for quick [E] snapping & sitting!
        this.sitSpots.push(spotData);

        // Tag chair meshes for click raycasting & direct sitting
        chairGroup.userData = { type: 'chair', spot: spotData };
        seat.userData = { type: 'chair', spot: spotData };
        cushion.userData = { type: 'chair', spot: spotData };
        back.userData = { type: 'chair', spot: spotData };
        this.studyChairs.push(seat, cushion, back);

        this.studyRoomGroup.add(chairGroup);

        // 5.3 Workstation Laptop with Glowing Screen facing student (Keyboard aligned directly under student's hands)
        const lapGroup = new THREE.Group();
        const lapZ = isNorthSeat ? pod.tableZ - 0.65 : pod.tableZ + 0.65;
        lapGroup.position.set(s.x, 0.74, lapZ);

        const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.015, 0.28), new THREE.MeshToonMaterial({ color: 0x95a5a6 }));
        lapGroup.add(base);

        const kb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.005, 0.16), new THREE.MeshToonMaterial({ color: 0x2d3436 }));
        kb.position.set(0, 0.010, isNorthSeat ? -0.06 : 0.06);
        lapGroup.add(kb);

        const screenGroup = new THREE.Group();
        screenGroup.position.set(0, 0.012, isNorthSeat ? 0.13 : -0.13);

        const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.016), new THREE.MeshToonMaterial({ color: 0x7f8c8d }));
        screenFrame.position.y = 0.14;
        screenGroup.add(screenFrame);

        const screenGlow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.25, 0.005), new THREE.MeshBasicMaterial({ color: 0x00cec9 }));
        screenGlow.position.set(0, 0.14, isNorthSeat ? -0.010 : 0.010);
        screenGroup.add(screenGlow);

        screenGroup.rotation.x = isNorthSeat ? 0.24 : -0.24;
        lapGroup.add(screenGroup);

        this.studyLaptops.push({ group: lapGroup, screenGlow, seatId: s.id });
        this.studyRoomGroup.add(lapGroup);

        // 5.4 Study Notebook & Coffee Mug
        const bookMat = new THREE.MeshToonMaterial({ color: 0xfdf0d5 });
        const noteBook = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.32), bookMat);
        noteBook.position.set(s.x + (isNorthSeat ? 0.36 : -0.36), 0.75, lapZ);
        this.studyRoomGroup.add(noteBook);

        const mugMat = new THREE.MeshToonMaterial({ color: 0xe63946 });
        const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.09, 10), mugMat);
        mug.position.set(s.x + (isNorthSeat ? -0.36 : 0.36), 0.785, lapZ);
        this.studyRoomGroup.add(mug);
      });

      // 5.5 Two Banker's Lamps per Pod with Warm Spotlights
      [-1.4, 1.4].forEach(lampOffset => {
        const lampGroup = new THREE.Group();
        lampGroup.position.set(pod.tableX + lampOffset, 0.74, pod.tableZ);

        const brassMat = new THREE.MeshToonMaterial({ color: 0xd4af37 });
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.35, 8), brassMat);
        stand.position.y = 0.175;
        lampGroup.add(stand);

        const greenShade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.16), new THREE.MeshToonMaterial({ color: 0x007f5f }));
        greenShade.position.y = 0.35;
        lampGroup.add(greenShade);

        const lampLight = new THREE.PointLight(0xfffaee, 0.85, 4.0);
        lampLight.position.set(0, 0.30, 0);
        lampLight.castShadow = false;
        lampGroup.add(lampLight);
        this.studyLamps.push({ group: lampGroup, light: lampLight });

        this.studyRoomGroup.add(lampGroup);
      });

      // 5.6 3D Pomodoro Tomato Timer on Table Center (Tasteful small desk timer)
      const pomoGroup = new THREE.Group();
      pomoGroup.position.set(pod.tableX, 0.74, pod.tableZ);

      const tomatoMat = new THREE.MeshToonMaterial({ color: 0xe63946 });
      const tomato = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 12), tomatoMat);
      tomato.scale.set(1.1, 0.85, 1.1);
      tomato.position.y = 0.07;
      pomoGroup.add(tomato);

      const stemMat = new THREE.MeshToonMaterial({ color: 0x2a9d8f });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.015, 0.04, 6), stemMat);
      stem.position.y = 0.14;
      pomoGroup.add(stem);

      this.studyPomodoroMesh = tomato;
      this.studyRoomGroup.add(pomoGroup);
    });

    // 5.7 Physical 3D Smart TV Remote on Table A
    this.buildStudyTVRemote(-2.6, 0.745, -1.0);

    // 6. Indoor Potted Monstera Plants framing the Grand Library corners
    [[-14.8, -10.8], [14.8, -10.8], [-14.8, 10.8], [14.8, 10.8], [-2.0, 10.8], [2.0, 10.8]].forEach(([px, pz]) => {
      const plantGroup = new THREE.Group();
      plantGroup.position.set(px, 0, pz);

      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.27, 0.65, 12), new THREE.MeshToonMaterial({ color: 0xf4ede2 }));
      pot.position.y = 0.325;
      plantGroup.add(pot);

      const leafMat = new THREE.MeshToonMaterial({ color: 0x2d6a4f, roughness: 0.7 });
      for (let i = 0; i < 6; i++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.30, 8, 8), leafMat);
        leaf.scale.set(1.4, 0.15, 0.8);
        const ang = (i / 6) * Math.PI * 2;
        leaf.position.set(Math.cos(ang) * 0.26, 0.65 + i * 0.1, Math.sin(ang) * 0.26);
        leaf.rotation.y = ang;
        leaf.rotation.z = 0.35;
        plantGroup.add(leaf);
      }
      this.studyRoomGroup.add(plantGroup);
    });

    // 7. NPC Thầy Cú Mèo Tri Thức (Professor Owl) 🦉 at Grand Library Podium
    this.buildProfessorOwlNPC(-2.6, -6.2);

    // 8. GRAND LIBRARY 3D EXPANSION ZONES (4 Approved Spatial & Scenic Upgrades!)
    this.buildLibraryArchedWindows();
    this.buildLibraryMezzanineLoft();
    this.buildLibraryCafeBar();
    this.buildLibraryFireplaceNook();
    this.setLibraryMood('sunset');
  }

  // ---------------------------------------------------------------------------
  // A. GIANT ARCHED PANORAMIC LIBRARY WINDOWS + OUTDOOR SKY/HILLS + WEATHER
  // ---------------------------------------------------------------------------
  buildLibraryArchedWindows() {
    const winGroup = new THREE.Group();
    this.studyRoomGroup.add(winGroup);

    const frameMat = new THREE.MeshToonMaterial({ color: 0x3a2315 });
    const glassMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    // 3 Towering Arched Windows along East Wall (x = 16.0, z = -4.2, 0.0, +4.2)
    [-4.2, 0.0, 4.2].forEach((wz) => {
      const wg = new THREE.Group();
      wg.position.set(16.0, 1.25, wz);

      // Vertical outer mullions & center muntin
      [-1.85, 0.0, 1.85].forEach((mz, idx) => {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, idx === 1 ? 5.6 : 6.0, idx === 1 ? 0.10 : 0.28),
          frameMat
        );
        post.position.set(0, 3.0, mz);
        wg.add(post);
      });

      // Horizontal muntin bars
      [1.8, 3.6, 5.2].forEach((my) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 3.7), frameMat);
        bar.position.set(0, my, 0);
        wg.add(bar);
      });

      // Classic semicircular wooden arch crown
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.16, 8, 22, Math.PI), frameMat);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(0, 4.4, 0);
      wg.add(arch);

      // Subtle glass pane
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.9), glassMat);
      glass.rotation.y = -Math.PI / 2;
      glass.position.set(0.05, 3.0, 0);
      wg.add(glass);

      // Warm oblique sunbeam shaft pouring into the library (visible in Morning / Sunset)
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffd699,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 3.2), beamMat);
      beam.rotation.set(0, Math.PI / 2, 0);
      beam.rotation.x = -0.35;
      beam.position.set(-2.8, 1.6, 0);
      wg.add(beam);
      this.librarySunbeams.push(beam);

      // Cute potted fern on each window sill
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.24, 8), new THREE.MeshToonMaterial({ color: 0xc26d42 }));
      pot.position.set(-0.22, 0.12, 1.25);
      wg.add(pot);
      const fern = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), new THREE.MeshToonMaterial({ color: 0x40916c }));
      fern.position.set(-0.22, 0.34, 1.25);
      wg.add(fern);

      winGroup.add(wg);
    });

    // Outdoor Scenic Vista right outside the East Windows (x = 18 .. 34)
    this.libraryOutdoorSkyMat = new THREE.MeshBasicMaterial({ color: 0xf4a261, side: THREE.DoubleSide });
    const skyBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(36, 22), this.libraryOutdoorSkyMat);
    skyBackdrop.rotation.y = -Math.PI / 2;
    skyBackdrop.position.set(34, 6.5, 0);
    winGroup.add(skyBackdrop);

    // Glowing Sun / Crescent Moon outside the center arch
    this.libraryCelestialMat = new THREE.MeshBasicMaterial({ color: 0xffe599 });
    this.libraryCelestialMesh = new THREE.Mesh(new THREE.CircleGeometry(2.1, 24), this.libraryCelestialMat);
    this.libraryCelestialMesh.rotation.y = -Math.PI / 2;
    this.libraryCelestialMesh.position.set(33.2, 6.8, -1.5);
    winGroup.add(this.libraryCelestialMesh);

    // Outdoor Rolling Silhouette Hills & Pine Forest
    const hillMat = new THREE.MeshToonMaterial({ color: 0x2d4c3e });
    const hill1 = new THREE.Mesh(new THREE.SphereGeometry(11, 16, 10), hillMat);
    hill1.scale.set(0.45, 0.55, 1.35);
    hill1.position.set(27, -2.2, -5.5);
    winGroup.add(hill1);

    const hill2 = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 10), new THREE.MeshToonMaterial({ color: 0x1e3830 }));
    hill2.scale.set(0.45, 0.52, 1.35);
    hill2.position.set(25, -2.4, 5.5);
    winGroup.add(hill2);

    const outPineMat = new THREE.MeshToonMaterial({ color: 0x1b4332 });
    const outTrunkMat = new THREE.MeshToonMaterial({ color: 0x3b2616 });
    [-8.5, -5.8, -2.5, 1.8, 5.2, 8.0].forEach((pz, i) => {
      const px = 21.5 + (i % 3) * 2.2;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.8, 6), outTrunkMat);
      trunk.position.set(px, 0.9, pz);
      winGroup.add(trunk);
      for (let c = 0; c < 3; c++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.3 - c * 0.28, 1.8, 7), outPineMat);
        cone.position.set(px, 2.2 + c * 1.15, pz);
        winGroup.add(cone);
      }
    });

    // Raindrops Particle System outside Windows (visible in 'rain' mood)
    const rainCount = 140;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3 + 0] = 17.2 + Math.random() * 5.0;
      rainPos[i * 3 + 1] = 1.0 + Math.random() * 8.5;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 14.0;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.libraryRainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.16, transparent: true, opacity: 0.85 })
    );
    this.libraryRainPoints.visible = false;
    winGroup.add(this.libraryRainPoints);

    // Snowflakes Particle System outside Windows (visible in 'snow' mood)
    const snowCount = 120;
    const snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPos[i * 3 + 0] = 17.2 + Math.random() * 5.5;
      snowPos[i * 3 + 1] = 1.0 + Math.random() * 8.5;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 14.0;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    this.librarySnowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.92 })
    );
    this.librarySnowPoints.visible = false;
    winGroup.add(this.librarySnowPoints);
  }

  setLibraryMood(mood = 'sunset') {
    this.libraryMood = mood;
    const presets = {
      morning: {
        sky: 0x87ceeb, celestial: 0xfff7b2, bg: 0xf4eee6, fog: 0xf4eee6,
        ambCol: 0xfff8eb, ambInt: 1.05, chanInt: 1.15, beamOp: 0.14, beamCol: 0xfff4cc,
        rain: false, snow: false
      },
      sunset: {
        sky: 0xe78a54, celestial: 0xffd166, bg: 0xead8c8, fog: 0xead8c8,
        ambCol: 0xffe4c4, ambInt: 0.92, chanInt: 1.55, beamOp: 0.13, beamCol: 0xffc478,
        rain: false, snow: false
      },
      rain: {
        sky: 0x1b263b, celestial: 0xe2e8f0, bg: 0x1e2536, fog: 0x1e2536,
        ambCol: 0x9fb8d8, ambInt: 0.65, chanInt: 2.05, beamOp: 0.0, beamCol: 0x93c5fd,
        rain: true, snow: false
      },
      snow: {
        sky: 0x2a3b52, celestial: 0xf8fafc, bg: 0x2b3648, fog: 0x2b3648,
        ambCol: 0xdbeafe, ambInt: 0.78, chanInt: 1.85, beamOp: 0.05, beamCol: 0xe0f2fe,
        rain: false, snow: true
      }
    };
    const p = presets[mood] || presets.sunset;

    if (this.libraryOutdoorSkyMat) this.libraryOutdoorSkyMat.color.setHex(p.sky);
    if (this.libraryCelestialMat) this.libraryCelestialMat.color.setHex(p.celestial);
    if (this.libraryAmbientLight) {
      this.libraryAmbientLight.color.setHex(p.ambCol);
      this.libraryAmbientLight.intensity = p.ambInt;
    }
    if (this.libraryChandelierLights) {
      this.libraryChandelierLights.forEach((l) => { l.intensity = p.chanInt; });
    }
    if (this.librarySunbeams) {
      this.librarySunbeams.forEach((b) => {
        b.visible = p.beamOp > 0.001;
        b.material.opacity = p.beamOp;
        b.material.color.setHex(p.beamCol);
      });
    }
    if (this.libraryRainPoints) this.libraryRainPoints.visible = p.rain;
    if (this.librarySnowPoints) this.librarySnowPoints.visible = p.snow;

    if (this.currentRoom === 'study') {
      this.scene.background = new THREE.Color(p.bg);
      this.scene.fog = new THREE.FogExp2(p.fog, 0.0085);
    }
  }

  // ---------------------------------------------------------------------------
  // B. WALKABLE 2ND-FLOOR TIMBER MEZZANINE LOFT + GRAND WOODEN STAIRCASE
  // ---------------------------------------------------------------------------
  buildLibraryMezzanineLoft() {
    const loftGroup = new THREE.Group();
    this.studyRoomGroup.add(loftGroup);

    const woodDark = new THREE.MeshToonMaterial({ color: 0x4b2e1e });
    const woodDeck = new THREE.MeshToonMaterial({ color: 0x7b5233 });
    const railMat = new THREE.MeshToonMaterial({ color: 0x3a2315 });
    const cushionMat = new THREE.MeshToonMaterial({ color: 0x2b7a78 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.78, roughness: 0.25 });

    // 1. Elevated 2nd-Floor Balcony Deck (x: -15.8 .. -10.4, z: -11.6 .. +3.2, top at y = 3.6m)
    this.studyWalkableExtras = [];
    if (!this.studyCamOccluders) this.studyCamOccluders = [];
    const deckW = 5.4, deckD = 14.8;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.26, deckD), woodDeck);
    deck.position.set(-13.1, 3.47, -4.2);
    deck.castShadow = true;
    deck.receiveShadow = true;
    loftGroup.add(deck);
    this.studyWalkableExtras.push(deck);
    this.studyCamOccluders.push(deck);

    // Support Columns beneath the balcony (aligned along x = -10.6, CLEAR of the stair entry z: -1.05 .. +0.55!)
    [-10.8, -5.6, -1.25, 2.95].forEach((cz) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.45, 0.34), woodDark);
      col.position.set(-10.6, 1.725, cz);
      col.castShadow = true;
      loftGroup.add(col);
      this.studyCamOccluders.push(col);
    });

    // Ornate Wooden Balustrade Railing along East edge (x = -10.45), with wide open entry at z: -1.05 .. +0.55!
    const addRailSegment = (zStart, zEnd, xPos = -10.45) => {
      const len = zEnd - zStart;
      const zMid = (zStart + zEnd) / 2;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, len), railMat);
      topBar.position.set(xPos, 4.55, zMid);
      loftGroup.add(topBar);
      const count = Math.max(2, Math.floor(len / 0.55));
      for (let i = 0; i <= count; i++) {
        const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.95, 6), woodDark);
        bal.position.set(xPos, 4.08, zStart + (i / count) * len);
        loftGroup.add(bal);
      }
    };
    addRailSegment(-11.5, -1.05, -10.45);
    addRailSegment(0.55, 3.15, -10.45);

    // South end railing of balcony (z = 3.15, x = -15.7 .. -10.45)
    const southBar = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.10, 0.14), railMat);
    southBar.position.set(-13.1, 4.55, 3.15);
    loftGroup.add(southBar);
    for (let i = 0; i <= 7; i++) {
      const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.95, 6), woodDark);
      bal.position.set(-15.6 + (i / 7) * 5.1, 4.08, 3.15);
      loftGroup.add(bal);
    }

    // 1B. Architectural 3D Acoustic Glass Soundproofing Enclosure (Isolates Mezzanine Loft from downstairs TV audio!)
    this.loftSoundproofZone = { minY: 2.55, maxX: -10.15, minZ: -11.6, maxZ: 3.3 };
    const acousticGlassMat = new THREE.MeshStandardMaterial({
      color: 0xbfe8ff,
      transparent: true,
      opacity: 0.18,
      roughness: 0.08,
      metalness: 0.15,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const mullionMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.35 });
    const acousticFeltMat = new THREE.MeshToonMaterial({ color: 0x1e5c5a });
    const glassBottomY = 4.60;
    const glassTopY = 8.55;
    const glassH = glassTopY - glassBottomY;
    const glassMidY = (glassBottomY + glassTopY) / 2;

    // East Acoustic Glass Wall along Loft edge (x = -10.45), split cleanly on either side of stair entry (z: -1.05 .. +0.55)
    const addAcousticGlassRunZ = (zStart, zEnd) => {
      const len = zEnd - zStart;
      const zMid = (zStart + zEnd) / 2;
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(len, glassH), acousticGlassMat);
      pane.position.set(-10.45, glassMidY, zMid);
      pane.rotation.y = Math.PI / 2;
      loftGroup.add(pane);

      const topTrack = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.12, len), mullionMat);
      topTrack.position.set(-10.45, glassTopY - 0.06, zMid);
      loftGroup.add(topTrack);

      const botSeal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, len), mullionMat);
      botSeal.position.set(-10.45, glassBottomY, zMid);
      loftGroup.add(botSeal);
    };
    addAcousticGlassRunZ(-11.5, -1.05);
    addAcousticGlassRunZ(0.55, 3.15);

    // Mullion uprights along East Acoustic Glass Wall
    [-11.45, -8.0, -4.5, -1.05, 0.55, 3.15].forEach((mz) => {
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.09, glassH, 0.09), mullionMat);
      mul.position.set(-10.45, glassMidY, mz);
      loftGroup.add(mul);
    });

    // Clear Entry Portal Frame at Staircase Landing (z: -1.05 .. +0.55) + Upper Transom Glass (y: 6.15 .. 8.55)
    const entryLintelsY = 6.12;
    const entryLintel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.66), brassMat);
    entryLintel.position.set(-10.45, entryLintelsY, -0.25);
    loftGroup.add(entryLintel);

    const transomH = glassTopY - entryLintelsY;
    const transomPane = new THREE.Mesh(new THREE.PlaneGeometry(1.60, transomH), acousticGlassMat);
    transomPane.position.set(-10.45, entryLintelsY + transomH / 2, -0.25);
    transomPane.rotation.y = Math.PI / 2;
    loftGroup.add(transomPane);

    // South End Acoustic Glass Wall (z = 3.15, x: -15.7 .. -10.45)
    const southGlass = new THREE.Mesh(new THREE.PlaneGeometry(5.25, glassH), acousticGlassMat);
    southGlass.position.set(-13.075, glassMidY, 3.15);
    loftGroup.add(southGlass);
    const southTopTrack = new THREE.Mesh(new THREE.BoxGeometry(5.30, 0.12, 0.10), mullionMat);
    southTopTrack.position.set(-13.075, glassTopY - 0.06, 3.15);
    loftGroup.add(southTopTrack);
    [-15.65, -13.1].forEach((mx) => {
      const sMul = new THREE.Mesh(new THREE.BoxGeometry(0.09, glassH, 0.09), mullionMat);
      sMul.position.set(mx, glassMidY, 3.15);
      loftGroup.add(sMul);
    });

    // Warm Acoustic Ceiling Slat Baffles & Felt Sound-Absorbing Wall Panels inside Loft
    for (let bz = -10.6; bz <= 2.4; bz += 1.3) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.10, 0.14), woodDark);
      slat.position.set(-13.1, 8.44, bz);
      loftGroup.add(slat);
    }
    [-7.8, -3.4].forEach((fz) => {
      const feltPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 2.2), acousticFeltMat);
      feltPanel.position.set(-15.72, 5.4, fz);
      loftGroup.add(feltPanel);
    });

    // 2. Architectural Grand Timber Staircase with Top Landing, Stringers, Newel Posts & Balusters
    //    Landing Deck (x: -10.45 .. -8.20, z: -1.05 .. +0.55, top = 3.60m) joins seamlessly into Loft!
    const landingDeck = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.26, 1.60), woodDeck);
    landingDeck.position.set(-9.325, 3.47, -0.25);
    landingDeck.castShadow = true;
    landingDeck.receiveShadow = true;
    loftGroup.add(landingDeck);
    this.studyWalkableExtras.push(landingDeck);
    this.studyCamOccluders.push(landingDeck);

    // Two solid timber posts supporting the outer corners of the Landing Deck down to Floor 1
    [-0.95, 0.45].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.45, 0.24), woodDark);
      post.position.set(-8.32, 1.725, pz);
      post.castShadow = true;
      loftGroup.add(post);
      this.studyCamOccluders.push(post);
    });

    // Landing Guardrails on North (z = -1.00) and East (x = -8.25) edges
    const landNorthBar = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.10, 0.12), railMat);
    landNorthBar.position.set(-9.34, 4.55, -1.00);
    loftGroup.add(landNorthBar);
    for (let i = 0; i <= 4; i++) {
      const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.95, 6), woodDark);
      bal.position.set(-10.40 + (i / 4) * 2.15, 4.08, -1.00);
      loftGroup.add(bal);
    }
    addRailSegment(-1.02, 0.55, -8.25);

    // 15 Crisp Timber Steps (two-tone risers + overhanging treads) from z = 4.60 (y = 0.0) to z = 0.55 (y = 3.60)
    const treadMat = new THREE.MeshToonMaterial({ color: 0x94633f });
    const numSteps = 15;
    const stairZStart = 4.60, stairZEnd = 0.55;
    const stepDepth = (stairZStart - stairZEnd) / numSteps; // 0.27m
    const stepRise = 3.60 / numSteps;                      // 0.24m
    for (let s = 0; s < numSteps; s++) {
      const sz = stairZStart - (s + 0.5) * stepDepth;
      const topY = (s + 1) * stepRise;
      // Riser / solid step understructure
      const riserH = Math.max(0.08, topY - 0.05);
      const riser = new THREE.Mesh(new THREE.BoxGeometry(2.08, stepRise, stepDepth - 0.01), woodDark);
      riser.position.set(-9.30, topY - stepRise * 0.5 - 0.02, sz - 0.01);
      riser.castShadow = true;
      riser.receiveShadow = true;
      loftGroup.add(riser);

      // Distinct overhanging wooden step tread (exact top surface at y = topY)
      const tread = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.055, stepDepth + 0.04), treadMat);
      tread.position.set(-9.30, topY - 0.0275, sz);
      tread.castShadow = true;
      tread.receiveShadow = true;
      loftGroup.add(tread);
      this.studyWalkableExtras.push(tread);
      this.studyCamOccluders.push(riser, tread);
    }

    // Twin Sloped Side Stringers (dầm má thang chịu lực 2 bên) + Sloped Handrails + Newel Posts + Balusters
    const stairRun = stairZStart - stairZEnd; // 4.05m
    const stairLen = Math.hypot(stairRun, 3.60);
    const stairAng = Math.atan2(3.60, stairRun);
    [-10.36, -8.25].forEach((sx) => {
      // Sloped structural stringer beam underneath step edges
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, stairLen), woodDark);
      stringer.position.set(sx, 1.72, (stairZStart + stairZEnd) / 2);
      stringer.rotation.x = stairAng;
      stringer.castShadow = true;
      loftGroup.add(stringer);
      this.studyCamOccluders.push(stringer);

      // Sloped top handrail
      const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, stairLen), railMat);
      handrail.position.set(sx, 1.80 + 0.92, (stairZStart + stairZEnd) / 2);
      handrail.rotation.x = stairAng;
      loftGroup.add(handrail);

      // Bottom & Top anchored square Newel Posts with decorative caps
      [
        { pz: stairZStart, py: 0.0 },
        { pz: stairZEnd, py: 3.60 }
      ].forEach(({ pz, py }) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.06, 0.16), railMat);
        post.position.set(sx, py + 0.53, pz);
        loftGroup.add(post);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), woodDeck);
        cap.position.set(sx, py + 1.09, pz);
        loftGroup.add(cap);
      });

      // Vertical balusters every 2 steps connecting stringer to sloped handrail
      for (let s = 1; s < numSteps - 1; s += 2) {
        const t = (s + 0.5) / numSteps;
        const bz = THREE.MathUtils.lerp(stairZStart, stairZEnd, t);
        const by = t * 3.60;
        const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.94, 6), woodDark);
        bal.position.set(sx, by + 0.47, bz);
        loftGroup.add(bal);
      }
    });

    // 3. Upper-Tier Interactive Bookshelves along West Wall (y = 3.6m) — ALL clickable!
    const bookCols = [0x8b0000, 0x1b4965, 0x2d6a4f, 0xc9a227, 0x5e503f, 0x4a4e69];
    const loftShelfMeta = [
      { shelfId: 'flashcard', category: 'flashcard' },
      { shelfId: 'poetry_love', category: 'love' },
      { shelfId: 'poetry_prose', category: 'prose' },
      { shelfId: 'poetry_philosophy', category: 'philosophy' }
    ];
    [-9.2, -5.6, -2.0, 1.2].forEach((sz, sIdx) => {
      const sh = new THREE.Group();
      sh.position.set(-15.35, 3.6, sz);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 3.4, 2.6), woodDark);
      frame.position.y = 1.7;
      sh.add(frame);
      for (let row = 0; row < 4; row++) {
        for (let b = 0; b < 8; b++) {
          const bk = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.52, 0.24),
            new THREE.MeshToonMaterial({ color: bookCols[(row * 5 + b + sIdx) % bookCols.length] })
          );
          bk.position.set(0.18, 0.45 + row * 0.78, -0.95 + b * 0.27);
          sh.add(bk);
        }
      }
      const meta = loftShelfMeta[sIdx % loftShelfMeta.length];
      sh.userData = meta;
      sh.traverse((ch) => { if (ch.isMesh) ch.userData = meta; });
      this.studyBookshelves.push(sh);
      loftGroup.add(sh);
    });

    // 4. Two Tranquil Solo Deep-Focus Study Desks on the 2nd Floor Loft (Overlooking the Grand Hall!)
    [-7.8, -3.4].forEach((dz, idx) => {
      const desk = new THREE.Group();
      desk.position.set(-12.2, 3.6, dz);

      const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 2.0), woodDark);
      top.position.y = 0.72;
      desk.add(top);
      [[-0.45, -0.88], [0.45, -0.88], [-0.45, 0.88], [0.45, 0.88]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.70, 0.08), railMat);
        leg.position.set(lx, 0.35, lz);
        desk.add(leg);
      });

      // Glowing laptop + Banker's lamp on Loft Desk (aligned near seated edge so paws reach keyboard cleanly)
      const lap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.42), new THREE.MeshToonMaterial({ color: 0x94a3b8 }));
      lap.position.set(-0.38, 0.76, 0);
      desk.add(lap);
      const scr = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.26, 0.38), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      scr.position.set(-0.23, 0.89, 0);
      scr.rotation.z = -0.22;
      desk.add(scr);

      const lampStand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.34, 8), brassMat);
      lampStand.position.set(0.15, 0.90, -0.65);
      desk.add(lampStand);
      const lampShade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.26), new THREE.MeshToonMaterial({ color: 0x007f5f }));
      lampShade.position.set(0.15, 1.07, -0.65);
      desk.add(lampShade);
      const loftLight = new THREE.PointLight(0xffebb5, 1.1, 6.0);
      loftLight.position.set(0.15, 1.02, -0.65);
      desk.add(loftLight);

      // Grounded 2nd-Floor Loft Study Chair with 4 legs + seat frame + cushion, facing East (+X) overlooking the Grand Hall!
      const ch = new THREE.Group();
      ch.position.set(-0.78, 0, 0);
      ch.rotation.y = Math.PI / 2;
      const cFrame = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.48), railMat);
      cFrame.position.y = 0.41;
      ch.add(cFrame);
      const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.44), cushionMat);
      cSeat.position.y = 0.445;
      ch.add(cSeat);
      const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.46, 0.05), railMat);
      cBack.position.set(0, 0.67, -0.22);
      ch.add(cBack);
      const loftLegGeo = new THREE.CylinderGeometry(0.02, 0.016, 0.41, 8);
      [[-0.20, -0.18], [0.20, -0.18], [-0.20, 0.18], [0.20, 0.18]].forEach(([clx, clz]) => {
        const cl = new THREE.Mesh(loftLegGeo, railMat);
        cl.position.set(clx, 0.205, clz);
        ch.add(cl);
      });
      desk.add(ch);

      const loftSpot = {
        id: `loft-seat-${idx + 1}`,
        x: -12.94,
        y: 3.6 + 0.46,
        floorY: 3.6,
        z: dz,
        rot: Math.PI / 2,
        room: 'study',
        isDesk: true,
        isChair: true,
        stepBackOnStand: true,
        sitStyle: 'chair',
        label: `Bàn Gác Lửng Tầng 2 #${idx + 1} 📚`
      };
      this.sitSpots.push(loftSpot);
      cFrame.userData = { type: 'chair', spot: loftSpot };
      cSeat.userData = { type: 'chair', spot: loftSpot };
      cBack.userData = { type: 'chair', spot: loftSpot };
      this.studyChairs.push(cFrame, cSeat, cBack);

      loftGroup.add(desk);
    });
  }

  // ---------------------------------------------------------------------------
  // C. COZY LIBRARY CAFE & ESPRESSO MINI BAR (Southwest Wing: x = -10.8, z = 8.4)
  // ---------------------------------------------------------------------------
  buildLibraryCafeBar() {
    const cafe = new THREE.Group();
    cafe.position.set(-10.8, 0, 8.4);
    this.studyRoomGroup.add(cafe);

    const walnutMat = new THREE.MeshToonMaterial({ color: 0x4a2c1a });
    const marbleMat = new THREE.MeshToonMaterial({ color: 0xf8f4ec });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.22 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 });
    const glassMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 });

    // Warm Cafe Area Rug
    const cRug = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5.2), new THREE.MeshToonMaterial({ color: 0x9c6644 }));
    cRug.rotation.x = -Math.PI / 2;
    cRug.position.set(0, 0.016, -0.4);
    cafe.add(cRug);

    // L-Shaped Counter Body & Cream Marble Countertop
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.02, 1.15), walnutMat);
    counter.position.set(0, 0.51, 0.6);
    counter.castShadow = true;
    cafe.add(counter);

    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.08, 1.32), marbleMat);
    counterTop.position.set(0, 1.05, 0.6);
    cafe.add(counterTop);

    // Gleaming 3D Espresso Machine on Left of Counter
    const espBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.58), chromeMat);
    espBody.position.set(-1.35, 1.40, 0.65);
    espBody.castShadow = true;
    cafe.add(espBody);
    const espAccent = new THREE.Mesh(new THREE.BoxGeometry(0.97, 0.14, 0.60), new THREE.MeshToonMaterial({ color: 0xb91c1c }));
    espAccent.position.set(-1.35, 1.66, 0.65);
    cafe.add(espAccent);
    // Coffee mug + Animated Rising Steam Puffs!
    const espCup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.11, 10), marbleMat);
    espCup.position.set(-1.35, 1.15, 0.34);
    cafe.add(espCup);
    for (let sp = 0; sp < 6; sp++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 })
      );
      puff.position.set(-1.35 + (Math.random() - 0.5) * 0.1, 1.25 + sp * 0.14, 0.34);
      cafe.add(puff);
      this.librarySteamPuffs.push({ mesh: puff, baseY: 1.25, offset: sp * 0.16 });
    }

    // Glass Pastry Display Case with Croissants & Berry Cake!
    const caseBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.72), walnutMat);
    caseBase.position.set(0.85, 1.13, 0.6);
    cafe.add(caseBase);
    const caseGlass = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.52, 0.68), glassMat);
    caseGlass.position.set(0.85, 1.42, 0.6);
    cafe.add(caseGlass);
    // Croissants & Cake inside case
    [-0.32, 0.0].forEach((cx) => {
      const crois = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.05, 6, 10, Math.PI * 1.2), new THREE.MeshToonMaterial({ color: 0xd97706 }));
      crois.rotation.x = Math.PI / 2;
      crois.position.set(0.85 + cx, 1.22, 0.6);
      cafe.add(crois);
    });
    const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.18, 12), new THREE.MeshToonMaterial({ color: 0xfce7f3 }));
    cake.position.set(1.22, 1.26, 0.6);
    cafe.add(cake);
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), new THREE.MeshToonMaterial({ color: 0xef4444 }));
    berry.position.set(1.22, 1.37, 0.6);
    cafe.add(berry);

    // Hanging Cafe Menu Chalkboard Sign + 2 Warm Pendant Lamps
    try {
      const mc = document.createElement('canvas');
      mc.width = 512; mc.height = 160;
      const mCtx = mc.getContext('2d');
      mCtx.fillStyle = '#1f2937';
      mCtx.fillRect(0, 0, 512, 160);
      mCtx.strokeStyle = '#d4af37';
      mCtx.lineWidth = 8;
      mCtx.strokeRect(8, 8, 496, 144);
      mCtx.fillStyle = '#fef08a';
      mCtx.font = 'bold 34px system-ui, sans-serif';
      mCtx.textAlign = 'center';
      mCtx.fillText('☕ CAFE THƯ VIỆN 🥐', 256, 64);
      mCtx.fillStyle = '#e2e8f0';
      mCtx.font = '22px system-ui, sans-serif';
      mCtx.fillText('Latte • Matcha • Trà Đào • Bánh Ngọt', 256, 114);
      const mTex = new THREE.CanvasTexture(mc);
      const signFrame = new THREE.Mesh(new THREE.BoxGeometry(3.26, 1.06, 0.04), walnutMat);
      signFrame.position.set(0, 3.15, 0.625);
      cafe.add(signFrame);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.0), new THREE.MeshBasicMaterial({ map: mTex }));
      sign.position.set(0, 3.15, 0.60);
      sign.rotation.y = Math.PI; // Face -Z (inward toward barstools & Library center) so text is never mirrored!
      cafe.add(sign);
    } catch (e) {}

    [-1.4, 1.4].forEach((lx) => {
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.24, 12), brassMat);
      shade.position.set(lx, 2.75, 0.2);
      cafe.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe8a3 }));
      bulb.position.set(lx, 2.62, 0.2);
      cafe.add(bulb);
    });
    const cafeLight = new THREE.PointLight(0xffd699, 1.25, 10);
    cafeLight.position.set(0, 2.55, 0.2);
    cafe.add(cafeLight);

    // 3 Upgraded Cozy Cafe Barstools (brass footrest ring + low walnut backrest + chibi-tuned 0.66m height!)
    [-1.45, 0.0, 1.45].forEach((sx, idx) => {
      const stool = new THREE.Group();
      stool.position.set(sx, 0, -0.58);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.60, 8), walnutMat);
      pole.position.y = 0.30;
      stool.add(pole);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 14), brassMat);
      foot.position.y = 0.02;
      stool.add(foot);
      const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.018, 6, 16), brassMat);
      footRing.rotation.x = Math.PI / 2;
      footRing.position.y = 0.24;
      stool.add(footRing);
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.09, 16), new THREE.MeshToonMaterial({ color: 0xb5651d }));
      seat.position.y = 0.615;
      stool.add(seat);
      const lowBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.05), walnutMat);
      lowBack.position.set(0, 0.77, -0.23);
      stool.add(lowBack);
      cafe.add(stool);

      const spot = {
        id: `cafe-stool-${idx + 1}`,
        x: -10.8 + sx,
        y: 0.66,
        floorY: 0,
        z: 8.4 - 0.56,
        rot: 0,
        room: 'study',
        isChair: true,
        stepBackOnStand: true,
        sitStyle: 'barstool',
        label: `Ghế Bar Cafe Thư Viện #${idx + 1} ☕`
      };
      this.sitSpots.push(spot);
      [seat, lowBack, pole].forEach((m) => {
        m.userData = { type: 'chair', spot };
        this.studyChairs.push(m);
      });
    });
  }

  // ---------------------------------------------------------------------------
  // D. GRAND BRICK FIREPLACE, VELVET SOFA & SLEEPING LIBRARY CAT (Southeast Wing)
  // ---------------------------------------------------------------------------
  buildLibraryFireplaceNook() {
    const nook = new THREE.Group();
    nook.position.set(10.2, 0, 8.2);
    this.studyRoomGroup.add(nook);

    const brickMat = new THREE.MeshToonMaterial({ color: 0x8d4533 });
    const stoneMat = new THREE.MeshToonMaterial({ color: 0x7a7670 });
    const woodMat = new THREE.MeshToonMaterial({ color: 0x4b2e1e });
    const sofaMat = new THREE.MeshToonMaterial({ color: 0x1e6063 });
    const cushionMat = new THREE.MeshToonMaterial({ color: 0xe9c46a });

    // Plush Hearth Rug
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 5.8), new THREE.MeshToonMaterial({ color: 0x7f1d1d }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.017, -0.4);
    nook.add(rug);

    // 1. Stone & Brick Library Fireplace (at local z = +2.3, facing -Z toward sofa!)
    const fp = new THREE.Group();
    fp.position.set(0.4, 0, 2.3);
    nook.add(fp);

    const hearth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 1.3), stoneMat);
    hearth.position.y = 0.12;
    fp.add(hearth);

    const leftPier = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.2, 1.05), brickMat);
    leftPier.position.set(-1.15, 1.25, 0.05);
    fp.add(leftPier);

    const rightPier = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.2, 1.05), brickMat);
    rightPier.position.set(1.15, 1.25, 0.05);
    fp.add(rightPier);

    const backBox = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.0, 0.25), new THREE.MeshToonMaterial({ color: 0x262626 }));
    backBox.position.set(0, 1.15, 0.45);
    fp.add(backBox);

    const mantel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.22, 1.25), woodMat);
    mantel.position.set(0, 2.38, 0.0);
    fp.add(mantel);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(2.3, 6.0, 0.95), brickMat);
    chimney.position.set(0, 5.45, 0.12);
    fp.add(chimney);

    // Framed Cozy Landscape Painting above the Mantel
    const pFrame = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.15, 0.08), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.7 }));
    pFrame.position.set(0, 3.45, -0.38);
    fp.add(pFrame);
    const pArt = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.95), new THREE.MeshToonMaterial({ color: 0x3b82f6 }));
    pArt.rotation.y = Math.PI;
    pArt.position.set(0, 3.45, -0.43);
    fp.add(pArt);

    // Burning Oak Logs & Animated 3D Fireplace Flames
    [-0.25, 0.25].forEach((ang) => {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.05, 8), woodMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = ang;
      log.position.set(0, 0.36, 0.05);
      fp.add(log);
    });
    this.libraryFireOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 0.95, 7),
      new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, opacity: 0.92 })
    );
    this.libraryFireOuter.position.set(0, 0.82, 0.02);
    fp.add(this.libraryFireOuter);

    this.libraryFireInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.62, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe066 })
    );
    this.libraryFireInner.position.set(0, 0.70, 0.02);
    fp.add(this.libraryFireInner);

    this.libraryFireLight = new THREE.PointLight(0xff8c33, 2.2, 14);
    this.libraryFireLight.position.set(0, 1.15, -0.7);
    fp.add(this.libraryFireLight);

    // 2. Plush Velvet Library Sofa facing the Fireplace (2 Individual Clickable Cushions & SitSpots!)
    const sofa = new THREE.Group();
    sofa.position.set(0.2, 0, -1.8);
    nook.add(sofa);

    const sofaCushionMat = new THREE.MeshToonMaterial({ color: 0x257478 });
    const sBase = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.34, 1.08), sofaMat);
    sBase.position.y = 0.17;
    sBase.castShadow = true;
    sofa.add(sBase);

    const sBack = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.78, 0.24), sofaMat);
    sBack.position.set(0, 0.66, -0.44);
    sofa.add(sBack);

    [-1.45, 1.45].forEach((ax) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.56, 1.08), sofaMat);
      arm.position.set(ax, 0.44, 0);
      sofa.add(arm);
    });
    // Throw pillows tucked neatly into outer corners so seated characters never clip into them!
    [-1.16, 1.16].forEach((px) => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.14), cushionMat);
      pil.position.set(px, 0.58, -0.22);
      pil.rotation.z = px < 0 ? 0.22 : -0.22;
      pil.rotation.y = px < 0 ? 0.32 : -0.32;
      sofa.add(pil);
    });

    // Two separate plush seat cushions (left & right), each clickable for its own exact seat!
    [-0.68, 0.68].forEach((sx, idx) => {
      const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.12, 0.86), sofaCushionMat);
      seatCushion.position.set(sx, 0.40, 0.06);
      seatCushion.castShadow = true;
      sofa.add(seatCushion);

      const spot = {
        id: `library-sofa-${idx + 1}`,
        x: 10.2 + 0.2 + sx,
        y: 0.46,
        floorY: 0,
        z: 8.2 - 1.8 + 0.08,
        rot: 0,
        room: 'study',
        isChair: true,
        sitStyle: 'sofa',
        standStepDist: 0.58,
        label: `Ghế Sofa Lò Sưởi #${idx + 1} 🔥`
      };
      this.sitSpots.push(spot);
      seatCushion.userData = { type: 'chair', spot };
      this.studyChairs.push(seatCushion);
    });

    // Low Walnut Coffee Table with Open Book & Hot Tea
    const ct = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 0.85), woodMat);
    ct.position.set(0.2, 0.42, -0.15);
    nook.add(ct);
    [[-0.65, -0.34], [0.65, -0.34], [-0.65, 0.34], [0.65, 0.34]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.40, 6), woodMat);
      leg.position.set(0.2 + lx, 0.20, -0.15 + lz);
      nook.add(leg);
    });
    const openBk = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.28), new THREE.MeshToonMaterial({ color: 0xfef3c7 }));
    openBk.position.set(0.0, 0.47, -0.15);
    openBk.rotation.y = 0.2;
    nook.add(openBk);

    // 3. Adorable 3D Ginger Library Cat Curled Up Asleep on a Pillow beside the Fire!
    const catGroup = new THREE.Group();
    catGroup.position.set(-1.65, 0.02, 1.05);
    catGroup.rotation.y = 0.65;
    nook.add(catGroup);

    const catMat = new THREE.MeshToonMaterial({ color: 0xf59e0b });
    const catCream = new THREE.MeshToonMaterial({ color: 0xfef3c7 });
    const bed = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.56, 0.14, 16), new THREE.MeshToonMaterial({ color: 0xb91c1c }));
    bed.position.y = 0.07;
    catGroup.add(bed);

    const catBody = new THREE.Group();
    catBody.position.y = 0.16;
    catGroup.add(catBody);

    const curled = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), catMat);
    curled.scale.set(1.25, 0.62, 0.95);
    curled.position.y = 0.14;
    catBody.add(curled);

    const cHead = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), catMat);
    cHead.position.set(0.24, 0.18, 0.12);
    catBody.add(cHead);

    [-0.10, 0.10].forEach((ex) => {
      const cEar = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.13, 4), catMat);
      cEar.position.set(0.24 + ex, 0.34, 0.12);
      cEar.rotation.z = ex < 0 ? 0.25 : -0.25;
      catBody.add(cEar);
    });
    const cPaw = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), catCream);
    cPaw.position.set(0.36, 0.08, 0.20);
    catBody.add(cPaw);

    const cTail = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 6, 14, Math.PI * 1.1), catMat);
    cTail.rotation.x = Math.PI / 2;
    cTail.position.set(-0.04, 0.10, 0.02);
    catBody.add(cTail);

    this.librarySleepingCat = catBody;
    this.libraryCatTail = cTail;
  }

  buildStudyTVRemote(x, y, z) {
    const remoteGroup = new THREE.Group();
    remoteGroup.position.set(x, y, z);

    // 1. Sleek Matte Black Remote Body
    const bodyMat = new THREE.MeshToonMaterial({ color: 0x181a20, roughness: 0.35 });
    const remoteBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.44), bodyMat);
    remoteBody.position.y = 0.0175;
    remoteBody.castShadow = true;
    remoteGroup.add(remoteBody);

    // Subtle glossy panel on top
    const topPanel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.005, 0.42), new THREE.MeshToonMaterial({ color: 0x222630, roughness: 0.2 }));
    topPanel.position.set(0, 0.036, 0);
    remoteGroup.add(topPanel);

    // 2. Infrared Transmitter Bulb at front tip
    const irBulb = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), new THREE.MeshBasicMaterial({ color: 0xbb1111 }));
    irBulb.position.set(0, 0.018, -0.22);
    remoteGroup.add(irBulb);

    // 3. Power Button (Red)
    const powerBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 12), new THREE.MeshToonMaterial({ color: 0xef233c }));
    powerBtn.position.set(-0.045, 0.042, -0.15);
    remoteGroup.add(powerBtn);

    // 4. YouTube Badge / Quick Launch Button
    const ytBadge = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.01, 0.024), new THREE.MeshToonMaterial({ color: 0xff0000 }));
    ytBadge.position.set(0.042, 0.042, -0.15);
    remoteGroup.add(ytBadge);

    // 5. 4-Way Directional Navigation Pad (D-Pad) with OK button
    const dpadRing = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.01, 16), new THREE.MeshToonMaterial({ color: 0x2f3640 }));
    dpadRing.position.set(0, 0.042, -0.06);
    remoteGroup.add(dpadRing);

    const okBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 12), new THREE.MeshBasicMaterial({ color: 0x00f2fe }));
    okBtn.position.set(0, 0.044, -0.06);
    remoteGroup.add(okBtn);

    // 6. Colored Quick-Access A/B/C/D Buttons (Red, Green, Yellow, Blue)
    const abcdColors = [0xef233c, 0x2ec4b6, 0xffd166, 0x3a86ff];
    abcdColors.forEach((col, idx) => {
      const btn = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.008, 0.016), new THREE.MeshBasicMaterial({ color: col }));
      btn.position.set(-0.048 + idx * 0.032, 0.042, 0.015);
      remoteGroup.add(btn);
    });

    // 7. Numeric Keypad (3x3 grid + 0)
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const numBtn = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.008, 0.016), new THREE.MeshToonMaterial({ color: 0x353b48 }));
        numBtn.position.set(-0.04 + col * 0.04, 0.042, 0.06 + row * 0.032);
        remoteGroup.add(numBtn);
      }
    }
    const zeroBtn = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.008, 0.016), new THREE.MeshToonMaterial({ color: 0x353b48 }));
    zeroBtn.position.set(0, 0.042, 0.156);
    remoteGroup.add(zeroBtn);

    // 8. Floating Holographic Indicator & Halo hovering above remote
    const holoGroup = new THREE.Group();
    holoGroup.position.set(0, 0.28, 0);

    // Glowing cyan ring
    const ringGeo = new THREE.TorusGeometry(0.16, 0.012, 8, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00f2fe, transparent: true, opacity: 0.85 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    holoGroup.add(ring);

    // Floating diamond/prism
    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.065), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true }));
    holoGroup.add(prism);

    // Subtle glow light
    const glowLight = new THREE.PointLight(0x00f2fe, 0.8, 2.5);
    holoGroup.add(glowLight);

    remoteGroup.add(holoGroup);
    this.studyTVRemoteHolo = holoGroup;

    // Make remote raycastable & store references
    remoteBody.userData = { type: 'remote', label: '📺 Điều Khiển TV' };
    topPanel.userData = { type: 'remote', label: '📺 Điều Khiển TV' };
    remoteGroup.userData = { type: 'remote', label: '📺 Điều Khiển TV' };
    this.studyTVRemoteMesh = remoteBody;
    this.studyTVRemoteGroup = remoteGroup;
    this.studyTVRemotePos = { x, y, z };

    this.studyRoomGroup.add(remoteGroup);
  }

  buildProfessorOwlNPC(x, z) {
    const npcGroup = new THREE.Group();
    npcGroup.position.set(x, 0, z);
    // Orient Thầy Cú Mèo slightly towards the entrance and center aisle
    npcGroup.rotation.y = 0.25;

    // Wooden podium
    const podiumMat = new THREE.MeshToonMaterial({ color: 0x4a2e18 });
    const podium = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.8, 12), podiumMat);
    podium.position.y = 0.4;
    podium.castShadow = true;
    npcGroup.add(podium);

    // Plump Owl Body
    const owlBodyMat = new THREE.MeshToonMaterial({ color: 0x6f4e37 });
    const owlBellyMat = new THREE.MeshToonMaterial({ color: 0xfdf0d5 });
    const owlBody = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 14), owlBodyMat);
    owlBody.scale.set(1.0, 1.25, 1.0);
    owlBody.position.y = 1.35;
    owlBody.castShadow = true;
    npcGroup.add(owlBody);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), owlBellyMat);
    belly.scale.set(0.85, 1.1, 0.5);
    belly.position.set(0, 1.3, 0.28);
    npcGroup.add(belly);

    // Big Eyes with Gold Glasses
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

    [-0.17, 0.17].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), eyeMat);
      eye.position.set(ex, 1.55, 0.4);
      npcGroup.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), pupilMat);
      pupil.position.set(ex, 1.55, 0.48);
      npcGroup.add(pupil);

      const glassesRing = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.14, 16), new THREE.MeshBasicMaterial({ color: 0xd4af37, side: THREE.DoubleSide }));
      glassesRing.position.set(ex, 1.55, 0.52);
      npcGroup.add(glassesRing);
    });

    // Orange Beak
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 6), new THREE.MeshToonMaterial({ color: 0xf77f00 }));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 1.45, 0.52);
    npcGroup.add(beak);

    // Mortarboard Cap (Graduation Cap) 🎓
    const capMat = new THREE.MeshToonMaterial({ color: 0x1a1a1a });
    const capBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.18, 12), capMat);
    capBase.position.y = 1.95;
    npcGroup.add(capBase);

    const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.8), capMat);
    capTop.position.y = 2.05;
    capTop.rotation.y = Math.PI / 4;
    npcGroup.add(capTop);

    // Yellow Tassel
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.28, 6), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    tassel.position.set(0.32, 1.92, 0.28);
    npcGroup.add(tassel);

    // Floating 3D Nameplate: 🦉 Thầy Cú Mèo (AI)
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'rgba(23, 37, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(16, 16, 480, 96, 48);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#ffeaa7';
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 38px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🦉 Thầy Cú Mèo (AI)', 256, 64);

      const nameTex = new THREE.CanvasTexture(canvas);
      const spriteMat = new THREE.SpriteMaterial({ map: nameTex, transparent: true });
      const nameSprite = new THREE.Sprite(spriteMat);
      nameSprite.position.set(0, 2.65, 0);
      nameSprite.scale.set(1.9, 0.48, 1.0);
      npcGroup.add(nameSprite);
    } catch (e) {}

    // Gentle Golden Wisdom Aura Point Light
    const aura = new THREE.PointLight(0xffe6a7, 1.1, 4.0);
    aura.position.set(0, 1.8, 0);
    npcGroup.add(aura);

    // Tag NPC meshes for direct 3D click interaction
    const npcUserData = { type: 'npc', id: 'owl', name: 'Thầy Cú Mèo' };
    podium.userData = npcUserData;
    owlBody.userData = npcUserData;
    capTop.userData = npcUserData;
    capBase.userData = npcUserData;
    beak.userData = npcUserData;
    this.studyNPCMeshes = [podium, owlBody, capTop, capBase, beak];

    this.owlNPCGroup = npcGroup;
    this.studyRoomGroup.add(npcGroup);

    this.npcs.push({
      id: 'owl',
      name: 'Thầy Cú Mèo',
      role: 'Cố vấn học tập AI & Đố vui tri thức',
      emoji: '🦉',
      room: 'study',
      x: x,
      z: z
    });
  }

  setStudyTVChannel(channel = 'lofi', title = '', senderName = 'Hệ thống', videoId = null) {
    this.tvChannel = channel;
    if (title) this.tvTitle = title;
    if (senderName) this.tvSender = senderName;
    if (videoId) {
      this.tvVideoId = videoId;
      if (!this.tvThumbnails) this.tvThumbnails = {};
      if (!this.tvThumbnails[videoId]) {
        const loadThumb = (url, fallbackUrl) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            if (img.naturalWidth > 120) {
              this.tvThumbnails[videoId] = img;
              this.updateStudyTV(0.016);
            } else if (fallbackUrl) {
              loadThumb(fallbackUrl, null);
            }
          };
          img.onerror = () => {
            if (fallbackUrl) loadThumb(fallbackUrl, null);
          };
          img.src = url;
        };
        loadThumb(`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`, `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`);
      }
    } else {
      this.tvVideoId = null;
    }
    this.updateStudyTV(0.016);
  }

  updateStudyTVScreen(title = 'Lofi Girl 24/7 - Beats to relax/study to', senderName = 'Hệ thống') {
    this.tvTitle = title;
    this.tvSender = senderName;
    this.updateStudyTV(0.016);
  }

  updateStudyTV(delta) {
    if (!this.studyTVCanvas || !this.studyTVTexture) return;
    if (this.studyTVScreenMesh && !this.studyTVScreenMesh.visible) return;
    this.tvTime = (this.tvTime || 0) + delta;
    const time = this.tvTime;

    // Throttle rendering to ~30 FPS for optimal performance while maintaining silky smooth motion
    this.tvFrameSkip = (this.tvFrameSkip || 0) + delta;
    if (this.tvFrameSkip < 0.033) return;
    this.tvFrameSkip = 0;

    const ctx = this.studyTVCanvas.getContext('2d');
    const w = 1024, h = 576;
    const channel = this.tvChannel || 'lofi';

    ctx.clearRect(0, 0, w, h);

    const thumbImg = (this.tvVideoId && this.tvThumbnails) ? this.tvThumbnails[this.tvVideoId] : null;
    const hasThumb = thumbImg && thumbImg.complete && thumbImg.naturalWidth > 0;

    if (hasThumb) {
      // 1. High-Resolution Video Artwork directly on 3D TV mesh - 100% clean, no clutter, no fake equalizer or live badge
      if (thumbImg.naturalWidth === 480 && thumbImg.naturalHeight === 360) {
        // Crop 4:3 letterbox bars (45px top & bottom) so 16:9 fills the entire TV screen edge-to-edge
        ctx.drawImage(thumbImg, 0, 45, 480, 270, 0, 0, w, h);
      } else {
        ctx.drawImage(thumbImg, 0, 0, thumbImg.naturalWidth, thumbImg.naturalHeight, 0, 0, w, h);
      }

      if (this.studyTVLight) this.studyTVLight.color.setHex(0x00f2fe);

    } else if (channel === 'rain') {
      // ==========================================
      // CHANNEL 2: 🌧️ RAINY LIBRARY & FIREPLACE
      // ==========================================
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(0.6, '#1e293b');
      bg.addColorStop(1, '#0f172a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Distant arched window frame
      ctx.fillStyle = '#090d16';
      ctx.fillRect(80, 50, w - 160, h - 140);

      // Rain streaks
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 70; i++) {
        const rx = ((i * 37 + time * 120) % (w - 180)) + 90;
        const ry = ((i * 73 + time * 420) % (h - 160)) + 60;
        const len = 16 + (i % 12);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + len);
        ctx.stroke();
      }

      // Cozy glowing fireplace in the right corner
      const fireX = w - 240, fireY = h - 120;
      const fireGlow = ctx.createRadialGradient(fireX, fireY, 10, fireX, fireY, 140);
      fireGlow.addColorStop(0, 'rgba(255, 107, 53, 0.8)');
      fireGlow.addColorStop(0.5, 'rgba(255, 159, 67, 0.3)');
      fireGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = fireGlow;
      ctx.fillRect(fireX - 140, fireY - 140, 280, 280);

      // Animated Flames
      for (let f = 0; f < 5; f++) {
        const flameH = 35 + Math.sin(time * 12 + f * 1.5) * 14;
        const fx = fireX - 25 + f * 12;
        ctx.fillStyle = f % 2 === 0 ? '#ff4757' : '#ffa502';
        ctx.beginPath();
        ctx.moveTo(fx - 10, fireY + 10);
        ctx.quadraticCurveTo(fx, fireY - flameH, fx + 10, fireY + 10);
        ctx.fill();
      }

      // Candle on study table
      ctx.fillStyle = '#ffeaa7';
      ctx.fillRect(160, h - 140, 16, 32);
      ctx.fillStyle = '#ff7675';
      ctx.beginPath();
      ctx.arc(168, h - 145 + Math.sin(time * 10) * 2, 8, 0, Math.PI * 2);
      ctx.fill();

      if (this.studyTVLight) this.studyTVLight.color.setHex(0xff793f);

    } else if (channel === 'ghibli') {
      // ==========================================
      // CHANNEL 3: 🌸 GHIBLI PIANO DREAM
      // ==========================================
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#38ef7d');
      sky.addColorStop(0.3, '#11998e');
      sky.addColorStop(0.7, '#6dd5ed');
      sky.addColorStop(1, '#2193b0');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Rolling green hills
      ctx.fillStyle = '#27ae60';
      ctx.beginPath();
      ctx.arc(300, h + 200, 420, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2ecc71';
      ctx.beginPath();
      ctx.arc(800, h + 220, 460, 0, Math.PI * 2);
      ctx.fill();

      // Soft drifting clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      for (let c = 0; c < 3; c++) {
        const cx = ((time * 25 + c * 340) % (w + 200)) - 100;
        const cy = 90 + c * 50;
        ctx.beginPath();
        ctx.arc(cx, cy, 38, 0, Math.PI * 2);
        ctx.arc(cx + 35, cy - 12, 45, 0, Math.PI * 2);
        ctx.arc(cx + 70, cy, 36, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating Sakura Petals
      ctx.fillStyle = '#ff9ff3';
      for (let p = 0; p < 35; p++) {
        const px = ((p * 47 + time * 65 + Math.sin(time + p) * 20) % (w + 40)) - 20;
        const py = ((p * 31 + time * 85) % (h + 40)) - 20;
        ctx.beginPath();
        ctx.ellipse(px, py, 9, 5, Math.sin(time * 2 + p), 0, Math.PI * 2);
        ctx.fill();
      }

      if (this.studyTVLight) this.studyTVLight.color.setHex(0xff9ff3);

    } else if (channel === 'nasa') {
      // ==========================================
      // CHANNEL 4: 🌍 NASA LIVE EARTH FROM SPACE
      // ==========================================
      ctx.fillStyle = '#05070e';
      ctx.fillRect(0, 0, w, h);

      // Stars
      ctx.fillStyle = '#ffffff';
      for (let s = 0; s < 60; s++) {
        const sx = (s * 83) % w;
        const sy = (s * 47) % h;
        const sz = (s % 3 === 0) ? 2 : 1;
        const twinkle = Math.sin(time * 4 + s) > 0 ? 0.9 : 0.3;
        ctx.globalAlpha = twinkle;
        ctx.fillRect(sx, sy, sz, sz);
      }
      ctx.globalAlpha = 1.0;

      // Earth Planet Sphere
      const earthX = w / 2, earthY = h / 2 + 10;
      const earthR = 190;

      // Atmospheric Halo
      const halo = ctx.createRadialGradient(earthX, earthY, earthR * 0.95, earthX, earthY, earthR * 1.15);
      halo.addColorStop(0, 'rgba(0, 210, 255, 0.75)');
      halo.addColorStop(0.6, 'rgba(0, 150, 255, 0.3)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(earthX, earthY, earthR * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Oceans
      const ocean = ctx.createRadialGradient(earthX - 60, earthY - 60, 20, earthX, earthY, earthR);
      ocean.addColorStop(0, '#1e90ff');
      ocean.addColorStop(0.7, '#0044aa');
      ocean.addColorStop(1, '#001a4d');
      ctx.fillStyle = ocean;
      ctx.beginPath();
      ctx.arc(earthX, earthY, earthR, 0, Math.PI * 2);
      ctx.fill();

      // Rotating Continents & Clouds simulation
      ctx.save();
      ctx.beginPath();
      ctx.arc(earthX, earthY, earthR, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = '#2ed573';
      const rot = (time * 18) % 400;
      for (let k = 0; k < 4; k++) {
        const kx = earthX - 300 + k * 180 + rot;
        ctx.beginPath();
        ctx.ellipse(kx % (w + 200) - 100, earthY + 20, 70, 45, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse((kx + 80) % (w + 200) - 100, earthY - 50, 85, 38, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // White cloud swirls
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      for (let c = 0; c < 5; c++) {
        const cx = earthX - 250 + c * 160 + (time * 24) % 400;
        ctx.beginPath();
        ctx.arc(cx % (w + 200) - 100, earthY - 30 + c * 25, 45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Telemetry HUD
      ctx.strokeStyle = 'rgba(0, 242, 254, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(earthX - 40, earthY - 40, 80, 80);
      ctx.fillStyle = '#00f2fe';
      ctx.font = '14px monospace';
      ctx.fillText(`ORBIT: 408 KM | VEL: 27,600 KM/H | T+${Math.floor(time * 10)}`, earthX - 160, h - 35);

      if (this.studyTVLight) this.studyTVLight.color.setHex(0x00d2d3);

    } else if (channel === 'synthwave') {
      // ==========================================
      // CHANNEL 5: 💻 RETRO SYNTHWAVE CODE
      // ==========================================
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
      sky.addColorStop(0, '#0f0c29');
      sky.addColorStop(0.5, '#302b63');
      sky.addColorStop(1, '#ff007f');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.65);

      // Huge Neon Sun
      const sunY = h * 0.65;
      const sunGrad = ctx.createLinearGradient(w / 2, sunY - 140, w / 2, sunY);
      sunGrad.addColorStop(0, '#fffa65');
      sunGrad.addColorStop(0.6, '#ff4757');
      sunGrad.addColorStop(1, '#ff007f');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(w / 2, sunY, 110, Math.PI, 0, false);
      ctx.fill();

      // Sun scanlines
      ctx.fillStyle = '#302b63';
      for (let s = 0; s < 6; s++) {
        ctx.fillRect(w / 2 - 120, sunY - 90 + s * 14, 240, 3 + s * 0.8);
      }

      // Moving 3D Grid Floor
      ctx.fillStyle = '#0a0518';
      ctx.fillRect(0, h * 0.65, w, h * 0.35);

      ctx.strokeStyle = '#00f2fe';
      ctx.lineWidth = 1.5;
      const horizonY = h * 0.65;
      for (let x = -w * 0.5; x < w * 1.5; x += 64) {
        ctx.beginPath();
        ctx.moveTo(w / 2, horizonY);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      const gridOffset = (time * 120) % 36;
      for (let y = 0; y < h * 0.35; y += 18) {
        const curY = horizonY + Math.pow((y + gridOffset) / (h * 0.35), 2.0) * (h * 0.35);
        if (curY <= h) {
          ctx.beginPath();
          ctx.moveTo(0, curY);
          ctx.lineTo(w, curY);
          ctx.stroke();
        }
      }

      if (this.studyTVLight) this.studyTVLight.color.setHex(0xff007f);

    } else if (channel === 'custom') {
      // ==========================================
      // CHANNEL 6: 🎬 CUSTOM YOUTUBE LIVE VISUALIZER
      // ==========================================
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#0a0a14');
      bg.addColorStop(0.5, '#121324');
      bg.addColorStop(1, '#05050a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle cyber grid
      ctx.strokeStyle = 'rgba(0, 242, 254, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y < h; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      // Center Vinyl Disc / Visualizer Ring
      const cx = w / 2, cy = h / 2 - 30;
      const pulse = Math.sin(time * 4) * 8;

      // Outer glow
      const discGlow = ctx.createRadialGradient(cx, cy, 30, cx, cy, 180 + pulse);
      discGlow.addColorStop(0, 'rgba(255, 65, 108, 0.35)');
      discGlow.addColorStop(0.6, 'rgba(0, 242, 254, 0.15)');
      discGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = discGlow;
      ctx.fillRect(cx - 220, cy - 220, 440, 440);

      // Rotating Disc
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 1.5);

      // Disc body
      ctx.fillStyle = '#1e1b2e';
      ctx.beginPath();
      ctx.arc(0, 0, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff416c';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Grooves
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1.5;
      for (let r = 40; r < 100; r += 14) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Center label
      ctx.fillStyle = '#ff4b2b';
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▶', 2, 0);
      ctx.restore();

      if (this.studyTVLight) this.studyTVLight.color.setHex(0xff416c);

    } else {
      // ==========================================
      // CHANNEL 1 (DEFAULT): ☕ LOFI GIRL STUDY BEATS
      // ==========================================
      const roomBg = ctx.createLinearGradient(0, 0, w, h);
      roomBg.addColorStop(0, '#1e1b4b');
      roomBg.addColorStop(0.5, '#312e81');
      roomBg.addColorStop(1, '#0f172a');
      ctx.fillStyle = roomBg;
      ctx.fillRect(0, 0, w, h);

      // Window to city night
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(80, 40, 420, 320);

      // City building silhouettes
      ctx.fillStyle = '#020617';
      const bldgs = [[90, 140, 50, 180], [150, 90, 60, 230], [220, 160, 45, 160], [275, 70, 70, 250], [355, 120, 55, 200], [420, 80, 70, 240]];
      bldgs.forEach(([bx, by, bw, bh]) => {
        ctx.fillRect(bx, by, bw, bh);
        // Twinkling windows
        ctx.fillStyle = '#fef08a';
        for (let wy = by + 14; wy < by + bh - 20; wy += 22) {
          for (let wx = bx + 8; wx < bx + bw - 10; wx += 16) {
            if ((wx + wy + Math.floor(time * 2)) % 5 === 0) {
              ctx.fillRect(wx, wy, 8, 12);
            }
          }
        }
        ctx.fillStyle = '#020617';
      });

      // Window frame
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 6;
      ctx.strokeRect(80, 40, 420, 320);
      ctx.beginPath();
      ctx.moveTo(80, 200); ctx.lineTo(500, 200);
      ctx.moveTo(290, 40); ctx.lineTo(290, 360);
      ctx.stroke();

      // Warm desk lamp glow
      const lampGlow = ctx.createRadialGradient(720, 180, 10, 720, 260, 260);
      lampGlow.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
      lampGlow.addColorStop(0.5, 'rgba(253, 224, 71, 0.25)');
      lampGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = lampGlow;
      ctx.fillRect(450, 60, 500, 420);

      // Wooden Desk
      ctx.fillStyle = '#78350f';
      ctx.fillRect(40, 360, w - 80, 160);

      // Animated Lofi Character
      const headBob = Math.sin(time * 3.5) * 5;
      const charX = 720, charY = 320 + headBob;

      // Body
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.ellipse(charX, charY + 50, 42, 60, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Head
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(charX, charY, 32, 0, Math.PI * 2);
      ctx.fill();

      // Headphones
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(charX, charY - 6, 36, Math.PI * 0.9, Math.PI * 0.1, false);
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(charX - 32, charY, 14, 0, Math.PI * 2);
      ctx.arc(charX + 32, charY, 14, 0, Math.PI * 2);
      ctx.fill();

      // Writing Arm
      ctx.fillStyle = '#fef08a';
      const armBob = Math.cos(time * 4) * 8;
      ctx.fillRect(charX - 40 + armBob, charY + 70, 45, 12);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(charX - 52 + armBob, charY + 70, 14, 4);

      // Coffee Mug with Steam
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(560, 375, 30, 36);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(563, 377, 24, 6);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const steamY1 = 365 - (time * 30) % 50;
      const steamY2 = 365 - ((time + 0.8) * 30) % 50;
      ctx.moveTo(570 + Math.sin(time * 3) * 6, steamY1);
      ctx.quadraticCurveTo(578, steamY1 - 15, 572, steamY1 - 30);
      ctx.moveTo(580 + Math.sin(time * 3 + 1) * 6, steamY2);
      ctx.quadraticCurveTo(586, steamY2 - 15, 582, steamY2 - 30);
      ctx.stroke();

      // Digital Clock
      const now = new Date();
      const timeStr = now.toTimeString().substring(0, 8);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(160, 385, 110, 32);
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(timeStr, 172, 407);

      if (this.studyTVLight) this.studyTVLight.color.setHex(0x00f2fe);
    }

    // Bottom Video Info Bar (Current Video Title & Sender) - Only when no artwork is active
    if (!hasThumb) {
      ctx.fillStyle = 'rgba(10, 13, 20, 0.92)';
      ctx.fillRect(0, h - 50, w, 50);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'left';
      const titleText = this.tvTitle || 'Cozy Campus Smart Cinema';
      ctx.fillText(`▶ Đang chiếu: ${titleText}`, 24, h - 18);

      ctx.fillStyle = '#00f2fe';
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`Người chọn: ${this.tvSender || 'Hệ thống'} • [T] Đổi Kênh`, w - 24, h - 18);
    }

    this.studyTVTexture.needsUpdate = true;
  }

  buildGameLounge() {
    this.loungeRoomGroup = new THREE.Group();
    this.loungeRoomGroup.visible = false;
    this.scene.add(this.loungeRoomGroup);

    // 1. Sleek Indigo / Dark Tiled Floor (18m x 14m)
    const floorGeo = new THREE.BoxGeometry(18, 0.2, 14);
    const floorMat = new THREE.MeshToonMaterial({ color: 0x1a1c29, roughness: 0.8 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, -0.1, 0);
    floor.receiveShadow = true;
    this.loungeRoomGroup.add(floor);
    this.loungeFloor = floor;
    this.loungeFloorMesh = floor;

    // 2. Dark Modern Lounge Walls with Neon Trims
    const wallMat = new THREE.MeshToonMaterial({ color: 0x12131c, roughness: 0.95 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(18, 5.5, 0.4), wallMat);
    backWall.position.set(0, 2.75, -7);
    this.loungeRoomGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.5, 14), wallMat);
    leftWall.position.set(-9, 2.75, 0);
    this.loungeRoomGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.5, 14), wallMat);
    rightWall.position.set(9, 2.75, 0);
    this.loungeRoomGroup.add(rightWall);

    // 3. Glowing DTU Neon Sign on Back Wall
    const neonGroup = new THREE.Group();
    neonGroup.position.set(0, 3.8, -6.75);

    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f1016';
    ctx.fillRect(0, 0, 1024, 256);

    ctx.strokeStyle = '#00f2fe';
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, 984, 216);

    ctx.font = 'bold 54px sans-serif';
    ctx.fillStyle = '#ff007f';
    ctx.shadowColor = '#ff007f';
    ctx.shadowBlur = 20;
    ctx.textAlign = 'center';
    ctx.fillText('🎮 DTU GAME LOUNGE & AI QUIZ', 512, 115);

    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = '#00f2fe';
    ctx.shadowColor = '#00f2fe';
    ctx.shadowBlur = 15;
    ctx.fillText('SÂN CHƠI GIAO LƯU & GIẢI TRÍ SINH VIÊN DUY TÂN', 512, 175);

    const neonTex = new THREE.CanvasTexture(canvas);
    const neonSign = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.1, 0.08), new THREE.MeshBasicMaterial({ map: neonTex }));
    neonGroup.add(neonSign);

    const neonLight = new THREE.PointLight(0xff007f, 1.2, 7.0);
    neonLight.position.set(0, 0, 0.5);
    neonGroup.add(neonLight);

    this.loungeRoomGroup.add(neonGroup);

    // 4. Two Retro Arcade Cabinets
    [-5.5, -3.2].forEach((arcX, idx) => {
      const arcGroup = new THREE.Group();
      arcGroup.position.set(arcX, 0, -5.2);

      const bodyMat = new THREE.MeshToonMaterial({ color: idx === 0 ? 0x2b2d42 : 0xd90429 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.4, 1.1), bodyMat);
      base.position.y = 1.2;
      arcGroup.add(base);

      const screenMat = new THREE.MeshBasicMaterial({ color: idx === 0 ? 0x00f2fe : 0xffbe0b });
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.06), screenMat);
      screen.position.set(0, 1.5, 0.52);
      screen.rotation.x = -0.2;
      arcGroup.add(screen);

      const arcLight = new THREE.PointLight(idx === 0 ? 0x00f2fe : 0xffbe0b, 0.8, 3.2);
      arcLight.position.set(0, 1.5, 0.7);
      arcGroup.add(arcLight);

      this.loungeRoomGroup.add(arcGroup);
    });

    // 5. Billiard / Board Game Table
    const tableGroup = new THREE.Group();
    tableGroup.position.set(-4.2, 0, 1.2);

    const frameMat = new THREE.MeshToonMaterial({ color: 0x4a2e18 });
    const greenCloth = new THREE.MeshToonMaterial({ color: 0x2d6a4f });

    const bTable = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.22, 2.2), frameMat);
    bTable.position.y = 0.75;
    tableGroup.add(bTable);

    const felt = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 1.8), greenCloth);
    felt.position.y = 0.87;
    tableGroup.add(felt);

    const legGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.75, 8);
    [[-1.6, -0.9], [1.6, -0.9], [-1.6, 0.9], [1.6, 0.9]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, frameMat);
      leg.position.set(lx, 0.375, lz);
      tableGroup.add(leg);
    });
    this.loungeRoomGroup.add(tableGroup);

    // 5.1 Billiard Balls on Table Felt & Wooden Cues
    const ballGroup = new THREE.Group();
    ballGroup.position.set(-4.2, 0.89, 1.2);

    const cueBall = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    cueBall.position.set(-0.8, 0.045, 0);
    ballGroup.add(cueBall);

    const bColors = [0xffd32a, 0x3c40c6, 0xff3f34, 0x05c46b, 0xff5e57, 0x1e272e, 0x0fbcf9, 0xd2dae2];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c <= r; c++) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), new THREE.MeshBasicMaterial({ color: bColors[(r * 2 + c) % bColors.length] }));
        ball.position.set(0.3 + r * 0.08, 0.045, (c - r / 2) * 0.095);
        ballGroup.add(ball);
      }
    }

    const cueMat = new THREE.MeshToonMaterial({ color: 0xd4a373 });
    [-0.25, 0.25].forEach((offset, idx) => {
      const cue = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 1.8, 8), cueMat);
      cue.position.set(-4.2 + offset, 0.9, 2.45);
      cue.rotation.x = 0.15;
      cue.rotation.z = idx === 0 ? 0.08 : -0.08;
      this.loungeRoomGroup.add(cue);
    });
    this.loungeRoomGroup.add(ballGroup);

    // 5.2 Wall Dartboard on Left Wall (x = -8.78, y = 2.4, z = -1.5)
    const dartGroup = new THREE.Group();
    dartGroup.position.set(-8.78, 2.4, -1.5);
    dartGroup.rotation.y = Math.PI / 2;

    const dartBackMat = new THREE.MeshToonMaterial({ color: 0x2c3e50 });
    const dartBack = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 0.06), dartBackMat);
    dartGroup.add(dartBack);

    const dartBoardMat = new THREE.MeshToonMaterial({ color: 0x111111 });
    const dartBoard = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 24), dartBoardMat);
    dartBoard.rotation.x = Math.PI / 2;
    dartBoard.position.z = 0.04;
    dartGroup.add(dartBoard);

    const dartRingMat = new THREE.MeshBasicMaterial({ color: 0xe74c3c });
    const dartRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 8, 24), dartRingMat);
    dartRing.position.z = 0.065;
    dartGroup.add(dartRing);

    const dartBull = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 12), new THREE.MeshBasicMaterial({ color: 0x2ecc71 }));
    dartBull.rotation.x = Math.PI / 2;
    dartBull.position.z = 0.066;
    dartGroup.add(dartBull);
    this.loungeRoomGroup.add(dartGroup);

    // 5.3 Arcade Stools with Interactive Sit Spots
    [-5.5, -3.2].forEach((arcX, idx) => {
      const stoolGroup = new THREE.Group();
      stoolGroup.position.set(arcX, 0, -4.3);
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdcdde1, metalness: 0.8, roughness: 0.2 });
      const seatMat = new THREE.MeshToonMaterial({ color: idx === 0 ? 0x00f2fe : 0xff007f });
      
      const stoolBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 16), chromeMat);
      stoolBase.position.y = 0.025;
      stoolGroup.add(stoolBase);

      const stoolPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.45, 12), chromeMat);
      stoolPole.position.y = 0.25;
      stoolGroup.add(stoolPole);

      const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.015, 8, 16), chromeMat);
      footRing.rotation.x = Math.PI / 2;
      footRing.position.y = 0.18;
      stoolGroup.add(footRing);

      const stoolCushion = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.23, 0.08, 16), seatMat);
      stoolCushion.position.y = 0.50;
      stoolCushion.castShadow = true;
      stoolGroup.add(stoolCushion);

      this.loungeRoomGroup.add(stoolGroup);

      this.sitSpots.push({
        id: `arcade-sit-${idx + 1}`,
        x: arcX,
        y: 0.45,
        z: -4.3,
        lookX: arcX,
        lookZ: -5.5,
        room: 'lounge',
        isChair: true,
        sitStyle: 'chair',
        label: `Ghế máy Arcade ${idx + 1}`
      });
    });

    // 5.4 Japanese Glowing Drink & Snack Vending Machine
    const vendGroup = new THREE.Group();
    vendGroup.position.set(-7.5, 0, -5.2);

    const vendBodyMat = new THREE.MeshToonMaterial({ color: 0x1e272e, roughness: 0.5 });
    const vendBody = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 0.9), vendBodyMat);
    vendBody.position.y = 1.25;
    vendBody.castShadow = true;
    vendGroup.add(vendBody);

    const panelMat = new THREE.MeshBasicMaterial({ color: 0x00d2d3, transparent: true, opacity: 0.35 });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.4, 0.05), panelMat);
    panel.position.set(0, 1.45, 0.46);
    vendGroup.add(panel);

    const canColors = [0xff4757, 0x2ed573, 0x1e90ff, 0xffa502, 0xa55eea];
    for (let row = 0; row < 3; row++) {
      const shelfY = 1.05 + row * 0.42;
      for (let c = 0; c < 5; c++) {
        const canMat = new THREE.MeshBasicMaterial({ color: canColors[c % canColors.length] });
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 10), canMat);
        can.position.set(-0.48 + c * 0.24, shelfY + 0.06, 0.38);
        vendGroup.add(can);
      }
    }

    const slotMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 0.1), slotMat);
    slot.position.set(0, 0.35, 0.43);
    vendGroup.add(slot);

    const vendLight = new THREE.PointLight(0x00f2fe, 1.0, 4.0);
    vendLight.position.set(0, 1.5, 0.7);
    vendGroup.add(vendLight);
    this.loungeRoomGroup.add(vendGroup);

    // 6. Cozy Sectional Velvet Couches with Sit Spots
    const sofaMat = new THREE.MeshToonMaterial({ color: 0x6c5ce7 });
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.45, 1.1), sofaMat);
    s1.position.set(4.2, 0.22, 1.0);
    this.loungeRoomGroup.add(s1);

    const sBack = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.55, 0.35), sofaMat);
    sBack.position.set(4.2, 0.55, 1.45);
    this.loungeRoomGroup.add(sBack);

    this.sitSpots.push({
      id: 'lounge-sit-1',
      x: 3.2,
      y: 0.40,
      z: 1.0,
      lookX: 0,
      lookZ: -3.5,
      room: 'lounge',
      isChair: true,
      sitStyle: 'chair',
      label: 'Sofa nhung góc phòng khách'
    });
    this.sitSpots.push({
      id: 'lounge-sit-2',
      x: 5.2,
      y: 0.40,
      z: 1.0,
      lookX: 0,
      lookZ: -3.5,
      room: 'lounge',
      isChair: true,
      sitStyle: 'chair',
      label: 'Sofa nhung góc phòng khách'
    });

    // 6.1 Console Gaming Station: 85" Curved OLED TV & Plush Beanbags
    const consoleTvGroup = new THREE.Group();
    consoleTvGroup.position.set(6.6, 0, -5.2);

    const tvBezelMat = new THREE.MeshToonMaterial({ color: 0x0a0c10, roughness: 0.3 });
    const oledTv = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 0.08), tvBezelMat);
    oledTv.position.set(0, 2.3, 0);
    consoleTvGroup.add(oledTv);

    const tvCanvas = document.createElement('canvas');
    tvCanvas.width = 512; tvCanvas.height = 288;
    const tvCtx = tvCanvas.getContext('2d');
    const grad = tvCtx.createLinearGradient(0, 0, 512, 288);
    grad.addColorStop(0, '#0f0c29');
    grad.addColorStop(0.5, '#302b63');
    grad.addColorStop(1, '#24243e');
    tvCtx.fillStyle = grad;
    tvCtx.fillRect(0, 0, 512, 288);
    tvCtx.font = 'bold 36px "Segoe UI", sans-serif';
    tvCtx.fillStyle = '#00f2fe';
    tvCtx.textAlign = 'center';
    tvCtx.fillText('🎮 SUPER DTU RACING 3D', 256, 120);
    tvCtx.font = '22px "Segoe UI", sans-serif';
    tvCtx.fillStyle = '#ff7675';
    tvCtx.fillText('PRESS [START] TO PLAY', 256, 175);
    const tvScreenTex = new THREE.CanvasTexture(tvCanvas);

    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.05, 1.68), new THREE.MeshBasicMaterial({ map: tvScreenTex }));
    screenMesh.position.set(0, 2.3, 0.05);
    consoleTvGroup.add(screenMesh);

    const ambilight = new THREE.PointLight(0xa29bfe, 1.4, 5.0);
    ambilight.position.set(0, 2.3, 0.3);
    consoleTvGroup.add(ambilight);

    const consoleCabinet = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 0.6), new THREE.MeshToonMaterial({ color: 0x1e272e }));
    consoleCabinet.position.set(0, 0.4, 0.25);
    consoleTvGroup.add(consoleCabinet);

    const gameConsole = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.3), new THREE.MeshToonMaterial({ color: 0xf5f6fa }));
    gameConsole.position.set(-0.8, 0.68, 0.25);
    consoleTvGroup.add(gameConsole);

    const consoleLed = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.015, 0.02), new THREE.MeshBasicMaterial({ color: 0x00f2fe }));
    consoleLed.position.set(-0.8, 0.72, 0.38);
    consoleTvGroup.add(consoleLed);

    [-0.1, 0.3].forEach(ctrlX => {
      const ctrl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.12), new THREE.MeshToonMaterial({ color: 0x2f3542 }));
      ctrl.position.set(ctrlX, 0.65, 0.3);
      consoleTvGroup.add(ctrl);
    });
    this.loungeRoomGroup.add(consoleTvGroup);

    // 2 Plush Gaming Beanbags in front of the TV
    [
      { id: 'lounge-beanbag-1', x: 5.6, z: -3.4, color: 0xff4757 },
      { id: 'lounge-beanbag-2', x: 7.6, z: -3.4, color: 0x3742fa }
    ].forEach(bc => {
      const bbGroup = new THREE.Group();
      bbGroup.position.set(bc.x, 0, bc.z);

      const bbMat = new THREE.MeshToonMaterial({ color: bc.color, roughness: 0.9 });
      const bbBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.35, 16), bbMat);
      bbBase.position.y = 0.175;
      bbBase.castShadow = true;
      bbGroup.add(bbBase);

      const bbBack = new THREE.Mesh(new THREE.SphereGeometry(0.48, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), bbMat);
      bbBack.position.set(0, 0.28, 0.18);
      bbGroup.add(bbBack);

      this.loungeRoomGroup.add(bbGroup);

      this.sitSpots.push({
        id: bc.id,
        x: bc.x,
        y: 0.28,
        z: bc.z,
        lookX: bc.x,
        lookZ: -5.2,
        room: 'lounge',
        isGround: true,
        sitStyle: 'beanbag',
        label: 'Ghế lười chơi game'
      });
    });

    // 8. Cyberpunk Neon Signs on Walls
    // Left Wall: "PRESS START"
    const signLeft = document.createElement('canvas');
    signLeft.width = 512; signLeft.height = 128;
    const slCtx = signLeft.getContext('2d');
    slCtx.font = 'bold 44px sans-serif';
    slCtx.fillStyle = '#ff007f';
    slCtx.shadowColor = '#ff007f';
    slCtx.shadowBlur = 18;
    slCtx.textAlign = 'center';
    slCtx.fillText('🕹️ PRESS START', 256, 75);
    const slTex = new THREE.CanvasTexture(signLeft);
    const signLeftMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: slTex, transparent: true }));
    signLeftMesh.position.set(-8.78, 3.8, -3.2);
    signLeftMesh.rotation.y = Math.PI / 2;
    this.loungeRoomGroup.add(signLeftMesh);

    // Right Wall: "CHILL ZONE 🚀"
    const signRight = document.createElement('canvas');
    signRight.width = 512; signRight.height = 128;
    const srCtx = signRight.getContext('2d');
    srCtx.font = 'bold 44px sans-serif';
    srCtx.fillStyle = '#00f2fe';
    srCtx.shadowColor = '#00f2fe';
    srCtx.shadowBlur = 18;
    srCtx.textAlign = 'center';
    srCtx.fillText('✨ CHILL ZONE 🚀', 256, 75);
    const srTex = new THREE.CanvasTexture(signRight);
    const signRightMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: srTex, transparent: true }));
    signRightMesh.position.set(8.78, 3.8, 1.0);
    signRightMesh.rotation.y = -Math.PI / 2;
    this.loungeRoomGroup.add(signRightMesh);

    // 7. Mini Performance Stage with Red Carpet & NPC Sage Mushroom
    this.buildSageMushroomNPC(0, -3.8);
  }

  buildSageMushroomNPC(x, z) {
    const npcGroup = new THREE.Group();
    npcGroup.position.set(x, 0, z);

    const stageGeo = new THREE.CylinderGeometry(1.8, 2.0, 0.35, 24);
    const stageMat = new THREE.MeshToonMaterial({ color: 0xd63031 });
    const stage = new THREE.Mesh(stageGeo, stageMat);
    stage.position.y = 0.175;
    npcGroup.add(stage);

    const standMat = new THREE.MeshToonMaterial({ color: 0xdcdde1 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 8), standMat);
    pole.position.set(0, 0.95, 0.55);
    npcGroup.add(pole);

    const mic = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), new THREE.MeshBasicMaterial({ color: 0x718093 }));
    mic.position.set(0, 1.55, 0.55);
    npcGroup.add(mic);

    // Giant Sage Mushroom Character
    const stemGeo = new THREE.CylinderGeometry(0.42, 0.55, 1.1, 14);
    const stemMat = new THREE.MeshToonMaterial({ color: 0xfdfbf7 });
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 0.9;
    npcGroup.add(stem);

    // Starry Violet Cap
    const capGeo = new THREE.SphereGeometry(1.2, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const capMat = new THREE.MeshToonMaterial({ color: 0x8e44ad });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 1.35;
    npcGroup.add(cap);

    // Smiling Face Eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2c3e50 });
    [-0.18, 0.18].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), eyeMat);
      eye.position.set(ex, 1.05, 0.48);
      npcGroup.add(eye);
    });

    // Golden Bowtie
    const bowMat = new THREE.MeshToonMaterial({ color: 0xf1c40f });
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.08), bowMat);
    bow.position.set(0, 0.68, 0.52);
    npcGroup.add(bow);

    const spot = new THREE.PointLight(0xa29bfe, 1.4, 5.0);
    spot.position.set(0, 2.2, 0);
    npcGroup.add(spot);

    this.mushroomNPCGroup = npcGroup;
    this.loungeRoomGroup.add(npcGroup);

    this.npcs.push({
      id: 'mushroom',
      name: 'Chú Nấm Thông Thái',
      role: 'Thủ thư Lounge & Minigame Đố vui AI',
      emoji: '🍄',
      room: 'lounge',
      x: x,
      z: z
    });
  }

  buildIslandNPC() {
    // Bé Mèo Đồng Hành removed
  }

  // ==============================================
  // BEACHFRONT GLAMPING & STARGAZING LOUNGE
  // ==============================================
  buildGlampingLounge() {
    const glampGroup = new THREE.Group();
    glampGroup.position.set(-28.0, 0, -22.0);
    this.islandGroup.add(glampGroup);

    // 1. Teak Wooden Deck Platform (4.8m x 4.8m)
    const deckMat = new THREE.MeshToonMaterial({ color: 0xc89666, roughness: 0.85 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.16, 4.8), deckMat);
    deck.position.y = 0.08;
    deck.receiveShadow = true;
    glampGroup.add(deck);

    // Wooden deck plank grooves for rustic texture
    const grooveMat = new THREE.MeshToonMaterial({ color: 0xa07148 });
    for (let p = -2.1; p <= 2.1; p += 0.42) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(4.82, 0.02, 0.04), grooveMat);
      plank.position.set(0, 0.17, p);
      glampGroup.add(plank);
    }

    // 2. Open-Air Safari Glamping Cabana (MẶT TIỀN 3.2M HOÀN TOÀN MỞ THÔNG THOÁNG!)
    const timberMat = new THREE.MeshToonMaterial({ color: 0x8d5b4c, roughness: 0.8 });
    const beamMat = new THREE.MeshToonMaterial({ color: 0x6e4033, roughness: 0.85 });

    // 4 Corner Timber Pillars (Các cột trụ 4 góc, cao 2.1m, vững chãi)
    const pillarGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.1, 8);
    const pillarLocations = [
      { x: -1.6, z:  0.5 },
      { x:  1.6, z:  0.5 },
      { x: -1.6, z: -1.9 },
      { x:  1.6, z: -1.9 }
    ];
    pillarLocations.forEach(loc => {
      const pillar = new THREE.Mesh(pillarGeo, timberMat);
      pillar.position.set(loc.x, 1.13, loc.z);
      pillar.castShadow = true;
      glampGroup.add(pillar);
      this.addIslandCircleCollider(-28.0 + loc.x, -22.0 + loc.z, 0.16);
    });
    // Back canvas wall & center bamboo tea table colliders
    this.addIslandBoxCollider(-28.0, -23.9, 1.65, 0.18);
    this.addIslandCircleCollider(-28.0, -22.5, 0.42);

    // Side Eaves Beams (xà dọc 2 bên hông)
    [-1.6, 1.6].forEach(bx => {
      const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 2.5), beamMat);
      sideBeam.position.set(bx, 2.18, -0.7);
      sideBeam.castShadow = true;
      glampGroup.add(sideBeam);
    });

    // Front & Back Header Beams (xà ngang trước và sau)
    [0.5, -1.9].forEach(bz => {
      const headBeam = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.10, 0.10), beamMat);
      headBeam.position.set(0, 2.18, bz);
      headBeam.castShadow = true;
      glampGroup.add(headBeam);
    });

    // Central High Ridge Beam (đỉnh mái nhọn cao 2.68m)
    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 2.55), beamMat);
    ridgeBeam.position.set(0, 2.68, -0.7);
    ridgeBeam.castShadow = true;
    glampGroup.add(ridgeBeam);

    // Pitched Roof Timber Rafters (Rafters dốc chuẩn góc, khớp từ cột lên đỉnh mái)
    const rafterLen = 1.68;
    const slopeAng = Math.atan2(0.50, 1.60);
    [0.5, -1.9].forEach(rz => {
      // Left Rafter (slopes up from x=-1.6 to center x=0)
      const leftRafter = new THREE.Mesh(new THREE.BoxGeometry(rafterLen, 0.08, 0.08), timberMat);
      leftRafter.position.set(-0.80, 2.43, rz);
      leftRafter.rotation.z = slopeAng;
      leftRafter.castShadow = true;
      glampGroup.add(leftRafter);

      // Right Rafter (slopes down from center x=0 to x=1.6)
      const rightRafter = new THREE.Mesh(new THREE.BoxGeometry(rafterLen, 0.08, 0.08), timberMat);
      rightRafter.position.set(0.80, 2.43, rz);
      rightRafter.rotation.z = -slopeAng;
      rightRafter.castShadow = true;
      glampGroup.add(rightRafter);
    });

    // Elegant Cream Canvas Canopy (Mái bạt Safari A-Frame chuẩn chỉ 100% bằng toạ độ 3D cả 2 mái)
    const canvasMat = new THREE.MeshToonMaterial({
      color: 0xfdfbf7,
      roughness: 0.9,
      side: THREE.DoubleSide
    });

    // Unified A-Frame Canopy Mesh (covering left and right slopes seamlessly)
    const roofVerts = [
      // Left Slope (TopFront -> TopBack -> EavesBack -> EavesFront)
      0,     2.69,  0.55,
      0,     2.69, -1.95,
      -1.68, 2.15, -1.95,
      0,     2.69,  0.55,
      -1.68, 2.15, -1.95,
      -1.68, 2.15,  0.55,

      // Right Slope (TopFront -> EavesFront -> EavesBack -> TopBack)
      0,     2.69,  0.55,
      1.68,  2.15,  0.55,
      1.68,  2.15, -1.95,
      0,     2.69,  0.55,
      1.68,  2.15, -1.95,
      0,     2.69, -1.95
    ];
    const roofGeo = new THREE.BufferGeometry();
    roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(roofVerts, 3));
    roofGeo.computeVertexNormals();

    const canopyMesh = new THREE.Mesh(roofGeo, canvasMat);
    canopyMesh.castShadow = true;
    glampGroup.add(canopyMesh);

    // Rear Canvas Wall (Tường bạt phía sau kín đáo)
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.1), canvasMat);
    backWall.position.set(0, 1.13, -1.9);
    glampGroup.add(backWall);

    // Rear Gable Triangle (Tam giác đỉnh tường sau)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-1.6, 2.18);
    gableShape.lineTo(1.6, 2.18);
    gableShape.lineTo(0, 2.68);
    gableShape.closePath();
    const gableMesh = new THREE.Mesh(new THREE.ShapeGeometry(gableShape), canvasMat);
    gableMesh.position.set(0, 0, -1.9);
    glampGroup.add(gableMesh);

    // Front Tied-Back Decorative Canvas Curtains (Vén gọn sát 2 cột trước)
    const curtainMat = new THREE.MeshToonMaterial({ color: 0xf5eedc, side: THREE.DoubleSide });
    [-1.6, 1.6].forEach(cx => {
      const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.15, 1.8, 8), curtainMat);
      curtain.position.set(cx, 1.1, 0.5);
      curtain.rotation.z = cx < 0 ? -0.12 : 0.12;
      glampGroup.add(curtain);

      const tieRope = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 6, 12), new THREE.MeshToonMaterial({ color: 0xcc9966 }));
      tieRope.rotation.x = Math.PI / 2;
      tieRope.position.set(cx, 1.1, 0.5);
      glampGroup.add(tieRope);
    });

    // Warm Fairy String Lights across the Front Eaves
    const fairyMat = new THREE.MeshBasicMaterial({ color: 0xffea79 });
    for (let f = 0; f <= 10; f++) {
      const fx = -1.5 + (f / 10) * 3.0;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), fairyMat);
      bulb.position.set(fx, 2.12 - Math.sin((f / 10) * Math.PI) * 0.12, 0.52);
      glampGroup.add(bulb);
    }

    // Warm Hanging Lantern inside the Cabana
    const tentLight = new THREE.PointLight(0xffa726, 1.4, 5.5, 1.5);
    tentLight.position.set(0, 2.1, -0.6);
    glampGroup.add(tentLight);

    const lanternMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), new THREE.MeshBasicMaterial({ color: 0xffe082 }));
    lanternMesh.position.set(0, 2.35, -0.6);
    glampGroup.add(lanternMesh);

    // 3. Bohemian Woven Kilim Rug (100% CLEARLY VISIBLE on the floor!)
    const rugCanvas = document.createElement('canvas');
    rugCanvas.width = 256; rugCanvas.height = 256;
    const rCtx = rugCanvas.getContext('2d');
    rCtx.fillStyle = '#b33939';
    rCtx.fillRect(0, 0, 256, 256);
    rCtx.fillStyle = '#f7f1e3';
    for (let i = 20; i < 240; i += 40) rCtx.fillRect(20, i, 216, 12);
    rCtx.fillStyle = '#ffb142';
    for (let i = 40; i < 220; i += 40) {
      rCtx.beginPath();
      rCtx.arc(128, i, 14, 0, Math.PI * 2);
      rCtx.fill();
    }
    const rugTex = new THREE.CanvasTexture(rugCanvas);
    const rugMat = new THREE.MeshBasicMaterial({ map: rugTex });
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.0), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.17, -0.6);
    glampGroup.add(rug);

    // 4. Two Plush Floor Cushions with Sit Spots (100% VISIBLE & INVITING!)
    const cushion1 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.40, 0.14, 16), new THREE.MeshToonMaterial({ color: 0x2ec4b6 }));
    cushion1.position.set(-0.75, 0.23, -0.5);
    cushion1.castShadow = true;
    glampGroup.add(cushion1);

    const cushion2 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.40, 0.14, 16), new THREE.MeshToonMaterial({ color: 0xff6b6b }));
    cushion2.position.set(0.75, 0.23, -0.5);
    cushion2.castShadow = true;
    glampGroup.add(cushion2);

    this.sitSpots.push({
      id: 'glamp-cushion-1',
      x: -28.0 - 0.75,
      y: 0.31,
      floorY: 0.16,
      z: -22.0 - 0.5,
      rot: 0,
      standStepDist: 0.72,
      occupied: false,
      isGround: true,
      sitStyle: 'cross_legged',
      label: 'Ngồi thư giãn trong lều glamping 🏕️'
    });
    this.sitSpots.push({
      id: 'glamp-cushion-2',
      x: -28.0 + 0.75,
      y: 0.31,
      floorY: 0.16,
      z: -22.0 - 0.5,
      rot: 0,
      standStepDist: 0.72,
      occupied: false,
      isGround: true,
      sitStyle: 'cross_legged',
      label: 'Ngồi ngắm sao đêm & biển 🌟'
    });

    // 5. Low Bamboo Coffee Table in Center
    const tableMat = new THREE.MeshToonMaterial({ color: 0xcc8e35 });
    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 16), tableMat);
    tableTop.position.set(0, 0.35, -0.5);
    glampGroup.add(tableTop);

    const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.18, 8), tableMat);
    tableLeg.position.set(0, 0.25, -0.5);
    glampGroup.add(tableLeg);

    [-0.12, 0.12].forEach((cx, idx) => {
      const coco = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshToonMaterial({ color: 0x472d17 }));
      coco.position.set(cx, 0.44, -0.5);
      glampGroup.add(coco);

      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), new THREE.MeshBasicMaterial({ color: idx === 0 ? 0xff5252 : 0x40c4ff }));
      straw.position.set(cx + 0.02, 0.50, -0.5);
      straw.rotation.z = -0.25;
      glampGroup.add(straw);
    });

    // 6. Acoustic Wooden Guitar resting against the Corner Pillar
    const guitarGroup = new THREE.Group();
    guitarGroup.position.set(1.4, 0.16, 0.3);
    guitarGroup.rotation.y = -Math.PI / 4;
    guitarGroup.rotation.z = -0.15;
    const gBodyMat = new THREE.MeshToonMaterial({ color: 0xd35400 });
    const gBodyLower = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 16), gBodyMat);
    gBodyLower.rotation.x = Math.PI / 2;
    gBodyLower.position.y = 0.30;
    guitarGroup.add(gBodyLower);
    const gBodyUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 16), gBodyMat);
    gBodyUpper.rotation.x = Math.PI / 2;
    gBodyUpper.position.y = 0.54;
    guitarGroup.add(gBodyUpper);
    const gNeck = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 0.04), new THREE.MeshToonMaterial({ color: 0x5c3826 }));
    gNeck.position.set(0, 0.82, 0);
    guitarGroup.add(gNeck);
    glampGroup.add(guitarGroup);

    // 7. Stargazing Telescope on Wooden Tripod (Front Deck Corner)
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.2 });
    const tripodMat = new THREE.MeshToonMaterial({ color: 0x4a2c11 });
    const scopeGroup = new THREE.Group();
    scopeGroup.position.set(-1.6, 0.16, 1.5);
    scopeGroup.rotation.y = Math.PI / 3;

    for (let l = 0; l < 3; l++) {
      const legAngle = (l / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.1, 6), tripodMat);
      leg.position.set(Math.cos(legAngle) * 0.25, 0.52, Math.sin(legAngle) * 0.25);
      leg.rotation.x = Math.sin(legAngle) * 0.28;
      leg.rotation.z = -Math.cos(legAngle) * 0.28;
      scopeGroup.add(leg);
    }
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.9, 12), brassMat);
    tube.rotation.x = Math.PI / 2 - 0.45;
    tube.position.y = 1.05;
    scopeGroup.add(tube);
    glampGroup.add(scopeGroup);

    // 8. Potted Monstera / Tropical Palm at Entrance
    const potMat = new THREE.MeshToonMaterial({ color: 0xdcdde1 });
    const leafMat = new THREE.MeshToonMaterial({ color: 0x27ae60 });
    [1.7, -1.7].forEach(px => {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.38, 12), potMat);
      pot.position.set(px, 0.35, 1.6);
      glampGroup.add(pot);

      for (let lf = 0; lf < 5; lf++) {
        const lfAngle = (lf / 5) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), leafMat);
        leaf.scale.set(1.5, 0.2, 0.8);
        leaf.position.set(px + Math.cos(lfAngle) * 0.18, 0.62 + lf * 0.05, 1.6 + Math.sin(lfAngle) * 0.18);
        leaf.rotation.y = lfAngle;
        leaf.rotation.z = 0.3;
        glampGroup.add(leaf);
      }
    });

    // 9. Bamboo Tiki Torches around Glamping Perimeter
    const torchPoleMat = new THREE.MeshToonMaterial({ color: 0x6d4c41 });
    [[-2.2, -2.1], [2.2, -2.1], [-2.2, 2.1], [2.2, 2.1]].forEach(([tx, tz]) => {
      const torchPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), torchPoleMat);
      torchPole.position.set(tx, 0.7, tz);
      glampGroup.add(torchPole);

      const torchHead = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.16, 8), new THREE.MeshToonMaterial({ color: 0x3d271d }));
      torchHead.position.set(tx, 1.45, tz);
      glampGroup.add(torchHead);

      const torchFlame = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff9f1a }));
      torchFlame.position.set(tx, 1.56, tz);
      glampGroup.add(torchFlame);
    });

    // 10. Floating Lotus Water Lanterns in the Grand 8.4m Lake
    const pcLantern = this.pondCenter || { x: -19.5, z: 14.5 };
    const lotusMat = new THREE.MeshToonMaterial({ color: 0xffb8b8 });
    const candleMat = new THREE.MeshBasicMaterial({ color: 0xfffa65 });
    [
      [pcLantern.x + 2.6, pcLantern.z - 4.2],
      [pcLantern.x - 2.4, pcLantern.z + 4.8],
      [pcLantern.x + 3.4, pcLantern.z + 3.8],
      [pcLantern.x - 3.6, pcLantern.z - 4.6]
    ].forEach(([lx, lz]) => {
      const lotusGroup = new THREE.Group();
      lotusGroup.position.set(lx, -0.09, lz);

      const basePad = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.02, 8), new THREE.MeshToonMaterial({ color: 0x2ed573 }));
      lotusGroup.add(basePad);

      for (let p = 0; p < 6; p++) {
        const pAngle = (p / 6) * Math.PI * 2;
        const petal = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 4), lotusMat);
        petal.position.set(Math.cos(pAngle) * 0.12, 0.06, Math.sin(pAngle) * 0.12);
        petal.rotation.x = 0.3;
        lotusGroup.add(petal);
      }

      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), candleMat);
      candle.position.y = 0.05;
      lotusGroup.add(candle);

      this.islandGroup.add(lotusGroup);
    });
  }

    switchRoom(roomName) {
    this.currentRoom = roomName;
    if (roomName === 'study') {
      if (this.islandGroup) this.islandGroup.visible = false;
      if (this.studyRoomGroup) this.studyRoomGroup.visible = true;
      if (this.loungeRoomGroup) this.loungeRoomGroup.visible = false;
      this.hemiLight.color.setHex(0xffe8c8);
      this.hemiLight.groundColor.setHex(0x8d6e63);
      this.setLibraryMood(this.libraryMood || 'sunset');
    } else if (roomName === 'lounge') {
      if (this.islandGroup) this.islandGroup.visible = false;
      if (this.studyRoomGroup) this.studyRoomGroup.visible = false;
      if (this.loungeRoomGroup) this.loungeRoomGroup.visible = true;
      this.scene.background = new THREE.Color(0x161626);
      this.scene.fog = new THREE.FogExp2(0x161626, 0.015);
      this.hemiLight.color.setHex(0xa29bfe);
      this.hemiLight.groundColor.setHex(0x2d3436);
    } else if (roomName === 'raft_race' || roomName === 'ski_race') {
      if (this.islandGroup) this.islandGroup.visible = false;
      if (this.studyRoomGroup) this.studyRoomGroup.visible = false;
      if (this.loungeRoomGroup) this.loungeRoomGroup.visible = false;
      this.scene.background = new THREE.Color(0x6ec6ff);
      this.scene.fog = new THREE.FogExp2(0xdbeafe, 0.0022);
      this.hemiLight.color.setHex(0xfffbeb);
      this.hemiLight.groundColor.setHex(0x7dd3fc);
      this.hemiLight.intensity = 1.35;
      if (this.dirLight) {
        this.dirLight.color.setHex(0xfff4d6);
        this.dirLight.intensity = 1.45;
        this.dirLight.position.set(60, 75, -110);
      }
    } else if (roomName === 'tower_parkour') {
      if (this.islandGroup) this.islandGroup.visible = false;
      if (this.studyRoomGroup) this.studyRoomGroup.visible = false;
      if (this.loungeRoomGroup) this.loungeRoomGroup.visible = false;
      this.scene.background = new THREE.Color(0x7dd3fc);
      this.scene.fog = new THREE.FogExp2(0xe0f2fe, 0.0012);
      this.hemiLight.color.setHex(0xfffdf5);
      this.hemiLight.groundColor.setHex(0xc8e2f8);
      this.hemiLight.intensity = 1.40;
      if (this.dirLight) {
        this.dirLight.color.setHex(0xfff1d6);
        this.dirLight.intensity = 1.35;
        this.dirLight.position.set(-45, 110, -80);
      }
    } else if (roomName === 'bomb_arena') {
      if (this.islandGroup) this.islandGroup.visible = false;
      if (this.studyRoomGroup) this.studyRoomGroup.visible = false;
      if (this.loungeRoomGroup) this.loungeRoomGroup.visible = false;
    } else if (roomName === 'fishing_tournament') {
      if (this.islandGroup) this.islandGroup.visible = false;
      if (this.studyRoomGroup) this.studyRoomGroup.visible = false;
      if (this.loungeRoomGroup) this.loungeRoomGroup.visible = false;
      this.scene.background = new THREE.Color(0x93d9f8);
      this.scene.fog = new THREE.FogExp2(0xdbeafe, 0.0052);
      this.hemiLight.color.setHex(0xfff8e7);
      this.hemiLight.groundColor.setHex(0x5eead4);
      this.hemiLight.intensity = 1.38;
      if (this.dirLight) {
        this.dirLight.color.setHex(0xffe7ba);
        this.dirLight.intensity = 1.45;
        this.dirLight.position.set(-32, 56, -48);
      }
    } else if (roomName === 'party_random') {
      if (this.islandGroup) this.islandGroup.visible = false;
      if (this.studyRoomGroup) this.studyRoomGroup.visible = false;
      if (this.loungeRoomGroup) this.loungeRoomGroup.visible = false;
      this.scene.background = new THREE.Color(0x93c5fd);
      this.scene.fog = new THREE.FogExp2(0xe0e7ff, 0.0025);
    } else {
      // island
      if (this.islandGroup) this.islandGroup.visible = true;
      if (this.studyRoomGroup) this.studyRoomGroup.visible = false;
      if (this.loungeRoomGroup) this.loungeRoomGroup.visible = false;
      this.applyIslandSeasonImmediate();
    }
  }

  // =========================================================================
  // 5-SEASON DYNAMIC WEATHER & SCENERY SYSTEM FOR ECO ISLAND
  // Auto-cycles Xuân -> Hạ -> Mưa -> Thu -> Đông every 75s with smooth morph!
  // =========================================================================
  buildIslandWeatherSystem() {
    this.islandSeasonOrder = ['spring', 'summer', 'rainy', 'autumn', 'winter'];
    this.islandSeasonConfigs = {
      spring: {
        key: 'spring',
        label: '🌸 Mùa Xuân',
        toast: '🌸 Mùa Xuân đã về — hoa anh đào rơi nhẹ khắp Đảo Sinh Thái!',
        pillBg: 'rgba(255, 241, 246, 0.94)',
        pillColor: '#9d174d',
        sky: 0xd7ede2,
        fog: 0xd9f0e8,
        fogDensity: 0.0062,
        grass: 0x7bc038,
        hemiSky: 0xffecd2,
        hemiGround: 0x8cb369,
        hemiInt: 0.85,
        dirColor: 0xfffae6,
        dirInt: 1.05,
        cloudColor: 0xffffff,
        cloudSpeedMult: 1.0,
        windSway: 1.0,
        flowerScale: 1.0,
        treePalette: null // restores original spring greens & sakura pinks!
      },
      summer: {
        key: 'summer',
        label: '☀️ Mùa Hạ',
        toast: '☀️ Mùa Hạ nắng vàng rực rỡ — trời xanh trong & ánh nắng lấp lánh!',
        pillBg: 'rgba(254, 249, 195, 0.95)',
        pillColor: '#92400e',
        sky: 0x7dd3fc,
        fog: 0xbae6fd,
        fogDensity: 0.0040,
        grass: 0x5ab532,
        hemiSky: 0xe0f2fe,
        hemiGround: 0x65a30d,
        hemiInt: 1.0,
        dirColor: 0xfff3c4,
        dirInt: 1.38,
        cloudColor: 0xfffef5,
        cloudSpeedMult: 0.9,
        windSway: 0.85,
        flowerScale: 1.18,
        treePalette: [0x15803d, 0x16a34a, 0x22c55e, 0x2d6a4f, 0x40916c]
      },
      rainy: {
        key: 'rainy',
        label: '🌧️ Mùa Mưa',
        toast: '🌧️ Mùa Mưa rào bất chợt ghé đảo — tiếng gió mát & mây giăng kín trời!',
        pillBg: 'rgba(224, 242, 254, 0.94)',
        pillColor: '#075985',
        sky: 0x8ea4ba,
        fog: 0x9eb2c4,
        fogDensity: 0.0072,
        grass: 0x4f9147,
        hemiSky: 0xbcd0e2,
        hemiGround: 0x4c6275,
        hemiInt: 0.90,
        dirColor: 0xe2e8f0,
        dirInt: 0.84,
        cloudColor: 0xcbd5e1,
        cloudSpeedMult: 2.0,
        windSway: 1.95,
        flowerScale: 0.9,
        treePalette: [0x1b4332, 0x2d6a4f, 0x1e5631, 0x2b5944, 0x355c47]
      },
      autumn: {
        key: 'autumn',
        label: '🍂 Mùa Thu',
        toast: '🍂 Mùa Thu lá vàng đỏ phủ kín lối — hoàng hôn ấm áp trên Đảo Sinh Thái!',
        pillBg: 'rgba(255, 237, 213, 0.95)',
        pillColor: '#9a3412',
        sky: 0xf7c59f,
        fog: 0xf6d3b3,
        fogDensity: 0.0072,
        grass: 0xa39e37,
        hemiSky: 0xffe0b2,
        hemiGround: 0xa16207,
        hemiInt: 0.88,
        dirColor: 0xffbe76,
        dirInt: 1.15,
        cloudColor: 0xfde4cf,
        cloudSpeedMult: 1.35,
        windSway: 1.55,
        flowerScale: 0.8,
        treePalette: [0xea580c, 0xdc2626, 0xeab308, 0xd97706, 0xb45309]
      },
      winter: {
        key: 'winter',
        label: '❄️ Mùa Đông',
        toast: '❄️ Mùa Đông tuyết trắng phủ đầy đảo — ngồi sưởi lửa trại thật ấm áp!',
        pillBg: 'rgba(241, 245, 249, 0.96)',
        pillColor: '#1e3a8a',
        sky: 0xcbd5e1,
        fog: 0xdbeafe,
        fogDensity: 0.0092,
        grass: 0xe8f1f8,
        hemiSky: 0xf0f9ff,
        hemiGround: 0x94a3b8,
        hemiInt: 0.95,
        dirColor: 0xe0f2fe,
        dirInt: 0.96,
        cloudColor: 0xe2e8f0,
        cloudSpeedMult: 1.1,
        windSway: 1.15,
        flowerScale: 0.01,
        treePalette: [0xdcecf7, 0xc3ddec, 0xeef6fc, 0x9ec5dc, 0xd1e5f2]
      }
    };

    this.islandSeason = 'spring';
    this.islandSeasonTimer = 0;
    this.islandSeasonDuration = 300; // Auto-change every 5 minutes (300 seconds)!
    this.islandSeasonAuto = true;
    this.islandLightningTimer = 14;
    this.islandLightningFlash = 0;
    this.onIslandSeasonChange = null;

    this.islandWeatherGroup = new THREE.Group();
    this.islandGroup.add(this.islandWeatherGroup);

    // 1. Rain Streaks (520 diagonal fast rain lines + ground splash rings across 64m island)
    const rainCount = 520;
    const rainPositions = new Float32Array(rainCount * 6);
    this._rainDrops = [];
    for (let i = 0; i < rainCount; i++) {
      const x = (Math.random() - 0.5) * 118;
      const y = Math.random() * 26;
      const z = (Math.random() - 0.5) * 118;
      const spd = 22 + Math.random() * 10;
      this._rainDrops.push({ x, y, z, spd });
      rainPositions[i * 6 + 0] = x;
      rainPositions[i * 6 + 1] = y;
      rainPositions[i * 6 + 2] = z;
      rainPositions[i * 6 + 3] = x - 0.22;
      rainPositions[i * 6 + 4] = y - 1.15;
      rainPositions[i * 6 + 5] = z + 0.12;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: 0xcbe8ff, transparent: true, opacity: 0.62 });
    this.islandRainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.islandRainLines.visible = false;
    this.islandWeatherGroup.add(this.islandRainLines);

    // Ground rain splash rings
    this._rainRipples = [];
    const ripGeo = new THREE.RingGeometry(0.12, 0.22, 12);
    ripGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(ripGeo, new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65, side: THREE.DoubleSide }));
      m.position.set((Math.random() - 0.5) * 56, 0.04, (Math.random() - 0.5) * 56);
      m.visible = false;
      this.islandWeatherGroup.add(m);
      this._rainRipples.push({ mesh: m, age: Math.random(), dur: 0.45 + Math.random() * 0.3 });
    }

    // 2. Winter Snowflakes (420 drifting flakes across 64m island)
    const snowCount = 420;
    const snowPos = new Float32Array(snowCount * 3);
    this._snowData = [];
    for (let i = 0; i < snowCount; i++) {
      const x = (Math.random() - 0.5) * 120;
      const y = Math.random() * 24;
      const z = (Math.random() - 0.5) * 120;
      snowPos[i * 3 + 0] = x;
      snowPos[i * 3 + 1] = y;
      snowPos[i * 3 + 2] = z;
      this._snowData.push({ spd: 1.6 + Math.random() * 1.4, phase: Math.random() * Math.PI * 2 });
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    const snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, transparent: true, opacity: 0.92 });
    this.islandSnowPoints = new THREE.Points(snowGeo, snowMat);
    this.islandSnowPoints.visible = false;
    this.islandWeatherGroup.add(this.islandSnowPoints);

    // 3. Spring Sakura Petals (160 fluttering pink petals)
    this.islandSakuraGroup = new THREE.Group();
    this._sakuraPetals = [];
    const petalGeo = new THREE.PlaneGeometry(0.24, 0.16);
    const petalMats = [0xffb7c5, 0xffccd5, 0xffd6e0].map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    for (let i = 0; i < 160; i++) {
      const p = new THREE.Mesh(petalGeo, petalMats[i % petalMats.length]);
      p.position.set((Math.random() - 0.5) * 76, 1.5 + Math.random() * 16, (Math.random() - 0.5) * 76);
      this.islandSakuraGroup.add(p);
      this._sakuraPetals.push({ mesh: p, spdY: 0.75 + Math.random() * 0.65, driftX: 0.7 + Math.random() * 0.6, phase: Math.random() * Math.PI * 2 });
    }
    this.islandSakuraGroup.visible = true;
    this.islandWeatherGroup.add(this.islandSakuraGroup);

    // 4. Autumn Maple Leaves (160 swirling orange/red/gold leaves)
    this.islandAutumnGroup = new THREE.Group();
    this._autumnLeaves = [];
    const leafGeo = new THREE.PlaneGeometry(0.32, 0.22);
    const leafMats = [0xea580c, 0xdc2626, 0xeab308, 0xf97316].map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    for (let i = 0; i < 160; i++) {
      const lf = new THREE.Mesh(leafGeo, leafMats[i % leafMats.length]);
      lf.position.set((Math.random() - 0.5) * 78, 1.5 + Math.random() * 16, (Math.random() - 0.5) * 78);
      this.islandAutumnGroup.add(lf);
      this._autumnLeaves.push({ mesh: lf, spdY: 1.0 + Math.random() * 0.85, driftX: 1.1 + Math.random() * 0.9, phase: Math.random() * Math.PI * 2 });
    }
    this.islandAutumnGroup.visible = false;
    this.islandWeatherGroup.add(this.islandAutumnGroup);

    // 5. Summer Golden Sun-Motes (120 warm floating sparkles)
    const moteCount = 120;
    const motePos = new Float32Array(moteCount * 3);
    this._summerMotes = [];
    for (let i = 0; i < moteCount; i++) {
      const x = (Math.random() - 0.5) * 74;
      const y = 0.8 + Math.random() * 8.5;
      const z = (Math.random() - 0.5) * 74;
      motePos[i * 3 + 0] = x;
      motePos[i * 3 + 1] = y;
      motePos[i * 3 + 2] = z;
      this._summerMotes.push({ baseY: y, phase: Math.random() * Math.PI * 2, spd: 0.8 + Math.random() * 0.9 });
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({ color: 0xfef08a, size: 0.24, transparent: true, opacity: 0.85 });
    this.islandSummerMotes = new THREE.Points(moteGeo, moteMat);
    this.islandSummerMotes.visible = false;
    this.islandWeatherGroup.add(this.islandSummerMotes);

    // Set initial season synchronized to global 5-minute clock (same season for all players!)
    this._targetSkyCol = new THREE.Color(0xd7ede2);
    this._targetFogCol = new THREE.Color(0xd9f0e8);
    this._targetGrassCol = new THREE.Color(0x7bc038);
    this._targetHemiSky = new THREE.Color(0xffecd2);
    this._targetHemiGnd = new THREE.Color(0x8cb369);
    this._targetDirCol = new THREE.Color(0xfffae6);
    this._targetCloudCol = new THREE.Color(0xffffff);
    const initialSyncedKey = this.getSyncedIslandSeasonKey();
    this.setIslandSeason(initialSyncedKey, true, false);
  }

  getSyncedIslandSeasonKey() {
    const durMs = (this.islandSeasonDuration || 300) * 1000;
    const idx = Math.floor(Date.now() / durMs) % this.islandSeasonOrder.length;
    return this.islandSeasonOrder[idx];
  }

  getIslandSeasonInfo() {
    const cfg = (this.islandSeasonConfigs && this.islandSeasonConfigs[this.islandSeason]) || { key: 'spring', label: '🌸 Mùa Xuân' };
    const durMs = (this.islandSeasonDuration || 300) * 1000;
    const remaining = Math.max(0, Math.ceil((durMs - (Date.now() % durMs)) / 1000));
    return { ...cfg, remainingSec: remaining, auto: true };
  }

  setIslandSeason(seasonKey, immediate = false, notify = true) {
    if (!this.islandSeasonConfigs || !this.islandSeasonConfigs[seasonKey]) return;
    this.islandSeason = seasonKey;
    this.islandSeasonTimer = 0;
    const cfg = this.islandSeasonConfigs[seasonKey];

    this._targetSkyCol.setHex(cfg.sky);
    this._targetFogCol.setHex(cfg.fog);
    this._targetGrassCol.setHex(cfg.grass);
    this._targetHemiSky.setHex(cfg.hemiSky);
    this._targetHemiGnd.setHex(cfg.hemiGround);
    this._targetDirCol.setHex(cfg.dirColor);
    this._targetCloudCol.setHex(cfg.cloudColor);

    // Toggle seasonal particle systems
    if (this.islandSakuraGroup) this.islandSakuraGroup.visible = (seasonKey === 'spring');
    if (this.islandSummerMotes) this.islandSummerMotes.visible = (seasonKey === 'summer');
    if (this.islandRainLines) this.islandRainLines.visible = (seasonKey === 'rainy');
    if (this._rainRipples) this._rainRipples.forEach(r => { r.mesh.visible = (seasonKey === 'rainy'); });
    if (this.islandAutumnGroup) this.islandAutumnGroup.visible = (seasonKey === 'autumn');
    if (this.islandSnowPoints) this.islandSnowPoints.visible = (seasonKey === 'winter');

    // Update wildflower visibility/scale (winter hides flowers beneath snow!)
    if (this.islandFlowers) {
      const showFlowers = cfg.flowerScale > 0.05;
      for (const fl of this.islandFlowers) {
        fl.visible = showFlowers;
        if (showFlowers) fl.scale.setScalar(cfg.flowerScale);
      }
    }

    if (immediate) {
      this.applyIslandSeasonImmediate();
    }

    if (notify && typeof this.onIslandSeasonChange === 'function') {
      this.onIslandSeasonChange(this.getIslandSeasonInfo());
    }
  }

  applyIslandSeasonImmediate() {
    const cfg = this.islandSeasonConfigs && this.islandSeasonConfigs[this.islandSeason];
    if (!cfg) return;
    if (this.currentRoom === 'island') {
      this.scene.background = new THREE.Color(cfg.sky);
      this.scene.fog = new THREE.FogExp2(cfg.fog, cfg.fogDensity);
      this.hemiLight.color.setHex(cfg.hemiSky);
      this.hemiLight.groundColor.setHex(cfg.hemiGround);
      this.hemiLight.intensity = cfg.hemiInt;
      if (this.dirLight) {
        this.dirLight.color.setHex(cfg.dirColor);
        this.dirLight.intensity = cfg.dirInt;
      }
    }
    if (this.grassMesh && this.grassMesh.material) {
      this.grassMesh.material.color.setHex(cfg.grass);
    }
    if (this.islandCloudMat) {
      this.islandCloudMat.color.setHex(cfg.cloudColor);
    }
    if (this.islandTreesFoliage) {
      for (const t of this.islandTreesFoliage) {
        if (!cfg.treePalette) {
          t.mat.color.copy(t.springColor);
        } else {
          t.mat.color.setHex(cfg.treePalette[t.idx % cfg.treePalette.length]);
        }
      }
    }
  }

  cycleIslandSeason(manual = true) {
    if (!this.islandSeasonOrder) return;
    if (manual) this.islandSeasonAuto = false;
    const idx = this.islandSeasonOrder.indexOf(this.islandSeason);
    const nextKey = this.islandSeasonOrder[(idx + 1) % this.islandSeasonOrder.length];
    this.setIslandSeason(nextKey, false, true);
    return this.getIslandSeasonInfo();
  }

  updateIslandSeasonAndWeather(delta) {
    if (this.currentRoom !== 'island' || !this.islandSeasonConfigs) return;
    const dt = Math.min(delta, 0.05);
    const cfg = this.islandSeasonConfigs[this.islandSeason];
    if (!cfg) return;

    // 1. Synchronized 5-Minute Global Season Cycle (active while islandSeasonAuto is true!)
    if (this.islandSeasonAuto) {
      const expectedSeason = this.getSyncedIslandSeasonKey();
      if (expectedSeason !== this.islandSeason) {
        this.setIslandSeason(expectedSeason, false, true);
        return;
      }
    }

    // 2. Smoothly morph sky, fog, lights, grass, clouds & tree foliage (~3s transition!)
    const lerpT = Math.min(1, dt * 1.45);
    if (this.scene.background && this.scene.background.isColor) {
      this.scene.background.lerp(this._targetSkyCol, lerpT);
    }
    if (this.scene.fog && this.scene.fog.isFogExp2) {
      this.scene.fog.color.lerp(this._targetFogCol, lerpT);
      this.scene.fog.density = THREE.MathUtils.lerp(this.scene.fog.density, cfg.fogDensity, lerpT);
    }
    this.hemiLight.color.lerp(this._targetHemiSky, lerpT);
    this.hemiLight.groundColor.lerp(this._targetHemiGnd, lerpT);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, cfg.hemiInt, lerpT);

    // Subtle lightning flash during Rainy season
    let flashBoost = 0;
    if (this.islandSeason === 'rainy') {
      this.islandLightningTimer -= dt;
      if (this.islandLightningTimer <= 0) {
        this.islandLightningFlash = 1.0;
        this.islandLightningTimer = 14 + Math.random() * 12;
      }
      if (this.islandLightningFlash > 0) {
        this.islandLightningFlash = Math.max(0, this.islandLightningFlash - dt * 5.5);
        flashBoost = this.islandLightningFlash * 1.6;
      }
    }
    if (this.dirLight) {
      this.dirLight.color.lerp(this._targetDirCol, lerpT);
      this.dirLight.intensity = THREE.MathUtils.lerp(this.dirLight.intensity, cfg.dirInt, lerpT) + flashBoost;
    }
    if (this.grassMesh && this.grassMesh.material) {
      this.grassMesh.material.color.lerp(this._targetGrassCol, lerpT);
    }
    if (this.islandCloudMat) {
      this.islandCloudMat.color.lerp(this._targetCloudCol, lerpT);
    }
    if (this.islandTreesFoliage) {
      const tmpCol = this._tmpSeasonCol || (this._tmpSeasonCol = new THREE.Color());
      for (const t of this.islandTreesFoliage) {
        if (!cfg.treePalette) {
          t.mat.color.lerp(t.springColor, lerpT);
        } else {
          tmpCol.setHex(cfg.treePalette[t.idx % cfg.treePalette.length]);
          t.mat.color.lerp(tmpCol, lerpT);
        }
      }
    }

    // 3. Animate Active Weather Particles
    if (this.islandSeason === 'spring' && this._sakuraPetals) {
      for (const p of this._sakuraPetals) {
        p.mesh.position.y -= p.spdY * dt;
        p.mesh.position.x += (p.driftX + Math.sin(this.animTime * 1.8 + p.phase) * 0.65) * dt;
        p.mesh.position.z += Math.cos(this.animTime * 1.4 + p.phase) * 0.45 * dt;
        p.mesh.rotation.x += dt * 1.6;
        p.mesh.rotation.y += dt * 1.3;
        if (p.mesh.position.y < 0.05) {
          p.mesh.position.set((Math.random() - 0.5) * 76, 15 + Math.random() * 4, (Math.random() - 0.5) * 76);
        }
      }
    } else if (this.islandSeason === 'summer' && this.islandSummerMotes && this._summerMotes) {
      const arr = this.islandSummerMotes.geometry.attributes.position.array;
      for (let i = 0; i < this._summerMotes.length; i++) {
        const m = this._summerMotes[i];
        arr[i * 3 + 1] = m.baseY + Math.sin(this.animTime * m.spd + m.phase) * 0.85;
        arr[i * 3 + 0] += Math.cos(this.animTime * 0.6 + m.phase) * 0.35 * dt;
      }
      this.islandSummerMotes.geometry.attributes.position.needsUpdate = true;
    } else if (this.islandSeason === 'rainy' && this.islandRainLines && this._rainDrops) {
      const arr = this.islandRainLines.geometry.attributes.position.array;
      for (let i = 0; i < this._rainDrops.length; i++) {
        const d = this._rainDrops[i];
        d.y -= d.spd * dt;
        d.x -= 4.2 * dt;
        if (d.y < 0) {
          d.y = 22 + Math.random() * 6;
          d.x = (Math.random() - 0.5) * 90;
          d.z = (Math.random() - 0.5) * 90;
        }
        arr[i * 6 + 0] = d.x;
        arr[i * 6 + 1] = d.y;
        arr[i * 6 + 2] = d.z;
        arr[i * 6 + 3] = d.x - 0.24;
        arr[i * 6 + 4] = d.y - 1.25;
        arr[i * 6 + 5] = d.z + 0.12;
      }
      this.islandRainLines.geometry.attributes.position.needsUpdate = true;
      for (const r of this._rainRipples) {
        r.age += dt;
        if (r.age >= r.dur) {
          r.age = 0;
          r.mesh.position.set((Math.random() - 0.5) * 58, 0.04, (Math.random() - 0.5) * 58);
        }
        const prog = r.age / r.dur;
        r.mesh.scale.setScalar(0.5 + prog * 2.2);
        r.mesh.material.opacity = (1 - prog) * 0.65;
      }
    } else if (this.islandSeason === 'autumn' && this._autumnLeaves) {
      for (const lf of this._autumnLeaves) {
        lf.mesh.position.y -= lf.spdY * dt;
        lf.mesh.position.x += (lf.driftX + Math.sin(this.animTime * 2.2 + lf.phase) * 1.1) * dt;
        lf.mesh.position.z += Math.cos(this.animTime * 1.7 + lf.phase) * 0.7 * dt;
        lf.mesh.rotation.x += dt * 2.2;
        lf.mesh.rotation.z += dt * 1.9;
        if (lf.mesh.position.y < 0.05) {
          lf.mesh.position.set((Math.random() - 0.5) * 78, 15 + Math.random() * 5, (Math.random() - 0.5) * 78);
        }
      }
    } else if (this.islandSeason === 'winter' && this.islandSnowPoints && this._snowData) {
      const arr = this.islandSnowPoints.geometry.attributes.position.array;
      for (let i = 0; i < this._snowData.length; i++) {
        const s = this._snowData[i];
        arr[i * 3 + 1] -= s.spd * dt;
        arr[i * 3 + 0] += Math.sin(this.animTime * 1.2 + s.phase) * 0.75 * dt;
        arr[i * 3 + 2] += Math.cos(this.animTime * 0.9 + s.phase) * 0.45 * dt;
        if (arr[i * 3 + 1] < 0.05) {
          arr[i * 3 + 1] = 20 + Math.random() * 5;
          arr[i * 3 + 0] = (Math.random() - 0.5) * 92;
          arr[i * 3 + 2] = (Math.random() - 0.5) * 92;
        }
      }
      this.islandSnowPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  update(delta) {
    this.animTime += delta;
    if (!this.islandGroup || this.islandGroup.visible) {
    if (this.pondWaterUniforms) {
      this.pondWaterUniforms.uTime.value = this.animTime;
    }
    if (this.windmillRotor) {
      this.windmillRotor.rotation.z -= delta * 0.85;
    }
    if (this.lighthouseBeacon) {
      this.lighthouseBeacon.rotation.y += delta * 0.95;
    }
    if (this.fountainJets && this.fountainJets.length) {
      this.fountainJets.forEach((j) => {
        const cycle = (this.animTime * 1.45 + j.phase) % 1.0;
        const r = 0.25 + cycle * 1.65;
        const y = 2.05 + Math.sin(cycle * Math.PI) * 1.35 - cycle * 1.55;
        j.mesh.position.set(Math.cos(j.angle) * r, Math.max(0.42, y), Math.sin(j.angle) * r);
        const s = 0.7 + Math.sin(cycle * Math.PI) * 0.65;
        j.mesh.scale.setScalar(s);
      });
    }
    // 0.5. Cổng Bí Cảnh Trò Chơi (Swirling Mystic Vortex & Pulse Light)
    if (this.portalVortexMesh) {
      this.portalVortexMesh.rotation.z += delta * 1.6;
    }
    if (this.portalLight) {
      this.portalLight.intensity = 2.2 + Math.sin(this.animTime * 4.0) * 0.6;
    }


    // 0. Interactive Garden Double Swing Swaying (Independent 2 Slots)
    if (this.swingPivot1) {
      if (this.isPlayerOnSwing1 || (this.isPlayerOnSwing && !this.isPlayerOnSwing2)) {
        this.swingTime1 = (this.swingTime1 || 0) + delta * 2.2;
        this.swingPivot1.rotation.x = Math.sin(this.swingTime1) * 0.16;
      } else {
        this.swingTime1 = (this.swingTime1 || 0) + delta * 1.2;
        this.swingPivot1.rotation.x = Math.sin(this.swingTime1) * 0.025;
      }
    }
    if (this.swingPivot2) {
      if (this.isPlayerOnSwing2) {
        this.swingTime2 = (this.swingTime2 || 0) + delta * 2.2;
        this.swingPivot2.rotation.x = Math.sin(this.swingTime2 + 0.5) * 0.16;
      } else {
        this.swingTime2 = (this.swingTime2 || 0) + delta * 1.2;
        this.swingPivot2.rotation.x = Math.sin(this.swingTime2 + 0.8) * 0.025;
      }
    }

    // 1. Campfire Flame & Light Flicker
    if (this.flameMesh && this.fireLight) {
      const flicker = Math.sin(this.animTime * 14) * 0.08 + Math.cos(this.animTime * 23) * 0.04;
      this.flameMesh.scale.set(1 + flicker, 1 + flicker * 1.5, 1 + flicker);
      this.innerFlame.scale.set(1 - flicker, 1 + flicker, 1 - flicker);
      this.fireLight.intensity = 2.4 + Math.sin(this.animTime * 18) * 0.4;
    }

    // 2. Rising Embers
    if (this.emberPoints) {
      const pos = this.emberPoints.geometry.attributes.position.array;
      for (let i = 0; i < this.emberSpeeds.length; i++) {
        const info = this.emberSpeeds[i];
        pos[i * 3 + 1] += info.speedY * delta;
        info.wobble += info.wobbleSpeed * delta;
        pos[i * 3 + 0] += Math.sin(info.wobble) * 0.01;
        pos[i * 3 + 2] += Math.cos(info.wobble) * 0.01;

        if (pos[i * 3 + 1] > 3.0) {
          pos[i * 3 + 1] = 0.3;
          pos[i * 3 + 0] = (Math.random() - 0.5) * 0.8;
          pos[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
        }
      }
      this.emberPoints.geometry.attributes.position.needsUpdate = true;
    }

    // 3. Gentle Swaying Trees in the wind (scaled by current seasonal wind!)
    const windMult = (this.islandSeasonConfigs && this.islandSeasonConfigs[this.islandSeason]?.windSway) || 1.0;
    const cloudMult = (this.islandSeasonConfigs && this.islandSeasonConfigs[this.islandSeason]?.cloudSpeedMult) || 1.0;
    this.trees.forEach((tree, idx) => {
      const sway = Math.sin(this.animTime * (1.8 * Math.sqrt(windMult)) + idx) * (0.035 * windMult);
      tree.rotation.z = sway;
      tree.rotation.x = sway * 0.5;
    });

    // 4. Drifting Clouds in the sky
    this.clouds.forEach((cloud) => {
      cloud.angle += cloud.speed * cloudMult * delta;
      cloud.group.position.x = Math.cos(cloud.angle) * cloud.dist;
      cloud.group.position.z = Math.sin(cloud.angle) * cloud.dist;
    });

    // 4.5. 5-Season Dynamic Weather & Scenery Morph on Đảo Sinh Thái
    this.updateIslandSeasonAndWeather(delta);

    // 5. Water gentle pulsation
    if (this.waterMesh) {
      this.waterMesh.position.y = -0.16 + Math.sin(this.animTime * 2) * 0.012;
    }

    // 6. Click Marker Ring expansion and fade
    if (this.markerTimer > 0) {
      this.markerTimer -= delta;
      const progress = 1 - (this.markerTimer / 0.8);
      this.clickMarker.scale.setScalar(0.4 + progress * 0.8);
      this.clickMarker.material.opacity = (1 - progress) * 0.9;
      if (this.markerTimer <= 0) {
        this.clickMarker.visible = false;
      }
    }

    // 7. Mushroom Squash & Spring recovery for all mushrooms
    this.bouncers.forEach(b => {
      if (b.squashTimer > 0 && b.capMesh) {
        b.squashTimer -= delta;
        const progress = 1 - Math.max(0, b.squashTimer) / 0.35;
        const sy = 0.45 + 0.55 * Math.sin(progress * Math.PI * 0.7);
        const sxz = 1.3 - 0.3 * Math.sin(progress * Math.PI * 0.7);
        b.capMesh.scale.set(sxz, sy, sxz);
        if (b.squashTimer <= 0) {
          b.capMesh.scale.set(1, 1, 1);
        }
      }
    });

    // 7.5. Dynamic Flowing Waterfall UV & Splash Animation
    if (this.waterfallTex) {
      this.waterfallTex.offset.y -= delta * 1.85;
    }
    if (this.waterfallFoamDisc) {
      const pScale = 1.0 + Math.sin(this.animTime * 8) * 0.07;
      this.waterfallFoamDisc.scale.set(pScale, pScale, 1.0);
      this.waterfallFoamDisc.rotation.z += delta * 0.35;
    }
    if (this.waterfallOuterRipple) {
      const rScale = 1.0 + Math.sin(this.animTime * 5 + 1.2) * 0.12;
      this.waterfallOuterRipple.scale.set(rScale, rScale, 1.0);
    }
    if (this.waterfallSideFoams) {
      this.waterfallSideFoams.forEach((sf, sIdx) => {
        const sScale = 1.0 + Math.sin(this.animTime * 8 + sIdx * 1.5) * 0.08;
        sf.scale.set(sScale, sScale, 1.0);
        sf.rotation.z += delta * (sIdx === 0 ? 0.35 : -0.35);
      });
    }
    if (this.waterfallPuffs) {
      this.waterfallPuffs.forEach(p => {
        p.mesh.position.y += delta * p.speedY;
        p.mesh.position.x += Math.sin(this.animTime * 3 + p.seed) * 0.005;
        p.mesh.position.z += Math.cos(this.animTime * 3 + p.seed) * 0.005;
        const progress = Math.max(0, Math.min(1.0, (p.mesh.position.y - 0.05) / 1.6));
        p.mesh.scale.setScalar(p.baseScale * (1 + progress * 1.1));
        p.mesh.material.opacity = Math.max(0, (1 - progress) * 0.40);
        if (p.mesh.position.y > 1.65) {
          p.mesh.position.y = 0.05;
          p.mesh.position.x = 0.35 + (Math.random() - 0.5) * 1.5;
          p.mesh.position.z = (Math.random() - 0.5) * 1.6;
        }
      });
    }

    // 8. Play Together Swimming Lake Fish Shadows
    this.updateLakeFish(delta);



    // 9. Update Fishing Splash particles & foaming water ripples
    if (this.activeSplashes) {
      for (let i = this.activeSplashes.length - 1; i >= 0; i--) {
        const s = this.activeSplashes[i];
        s.time += delta;
        const progress = Math.min(1.0, s.time / s.duration);

        const posAttr = s.geo.attributes.position;
        const posArray = posAttr.array;

        for (let j = 0; j < s.velocities.length; j++) {
          const vel = s.velocities[j];
          vel.vy -= 9.8 * delta; // Gravity pull down
          posArray[j * 3 + 0] += vel.vx * delta;
          posArray[j * 3 + 1] = Math.max(0, posArray[j * 3 + 1] + vel.vy * delta);
          posArray[j * 3 + 2] += vel.vz * delta;
        }
        posAttr.needsUpdate = true;

        // Expand & fade shockwave ring
        const ringScale = 1.0 + progress * 3.2;
        s.ring.scale.set(ringScale, ringScale, 1.0);
        s.ringMat.opacity = Math.max(0, (1 - progress) * 0.88);
        s.mat.opacity = Math.max(0, (1 - progress) * 0.95);

        if (s.time >= s.duration) {
          this.scene.remove(s.group);
          s.geo.dispose();
          s.mat.dispose();
          s.ring.geometry.dispose();
          s.ringMat.dispose();
          this.activeSplashes.splice(i, 1);
        }
      }
    }
    }

    // 10. Multi-Room & Grand Library Procedural Animations
    if (this.currentRoom === 'study' || (this.studyRoomGroup && this.studyRoomGroup.visible)) {
      if (this.studyPomodoroMesh) {
        this.studyPomodoroMesh.rotation.y += delta * 0.4;
      }
      if (this.owlNPCGroup) {
        this.owlNPCGroup.rotation.y = Math.sin(this.animTime * 1.2) * 0.15;
      }
      // Animated 3D Smart TV Remote Halo & Indicator
      if (this.studyTVRemoteHolo) {
        this.studyTVRemoteHolo.rotation.y += delta * 1.8;
        this.studyTVRemoteHolo.position.y = 0.28 + Math.sin(this.animTime * 3.2) * 0.04;
      }
      // Fireplace crackling flames & warm flicker
      if (this.libraryFireOuter && this.libraryFireInner && this.libraryFireLight) {
        const fl = Math.sin(this.animTime * 13) * 0.09 + Math.cos(this.animTime * 21) * 0.05;
        this.libraryFireOuter.scale.set(1 + fl, 1 + fl * 1.4, 1 + fl);
        this.libraryFireInner.scale.set(1 - fl * 0.8, 1 + fl * 1.1, 1 - fl * 0.8);
        this.libraryFireLight.intensity = 2.0 + Math.sin(this.animTime * 15) * 0.35;
      }
      // Sleeping Library Cat gentle breathing & rhythmic tail twitch
      if (this.librarySleepingCat) {
        this.librarySleepingCat.scale.y = 1.0 + Math.sin(this.animTime * 2.1) * 0.045;
      }
      if (this.libraryCatTail) {
        this.libraryCatTail.rotation.z = Math.sin(this.animTime * 1.6) * 0.08;
      }
      // Cafe Espresso rising steam puffs
      if (this.librarySteamPuffs && this.librarySteamPuffs.length) {
        this.librarySteamPuffs.forEach((p) => {
          const cycle = (this.animTime * 0.65 + p.offset) % 1.0;
          p.mesh.position.y = p.baseY + cycle * 0.85;
          p.mesh.scale.setScalar(0.55 + cycle * 0.85);
          p.mesh.material.opacity = (1.0 - cycle) * 0.42;
        });
      }
      // Outdoor Window Raindrops & Snowflakes
      if (this.libraryRainPoints && this.libraryRainPoints.visible) {
        const pos = this.libraryRainPoints.geometry.attributes.position.array;
        for (let i = 0; i < pos.length; i += 3) {
          pos[i + 1] -= delta * 11.5;
          pos[i + 2] += delta * 1.6;
          if (pos[i + 1] < 0.8) {
            pos[i + 1] = 9.2;
            pos[i + 2] = (Math.random() - 0.5) * 14.0;
          }
        }
        this.libraryRainPoints.geometry.attributes.position.needsUpdate = true;
      }
      if (this.librarySnowPoints && this.librarySnowPoints.visible) {
        const pos = this.librarySnowPoints.geometry.attributes.position.array;
        for (let i = 0; i < pos.length; i += 3) {
          pos[i + 1] -= delta * 1.8;
          pos[i + 2] += Math.sin(this.animTime * 1.4 + i) * delta * 0.7;
          if (pos[i + 1] < 0.8) {
            pos[i + 1] = 9.2;
            pos[i + 2] = (Math.random() - 0.5) * 14.0;
          }
        }
        this.librarySnowPoints.geometry.attributes.position.needsUpdate = true;
      }
      // Update in-world 3D TV Screen Live Projection
      this.updateStudyTV(delta);
    } else if (this.currentRoom === 'lounge') {
      if (this.mushroomNPCGroup) {
        this.mushroomNPCGroup.position.y = Math.sin(this.animTime * 2.8) * 0.05;
      }
    } else if (this.currentRoom === 'island') {
      if (this.islandNPCGroup) {
        this.islandNPCGroup.rotation.y = Math.sin(this.animTime * 1.5) * 0.1;
      }
    }
  }

  updateStudyLeaderboardTexture(topList) {
    if (!this.lCtx || !this.lbTex) return;
    const ctx = this.lCtx;
    ctx.fillStyle = '#1e272e';
    ctx.fillRect(0, 0, 512, 340);
    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 28px Quicksand, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🏆 BẢNG VÀNG SIÊNG NĂNG', 256, 45);
    ctx.fillStyle = '#0be881';
    ctx.font = 'bold 20px Quicksand, sans-serif';
    ctx.fillText('Top Thời Gian Tập Trung Pomodoro', 256, 85);

    ctx.fillStyle = '#feffff';
    ctx.font = '18px Quicksand, sans-serif';
    const fmtFocus = (u) => {
      if (!u) return 'Đang cập nhật...';
      const sec = u.studyTimeSeconds !== undefined ? u.studyTimeSeconds : ((u.studyTimeMinutes || 0) * 60);
      const mins = Math.floor(sec / 60);
      const rem = sec % 60;
      const tStr = mins > 0 ? (rem > 0 ? `${mins}p ${rem}s` : `${mins} phút`) : `${rem} giây`;
      return `${u.displayName} (${tStr} ⏱️)`;
    };
    const top1 = fmtFocus(topList && topList[0]);
    const top2 = fmtFocus(topList && topList[1]);
    const top3 = fmtFocus(topList && topList[2]);

    ctx.fillText(`🥇 Top 1: ${top1}`, 256, 135);
    ctx.fillText(`🥈 Top 2: ${top2}`, 256, 175);
    ctx.fillText(`🥉 Top 3: ${top3}`, 256, 215);

    ctx.fillStyle = '#ff5e57';
    ctx.font = 'bold 18px Quicksand, sans-serif';
    ctx.fillText('🍅 Đổi phụ kiện: Kính Cận • Mũ Cử Nhân', 256, 275);
    ctx.fillStyle = '#0fbcf9';
    ctx.font = '16px Quicksand, sans-serif';
    ctx.fillText('Nhấn chuột vào bảng để xem chi tiết', 256, 310);

    this.lbTex.needsUpdate = true;
  }
}
