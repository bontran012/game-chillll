import * as THREE from '/three/build/three.module.js';

export class CozyWorld {
  constructor(scene) {
    this.scene = scene;
    this.animTime = 0;
    this.trees = [];
    this.clouds = [];
    this.fireflies = [];
    this.currentRoom = 'island';
    this.sitSpots = [];
    this.bouncers = [];
    this.mushroomCaps = [];
    this.activeSplashes = [];
    this.npcs = [];

    this.buildSkyAndLights();
    this.buildIsland();
    this.buildCampfire();
    this.buildPond();
    this.buildPicnicArea();
    this.buildLookoutDeck();
    this.buildSteppingStones();
    this.buildLanterns();
    this.buildDecorations();
    this.buildClouds();
    this.buildClickMarker();

    // 3D Multi-Room Spaces & AI NPCs
    this.buildStudyRoom();
    this.buildGameLounge();
    this.buildIslandNPC();
  }

  buildSkyAndLights() {
    // 1. Soft Ambient Sky Light
    this.hemiLight = new THREE.HemisphereLight(0xffecd2, 0x8cb369, 0.75);
    this.scene.add(this.hemiLight);

    // 2. Warm Sun Light (Expanded coverage for bigger island)
    this.dirLight = new THREE.DirectionalLight(0xfffae6, 0.92);
    this.dirLight.position.set(28, 42, 22);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.camera.near = 0.5;
    this.dirLight.shadow.camera.far = 120;
    const d = 32;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    // Warm Fog for dreamy depth
    this.scene.fog = new THREE.FogExp2(0xd6e8e8, 0.016);
  }

  buildIsland() {
    this.islandGroup = new THREE.Group();
    this.scene.add(this.islandGroup);

    // 1. Top Green Grass Plateau (Radius 25m) with a natural recessed pond cutout hole at (-9.5, 7.5)
    const islandShape = new THREE.Shape();
    islandShape.absarc(0, 0, 25, 0, Math.PI * 2, false);

    const pondHole = new THREE.Path();
    pondHole.absarc(-9.5, 7.5, 4.8, 0, Math.PI * 2, true);
    islandShape.holes.push(pondHole);

    const grassGeo = new THREE.ExtrudeGeometry(islandShape, {
      depth: 1.4,
      bevelEnabled: false,
      curveSegments: 48
    });
    grassGeo.rotateX(Math.PI / 2);
    // After rotateX(Math.PI / 2), the geometry top is at y=0, bottom is at y=-1.4
    const grassMat = new THREE.MeshToonMaterial({
      color: 0x80b918,
      roughness: 0.8
    });
    this.grassMesh = new THREE.Mesh(grassGeo, grassMat);
    this.grassMesh.position.y = 0;
    this.grassMesh.receiveShadow = true;
    this.islandGroup.add(this.grassMesh);

    // Soft Dirt / Cliff Base tapering downward
    const cliffGeo = new THREE.ConeGeometry(24.2, 16, 36);
    const cliffMat = new THREE.MeshToonMaterial({
      color: 0x9c6644,
      roughness: 0.9
    });
    const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
    cliffMesh.rotation.x = Math.PI;
    cliffMesh.position.y = -10.5;
    cliffMesh.receiveShadow = true;
    this.islandGroup.add(cliffMesh);

    // Stone rim segments on edges (36 rocks around perimeter)
    const rimMat = new THREE.MeshToonMaterial({ color: 0x7f7f7f });
    for (let i = 0; i < 36; i++) {
      const angle = (i / 36) * Math.PI * 2;
      const r = 24.4 + Math.random() * 0.7;
      const rockGeo = new THREE.DodecahedronGeometry(0.6 + Math.random() * 0.5, 0);
      const rock = new THREE.Mesh(rockGeo, rimMat);
      rock.position.set(Math.cos(angle) * r, -0.4, Math.sin(angle) * r);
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
    this.fireLight.castShadow = true;
    this.campfireGroup.add(this.fireLight);

    // Rising Embers
    this.buildEmbers();

    // 4 Cozy Sitting Logs around the fire
    const sitLogMat = new THREE.MeshToonMaterial({ color: 0x7f4f24 });
    const logDistances = [
      { x: 0, z: -2.6, rot: 0 },
      { x: 2.6, z: 0, rot: Math.PI / 2 },
      { x: 0, z: 2.6, rot: 0 },
      { x: -2.6, z: 0, rot: Math.PI / 2 }
    ];

    logDistances.forEach((pos, idx) => {
      const benchGeo = new THREE.CylinderGeometry(0.25, 0.28, 2.0, 10);
      const bench = new THREE.Mesh(benchGeo, sitLogMat);
      bench.rotation.z = Math.PI / 2;
      bench.rotation.y = pos.rot;
      bench.position.set(pos.x, 0.22, pos.z);
      bench.castShadow = true;
      bench.receiveShadow = true;
      this.campfireGroup.add(bench);

      this.sitSpots.push({
        id: `fire-bench-${idx}`,
        x: pos.x,
        z: pos.z,
        lookX: 0,
        lookZ: 0
      });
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

  buildPond() {
    this.pondGroup = new THREE.Group();
    this.pondGroup.position.set(-9.5, 0, 7.5);
    this.islandGroup.add(this.pondGroup);

    // 1. Sandy Shore & Beach Ring around Pond (blending grass rim with water)
    const shoreGeo = new THREE.RingGeometry(4.6, 5.7, 48);
    const shoreMat = new THREE.MeshToonMaterial({
      color: 0xe5d0aa,
      roughness: 0.9,
      side: THREE.DoubleSide
    });
    this.shoreMesh = new THREE.Mesh(shoreGeo, shoreMat);
    this.shoreMesh.rotation.x = -Math.PI / 2;
    this.shoreMesh.position.y = 0.02;
    this.shoreMesh.receiveShadow = true;
    this.pondGroup.add(this.shoreMesh);

    // Inner sloping sandy bank
    const bankGeo = new THREE.CylinderGeometry(4.8, 4.3, 0.35, 36, 1, true);
    const bankMat = new THREE.MeshToonMaterial({
      color: 0xd4bc92,
      roughness: 0.95,
      side: THREE.DoubleSide
    });
    const bankMesh = new THREE.Mesh(bankGeo, bankMat);
    bankMesh.position.y = -0.17;
    bankMesh.receiveShadow = true;
    this.pondGroup.add(bankMesh);

    // River pebbles and smooth stepping stones along the shore
    const pebbleMat = new THREE.MeshToonMaterial({ color: 0x9e9e9e });
    const sandPebbleMat = new THREE.MeshToonMaterial({ color: 0xc4b59d });
    for (let p = 0; p < 28; p++) {
      const a = (p / 28) * Math.PI * 2;
      const r = 4.7 + Math.random() * 0.8;
      const mat = p % 2 === 0 ? pebbleMat : sandPebbleMat;
      const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15 + Math.random() * 0.16, 0), mat);
      pebble.position.set(Math.cos(a) * r, 0.04, Math.sin(a) * r);
      pebble.rotation.set(Math.random(), Math.random(), Math.random());
      this.pondGroup.add(pebble);
    }

    // 2. Recessed Pond Bed Basin (Đáy hồ nước)
    const bedGeo = new THREE.CylinderGeometry(4.3, 3.8, 0.5, 32);
    const bedMat = new THREE.MeshToonMaterial({
      color: 0x16324f,
      roughness: 0.95
    });
    this.pondBedMesh = new THREE.Mesh(bedGeo, bedMat);
    this.pondBedMesh.position.y = -0.52;
    this.pondBedMesh.receiveShadow = true;
    this.pondGroup.add(this.pondBedMesh);

    // 3. Shimmering Transparent Water Surface (Submerged at y = -0.16)
    const waterGeo = new THREE.CylinderGeometry(4.75, 4.75, 0.06, 36);
    const waterMat = new THREE.MeshToonMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.74,
      roughness: 0.08
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.y = -0.16;
    this.pondGroup.add(this.waterMesh);

    // 4. Wooden Pier / Fishing Dock extending out over water
    const dockMat = new THREE.MeshToonMaterial({ color: 0xa67c52 });
    const plankGeo = new THREE.BoxGeometry(1.6, 0.14, 4.4);
    const dock = new THREE.Mesh(plankGeo, dockMat);
    dock.position.set(3.0, 0.18, 0);
    dock.rotation.y = -0.28;
    dock.castShadow = true;
    dock.receiveShadow = true;
    this.pondGroup.add(dock);
    this.dockMesh = dock;

    // Wooden stairs / plank ramp stepping down into shallow water
    const stepMat = new THREE.MeshToonMaterial({ color: 0x8b5e34 });
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.5), stepMat);
      step.position.set(1.3 - s * 0.45, 0.08 - s * 0.12, 0);
      step.rotation.y = -0.28;
      this.pondGroup.add(step);
    }

    // Dock Posts
    const postGeo = new THREE.CylinderGeometry(0.09, 0.1, 1.1, 8);
    for (let p = 0; p < 6; p++) {
      const post = new THREE.Mesh(postGeo, dockMat);
      const px = p % 2 === 0 ? 0.7 : -0.7;
      const pz = -1.6 + Math.floor(p / 2) * 1.6;
      post.position.set(px, -0.35, pz);
      dock.add(post);
    }

    // Lantern on dock post
    const lanternGeo = new THREE.DodecahedronGeometry(0.2, 0);
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    const lantern = new THREE.Mesh(lanternGeo, lanternMat);
    lantern.position.set(0.7, 0.6, 1.9);
    dock.add(lantern);

    const lanternLight = new THREE.PointLight(0xffdd55, 1.0, 8);
    lanternLight.position.copy(lantern.position);
    dock.add(lanternLight);

    // Water Lily pads & lotus flowers
    const padGeo = new THREE.CircleGeometry(0.45, 12);
    const padMat = new THREE.MeshToonMaterial({ color: 0x2d6a4f, side: THREE.DoubleSide });
    
    for (let i = 0; i < 7; i++) {
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.rotation.x = -Math.PI / 2;
      const angle = (i / 7) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 1.2 + Math.random() * 2.2;
      pad.position.set(Math.cos(angle) * dist, -0.12, Math.sin(angle) * dist);
      this.pondGroup.add(pad);

      if (i % 2 === 0) {
        const flowerGeo = new THREE.SphereGeometry(0.14, 8, 8);
        flowerGeo.scale(1.2, 0.5, 1.2);
        const flowerMat = new THREE.MeshToonMaterial({ color: 0xff99c8 });
        const flower = new THREE.Mesh(flowerGeo, flowerMat);
        flower.position.set(pad.position.x, -0.06, pad.position.z);
        this.pondGroup.add(flower);
      }
    }

    // Sit spot at end of dock
    this.sitSpots.push({
      id: 'dock-sit',
      x: -6.8,
      z: 7.8,
      lookX: -10,
      lookZ: 7.5
    });

    // 6 Animated Swimming Fish underwater
    this.pondFish = [];
    const fishColors = [0xff7b00, 0xffaa00, 0x48cae4, 0xff5d8f, 0x06d6a0, 0xffd166];
    for (let i = 0; i < 6; i++) {
      const fGroup = new THREE.Group();
      
      const bodyGeo = new THREE.SphereGeometry(0.18, 8, 8);
      bodyGeo.scale(1.8, 0.7, 0.5);
      const bodyMat = new THREE.MeshToonMaterial({ color: fishColors[i] });
      const fBody = new THREE.Mesh(bodyGeo, bodyMat);
      fGroup.add(fBody);

      const tailGeo = new THREE.ConeGeometry(0.12, 0.25, 4);
      tailGeo.rotateX(Math.PI / 2);
      const fTail = new THREE.Mesh(tailGeo, bodyMat);
      fTail.position.set(-0.28, 0, 0);
      fGroup.add(fTail);

      fGroup.position.set(0, -0.32, 0);
      this.pondGroup.add(fGroup);

      this.pondFish.push({
        mesh: fGroup,
        tail: fTail,
        radius: 1.2 + i * 0.55,
        speed: 0.6 + i * 0.2,
        angle: (i / 6) * Math.PI * 2,
        depth: -0.32 - (i % 2) * 0.08
      });
    }
  }

  // New Area 1: Cozy Picnic Grove (Khu cắm trại dã ngoại dưới bóng hoa anh đào)
  buildPicnicArea() {
    const picnicGroup = new THREE.Group();
    picnicGroup.position.set(13.5, 0, -12.5);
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

    // 2 Sit spots on the picnic blanket
    this.sitSpots.push({
      id: 'picnic-sit-1',
      x: 12.2,
      z: -12.5,
      lookX: 13.5,
      lookZ: -12.5
    });
    this.sitSpots.push({
      id: 'picnic-sit-2',
      x: 14.8,
      z: -12.5,
      lookX: 13.5,
      lookZ: -12.5
    });

    // 3 Blooming Cherry Blossom Trees around picnic
    const cherryColors = [0xffb7b2, 0xffccd5, 0xffc6ff];
    const cherryPos = [
      { x: -2.8, z: -1.5 },
      { x: 2.6, z: -2.0 },
      { x: 0.5, z: 2.8 }
    ];
    cherryPos.forEach((p, idx) => {
      const tree = this.createTree('puff', cherryColors[idx]);
      tree.position.set(13.5 + p.x, 0, -12.5 + p.z);
      this.islandGroup.add(tree);
      this.trees.push(tree);
    });
  }

  // New Area 2: Cloud Lookout Deck (Đài vọng cảnh biển mây thơ mộng)
  buildLookoutDeck() {
    const deckGroup = new THREE.Group();
    deckGroup.position.set(15.5, 0, 13.5);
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
      x: 14.7,
      z: 13.9,
      lookX: 18,
      lookZ: 16
    });
    this.sitSpots.push({
      id: 'lookout-sit-2',
      x: 16.5,
      z: 13.9,
      lookX: 18,
      lookZ: 16
    });
  }

  // Stepping Stones connecting Campfire to Pond, Mushrooms, Picnic and Lookout
  buildSteppingStones() {
    const stoneMat = new THREE.MeshToonMaterial({ color: 0xd6ccc2, roughness: 0.9 });
    const stoneGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.05, 10);

    const pathPoints = [
      // Path to Pond
      [-1.8, 1.4], [-3.2, 2.6], [-4.8, 3.8], [-6.2, 5.2], [-7.5, 6.4],
      // Path to Mushrooms
      [2.2, -1.5], [4.0, -2.8], [5.8, -4.2], [7.4, -5.4],
      // Path to Picnic Grove
      [3.0, -3.2], [5.5, -5.8], [8.2, -8.2], [10.8, -10.4],
      // Path to Lookout Deck
      [3.2, 2.8], [6.2, 5.4], [9.5, 8.2], [12.6, 10.8]
    ];

    pathPoints.forEach(([x, z]) => {
      const stone = new THREE.Mesh(stoneGeo, stoneMat);
      stone.position.set(x + (Math.random() - 0.5) * 0.2, 0.02, z + (Math.random() - 0.5) * 0.2);
      stone.rotation.y = Math.random() * Math.PI;
      stone.receiveShadow = true;
      this.islandGroup.add(stone);
    });
  }

  // Cozy Lantern Posts lighting up the walking paths
  buildLanterns() {
    const postMat = new THREE.MeshToonMaterial({ color: 0x6f4e37 });
    const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.2, 8);
    const lanternGeo = new THREE.DodecahedronGeometry(0.2, 0);
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });

    const lanternLocations = [
      { x: -4.5, z: 3.5 },
      { x: 5.5, z: -3.0 },
      { x: 9.5, z: -9.0 },
      { x: 11.0, z: 9.0 },
      { x: -2.0, z: -6.0 }
    ];

    lanternLocations.forEach(loc => {
      const group = new THREE.Group();
      group.position.set(loc.x, 0, loc.z);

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
    group.position.set(x, 0.02, z);

    const topGeo = new THREE.SphereGeometry(0.08, 8, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const topMat = new THREE.MeshBasicMaterial({ color: 0xff3333 });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    group.add(topMesh);

    const botGeo = new THREE.SphereGeometry(0.08, 8, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const botMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const botMesh = new THREE.Mesh(botGeo, botMat);
    group.add(botMesh);

    const ringGeo = new THREE.RingGeometry(0.12, 0.24, 16);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);

    this.scene.add(group);
    return { group, ring };
  }

  spawnFishingSplash(x, z, count = 16, power = 1.0) {
    const splashGroup = new THREE.Group();
    splashGroup.position.set(x, 0.02, z);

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

  buildDecorations() {
    // 1. Cozy Trees (Expanded across 25m radius island - 22 trees!)
    const treePositions = [
      { x: -14.5, z: -8.5, type: 'puff', color: 0x95d5b2 },
      { x: -18.0, z: -3.5, type: 'puff', color: 0x74c69d },
      { x: -16.5, z: 4.0, type: 'pine', color: 0x2d6a4f },
      { x: -13.0, z: 14.5, type: 'puff', color: 0xb7e4c7 },
      { x: -6.0, z: 17.0, type: 'pine', color: 0x40916c },
      { x: 3.0, z: 18.5, type: 'puff', color: 0x95d5b2 },
      { x: 8.5, z: 15.5, type: 'pine', color: 0x52b788 },
      { x: 19.5, z: 7.5, type: 'puff', color: 0x74c69d },
      { x: 18.0, z: -4.0, type: 'pine', color: 0x2d6a4f },
      { x: 19.5, z: -10.0, type: 'puff', color: 0xb7e4c7 },
      { x: 14.5, z: -18.5, type: 'pine', color: 0x40916c },
      { x: 5.0, z: -19.5, type: 'puff', color: 0x95d5b2 },
      { x: -6.5, z: -18.0, type: 'pine', color: 0x52b788 },
      { x: -15.5, z: -15.0, type: 'puff', color: 0x74c69d },
      // Inner island accent trees
      { x: -7.0, z: -6.0, type: 'puff', color: 0xb7e4c7 },
      { x: -3.5, z: -11.0, type: 'pine', color: 0x40916c },
      { x: 7.5, z: -11.5, type: 'puff', color: 0x95d5b2 },
      { x: 7.0, z: 6.5, type: 'pine', color: 0x52b788 }
    ];

    treePositions.forEach((pos) => {
      const tree = this.createTree(pos.type, pos.color);
      tree.position.set(pos.x, 0, pos.z);
      const scale = 0.85 + Math.random() * 0.4;
      tree.scale.set(scale, scale, scale);
      this.islandGroup.add(tree);
      this.trees.push(tree);
    });

    // 2. Spring Trampoline Mushrooms (Two bouncy spots now!)
    // Giant Red Mushroom
    this.buildBouncyMushroom(8.5, -6.0, 0xff4d6d, 16.5, 1.35, 1.05);
    // Sky Blue Spring Mushroom
    this.buildBouncyMushroom(12.5, -3.5, 0x48cae4, 18.5, 1.15, 0.9);

    // 3. Patches of cute wildflowers
    this.buildFlowers();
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
    const flowerGeo = new THREE.DodecahedronGeometry(0.13, 0);

    for (let i = 0; i < 140; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 3.2 + Math.random() * 19.5;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      // Don't spawn inside pond
      if (Math.hypot(x - (-9.5), z - 7.5) < 5.2) continue;
      // Don't spawn inside campfire
      if (Math.hypot(x, z) < 2.5) continue;
      // Don't spawn on picnic mat
      if (Math.hypot(x - 13.5, z - (-12.5)) < 2.4) continue;
      // Don't spawn on lookout deck
      if (Math.hypot(x - 15.5, z - 13.5) < 2.6) continue;

      const col = flowerColors[Math.floor(Math.random() * flowerColors.length)];
      const fMat = new THREE.MeshToonMaterial({ color: col });
      const flower = new THREE.Mesh(flowerGeo, fMat);
      flower.position.set(x, 0.08, z);
      this.islandGroup.add(flower);
    }
  }

  buildClouds() {
    const cloudMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      roughness: 0.2
    });

    // Clouds drifting outside the 25m radius island
    for (let i = 0; i < 10; i++) {
      const cloudGroup = new THREE.Group();
      const numPuffs = 4 + Math.floor(Math.random() * 5);

      for (let p = 0; p < numPuffs; p++) {
        const puffGeo = new THREE.SphereGeometry(1.6 + Math.random() * 1.4, 10, 8);
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set((p - numPuffs / 2) * 1.8, Math.random() * 0.7, (Math.random() - 0.5) * 1.4);
        cloudGroup.add(puff);
      }

      const angle = (i / 10) * Math.PI * 2;
      const dist = 36 + Math.random() * 16;
      cloudGroup.position.set(
        Math.cos(angle) * dist,
        -1.0 + Math.random() * 6.0,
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

  showClickTarget(x, z) {
    this.clickMarker.position.set(x, 0.04, z);
    this.clickMarker.scale.set(0.4, 0.4, 0.4);
    this.clickMarker.material.opacity = 0.9;
    this.clickMarker.visible = true;
    this.markerTimer = 0.8;
  }

  // ==========================================
  // MULTI-ROOM SPACES: STUDY ROOM & GAME LOUNGE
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

    // 1. Spacious Warm Parquet Wooden Floor (22m x 16m - Accommodates 8+ students)
    const floorGeo = new THREE.BoxGeometry(22, 0.2, 16);
    const floorMat = new THREE.MeshToonMaterial({ color: 0x765237, roughness: 0.85 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, -0.1, 0);
    floor.receiveShadow = true;
    this.studyRoomGroup.add(floor);
    this.studyFloor = floor;
    this.studyFloorMesh = floor;

    // 2. Cozy Library Wallpaper Walls (Back, Left, Right)
    const wallMat = new THREE.MeshToonMaterial({ color: 0xf1ebe1, roughness: 0.9 });
    const wainscotMat = new THREE.MeshToonMaterial({ color: 0x5a3d28, roughness: 0.8 });

    // Back Wall (z = -8)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(22, 6.0, 0.4), wallMat);
    backWall.position.set(0, 3.0, -8);
    this.studyRoomGroup.add(backWall);

    const backWainscot = new THREE.Mesh(new THREE.BoxGeometry(22, 1.4, 0.45), wainscotMat);
    backWainscot.position.set(0, 0.7, -7.98);
    this.studyRoomGroup.add(backWainscot);

    // Left Wall (x = -11)
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.0, 16), wallMat);
    leftWall.position.set(-11, 3.0, 0);
    this.studyRoomGroup.add(leftWall);

    const leftWainscot = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.4, 16), wainscotMat);
    leftWainscot.position.set(-10.98, 0.7, 0);
    this.studyRoomGroup.add(leftWainscot);

    // Right Wall (x = 11)
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.0, 16), wallMat);
    rightWall.position.set(11, 3.0, 0);
    this.studyRoomGroup.add(rightWall);

    const rightWainscot = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.4, 16), wainscotMat);
    rightWainscot.position.set(10.98, 0.7, 0);
    this.studyRoomGroup.add(rightWainscot);

    // 3. Ultra-Wide Smart TV & Interactive Cinema Screen on Back Wall (6.8m x 4.0m, 16:9 standard)
    const boardGroup = new THREE.Group();
    boardGroup.position.set(0, 3.3, -7.75);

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

    // Wall Clock above Whiteboard
    const clockGroup = new THREE.Group();
    clockGroup.position.set(0, 5.3, -7.75);
    const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 24), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    clockFace.rotation.x = Math.PI / 2;
    clockGroup.add(clockFace);
    const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 8, 24), new THREE.MeshToonMaterial({ color: 0x2b7a78 }));
    clockGroup.add(clockRim);
    this.studyRoomGroup.add(clockGroup);

    // 4. Stately Tall Open Bookshelves (4 stacks lining Left & Right walls)
    const shelfWoodMat = new THREE.MeshToonMaterial({ color: 0x3d2314, roughness: 0.7 });
    const bookColors = [
      0x8b0000, 0x1b4965, 0x2d6a4f, 0xb08968, 0x5e503f, 0x4a4e69,
      0x780000, 0x003049, 0xd4a373, 0x386641, 0x6a040f, 0x2b2d42
    ];

    const shelfConfigs = [
      { x: -10.2, z: -3.5, rot: 0, subject: '🇬🇧 Ngoại Ngữ & Tiếng Anh' },
      { x: -10.2, z: 2.5, rot: 0, subject: '💻 Công Nghệ Thông Tin & AI' },
      { x: 10.2, z: -3.5, rot: Math.PI, subject: '📐 Khoa Học Tự Nhiên & Toán' },
      { x: 10.2, z: 2.5, rot: Math.PI, subject: '🎓 Tri Thức & Bí Kíp DTU' }
    ];

    shelfConfigs.forEach(cfg => {
      const shelfGroup = new THREE.Group();
      shelfGroup.position.set(cfg.x, 0, cfg.z);
      shelfGroup.rotation.y = cfg.rot;

      // 4.1 Back Wall Panel (thin 0.04m board resting flush against room wall)
      const backGeo = new THREE.BoxGeometry(0.04, 4.8, 2.6);
      const backPanel = new THREE.Mesh(backGeo, shelfWoodMat);
      backPanel.position.set(-0.31, 2.4, 0);
      backPanel.castShadow = true;
      shelfGroup.add(backPanel);

      // 4.2 Top and Bottom Stately Plinths
      const topPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 2.7), shelfWoodMat);
      topPlinth.position.set(0, 4.74, 0);
      shelfGroup.add(topPlinth);

      const botPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 2.7), shelfWoodMat);
      botPlinth.position.set(0, 0.08, 0);
      shelfGroup.add(botPlinth);

      // 4.3 Left and Right Upright Columns
      const leftCol = new THREE.Mesh(new THREE.BoxGeometry(0.64, 4.6, 0.06), shelfWoodMat);
      leftCol.position.set(0, 2.38, -1.27);
      shelfGroup.add(leftCol);

      const rightCol = new THREE.Mesh(new THREE.BoxGeometry(0.64, 4.6, 0.06), shelfWoodMat);
      rightCol.position.set(0, 2.38, 1.27);
      shelfGroup.add(rightCol);

      // 4.4 Five Horizontal Shelves
      const shelfHeights = [0.4, 1.25, 2.1, 2.95, 3.8];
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

      // Interactive tagging for proximity and click raycasting
      shelfGroup.userData = { type: 'bookshelf', label: `📚 Kệ Sách Tri Thức [E] (${cfg.subject})` };
      backPanel.userData = shelfGroup.userData;
      this.studyBookshelves.push(backPanel, topPlinth, leftCol, rightCol);
      this.studyRoomGroup.add(shelfGroup);
    });

    // 4.1 3D Corkboard on Back Wall (Right of TV: x = 7.2, y = 3.2, z = -7.78) - Shared Todo List
    const corkGroup = new THREE.Group();
    corkGroup.position.set(7.2, 3.2, -7.78);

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
    cCtx.fillText('Todo List & Sticky Notes • Nhấn [E]', 256, 92);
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

    corkGroup.userData = { type: 'corkboard', label: '📋 Bảng Mục Tiêu Nhóm [E]' };
    corkSurface.userData = { type: 'corkboard', label: '📋 Bảng Mục Tiêu Nhóm [E]' };
    corkFrame.userData = { type: 'corkboard', label: '📋 Bảng Mục Tiêu Nhóm [E]' };
    this.studyCorkboardGroup = corkGroup;
    this.studyCorkboardMeshes.push(corkSurface, corkFrame);
    this.studyRoomGroup.add(corkGroup);

    // 4.2 3D Study Leaderboard Plaque on Back Wall (Left of TV: x = -7.2, y = 3.2, z = -7.78)
    const lbGroup = new THREE.Group();
    lbGroup.position.set(-7.2, 3.2, -7.78);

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
    lCtx.fillText('Bấm phím [E] để xem chi tiết', 256, 310);

    const lbTex = new THREE.CanvasTexture(lbCanvas);
    const lbSurface = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2), new THREE.MeshBasicMaterial({ map: lbTex }));
    lbSurface.position.z = 0.055;
    lbGroup.add(lbSurface);

    this.lbCanvas = lbCanvas;
    this.lCtx = lCtx;
    this.lbTex = lbTex;

    lbGroup.userData = { type: 'leaderboard', label: '🏆 Bảng Vàng Siêng Năng [E]' };
    lbSurface.userData = { type: 'leaderboard', label: '🏆 Bảng Vàng Siêng Năng [E]' };
    lbFrame.userData = { type: 'leaderboard', label: '🏆 Bảng Vàng Siêng Năng [E]' };
    this.studyLeaderboardGroup = lbGroup;
    this.studyLeaderboardMeshes.push(lbSurface, lbFrame);
    this.studyRoomGroup.add(lbGroup);

    // 5. Build 2 Collaborative Study Pods (8 Workstations Total for Multiplayer)
    const tableMat = new THREE.MeshToonMaterial({ color: 0x5a3d28, roughness: 0.8 });
    const chairMat = new THREE.MeshToonMaterial({ color: 0x3d2817 });
    const cushionMat = new THREE.MeshToonMaterial({ color: 0x2b7a78 });

    // Table Clusters: Table A (Left: x = -5.2) and Table B (Right: x = 5.2)
    const podConfigs = [
      {
        podName: 'Bàn Học A (Nhóm 1)',
        tableX: -5.2,
        tableZ: 0.5,
        seats: [
          { id: 'study-seat-1', x: -6.8, z: -0.9, rot: 0, label: 'Bàn A - Ghế 1' },
          { id: 'study-seat-2', x: -3.6, z: -0.9, rot: 0, label: 'Bàn A - Ghế 2' },
          { id: 'study-seat-3', x: -6.8, z: 1.9, rot: Math.PI, label: 'Bàn A - Ghế 3' },
          { id: 'study-seat-4', x: -3.6, z: 1.9, rot: Math.PI, label: 'Bàn A - Ghế 4' }
        ]
      },
      {
        podName: 'Bàn Học B (Nhóm 2)',
        tableX: 5.2,
        tableZ: 0.5,
        seats: [
          { id: 'study-seat-5', x: 3.6, z: -0.9, rot: 0, label: 'Bàn B - Ghế 5' },
          { id: 'study-seat-6', x: 6.8, z: -0.9, rot: 0, label: 'Bàn B - Ghế 6' },
          { id: 'study-seat-7', x: 3.6, z: 1.9, rot: Math.PI, label: 'Bàn B - Ghế 7' },
          { id: 'study-seat-8', x: 6.8, z: 1.9, rot: Math.PI, label: 'Bàn B - Ghế 8' }
        ]
      }
    ];

    podConfigs.forEach(pod => {
      // 5.1 Long Study Table (5.8m x 2.4m)
      const tableTop = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 2.4), tableMat);
      tableTop.position.set(pod.tableX, 0.74, pod.tableZ);
      tableTop.castShadow = true;
      tableTop.receiveShadow = true;
      this.studyRoomGroup.add(tableTop);

      // Table Legs
      const legGeo = new THREE.BoxGeometry(0.14, 0.74, 0.14);
      [
        [-2.7, -1.05], [2.7, -1.05],
        [-2.7, 1.05], [2.7, 1.05]
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(legGeo, tableMat);
        leg.position.set(pod.tableX + lx, 0.37, pod.tableZ + lz);
        this.studyRoomGroup.add(leg);
      });

      // 5.2 4 Individual Study Chairs with Cushions & Sit Spots
      pod.seats.forEach(s => {
        const chairGroup = new THREE.Group();
        chairGroup.position.set(s.x, 0, s.z);
        chairGroup.rotation.y = s.rot;

        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.72), chairMat);
        seat.position.y = 0.44;
        chairGroup.add(seat);

        // Soft teal cushion
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.04, 0.66), cushionMat);
        cushion.position.y = 0.49;
        chairGroup.add(cushion);

        const back = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.65, 0.08), chairMat);
        back.position.set(0, 0.76, -0.32);
        chairGroup.add(back);

        // 4 Chair Legs
        const cLegGeo = new THREE.BoxGeometry(0.06, 0.44, 0.06);
        [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].forEach(([clx, clz]) => {
          const cLeg = new THREE.Mesh(cLegGeo, chairMat);
          cLeg.position.set(clx, 0.22, clz);
          chairGroup.add(cLeg);
        });

        // Determine seating alignment (North row vs South row)
        const isNorthSeat = s.z < pod.tableZ; // Seat at z = -0.9 facing +Z (South)
        const sitZ = isNorthSeat ? s.z + 0.12 : s.z - 0.12;
        const sitRot = isNorthSeat ? 0 : Math.PI;

        const spotData = {
          id: s.id,
          x: s.x,
          y: 0.46,
          z: sitZ,
          rot: sitRot,
          room: 'study',
          isDesk: true,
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

        // 5.3 Workstation Laptop with Glowing Screen facing student
        const lapGroup = new THREE.Group();
        const lapZ = isNorthSeat ? pod.tableZ - 0.70 : pod.tableZ + 0.70;
        lapGroup.position.set(s.x, 0.82, lapZ);

        const base = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.02, 0.36), new THREE.MeshToonMaterial({ color: 0x95a5a6 }));
        lapGroup.add(base);

        const kb = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.005, 0.22), new THREE.MeshToonMaterial({ color: 0x2d3436 }));
        kb.position.set(0, 0.012, isNorthSeat ? -0.06 : 0.06);
        lapGroup.add(kb);

        const screenGroup = new THREE.Group();
        screenGroup.position.set(0, 0.015, isNorthSeat ? 0.16 : -0.16);

        const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.36, 0.02), new THREE.MeshToonMaterial({ color: 0x7f8c8d }));
        screenFrame.position.y = 0.18;
        screenGroup.add(screenFrame);

        const screenGlow = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.005), new THREE.MeshBasicMaterial({ color: 0x00cec9 }));
        screenGlow.position.set(0, 0.18, isNorthSeat ? -0.012 : 0.012);
        screenGroup.add(screenGlow);

        screenGroup.rotation.x = isNorthSeat ? 0.28 : -0.28;
        lapGroup.add(screenGroup);

        this.studyLaptops.push({ group: lapGroup, screenGlow, seatId: s.id });
        this.studyRoomGroup.add(lapGroup);

        // 5.4 Study Notebook & Coffee Mug
        const bookMat = new THREE.MeshToonMaterial({ color: 0xfdf0d5 });
        const noteBook = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.4), bookMat);
        noteBook.position.set(s.x + (isNorthSeat ? 0.45 : -0.45), 0.835, lapZ);
        this.studyRoomGroup.add(noteBook);

        const mugMat = new THREE.MeshToonMaterial({ color: 0xe63946 });
        const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 10), mugMat);
        mug.position.set(s.x + (isNorthSeat ? -0.45 : 0.45), 0.88, lapZ);
        this.studyRoomGroup.add(mug);
      });

      // 5.5 Two Banker's Lamps per Pod with Warm Spotlights
      [-1.6, 1.6].forEach(lampOffset => {
        const lampGroup = new THREE.Group();
        lampGroup.position.set(pod.tableX + lampOffset, 0.82, pod.tableZ);

        const brassMat = new THREE.MeshToonMaterial({ color: 0xd4af37 });
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.45, 8), brassMat);
        stand.position.y = 0.22;
        lampGroup.add(stand);

        const greenShade = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.2), new THREE.MeshToonMaterial({ color: 0x007f5f }));
        greenShade.position.y = 0.45;
        lampGroup.add(greenShade);

        const lampLight = new THREE.PointLight(0xfff3b0, 0.75, 4.5);
        lampLight.position.set(0, 0.42, 0);
        lampGroup.add(lampLight);

        this.studyLamps.push({ group: lampGroup, light: lampLight });
        this.studyRoomGroup.add(lampGroup);
      });

      // 5.6 3D Pomodoro Tomato Timer on Table Center
      const pomoGroup = new THREE.Group();
      pomoGroup.position.set(pod.tableX, 0.84, pod.tableZ);

      const tomatoMat = new THREE.MeshToonMaterial({ color: 0xe63946 });
      const tomato = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), tomatoMat);
      tomato.scale.set(1.1, 0.85, 1.1);
      tomato.position.y = 0.16;
      pomoGroup.add(tomato);

      const stemMat = new THREE.MeshToonMaterial({ color: 0x2a9d8f });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.09, 6), stemMat);
      stem.position.y = 0.32;
      pomoGroup.add(stem);

      this.studyRoomGroup.add(pomoGroup);
    });

    // 5.7 Physical 3D Smart TV Remote on Table A (Desk cluster 1)
    this.buildStudyTVRemote(-2.7, 0.825, 0.5);

    // 6. Two Cozy Reading Armchairs in Front Corners
    [-8.5, 8.5].forEach((armX, idx) => {
      const armGroup = new THREE.Group();
      armGroup.position.set(armX, 0, 5.2);
      const armRot = idx === 0 ? Math.PI / 4 : -Math.PI / 4;
      armGroup.rotation.y = armRot;

      // Real armchair seat cushion: 0.85m wide x 0.60m deep x 0.40m high
      const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.40, 0.60), new THREE.MeshToonMaterial({ color: 0xd4a373 }));
      chairSeat.position.set(0, 0.20, 0.05);
      armGroup.add(chairSeat);

      // Backrest
      const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.20), new THREE.MeshToonMaterial({ color: 0xd4a373 }));
      chairBack.position.set(0, 0.58, -0.25);
      armGroup.add(chairBack);

      // Armrests (Pillows on sides)
      const armrestGeo = new THREE.BoxGeometry(0.16, 0.24, 0.60);
      const lArm = new THREE.Mesh(armrestGeo, new THREE.MeshToonMaterial({ color: 0xc89665 }));
      lArm.position.set(-0.44, 0.36, 0.05);
      armGroup.add(lArm);
      const rArm = new THREE.Mesh(armrestGeo, new THREE.MeshToonMaterial({ color: 0xc89665 }));
      rArm.position.set(0.44, 0.36, 0.05);
      armGroup.add(rArm);

      // Sit spot aligned so knees bend cleanly past front edge
      const sitLocalZ = 0.18;
      const spotWorldX = armX + Math.sin(armRot) * sitLocalZ;
      const spotWorldZ = 5.2 + Math.cos(armRot) * sitLocalZ;

      const armSpot = {
        id: `study-armchair-${idx + 1}`,
        x: spotWorldX,
        y: 0.40,
        z: spotWorldZ,
        rot: armRot,
        room: 'study',
        isDesk: false,
        label: `Ghế bành thư giãn ${idx + 1}`
      };
      this.sitSpots.push(armSpot);

      armGroup.userData = { type: 'chair', spot: armSpot };
      chairSeat.userData = { type: 'chair', spot: armSpot };
      chairBack.userData = { type: 'chair', spot: armSpot };
      this.studyChairs.push(chairSeat, chairBack);

      this.studyRoomGroup.add(armGroup);
    });

    // 7. Indoor Potted Plants (Monstera in ceramic pots)
    [[-9.8, -6.8], [9.8, -6.8], [-9.8, 6.8], [9.8, 6.8]].forEach(([px, pz]) => {
      const plantGroup = new THREE.Group();
      plantGroup.position.set(px, 0, pz);

      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.25, 0.6, 12), new THREE.MeshToonMaterial({ color: 0xfafafa }));
      pot.position.y = 0.3;
      plantGroup.add(pot);

      const leafMat = new THREE.MeshToonMaterial({ color: 0x2d6a4f, roughness: 0.7 });
      for (let i = 0; i < 5; i++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), leafMat);
        leaf.scale.set(1.4, 0.15, 0.8);
        const ang = (i / 5) * Math.PI * 2;
        leaf.position.set(Math.cos(ang) * 0.25, 0.6 + i * 0.1, Math.sin(ang) * 0.25);
        leaf.rotation.y = ang;
        leaf.rotation.z = 0.35;
        plantGroup.add(leaf);
      }
      this.studyRoomGroup.add(plantGroup);
    });

    // 8. NPC Thầy Cú Mèo Tri Thức (Professor Owl) 🦉 at accessible front-left podium
    this.buildProfessorOwlNPC(-2.6, -3.8);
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
    remoteBody.userData = { type: 'remote', label: '📺 Điều Khiển TV [E]' };
    topPanel.userData = { type: 'remote', label: '📺 Điều Khiển TV [E]' };
    remoteGroup.userData = { type: 'remote', label: '📺 Điều Khiển TV [E]' };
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
      z: 1.0,
      lookX: 0,
      lookZ: -3.5,
      room: 'lounge'
    });
    this.sitSpots.push({
      id: 'lounge-sit-2',
      x: 5.2,
      z: 1.0,
      lookX: 0,
      lookZ: -3.5,
      room: 'lounge'
    });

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
    // NPC Bé Mèo Đồng Hành 🐱 at picnic area (2.8, 2.0)
    const catGroup = new THREE.Group();
    catGroup.position.set(2.8, 0.02, 2.0);

    const catMat = new THREE.MeshToonMaterial({ color: 0xffeedd });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), catMat);
    body.scale.set(1.1, 0.85, 0.9);
    body.position.y = 0.22;
    catGroup.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), catMat);
    head.position.set(0.18, 0.42, 0);
    catGroup.add(head);

    const earGeo = new THREE.ConeGeometry(0.07, 0.12, 4);
    const earMat = new THREE.MeshToonMaterial({ color: 0xe17055 });
    const e1 = new THREE.Mesh(earGeo, earMat);
    e1.position.set(0.18, 0.56, 0.1);
    catGroup.add(e1);
    const e2 = new THREE.Mesh(earGeo, earMat);
    e2.position.set(0.18, 0.56, -0.1);
    catGroup.add(e2);

    this.islandNPCGroup = catGroup;
    this.islandGroup.add(catGroup);

    this.npcs.push({
      id: 'cat',
      name: 'Bé Mèo Đồng Hành',
      role: 'Bạn thú cưng thư giãn Đảo Bình Yên',
      emoji: '🐱',
      room: 'island',
      x: 2.8,
      z: 2.0
    });
  }

  switchRoom(roomName) {
    this.currentRoom = roomName;
    if (roomName === 'study') {
      if (this.islandGroup) this.islandGroup.visible = false;
      if (this.studyRoomGroup) this.studyRoomGroup.visible = true;
      if (this.loungeRoomGroup) this.loungeRoomGroup.visible = false;
      this.scene.background = new THREE.Color(0xf6f0e8);
      this.scene.fog = new THREE.FogExp2(0xf6f0e8, 0.012);
      this.hemiLight.color.setHex(0xfff3e0);
      this.hemiLight.groundColor.setHex(0xbcaaa4);
    } else if (roomName === 'lounge') {
      if (this.islandGroup) this.islandGroup.visible = false;
      if (this.studyRoomGroup) this.studyRoomGroup.visible = false;
      if (this.loungeRoomGroup) this.loungeRoomGroup.visible = true;
      this.scene.background = new THREE.Color(0x161626);
      this.scene.fog = new THREE.FogExp2(0x161626, 0.015);
      this.hemiLight.color.setHex(0xa29bfe);
      this.hemiLight.groundColor.setHex(0x2d3436);
    } else {
      // island
      if (this.islandGroup) this.islandGroup.visible = true;
      if (this.studyRoomGroup) this.studyRoomGroup.visible = false;
      if (this.loungeRoomGroup) this.loungeRoomGroup.visible = false;
      this.scene.background = new THREE.Color(0xd7ede2);
      this.scene.fog = new THREE.FogExp2(0xd6e8e8, 0.016);
      this.hemiLight.color.setHex(0xffecd2);
      this.hemiLight.groundColor.setHex(0x8cb369);
    }
  }

  update(delta) {
    this.animTime += delta;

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

    // 3. Gentle Swaying Trees in the wind
    this.trees.forEach((tree, idx) => {
      const sway = Math.sin(this.animTime * 1.8 + idx) * 0.035;
      tree.rotation.z = sway;
      tree.rotation.x = sway * 0.5;
    });

    // 4. Drifting Clouds in the sky
    this.clouds.forEach((cloud) => {
      cloud.angle += cloud.speed * delta;
      cloud.group.position.x = Math.cos(cloud.angle) * cloud.dist;
      cloud.group.position.z = Math.sin(cloud.angle) * cloud.dist;
    });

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

    // 8. Swimming Fish Animation
    if (this.pondFish) {
      this.pondFish.forEach((fish, idx) => {
        fish.angle += fish.speed * delta * 0.55;
        fish.mesh.position.x = Math.cos(fish.angle) * fish.radius;
        fish.mesh.position.z = Math.sin(fish.angle) * fish.radius;
        fish.mesh.position.y = fish.depth + Math.sin(this.animTime * 2.5 + idx) * 0.02;
        fish.mesh.rotation.y = -fish.angle + Math.PI / 2;
        fish.tail.rotation.y = Math.sin(this.animTime * 10 + idx) * 0.45;
      });
    }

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

    // 10. Multi-Room & NPC Procedural Animations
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
    const top1 = topList && topList[0] ? `${topList[0].displayName} (${topList[0].studyTimeMinutes || 0} phút ⏱️)` : 'Đang cập nhật...';
    const top2 = topList && topList[1] ? `${topList[1].displayName} (${topList[1].studyTimeMinutes || 0} phút ⏱️)` : 'Đang cập nhật...';
    const top3 = topList && topList[2] ? `${topList[2].displayName} (${topList[2].studyTimeMinutes || 0} phút ⏱️)` : 'Đang cập nhật...';

    ctx.fillText(`🥇 Top 1: ${top1}`, 256, 135);
    ctx.fillText(`🥈 Top 2: ${top2}`, 256, 175);
    ctx.fillText(`🥉 Top 3: ${top3}`, 256, 215);

    ctx.fillStyle = '#ff5e57';
    ctx.font = 'bold 18px Quicksand, sans-serif';
    ctx.fillText('🍅 Đổi phụ kiện: Kính Cận • Mũ Cử Nhân', 256, 275);
    ctx.fillStyle = '#0fbcf9';
    ctx.font = '16px Quicksand, sans-serif';
    ctx.fillText('Bấm phím [E] để xem chi tiết', 256, 310);

    this.lbTex.needsUpdate = true;
  }
}
