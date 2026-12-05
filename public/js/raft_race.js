import * as THREE from '/three/build/three.module.js';
import { CozyCharacter } from './character.js?v=7.1';
import {
  buildLanternMap, buildAuroraMap, buildTurnChevronSigns,
  buildSplitIsland, buildFloodgate, buildRiverPendulum,
  buildRollingBarrels, buildBreakableBarricade, buildWaterSpout
} from './raft_race_maps.js?v=2.0';
import { buildRebuiltCanyonMap, buildRebuiltLanternMap } from './raft/maps/RebuiltBoatMaps.js?v=2.1';
import { upgradeGroupToDioramaPBR } from './diorama_fx.js?v=1.0';
// Bước 1–2: các module trong ./raft/ giữ API/DOM/socket y như cũ.
import { RAFT_TEAMS } from './raft/teams.js';
import { RAFT_MAPS, getTrackData, resolveMapId, getMapMeta } from './raft/maps/index.js?v=2.0';
import { TrackSpline } from './raft/track/TrackSpline.js';
// Bước 3–6: vật lý bước cố định, va chạm/surface stack, HitState, camera, FX.
import { RacerPhysics } from './raft/core/RacerPhysics.js';
import { CollisionWorld, HAZARD_KIND } from './raft/core/Collision.js?v=2.0';
import { HitState } from './raft/core/HitState.js';
import { ChaseCamera } from './raft/core/ChaseCamera.js?v=2.0';
import { SpeedFX } from './raft/fx/SpeedFX.js';
import { AiController } from './raft/ai/AiController.js?v=1.1';
import { NetSync } from './raft/net/NetSync.js?v=2.0';
import { mergeStaticGroup, collectRefsIntoSet } from './perf_utils.js';

export { RAFT_MAPS, RAFT_TEAMS };

// =============================================================================
// SUNLIT CANYON KAYAK & WHITEWATER RAPIDS (ĐUA XUỒNG VƯỢT THÁC 3D - EXPANDED)
// Upgraded ~950m Multi-Biome Canyon Expedition:
//  - 6 Distinct Scenic Biomes: Pine Gorge -> Sakura & Torii -> Suspension Bridge
//    -> Watermill & Bamboo Valley -> Luminous Crystal Grotto -> Lantern Harbor
//  - Upgraded GLSL rapids water shader (Fresnel sky reflection, sun glints,
//    biome depth tinting, shoreline & chute foam)
//  - Real physical hazards (no decorative "junk" obstacles):
//      * Boulders with hit cooldown, recoil bounce, speed/combo penalty & spray
//      * Active Whirlpools with true radial suction, spin turbulence & drag
//      * Swaying Drifting River Logs (dodge or jump over via ramps!)
//      * Hydro Boost Streams, Slalom Gates, Jump Ramps & 32 Golden Stars
//  - Dynamic sun shadow tracking following the player's kayak down the canyon
// =============================================================================

// Đội đua: re-export từ ./raft/teams.js (giữ nguyên nội dung + thứ tự).

export class RaftRaceGame {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.world = game.world;

    this.group = new THREE.Group();
    this.group.name = 'canyon_kayak_rapids';
    this.group.visible = false;
    this.scene.add(this.group);

    this.worldGroup = new THREE.Group();
    this.worldGroup.name = 'raft_active_map_world';
    this.group.add(this.worldGroup);

    this.currentMap = 'canyon';
    this.isSlideMap = false;

    // Bước 3–6: module hoá vật lý / va chạm / hit state / camera / FX
    this.collision = new CollisionWorld();
    this.hitState = new HitState();
    this.chaseCamera = new ChaseCamera(this.game?.camera || null, this.game?.controls || null);
    this.speedFX = new SpeedFX();
    this.aiController = new AiController();
    this.netSync = new NetSync();
    this.physics = null;
    this._sPrevForCollision = 0;

    // River geometry parameters (~980m Multi-Biome Canyon Expedition!)
    this.riverWidth = 19.0;
    this.startU = 0.028;
    this.finishU = 0.945;
    this.riverSamples = [];

    // Game state
    this.state = 'LOBBY'; // LOBBY, COUNTDOWN, RACING, FINISHED
    this.animTime = 0;
    this.raceTimer = 0;
    this.countdownTimer = 3.0;
    this.lastCountdownDigit = 4;
    this.myTeam = 'red';
    this.myRole = 'solo';
    this.raceMode = 'solo';
    this.partyMode = false;
    this.onPartyFinish = null;
    this._partyFinishReported = false;
    this.freeCam = false;

    // Continuous input state (for smooth steering + rhythm tapping)
    this.input = {
      left: false,
      right: false,
      forward: false,
      turbo: false,
      crouch: false
    };

    // Camera FX & Popup throttling
    this.cameraShake = 0;
    this.currentFov = 50;
    this._lastHazardPopupAt = 0;

    // Entities & FX collections
    this.rafts = [];
    this.obstacles = [];
    this.whirlpools = [];
    this.driftLogs = [];
    this.rotatingObstacles = [];
    this.canalIslands = [];
    this.movingBoats = [];
    this.icePatches = [];
    this.crosswinds = [];
    this.overheadBarriers = [];
    this.rollingSnowballs = [];
    this.lowHurdles = [];
    this.frostGeysers = [];
    this.boostStreams = [];
    this.slalomGates = [];
    this.aerialRings = [];
    this.floodgates = [];
    this.riverPendulums = [];
    this.rollingBarrels = [];
    this.destructibles = [];
    this.waterSpouts = [];
    this.collectibles = [];
    this.jumpRamps = [];
    this.waterfalls = [];
    this.waterLanterns = [];
    this.spectators = [];
    this.crystals = [];
    this.caveTorches = [];
    this.caveLights = [];
    this.clouds = [];
    this.hawks = [];
    this.ambientParticles = [];
    this.particles = [];

    // Custom shader uniforms
    this.waterUniforms = null;
    this.waterfallUniforms = null;
    this.auroraSkyUniforms = null;
    this.skyDome = null;

    this.setMap('canyon', true);
  }

  clearCurrentMapWorld() {
    const cachedSplashMats = this._splashMats ? new Set(this._splashMats.values()) : null;
    while (this.worldGroup.children.length > 0) {
      const child = this.worldGroup.children[0];
      this.worldGroup.remove(child);
      child.traverse?.((obj) => {
        if (obj.geometry && obj.geometry !== this._splashGeo && typeof obj.geometry.dispose === 'function') {
          obj.geometry.dispose();
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m && (!cachedSplashMats || !cachedSplashMats.has(m))) {
              if (m.map && typeof m.map.dispose === 'function') m.map.dispose();
              if (m.alphaMap && typeof m.alphaMap.dispose === 'function') m.alphaMap.dispose();
              if (m.emissiveMap && typeof m.emissiveMap.dispose === 'function') m.emissiveMap.dispose();
              m.dispose?.();
            }
          });
        }
      });
    }
    this.rafts = [];
    this.obstacles = [];
    this.whirlpools = [];
    this.driftLogs = [];
    this.rotatingObstacles = [];
    this.canalIslands = [];
    this.movingBoats = [];
    this.icePatches = [];
    this.crosswinds = [];
    this.overheadBarriers = [];
    this.rollingSnowballs = [];
    this.lowHurdles = [];
    this.frostGeysers = [];
    this.boostStreams = [];
    this.slalomGates = [];
    this.aerialRings = [];
    this.floodgates = [];
    this.riverPendulums = [];
    this.rollingBarrels = [];
    this.destructibles = [];
    this.waterSpouts = [];
    this.collectibles = [];
    this.jumpRamps = [];
    this.waterfalls = [];
    this.waterLanterns = [];
    this.spectators = [];
    this.crystals = [];
    this.caveTorches = [];
    this.caveLights = [];
    this.clouds = [];
    this.hawks = [];
    this.ambientParticles = [];
    this.particles = [];
    this.waterUniforms = null;
    this.waterfallUniforms = null;
    this.auroraSkyUniforms = null;
    this.watermillWheel = null;
    this.waterMesh = null;
    this.skyDome = null;
  }

  setMap(mapId = 'canyon', force = false) {
    const validId = resolveMapId(mapId);
    if (!force && this.currentMap === validId && this.worldGroup.children.length > 0) {
      return;
    }
    this.clearCurrentMapWorld();
    this.currentMap = validId;
    this.isSlideMap = Boolean(getMapMeta(validId)?.autoSlide);

    if (validId === 'lantern') {
      buildRebuiltLanternMap(this);
    } else if (validId === 'aurora') {
      buildAuroraMap(this);
      upgradeGroupToDioramaPBR(this.worldGroup, {
        roughness: 0.65,
        metalness: 0.04,
        envMapIntensity: 0.82,
        smoothFlatShading: true
      });
    } else {
      buildRebuiltCanyonMap(this);
    }
    this.batchStaticTrackMeshes();
    // Bước 3–6: dựng lại collision theo map, chọn physics/camera/FX phù hợp
    this.registerTrackCollision();
    this.physics = new RacerPhysics({
      vehicle: this.isSlideMap ? 'snowboard' : 'boat',
      surface: this.isSlideMap ? 'snow' : 'water'
    });
    this.chaseCamera?.reset();
    this.speedFX?.setAccent(
      this.isSlideMap ? '#a78bfa' : (validId === 'lantern' ? '#fbbf24' : '#7dd3fc')
    );
    this.initRafts();
    if (validId === 'aurora') {
      for (const r of this.rafts) {
        if (r?.group) {
          upgradeGroupToDioramaPBR(r.group, {
            roughness: 0.56,
            metalness: 0.04,
            envMapIntensity: 0.85,
            smoothFlatShading: true
          });
        }
      }
    }
    this.applyMapAtmosphereImmediate();
  }

  /** Gộp các mesh cảnh quan tĩnh trên đường đua để giảm hàng nghìn WebGL draw calls xuống vài chục draw calls. */
  batchStaticTrackMeshes() {
    if (!this.worldGroup) return;
    const skipSet = new Set();
    if (this.skyDome) skipSet.add(this.skyDome);
    if (this.waterMesh) skipSet.add(this.waterMesh);
    if (this.watermillWheel) skipSet.add(this.watermillWheel);
    for (const wf of this.waterfalls) if (wf?.puffs) collectRefsIntoSet(wf.puffs, skipSet);
    collectRefsIntoSet(this.spectators, skipSet);
    collectRefsIntoSet(this.waterLanterns, skipSet);
    for (const tr of this.caveTorches) {
      if (tr?.flame) skipSet.add(tr.flame);
      if (tr?.halo) skipSet.add(tr.halo);
    }
    collectRefsIntoSet(this.clouds, skipSet);
    collectRefsIntoSet(this.hawks, skipSet);
    collectRefsIntoSet(this.ambientParticles, skipSet);
    for (const st of this.boostStreams) if (st?.chevrons) skipSet.add(st.chevrons);
    collectRefsIntoSet(this.whirlpools, skipSet);
    collectRefsIntoSet(this.driftLogs, skipSet);
    collectRefsIntoSet(this.rotatingObstacles, skipSet);
    collectRefsIntoSet(this.movingBoats, skipSet);
    collectRefsIntoSet(this.rollingSnowballs, skipSet);
    for (const ob of this.overheadBarriers) if (ob?.warnStrip) skipSet.add(ob.warnStrip);
    collectRefsIntoSet(this.frostGeysers, skipSet);
    collectRefsIntoSet(this.aerialRings, skipSet);
    for (const fg of this.floodgates || []) {
      for (const b of fg.bays || []) if (b?.group) skipSet.add(b.group);
    }
    for (const pm of this.riverPendulums || []) {
      if (pm?.pivot) skipSet.add(pm.pivot);
      if (pm?.warnStrip) skipSet.add(pm.warnStrip);
    }
    collectRefsIntoSet(this.rollingBarrels, skipSet);
    collectRefsIntoSet(this.destructibles, skipSet);
    for (const ws of this.waterSpouts) {
      if (ws?.plume) skipSet.add(ws.plume);
      if (ws?.ring) skipSet.add(ws.ring);
    }
    collectRefsIntoSet(this.collectibles, skipSet);
    for (const obs of this.obstacles) if (obs?.foam) skipSet.add(obs.foam);
    mergeStaticGroup(this.worldGroup, { skipSet, disableShadowsOnMerged: true });
    for (const cl of this.clouds) {
      if (cl?.isObject3D) mergeStaticGroup(cl, { disableShadowsOnMerged: true });
    }
    for (const sp of this.spectators) {
      if (sp?.model?.isObject3D) mergeStaticGroup(sp.model, { disableShadowsOnMerged: true });
    }
  }

  /**
   * Bước 4: đăng ký ramp + hazard "cứng" vào CollisionWorld.
   * Ramp dùng surface stack (swept), hazard dùng descriptor chung ⇒ mọi map đi
   * qua cùng một phép kiểm tra.
   */
  registerTrackCollision() {
    this.collision.clear();
    const len = this.riverLength || 1;

    this.jumpRamps.forEach((ramp) => {
      this.collision.addRamp({
        s: ramp.u * len,
        lat: ramp.lat,
        halfLen: ramp.halfLen || 2.35,
        halfW: ramp.halfW || 2.1,
        lipHeight: ramp.lipHeight || 1.02,
        isTrickRamp: Boolean(ramp.isTrickRamp)
      });
    });

    // Đá/tinh thể — hazard tĩnh, đăng ký descriptor để dùng firstSolidHit()
    this.obstacles.forEach((obs) => {
      this.collision.addHazard({
        kind: HAZARD_KIND.BOULDER,
        s: obs.u * len,
        lat: obs.lat,
        halfLen: (obs.radius + 0.85) / 1.45,
        halfW: obs.radius + 0.85,
        yMin: 0,
        yMax: 0.85,
        data: obs
      });
    });

    // Xà băng cao (cúi qua) và thanh trượt thấp (nhảy qua)
    this.overheadBarriers.forEach((ob) => {
      this.collision.addHazard({
        kind: HAZARD_KIND.HIGH_BARRIER,
        s: ob.u * len,
        lat: ob.lat,
        halfLen: 1.85,
        halfW: ob.halfW,
        yMin: 0,
        yMax: 2.2,
        data: ob
      });
    });
    this.lowHurdles.forEach((hr) => {
      this.collision.addHazard({
        kind: HAZARD_KIND.LOW_BARRIER,
        s: hr.u * len,
        lat: hr.lat,
        halfLen: 1.35,
        halfW: hr.halfLen + 0.45,
        yMin: 0,
        yMax: 0.42,
        data: hr
      });
    });
  }

  applyMapAtmosphereImmediate() {
    if (!this.group.visible || !this.world || !this.scene) return;
    if (this.currentMap === 'lantern') {
      this.scene.background = new THREE.Color(0x0c1338);
      this.scene.fog = new THREE.FogExp2(0x212961, 0.0015);
      if (this.world.hemiLight) {
        this.world.hemiLight.color.setHex(0xb8d4ff);
        this.world.hemiLight.groundColor.setHex(0x28354d);
        this.world.hemiLight.intensity = 1.15;
      }
      if (this.world.dirLight) {
        this.world.dirLight.color.setHex(0xe0e7ff);
        this.world.dirLight.intensity = 0.98;
      }
    } else if (this.currentMap === 'aurora') {
      this.scene.background = new THREE.Color(0x162b4d);
      this.scene.fog = new THREE.FogExp2(0x283f66, 0.00105);
      if (this.world.hemiLight) {
        this.world.hemiLight.color.setHex(0xdbeafe);
        this.world.hemiLight.groundColor.setHex(0x475569);
        this.world.hemiLight.intensity = 1.05;
      }
      if (this.world.dirLight) {
        this.world.dirLight.color.setHex(0xffedd5);
        this.world.dirLight.intensity = 1.48;
      }
    } else {
      this.scene.background = new THREE.Color(0x6ec6ff);
      this.scene.fog = new THREE.FogExp2(0xf3ded6, 0.0020);
      if (this.world.hemiLight) {
        this.world.hemiLight.color.setHex(0xfffbeb);
        this.world.hemiLight.groundColor.setHex(0x7dd3fc);
        this.world.hemiLight.intensity = 1.35;
      }
      if (this.world.dirLight) {
        this.world.dirLight.color.setHex(0xfff4d6);
        this.world.dirLight.intensity = 1.45;
      }
    }
    this.caveLights.forEach((pl) => { pl.visible = this.group.visible; });
  }

  buildCanyonMap() {
    // Bước 2: control points/độ rộng/start-finish nằm trong raft/maps/canyon/CanyonTrack.js
    this.applyTrackData(getTrackData('canyon'));

    this.buildSkyAndSun();
    this.buildRiverAndCanyonTerrain();
    this.buildWaterfalls();
    this.buildSuspensionBridge();
    this.buildCanyonLandmarks();
    this.buildCrystalCaveTunnel();
    this.buildForestAndRiversideProps();
    this.buildCloudsAndHawks();
    this.buildAmbientAtmosphereParticles();
    this.buildCourseFeatures();
    buildTurnChevronSigns(this, this.worldGroup, 0xfacc15, '#1e293b');
    this.buildStartAndFinishGates();
  }

  // =========================================================================
  // 0. SPLINE SAMPLING & COORDINATE TRANSFORMS
  //    (TrackSpline của ./raft/ tái tạo đúng dữ liệu cũ: cùng control points,
  //     cùng tension, cùng số mẫu ⇒ sampleRiverAtU cho ra y hệt trước đây)
  // =========================================================================
  /**
   * Nạp dữ liệu track (raft/maps/<map>/XxxTrack.js) → dựng TrackSpline + curve.
   * Giữ nguyên các field cũ mà toàn bộ code đang đọc: riverWidth, startU,
   * finishU, riverCurve, riverLength, riverSamples.
   */
  applyTrackData(track) {
    this.trackData = track;
    this.riverWidth = track.width;
    this.startU = track.startU;
    this.finishU = track.finishU;
    this.splinePoints = track.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));

    this.trackSpline = new TrackSpline({
      points: track.points,
      tension: track.tension,
      sampleCount: track.sampleCount,
      bankDesignSpeed: track.bankDesignSpeed
    });

    this.riverCurve = this.trackSpline.curve;
    this.riverLength = this.trackSpline.length;
    this.initRiverSamples();
  }

  /** @deprecated (giữ để không gãy lời gọi cũ) — bảng mẫu do TrackSpline dựng sẵn. */
  initRiverSamples() {
    this.riverSamples = this.trackSpline ? this.trackSpline.buildLegacySampleArray() : [];
  }

  sampleRiverAtU(u) {
    return this.trackSpline.legacySample(u);
  }

  getWorldPos(u, lateralOffset = 0, heightOffset = 0) {
    const s = this.sampleRiverAtU(u);
    const pos = s.point.clone().addScaledVector(s.right, lateralOffset);
    pos.y += heightOffset;
    return { pos, sample: s };
  }

  hashNoise(x, z) {
    const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    return s - Math.floor(s);
  }

  smoothNoise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = this.hashNoise(ix, iz);
    const b = this.hashNoise(ix + 1, iz);
    const c = this.hashNoise(ix, iz + 1);
    const d = this.hashNoise(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }

  fbm(x, z) {
    return this.smoothNoise(x, z) * 0.55 +
           this.smoothNoise(x * 2.1 + 7.1, z * 2.1 + 3.4) * 0.30 +
           this.smoothNoise(x * 4.3 + 13.7, z * 4.3 + 9.2) * 0.15;
  }

  computeTerrainVertexY(riverY, u, side, prof, n, nDetail) {
    let y = riverY + prof.yOff;
    if (prof.type === 'grass') {
      y += (n - 0.5) * 1.15;
    } else if (prof.type === 'cliff_low') {
      y += (n - 0.35) * 4.5 + (nDetail - 0.5) * 1.6;
    } else if (prof.type === 'ledge') {
      y += (n - 0.35) * 5.0;
    } else if (prof.type === 'cliff_high') {
      y += (n - 0.3) * 11.5 + Math.sin(u * 48.0 + side * 1.7) * 2.8;
    } else if (prof.type === 'meadow') {
      y += (n - 0.25) * 13.0;
    } else if (prof.type === 'peak') {
      y += (n - 0.2) * 26.0 + Math.cos(u * 26.0 + side) * 7.0;
    }
    return y;
  }

  getTerrainPos(u, side, rawDist, ySink = -0.12) {
    const s = this.sampleRiverAtU(u);
    const lagoonOpen = (u < 0.045 || u > 0.90) ? 1.42 : 1.0;
    const profs = this.terrainProfile;
    let i0 = 0;
    for (let j = 0; j < profs.length - 1; j++) {
      const d0 = profs[j].dist * (j >= 3 ? lagoonOpen : 1.0);
      const d1 = profs[j + 1].dist * (j + 1 >= 3 ? lagoonOpen : 1.0);
      if (rawDist >= d0 && rawDist <= d1) {
        i0 = j;
        break;
      }
      if (rawDist > d1) i0 = j;
    }
    const i1 = Math.min(profs.length - 1, i0 + 1);
    const d0 = profs[i0].dist * (i0 >= 3 ? lagoonOpen : 1.0);
    const d1 = profs[i1].dist * (i1 >= 3 ? lagoonOpen : 1.0);
    const t = d1 > d0 ? THREE.MathUtils.clamp((rawDist - d0) / (d1 - d0), 0, 1) : 0;

    const evalY = (idx) => {
      const pr = profs[idx];
      const dd = pr.dist * (idx >= 3 ? lagoonOpen : 1.0);
      const b = s.point.clone().addScaledVector(s.right, side * dd);
      const n = this.fbm(b.x * 0.05 + side * 4.2, b.z * 0.05);
      const nDetail = this.smoothNoise(b.x * 0.18, b.z * 0.18);
      return this.computeTerrainVertexY(s.point.y, u, side, pr, n, nDetail);
    };

    const y = THREE.MathUtils.lerp(evalY(i0), evalY(i1), t) + ySink;
    const pos = s.point.clone().addScaledVector(s.right, side * rawDist);
    pos.y = y;
    return { pos, sample: s };
  }

  // =========================================================================
  // 1. PROCEDURAL GOLDEN-PINK SUNSET ALPINE SKY DOME
  // =========================================================================
  buildSkyAndSun() {
    const skyGeo = new THREE.SphereGeometry(540, 32, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x1d4ed8) },
        uMidColor: { value: new THREE.Color(0x74a9f7) },
        uPinkBand: { value: new THREE.Color(0xf9a8d4) },
        uHorizonColor: { value: new THREE.Color(0xffc078) },
        uSunDir: { value: new THREE.Vector3(0.36, 0.28, -0.89).normalize() }
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uPinkBand;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uPinkBand, smoothstep(0.0, 0.14, h));
          col = mix(col, uMidColor, smoothstep(0.11, 0.36, h));
          col = mix(col, uTopColor, smoothstep(0.30, 0.86, h));

          // Golden sunset sun disc + warm Mie atmospheric halo
          float sunDot = max(dot(dir, uSunDir), 0.0);
          col += vec3(1.0, 0.72, 0.42) * pow(sunDot, 4.0) * 0.34;
          col += vec3(1.0, 0.88, 0.65) * pow(sunDot, 20.0) * 0.48;
          col += vec3(1.0, 0.98, 0.90) * smoothstep(0.9968, 0.9993, sunDot) * 1.50;

          float haze = pow(1.0 - h, 5.5) * 0.16;
          col = mix(col, vec3(1.0, 0.89, 0.78), haze);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.position.set(0, 0, -250);
    this.worldGroup.add(this.skyDome);
  }

  // =========================================================================
  // 2. UPGRADED GLSL RAPIDS WATER + CONTINUOUS SCULPTED CANYON TERRAIN
  // =========================================================================
  buildRiverAndCanyonTerrain() {
    const lengthSegs = 460;
    const widthSegs = 16;
    const halfW = this.riverWidth * 0.5;

    // --- A. River Water Surface Mesh (High-res spline ribbon with slope + progress U) ---
    const waterPos = [];
    const waterUvs = [];
    const waterSlope = [];
    const waterProgress = [];
    const waterIdx = [];

    for (let i = 0; i <= lengthSegs; i++) {
      const u = i / lengthSegs;
      const s = this.sampleRiverAtU(u);
      for (let j = 0; j <= widthSegs; j++) {
        const v = j / widthSegs; // 0 = left bank, 1 = right bank
        const lat = (v - 0.5) * (this.riverWidth + 1.6);
        const p = s.point.clone().addScaledVector(s.right, lat);
        waterPos.push(p.x, p.y, p.z);
        waterUvs.push(v, u * 76.0);
        waterSlope.push(s.slope);
        waterProgress.push(u);
      }
      if (i < lengthSegs) {
        for (let j = 0; j < widthSegs; j++) {
          const a = i * (widthSegs + 1) + j;
          const b = a + 1;
          const c = a + (widthSegs + 1);
          const d = c + 1;
          waterIdx.push(a, b, c);
          waterIdx.push(b, d, c);
        }
      }
    }

    const waterGeo = new THREE.BufferGeometry();
    waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(waterPos, 3));
    waterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(waterUvs, 2));
    waterGeo.setAttribute('aSlope', new THREE.Float32BufferAttribute(waterSlope, 1));
    waterGeo.setAttribute('aProgress', new THREE.Float32BufferAttribute(waterProgress, 1));
    waterGeo.setIndex(waterIdx);
    waterGeo.computeVertexNormals();

    this.waterUniforms = {
      uTime: { value: 0.0 },
      uDeepColor: { value: new THREE.Color(0x0369a1) },
      uMidColor: { value: new THREE.Color(0x06b6d4) },
      uShallowColor: { value: new THREE.Color(0x2dd4bf) },
      uFoamColor: { value: new THREE.Color(0xffffff) },
      uSunDir: { value: new THREE.Vector3(0.36, 0.28, -0.89).normalize() }
    };

    const waterMat = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime;
        attribute float aSlope;
        attribute float aProgress;
        varying vec2 vUv;
        varying float vSlope;
        varying float vWave;
        varying float vProgress;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;

        void main() {
          vUv = uv;
          vSlope = aSlope;
          vProgress = aProgress;
          vec3 pos = position;
          float chop = 0.055 + aSlope * 1.45;
          float w1 = sin(uv.y * 4.4 - uTime * 6.0 + uv.x * 5.2);
          float w2 = cos(uv.y * 7.8 - uTime * 8.4 - uv.x * 8.4);
          float w3 = sin(uv.y * 12.0 - uTime * 10.5 + uv.x * 11.0) * 0.25;
          float elev = (w1 * 0.55 + w2 * 0.35 + w3) * chop;
          pos.y += elev;
          vWave = elev;

          // Approximate perturbed surface normal for sun glints & Fresnel
          float dx = cos(uv.y * 4.4 - uTime * 6.0 + uv.x * 5.2) * 0.16;
          float dz = sin(uv.y * 7.8 - uTime * 8.4 - uv.x * 8.4) * 0.22;
          vWorldNormal = normalize(vec3(dx, 1.0, dz));

          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uMidColor;
        uniform vec3 uShallowColor;
        uniform vec3 uFoamColor;
        uniform vec3 uSunDir;
        varying vec2 vUv;
        varying float vSlope;
        varying float vWave;
        varying float vProgress;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          // Scroll UVs downstream
          vec2 flow1 = vec2(vUv.x * 5.8, vUv.y * 1.45 - uTime * 2.5);
          vec2 flow2 = vec2(vUv.x * 10.2 + 1.7, vUv.y * 2.4 - uTime * 3.9);
          float n1 = noise(flow1);
          float n2 = noise(flow2);
          float caustic = smoothstep(0.54, 0.86, n1 * 0.58 + n2 * 0.42);

          // Biome-aware water tint: Emerald bamboo valley (0.48..0.68) & Dark torch-lit Crystal Cave (0.695..0.805)
          float emeraldZone = smoothstep(0.44, 0.52, vProgress) * (1.0 - smoothstep(0.65, 0.70, vProgress));
          float caveZone = smoothstep(0.685, 0.705, vProgress) * (1.0 - smoothstep(0.795, 0.818, vProgress));
          vec3 deepCol = mix(uDeepColor, vec3(0.04, 0.48, 0.45), emeraldZone * 0.65);
          deepCol = mix(deepCol, vec3(0.04, 0.14, 0.32), caveZone * 0.82);
          vec3 midCol = mix(uMidColor, vec3(0.08, 0.75, 0.62), emeraldZone * 0.55);
          midCol = mix(midCol, vec3(0.08, 0.32, 0.54), caveZone * 0.72);

          // Center-to-bank depth gradient
          float bankDist = min(vUv.x, 1.0 - vUv.x) * 2.0;
          vec3 waterCol = mix(uShallowColor, midCol, smoothstep(0.06, 0.42, bankDist));
          waterCol = mix(waterCol, deepCol, smoothstep(0.35, 0.92, bankDist));

          // Subtle underwater caustics + warm torchlight shimmer inside cave (low glare for clear obstacle visibility)
          waterCol += vec3(0.08, 0.16, 0.20) * caustic * 0.28 * (1.0 - caveZone * 0.4);
          waterCol += vec3(0.95, 0.48, 0.16) * caveZone * (1.0 - smoothstep(0.1, 0.8, bankDist)) * (0.24 + n1 * 0.20);

          // Gentle depth Fresnel & subtle sun shimmer (no blinding white wash/glare)
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 norm = normalize(vWorldNormal + vec3((n1 - 0.5) * 0.18, 0.0, (n2 - 0.5) * 0.18));
          float fresnel = pow(1.0 - max(dot(viewDir, norm), 0.0), 3.5);
          vec3 skyReflect = mix(vec3(0.28, 0.62, 0.86), vec3(0.45, 0.72, 0.88), 0.35);
          waterCol = mix(waterCol, skyReflect, fresnel * 0.10 * (1.0 - caveZone * 0.65));

          vec3 halfVec = normalize(uSunDir + viewDir);
          float spec = pow(max(dot(norm, halfVec), 0.0), 110.0);
          waterCol += vec3(0.95, 0.92, 0.85) * spec * 0.10 * (1.0 - caveZone * 0.9);

          // Shoreline frothy foam
          float edgeFoamMask = 1.0 - smoothstep(0.02, 0.12 + n1 * 0.06, bankDist);

          // Crisp rapids streaks only on steeper chutes (clean mid-channel)
          float rapidIntensity = smoothstep(0.028, 0.11, vSlope);
          float streakNoise = noise(vec2(vUv.x * 15.0, vUv.y * 0.95 - uTime * 5.0));
          float chuteFoam = smoothstep(0.46, 0.72, streakNoise + rapidIntensity * 0.45 + vWave * 2.0) * (rapidIntensity * 0.58);
          float centerStreak = smoothstep(0.82, 0.95, n2 + vWave * 1.4) * 0.10;

          float foam = clamp(edgeFoamMask * 0.85 + chuteFoam + centerStreak, 0.0, 0.82);
          vec3 foamCol = mix(vec3(0.88, 0.96, 1.0), vec3(0.58, 0.80, 0.96), caveZone * 0.45);
          vec3 finalCol = mix(waterCol, foamCol, foam);

          // Light distance fog without washing out river contrast
          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-pow(dist * 0.0018, 2.0));
          vec3 fogCol = mix(vec3(0.88, 0.84, 0.82), vec3(0.08, 0.11, 0.20), caveZone);
          finalCol = mix(finalCol, fogCol, clamp(fogFactor, 0.0, 0.52));

          gl_FragColor = vec4(finalCol, 0.96);
        }
      `
    });

    const riverMesh = new THREE.Mesh(waterGeo, waterMat);
    riverMesh.receiveShadow = true;
    this.worldGroup.add(riverMesh);

    // --- B. Continuous Sculpted Riverbed + Multi-Strata Canyon Cliffs Terrain ---
    this.terrainProfile = [
      { dist: 0.0,          yOff: -1.55, type: 'bed' },
      { dist: halfW - 1.2,  yOff: -1.10, type: 'bed' },
      { dist: halfW + 0.2,  yOff: 0.10,  type: 'pebble' },
      { dist: halfW + 2.9,  yOff: 1.00,  type: 'grass' },
      { dist: halfW + 6.2,  yOff: 2.25,  type: 'grass' },
      { dist: halfW + 9.8,  yOff: 7.20,  type: 'cliff_low' },
      { dist: halfW + 13.0, yOff: 8.10,  type: 'ledge' },
      { dist: halfW + 18.0, yOff: 17.5,  type: 'cliff_high' },
      { dist: halfW + 26.0, yOff: 20.5,  type: 'meadow' },
      { dist: halfW + 52.0, yOff: 33.0,  type: 'peak' }
    ];
    const profile = this.terrainProfile;

    const terrainLengthSegs = 260;
    const cols = profile.length;

    [-1, 1].forEach((side) => {
      const tPos = [];
      const tColors = [];
      const tIdx = [];

      const cBed = new THREE.Color(0x164e63);
      const cPebble = new THREE.Color(0xd6bfa2);
      const cGrass = new THREE.Color(0x52a447);
      const cMoss = new THREE.Color(0x3a8734);
      const cSakuraGrass = new THREE.Color(0x65a858);
      const cCliffWarm = new THREE.Color(0xc87d4b);
      const cCliffOchre = new THREE.Color(0xd99b66);
      const cCliffDark = new THREE.Color(0x8c4e2e);
      const cCrystalRock = new THREE.Color(0x475569);
      const cCaveShore = new THREE.Color(0x283244);
      const cLedge = new THREE.Color(0x65a30d);
      const cPeak = new THREE.Color(0x64748b);

      for (let i = 0; i <= terrainLengthSegs; i++) {
        const u = i / terrainLengthSegs;
        const s = this.sampleRiverAtU(u);
        const lagoonOpen = (u < 0.045 || u > 0.90) ? 1.42 : 1.0;
        const inCrystalZone = (u >= 0.67 && u <= 0.87);
        const inCaveTunnel = (u >= 0.692 && u <= 0.808);
        const inSakuraZone = (u >= 0.16 && u <= 0.34);

        for (let j = 0; j < cols; j++) {
          const prof = profile[j];
          const d = prof.dist * (j >= 3 ? lagoonOpen : 1.0);
          const base = s.point.clone().addScaledVector(s.right, side * d);

          const n = this.fbm(base.x * 0.05 + side * 4.2, base.z * 0.05);
          const nDetail = this.smoothNoise(base.x * 0.18, base.z * 0.18);

          const y = this.computeTerrainVertexY(s.point.y, u, side, prof, n, nDetail);

          if (j >= 5) {
            base.addScaledVector(s.right, side * (nDetail - 0.5) * 2.9);
          }

          tPos.push(base.x, y, base.z);

          // Rich geological strata coloring by elevation + biome
          const col = new THREE.Color();
          if (prof.type === 'bed') {
            col.copy(cBed);
          } else if (prof.type === 'pebble') {
            col.copy(inCaveTunnel ? cCaveShore : cPebble).lerp(inCaveTunnel ? cCrystalRock : cGrass, 0.16);
          } else if (prof.type === 'grass') {
            if (inCaveTunnel) col.copy(cCaveShore).lerp(cCrystalRock, nDetail * 0.45);
            else col.copy(inSakuraZone ? cSakuraGrass : cGrass).lerp(cMoss, nDetail);
          } else if (prof.type === 'cliff_low') {
            col.copy(inCrystalZone ? cCrystalRock : cCliffDark).lerp(cCliffWarm, inCrystalZone ? 0.2 : n);
          } else if (prof.type === 'ledge') {
            col.copy(cLedge).lerp(inCrystalZone ? cCrystalRock : cCliffWarm, 0.32);
          } else if (prof.type === 'cliff_high') {
            const strata = (Math.sin(y * 0.45) * 0.5 + 0.5);
            if (inCrystalZone) {
              col.copy(cCrystalRock).lerp(new THREE.Color(0x334155), strata);
            } else {
              col.copy(cCliffWarm).lerp(cCliffOchre, strata * 0.55).lerp(cCliffDark, nDetail * 0.45);
            }
          } else if (prof.type === 'meadow') {
            col.copy(cMoss).lerp(cGrass, n);
          } else {
            col.copy(cPeak).lerp(cMoss, 0.42);
          }

          tColors.push(col.r, col.g, col.b);
        }

        if (i < terrainLengthSegs) {
          for (let j = 0; j < cols - 1; j++) {
            const a = i * cols + j;
            const b = a + 1;
            const c = a + cols;
            const d = c + 1;
            if (side === 1) {
              tIdx.push(a, b, c);
              tIdx.push(b, d, c);
            } else {
              tIdx.push(a, c, b);
              tIdx.push(b, c, d);
            }
          }
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(tColors, 3));
      geo.setIndex(tIdx);
      geo.computeVertexNormals();

      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.88,
        metalness: 0.02,
        flatShading: true,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      this.worldGroup.add(mesh);
    });

    // Distant serene mountain ring flanking the 980m canyon & opening into finish vista
    const mountainMat = new THREE.MeshStandardMaterial({ color: 0x5c7fa3, roughness: 0.95, flatShading: true });
    const midHillMat = new THREE.MeshStandardMaterial({ color: 0x4b775b, roughness: 0.95, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65, flatShading: true });
    const peaks = [
      { x: -155, z: -1060, r: 85, h: 118, snow: true },
      { x: -35,  z: -1150, r: 92, h: 126, snow: true },
      { x: 145,  z: -1065, r: 85, h: 120, snow: true },
      { x: -145, z: -780, r: 72, h: 95, snow: true },
      { x: 145,  z: -740, r: 74, h: 98, snow: true },
      { x: -135, z: -520, r: 66, h: 84, snow: false },
      { x: 140,  z: -480, r: 68, h: 86, snow: false },
      { x: -125, z: -260, r: 60, h: 76, snow: false },
      { x: 132,  z: -220, r: 62, h: 78, snow: false }
    ];
    peaks.forEach((pk) => {
      const g = new THREE.Group();
      g.position.set(pk.x, -6, pk.z);
      const body = new THREE.Mesh(new THREE.ConeGeometry(pk.r, pk.h, 7), pk.snow ? mountainMat : midHillMat);
      body.position.y = pk.h * 0.5;
      g.add(body);
      if (pk.snow) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(pk.r * 0.35, pk.h * 0.33, 7), snowMat);
        cap.position.y = pk.h * 0.84;
        g.add(cap);
      }
      this.worldGroup.add(g);
    });
  }

  // =========================================================================
  // 3. ANIMATED MULTI-LAYER CLIFF WATERFALLS WITH FOAM SHADER
  // =========================================================================
  buildWaterfalls() {
    this.waterfallUniforms = {
      uTime: { value: 0.0 }
    };

    const fallMat = new THREE.ShaderMaterial({
      uniforms: this.waterfallUniforms,
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.z += pow(1.0 - uv.y, 1.8) * 1.5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
        }
        void main() {
          float n1 = noise(vec2(vUv.x * 7.5, vUv.y * 4.5 + uTime * 4.0));
          float n2 = noise(vec2(vUv.x * 15.0, vUv.y * 8.5 + uTime * 6.0));
          float edgeFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
          float foam = smoothstep(0.44, 0.77, n1 * 0.65 + n2 * 0.35);
          float bottomMist = smoothstep(0.30, 0.0, vUv.y);
          vec3 col = mix(vec3(0.20, 0.78, 0.98), vec3(0.96, 0.99, 1.0), clamp(foam + bottomMist * 0.85, 0.0, 1.0));
          float alpha = edgeFade * (0.74 + foam * 0.24);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const fallSpecs = [
      { u: 0.12, side: -1, width: 5.2, height: 16.0 },
      { u: 0.28, side: 1,  width: 5.5, height: 16.5 },
      { u: 0.44, side: -1, width: 5.6, height: 17.5 },
      { u: 0.61, side: 1,  width: 6.0, height: 17.0 },
      { u: 0.77, side: -1, width: 6.4, height: 18.5 },
      { u: 0.785, side: 1, width: 6.2, height: 18.0 }
    ];

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, flatShading: true });
    const mistMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });

    fallSpecs.forEach((cfg) => {
      const { pos, sample } = this.getWorldPos(cfg.u, cfg.side * (this.riverWidth * 0.5 + 3.4), 0);
      const fg = new THREE.Group();
      fg.position.copy(pos);
      const inward = sample.right.clone().multiplyScalar(-cfg.side);
      fg.rotation.y = Math.atan2(inward.x, inward.z);

      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(cfg.width, cfg.height, 8, 16), fallMat);
      sheet.position.set(0, cfg.height * 0.48, 0);
      fg.add(sheet);

      [-cfg.width * 0.52, cfg.width * 0.52].forEach((rx) => {
        const b = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), rockMat);
        b.scale.set(1.1, 1.85, 1.0);
        b.position.set(rx, 0.85, 0.9);
        fg.add(b);
      });

      const puffs = [];
      for (let p = 0; p < 6; p++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 + Math.random() * 0.55, 1), mistMat.clone());
        puff.position.set((p - 2.5) * 0.9, 0.35 + Math.random() * 0.6, 1.7 + Math.random() * 0.9);
        fg.add(puff);
        puffs.push({ mesh: puff, phase: p * 1.1 });
      }

      this.worldGroup.add(fg);
      this.waterfalls.push({ group: fg, puffs });
    });
  }

  // =========================================================================
  // 4. GRAND CATENARY SUSPENSION FOOTBRIDGE + SECOND WOODEN BRIDGE
  // =========================================================================
  buildSuspensionBridge() {
    const buildSingleBridge = (uPos, heightOff, span, hasLanterns = true) => {
      const { pos, sample } = this.getWorldPos(uPos, 0, heightOff);
      const bridge = new THREE.Group();
      bridge.position.copy(pos);
      bridge.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

      const woodMat = new THREE.MeshStandardMaterial({ color: 0x854d27, roughness: 0.85 });
      const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
      const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.9 });
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92, flatShading: true });
      const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

      const numPlanks = 28;
      const cablePtsL = [];
      const cablePtsR = [];

      for (let i = 0; i <= numPlanks; i++) {
        const t = i / numPlanks;
        const x = (t - 0.5) * span;
        const sag = Math.sin(t * Math.PI) * 1.5;
        const y = -sag;

        if (i < numPlanks) {
          const plankW = Math.max(0.95, (span / numPlanks) * 0.84);
          const plank = new THREE.Mesh(new THREE.BoxGeometry(plankW, 0.16, 2.75), woodMat);
          plank.position.set(x + span / numPlanks * 0.5, y, 0);
          bridge.add(plank);
        }

        const cableY = y + 1.85 + Math.pow(Math.abs(t - 0.5) * 2, 2.0) * 1.45;
        cablePtsL.push(new THREE.Vector3(x, cableY, -1.38));
        cablePtsR.push(new THREE.Vector3(x, cableY, 1.38));

        if (i % 2 === 0 && i > 0 && i < numPlanks) {
          [-1.38, 1.38].forEach((rz) => {
            const hLen = cableY - y;
            const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, hLen, 5), ropeMat);
            hanger.position.set(x, y + hLen * 0.5, rz);
            bridge.add(hanger);
          });
        }
      }

      const curveL = new THREE.CatmullRomCurve3(cablePtsL);
      const curveR = new THREE.CatmullRomCurve3(cablePtsR);
      bridge.add(new THREE.Mesh(new THREE.TubeGeometry(curveL, 32, 0.08, 6, false), ropeMat));
      bridge.add(new THREE.Mesh(new THREE.TubeGeometry(curveR, 32, 0.08, 6, false), ropeMat));

      [-span * 0.5, span * 0.5].forEach((tx) => {
        const base = new THREE.Mesh(new THREE.BoxGeometry(2.7, 4.8, 4.4), stoneMat);
        base.position.set(tx, -2.0, 0);
        bridge.add(base);
        [-1.38, 1.38].forEach((pz) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 4.3, 8), darkWoodMat);
          post.position.set(tx, 1.95, pz);
          bridge.add(post);
          if (hasLanterns) {
            const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), lanternMat);
            lamp.position.set(tx, 4.2, pz);
            bridge.add(lamp);
          }
        });
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.35, 3.3), darkWoodMat);
        beam.position.set(tx, 3.75, 0);
        bridge.add(beam);
      });

      const colors = [0xef4444, 0xf59e0b, 0x10b981, 0x38bdf8, 0xf472b6];
      for (let i = 1; i < 16; i++) {
        const t = i / 16;
        const x = (t - 0.5) * (span - 4);
        const y = -Math.sin(t * Math.PI) * 1.5 - 0.48;
        const flag = new THREE.Mesh(
          new THREE.ConeGeometry(0.32, 0.72, 3),
          new THREE.MeshToonMaterial({ color: colors[i % colors.length] })
        );
        flag.rotation.x = Math.PI;
        flag.position.set(x, y, 0);
        bridge.add(flag);
      }

      this.worldGroup.add(bridge);
    };

    buildSingleBridge(0.415, 8.6, this.riverWidth + 10.5, true);
    buildSingleBridge(0.640, 8.4, this.riverWidth + 9.5, true);
  }

  // =========================================================================
  // 4.5 MULTI-BIOME LANDMARKS: TORII SHRINE, STONE ARCHES, WATERMILL,
  //     CRYSTAL GROTTO, CHEERING SPECTATORS & LANTERN HARBOR
  // =========================================================================
  buildCanyonLandmarks() {
    const archRockMat = new THREE.MeshStandardMaterial({ color: 0xb06b42, roughness: 0.9, flatShading: true });
    const archMossMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.88, flatShading: true });
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });

    // 1. Three Giant Natural Sculpted Stone Rock Arches Spanning Over the Canyon!
    [0.37, 0.615, 0.665].forEach((archU, idx) => {
      const { pos, sample } = this.getWorldPos(archU, 0, 0);
      const ag = new THREE.Group();
      ag.position.copy(pos);
      ag.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

      const isCrystalArch = (idx === 2);
      const rockM = isCrystalArch
        ? new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, flatShading: true })
        : archRockMat;

      const spanR = this.riverWidth * 0.66;
      const archMesh = new THREE.Mesh(new THREE.TorusGeometry(spanR, 2.5, 7, 18, Math.PI), rockM);
      archMesh.position.y = 1.6;
      archMesh.castShadow = true;
      ag.add(archMesh);

      const mossTop = new THREE.Mesh(new THREE.TorusGeometry(spanR + 1.75, 0.98, 6, 14, Math.PI * 0.56), archMossMat);
      mossTop.position.y = 1.9;
      mossTop.rotation.z = Math.PI * 0.22;
      ag.add(mossTop);

      // Hanging canyon vines under the arch
      for (let v = -3; v <= 3; v++) {
        const vx = v * 2.4;
        const archY = Math.sqrt(Math.max(1, spanR * spanR - vx * vx)) + 0.2;
        const vLen = 1.6 + (Math.abs(v) % 3) * 0.75;
        const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.02, vLen, 5), vineMat);
        vine.position.set(vx, archY - vLen * 0.5, (v % 2) * 0.6);
        ag.add(vine);
      }

      this.worldGroup.add(ag);
    });

    // 2. Biome 2 Landmark: Crimson Torii Gate & Pagoda Gazebo overlooking Sakura Gorge!
    const toriiRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
    const darkRoofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const stoneBaseMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, flatShading: true });
    const goldAccentMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.5, roughness: 0.3 });

    [
      { u: 0.225, side: -1 },
      { u: 0.295, side: 1 }
    ].forEach(({ u, side }) => {
      const { pos, sample } = this.getTerrainPos(u, side, this.riverWidth * 0.5 + 3.2, -0.08);
      const tg = new THREE.Group();
      tg.position.copy(pos);
      const inward = sample.right.clone().multiplyScalar(-side);
      tg.rotation.y = Math.atan2(inward.x, inward.z);

      [-1.5, 1.5].forEach((px) => {
        const ped = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.6, 0.75), stoneBaseMat);
        ped.position.set(px, 0.3, 0);
        tg.add(ped);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 4.4, 8), toriiRedMat);
        col.position.set(px, 2.5, 0);
        col.castShadow = true;
        tg.add(col);
      });
      const lowerBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.26, 0.28), toriiRedMat);
      lowerBar.position.set(0, 3.7, 0);
      tg.add(lowerBar);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.38, 0.45), darkRoofMat);
      topBar.position.set(0, 4.75, 0);
      tg.add(topBar);
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.32), goldAccentMat);
      plaque.position.set(0, 4.2, 0);
      tg.add(plaque);

      this.worldGroup.add(tg);
    });

    // 3. Biome 4 Landmark: Charming Riverside Wooden Watermill Village (u = 0.505)
    const { pos: millPos, sample: millSample } = this.getWorldPos(0.505, -(this.riverWidth * 0.5 + 3.4), 1.0);
    const mill = new THREE.Group();
    mill.position.copy(millPos);
    mill.rotation.y = Math.atan2(millSample.flatTan.x, millSample.flatTan.z);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78 });

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.8, 5.4), wallMat);
    cabin.position.y = 1.9;
    cabin.castShadow = true;
    mill.add(cabin);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.6, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 5.0;
    mill.add(roof);

    // Timber deck + barrels beside the cabin
    const millDeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 6.4), woodMat);
    millDeck.position.set(2.4, 0.15, 0);
    mill.add(millDeck);
    [-1.8, -1.1].forEach((bz) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.9, 10), woodMat);
      barrel.position.set(1.9, 0.75, bz);
      mill.add(barrel);
    });

    const wheel = new THREE.Group();
    wheel.position.set(2.7, 0.9, 0.6);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.15, 6, 16), woodMat);
    rim.rotation.y = Math.PI / 2;
    wheel.add(rim);
    for (let s = 0; s < 8; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.8, 0.36), woodMat);
      spoke.rotation.x = (s * Math.PI) / 4;
      wheel.add(spoke);
    }
    mill.add(wheel);
    this.watermillWheel = wheel;
    this.worldGroup.add(mill);

    // Wooden Watchtower on the opposite Bamboo bank (u = 0.545)
    const { pos: towerPos, sample: towerSample } = this.getTerrainPos(0.545, 1, this.riverWidth * 0.5 + 4.2, -0.15);
    const tower = new THREE.Group();
    tower.position.copy(towerPos);
    tower.rotation.y = Math.atan2(towerSample.flatTan.x, towerSample.flatTan.z);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([px, pz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.5, 6), woodMat);
      leg.position.set(px * 1.1, 3.25, pz * 1.1);
      tower.add(leg);
    });
    const plat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 3.2), woodMat);
    plat.position.y = 4.6;
    tower.add(plat);
    const tRoof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.9, 4), roofMat);
    tRoof.rotation.y = Math.PI / 4;
    tRoof.position.y = 7.2;
    tower.add(tRoof);
    this.worldGroup.add(tower);

    // 4. Biome 5 Landmark: Luminous Crystal Grotto Clusters along Canyon Walls (u = 0.69..0.85)
    const crystalMats = [
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.65, roughness: 0.15, metalness: 0.25, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 0.60, roughness: 0.15, metalness: 0.25, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.55, roughness: 0.18, metalness: 0.25, flatShading: true })
    ];
    for (let i = 0; i < 18; i++) {
      const cu = 0.685 + (i / 18) * 0.165;
      const side = (i % 2 === 0) ? -1 : 1;
      const dist = this.riverWidth * 0.5 + 2.4 + (i % 3) * 1.6;
      const { pos } = this.getWorldPos(cu, side * dist, 1.0 + (i % 4) * 1.3);
      const cg = new THREE.Group();
      cg.position.copy(pos);
      const mat = crystalMats[i % crystalMats.length];
      for (let s = 0; s < 3; s++) {
        const h = 1.6 + (s === 0 ? 1.5 : s * 0.6);
        const shard = new THREE.Mesh(new THREE.ConeGeometry(0.42 - s * 0.06, h, 5), mat);
        shard.position.set((s - 1) * 0.45, h * 0.4, (s % 2) * 0.3);
        shard.rotation.z = side * (0.28 + s * 0.15);
        shard.rotation.x = (s - 1) * 0.22;
        cg.add(shard);
      }
      this.worldGroup.add(cg);
      this.crystals.push(cg);
    }

    // 5. Biome 6 Landmark: Festive Lantern Finish Harbor, Docks, Cheering Spectators & Floating Lotus Lanterns!
    const { pos: finPos, sample: finSample } = this.getWorldPos(this.finishU + 0.008, 0, 0);
    const harbor = new THREE.Group();
    harbor.position.copy(finPos);
    harbor.rotation.y = Math.atan2(finSample.flatTan.x, finSample.flatTan.z);

    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const lanternRimMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
    const dockWood = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
    const fanSpecies = ['cat', 'dog', 'frog', 'penguin', 'bear', 'rabbit'];
    const fanColors = ['#ff9f43', '#a0c4ff', '#ffd3b6', '#a8e6cf', '#f9a8d4', '#fde047'];

    [-1, 1].forEach((side) => {
      const dockX = side * (this.riverWidth * 0.5 + 1.9);
      const dock = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.36, 20.0), dockWood);
      dock.position.set(dockX, 0.55, 0);
      harbor.add(dock);

      for (let z = -8.5; z <= 8.5; z += 3.4) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 3.0, 6), woodMat);
        post.position.set(dockX - side * 1.2, 2.0, z);
        harbor.add(post);

        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.30, 8, 8), lanternMat);
        lamp.position.set(dockX - side * 1.2, 3.55, z);
        harbor.add(lamp);

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 8), lanternRimMat);
        cap.position.set(dockX - side * 1.2, 3.84, z);
        harbor.add(cap);
      }

      // Cheering Cozy Animal Spectators on the Finish Docks!
      for (let f = 0; f < 4; f++) {
        const spIdx = (side > 0 ? 4 : 0) + f;
        const specChar = new CozyCharacter({
          species: fanSpecies[spIdx % fanSpecies.length],
          color: fanColors[spIdx % fanColors.length],
          accessory: 'none',
          scale: 0.78,
          isSelf: false
        });
        if (specChar.nameTagSprite) specChar.nameTagSprite.visible = false;
        if (specChar.shadowMesh) specChar.shadowMesh.visible = false;
        if (specChar.bubbleSprite) specChar.bubbleSprite.visible = false;
        if (specChar.leftArmPivot) specChar.leftArmPivot.rotation.set(-2.4, 0, 0.3);
        if (specChar.rightArmPivot) specChar.rightArmPivot.rotation.set(-2.4, 0, -0.3);

        specChar.modelGroup.position.set(dockX + side * 0.25, 0.75, -6.5 + f * 4.2);
        specChar.modelGroup.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        harbor.add(specChar.modelGroup);
        this.spectators.push({ model: specChar.modelGroup, baseY: 0.75, phase: spIdx * 0.9 });
      }
    });
    this.worldGroup.add(harbor);

    // Floating glowing river paper lanterns near Finish Lagoon (outside center racing line)
    const lotusPetalMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.5 });
    for (let l = 0; l < 10; l++) {
      const lu = 0.905 + (l / 10) * 0.075;
      const side = (l % 2 === 0 ? -1 : 1);
      const lat = side * (this.riverWidth * 0.5 - 1.6 - (l % 3) * 0.9);
      const { pos } = this.getWorldPos(lu, lat, 0.06);
      const lg = new THREE.Group();
      lg.position.copy(pos);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 8), lotusPetalMat);
      lg.add(pad);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.32), lanternMat);
      glow.position.y = 0.25;
      lg.add(glow);
      this.worldGroup.add(lg);
      this.waterLanterns.push({ group: lg, baseY: pos.y, phase: l * 0.85 });
    }
  }

  // =========================================================================
  // 4.8 ENCLOSED TORCH-LIT CRYSTAL ROCK CAVE TUNNEL (u = 0.695 -> 0.805)
  // =========================================================================
  buildCrystalCaveTunnel() {
    const startU = 0.695;
    const endU = 0.805;
    const lengthSegs = 46;
    const arcSegs = 14;
    const caveRadiusX = this.riverWidth * 0.5 + 4.2;
    const caveHeight = 13.0;

    const cavePos = [];
    const caveColors = [];
    const caveIdx = [];

    const cWallDark = new THREE.Color(0x1e293b);
    const cWallSlate = new THREE.Color(0x334155);
    const cTorchTint = new THREE.Color(0x7c2d12);

    for (let i = 0; i <= lengthSegs; i++) {
      const t = i / lengthSegs;
      const u = THREE.MathUtils.lerp(startU, endU, t);
      const s = this.sampleRiverAtU(u);

      for (let j = 0; j <= arcSegs; j++) {
        const theta = (j / arcSegs) * Math.PI; // 0 (right wall) -> PI (left wall)
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        const n = this.smoothNoise(u * 65.0 + j * 1.3, j * 2.1);
        const crag = (n - 0.5) * 1.9;
        // Keep floor edges tucked under riverbanks and ceiling high for camera clearance
        const lat = cosT * (caveRadiusX + crag * 0.6);
        const yOff = -1.6 + sinT * (caveHeight + crag);

        const p = s.point.clone().addScaledVector(s.right, lat);
        p.y = s.point.y + yOff;
        cavePos.push(p.x, p.y, p.z);

        const col = cWallDark.clone().lerp(cWallSlate, n);
        // Subtle warm orange bounce near torch wall height
        if (sinT > 0.15 && sinT < 0.65) {
          col.lerp(cTorchTint, 0.25);
        }
        caveColors.push(col.r, col.g, col.b);
      }

      if (i < lengthSegs) {
        for (let j = 0; j < arcSegs; j++) {
          const a = i * (arcSegs + 1) + j;
          const b = a + 1;
          const c = a + (arcSegs + 1);
          const d = c + 1;
          caveIdx.push(a, c, b);
          caveIdx.push(b, c, d);
        }
      }
    }

    const caveGeo = new THREE.BufferGeometry();
    caveGeo.setAttribute('position', new THREE.Float32BufferAttribute(cavePos, 3));
    caveGeo.setAttribute('color', new THREE.Float32BufferAttribute(caveColors, 3));
    caveGeo.setIndex(caveIdx);
    caveGeo.computeVertexNormals();

    const caveMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.05,
      flatShading: true,
      side: THREE.DoubleSide
    });
    const caveMesh = new THREE.Mesh(caveGeo, caveMat);
    caveMesh.receiveShadow = true;
    this.worldGroup.add(caveMesh);

    // Cave Entrance & Exit Rock Rim Portals + Hanging High Stalactites
    const stalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9, flatShading: true });
    [startU, endU].forEach((portalU) => {
      const { pos, sample } = this.getWorldPos(portalU, 0, 0);
      const pg = new THREE.Group();
      pg.position.copy(pos);
      pg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

      const arch = new THREE.Mesh(new THREE.TorusGeometry(caveRadiusX - 0.5, 2.2, 6, 16, Math.PI), stalMat);
      arch.position.y = 0.5;
      pg.add(arch);
      this.worldGroup.add(pg);
    });

    for (let sIdx = 0; sIdx < 24; sIdx++) {
      const su = THREE.MathUtils.lerp(startU + 0.006, endU - 0.006, sIdx / 23);
      const lat = ((sIdx % 5) - 2) * 3.8 + Math.sin(sIdx * 2.1) * 1.1;
      const ceilRatio = Math.sqrt(Math.max(0.1, 1 - Math.pow(lat / caveRadiusX, 2)));
      const ceilY = -1.6 + ceilRatio * caveHeight;
      const stalLen = 1.6 + (sIdx % 3) * 0.85; // Stays at y > 8.5m, well above chase camera!
      const { pos } = this.getWorldPos(su, lat, ceilY - stalLen * 0.45);
      const stal = new THREE.Mesh(new THREE.ConeGeometry(0.65 + (sIdx % 2) * 0.25, stalLen, 5), stalMat);
      stal.rotation.x = Math.PI;
      stal.position.copy(pos);
      this.worldGroup.add(stal);
    }

    // 16 Flickering Orange Wall Torches inside the Cave!
    const bracketMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa94d });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, opacity: 0.45 });

    for (let t = 0; t < 16; t++) {
      const tu = THREE.MathUtils.lerp(startU + 0.008, endU - 0.008, t / 15);
      const side = (t % 2 === 0) ? -1 : 1;
      const wallLat = side * (this.riverWidth * 0.5 + 1.4);
      const { pos, sample } = this.getWorldPos(tu, wallLat, 2.8);

      const tg = new THREE.Group();
      tg.position.copy(pos);
      const inward = sample.right.clone().multiplyScalar(-side);
      tg.rotation.y = Math.atan2(inward.x, inward.z);

      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 1.35, 6), bracketMat);
      stick.rotation.x = 0.45;
      stick.position.set(0, 0, 0.4);
      tg.add(stick);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 6), flameMat.clone());
      flame.position.set(0, 0.65, 0.65);
      tg.add(flame);

      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 8), glowMat.clone());
      halo.position.set(0, 0.62, 0.65);
      tg.add(halo);

      this.worldGroup.add(tg);
      this.caveTorches.push({ flame, halo, phase: t * 0.9 });
    }

    // 3 Warm Orange PointLights illuminating the Cave Interior, Water & Crystals
    [0.718, 0.750, 0.785].forEach((lu) => {
      const { pos } = this.getWorldPos(lu, 0, 5.2);
      const pl = new THREE.PointLight(0xff8c38, 4.2, 48, 1.3);
      pl.position.copy(pos);
      pl.visible = false;
      this.worldGroup.add(pl);
      this.caveLights.push(pl);
    });
  }

  // =========================================================================
  // 5. LUSH MULTI-BIOME FOREST: PINES, SAKURA, BAMBOO, ROCK SPIRES & FLOWERS
  // =========================================================================
  buildForestAndRiversideProps() {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92 });
    const pineMats = [
      new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x1e5631, roughness: 0.85, flatShading: true })
    ];
    const blossomMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.72, flatShading: true });
    const deepBlossomMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.75, flatShading: true });
    const autumnMats = [
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.75, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.75, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.75, flatShading: true })
    ];
    const bambooMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.65 });
    const bambooLeafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75, flatShading: true });
    const boulderMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92, flatShading: true });
    const spireMat = new THREE.MeshStandardMaterial({ color: 0xb06b42, roughness: 0.9, flatShading: true });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.9, flatShading: true });
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.85 });
    const flowerColors = [0xfef08a, 0xf472b6, 0xfb923c, 0xa78bfa];

    const createPine = (x, y, z, scale = 1.0, treeType = 'pine') => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(scale);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 2.2, 6), trunkMat);
      trunk.position.y = 1.1;
      g.add(trunk);

      if (treeType === 'sakura') {
        for (let k = 0; k < 4; k++) {
          const puff = new THREE.Mesh(
            new THREE.DodecahedronGeometry(1.20 - k * 0.12, 1),
            k % 2 === 0 ? blossomMat : deepBlossomMat
          );
          puff.position.set(Math.cos(k * 1.9) * 0.68, 2.4 + (k % 2) * 0.58, Math.sin(k * 1.9) * 0.68);
          g.add(puff);
        }
      } else if (treeType === 'autumn') {
        const aMat = autumnMats[Math.floor(Math.abs(x * 5 + z * 9)) % autumnMats.length];
        for (let k = 0; k < 4; k++) {
          const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(1.22 - k * 0.12, 1), aMat);
          puff.position.set(Math.cos(k * 1.8) * 0.65, 2.45 + (k % 2) * 0.6, Math.sin(k * 1.8) * 0.65);
          g.add(puff);
        }
      } else {
        const mat = pineMats[Math.floor(Math.abs(x * 7 + z * 3)) % pineMats.length];
        for (let c = 0; c < 4; c++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(1.58 - c * 0.30, 1.58, 7), mat);
          cone.position.y = 1.9 + c * 0.95;
          cone.rotation.y = c * 0.5;
          g.add(cone);
        }
      }
      this.worldGroup.add(g);
    };

    const createBambooCluster = (x, y, z, scale = 1.0) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(scale);
      for (let b = 0; b < 4; b++) {
        const h = 4.5 + (b % 3) * 1.2;
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, h, 5), bambooMat);
        stalk.position.set((b - 1.5) * 0.35, h * 0.5, ((b % 2) - 0.5) * 0.35);
        stalk.rotation.z = (b - 1.5) * 0.04;
        g.add(stalk);

        const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), bambooLeafMat);
        tuft.scale.set(1.3, 0.55, 1.3);
        tuft.position.set(stalk.position.x, h - 0.2, stalk.position.z);
        g.add(tuft);
      }
      this.worldGroup.add(g);
    };

    // Place dense biome-themed trees, autumn foliage, bamboo, rock spires, shoreline boulders & wildflowers
    for (let i = 4; i < 252; i += 2) {
      const u = i / 260;
      const inSakuraBiome = (u >= 0.16 && u <= 0.34);
      const inAutumnBiome = (u > 0.34 && u < 0.48);
      const inBambooBiome = (u >= 0.48 && u <= 0.66);
      const inCaveTunnel = (u >= 0.692 && u <= 0.808);
      const inCrystalBiome = (u >= 0.68 && u <= 0.86);

      [-1, 1].forEach((side) => {
        if (!inCaveTunnel && (i + (side > 0 ? 1 : 0)) % 3 !== 0) {
          const bankDist = this.riverWidth * 0.5 + 3.4 + this.hashNoise(i, side) * 2.8;
          const { pos } = this.getTerrainPos(u, side, bankDist, -0.18);
          if (inBambooBiome && i % 4 === 0) {
            createBambooCluster(pos.x, pos.y, pos.z, 0.95 + this.hashNoise(i + 3, side) * 0.45);
          } else {
            let tType = 'pine';
            if (inSakuraBiome || (u > 0.88 && i % 6 === 0)) tType = 'sakura';
            else if (inAutumnBiome && (i + (side > 0 ? 1 : 0)) % 4 !== 0) tType = 'autumn';
            createPine(pos.x, pos.y, pos.z, 0.92 + this.hashNoise(i + 2, side) * 0.68, tType);
          }
        }

        // Upper cliff ridge trees / rock spires (grounded cleanly on terrain ledge!)
        if (!inCaveTunnel && i % 6 === 0) {
          const ridgeDist = this.riverWidth * 0.5 + 12.6 + this.hashNoise(i + 5, side) * 2.5;
          const { pos } = this.getTerrainPos(u, side, ridgeDist, -0.25);
          if (inCrystalBiome && i % 12 === 0) {
            const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 12.0, 6), spireMat);
            spire.position.set(pos.x, pos.y + 4.0, pos.z);
            this.worldGroup.add(spire);
          } else {
            let rType = 'pine';
            if (inSakuraBiome && i % 12 === 0) rType = 'sakura';
            else if (inAutumnBiome && i % 12 === 0) rType = 'autumn';
            createPine(pos.x, pos.y, pos.z, 1.25 + this.hashNoise(i + 9, side) * 0.7, rType);
          }
        }

        // Mossy shoreline boulders
        if (i % 4 === 0) {
          const shoreDist = this.riverWidth * 0.5 + 0.75 + this.hashNoise(i + 11, side) * 1.4;
          const { pos } = this.getWorldPos(u, side * shoreDist, -0.05);
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68 + this.hashNoise(i, side + 2) * 0.55, 1), boulderMat);
          rock.scale.set(1.3, 0.72, 1.1);
          rock.position.copy(pos);
          rock.rotation.y = i * 1.3;
          this.worldGroup.add(rock);

          const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 1), mossMat);
          cap.scale.set(1.2, 0.35, 1.0);
          cap.position.set(pos.x, pos.y + 0.36, pos.z);
          this.worldGroup.add(cap);
        }

        // River reeds & wildflowers
        if (i % 6 === 2) {
          const reedDist = this.riverWidth * 0.5 + 0.6;
          const { pos } = this.getWorldPos(u, side * reedDist, 0.02);
          for (let r = 0; r < 5; r++) {
            const blade = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.95 + (r % 3) * 0.25, 4), reedMat);
            blade.position.set(pos.x + (r - 2) * 0.16, pos.y + 0.45, pos.z + Math.sin(r) * 0.15);
            blade.rotation.z = (r - 2) * 0.12;
            this.worldGroup.add(blade);
          }
        }
        if (i % 10 === 4 && !inCrystalBiome) {
          const fDist = this.riverWidth * 0.5 + 2.2 + this.hashNoise(i + 17, side) * 1.5;
          const { pos } = this.getTerrainPos(u, side, fDist, -0.02);
          const fMat = new THREE.MeshBasicMaterial({ color: flowerColors[(i + (side > 0 ? 1 : 0)) % flowerColors.length] });
          for (let fl = 0; fl < 3; fl++) {
            const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), fMat);
            bloom.position.set(pos.x + (fl - 1) * 0.38, pos.y + 0.15, pos.z + Math.cos(fl) * 0.3);
            this.worldGroup.add(bloom);
          }
        }
      });
    }
  }

  // =========================================================================
  // 6. SUNLIT DRIFTING CLOUDS & ARTICULATED SOARING HAWKS
  // =========================================================================
  buildCloudsAndHawks() {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xfffdf7,
      roughness: 0.95,
      flatShading: true
    });

    for (let i = 0; i < 28; i++) {
      const u = i / 28;
      const { pos } = this.getWorldPos(u, (Math.random() - 0.5) * 120, 40 + Math.random() * 20);
      const cloud = new THREE.Group();
      cloud.position.copy(pos);
      const puffs = 4 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const r = 3.8 + (p === 1 ? 2.4 : Math.random() * 1.9);
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat);
        m.scale.set(1.35, 0.66, 1.0);
        m.position.set((p - puffs * 0.5) * 3.2, (p % 2) * 0.85, (Math.random() - 0.5) * 1.9);
        cloud.add(m);
      }
      cloud.userData = { speed: 0.85 + Math.random() * 0.85 };
      this.worldGroup.add(cloud);
      this.clouds.push(cloud);
    }

    const hawkBodyMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
    const hawkWingMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.8, side: THREE.DoubleSide });
    for (let h = 0; h < 7; h++) {
      const { pos } = this.getWorldPos(0.10 + h * 0.125, 0, 26 + (h % 3) * 3.0);
      const hawk = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 5), hawkBodyMat);
      body.rotation.x = Math.PI / 2;
      hawk.add(body);

      const wingGeo = new THREE.BoxGeometry(1.45, 0.05, 0.42);
      const leftPivot = new THREE.Group();
      const lw = new THREE.Mesh(wingGeo, hawkWingMat);
      lw.position.x = -0.72;
      leftPivot.add(lw);
      hawk.add(leftPivot);

      const rightPivot = new THREE.Group();
      const rw = new THREE.Mesh(wingGeo, hawkWingMat);
      rw.position.x = 0.72;
      rightPivot.add(rw);
      hawk.add(rightPivot);

      hawk.userData = {
        center: pos.clone(),
        radius: 16 + (h % 3) * 4.5,
        angle: h * 1.4,
        speed: 0.45 + (h % 3) * 0.07,
        leftPivot,
        rightPivot
      };
      this.worldGroup.add(hawk);
      this.hawks.push(hawk);
    }
  }

  // =========================================================================
  // 6.5 AMBIENT BIOME ATMOSPHERE PARTICLES (SAKURA PETALS & CRYSTAL FIREFLIES)
  // =========================================================================
  buildAmbientAtmosphereParticles() {
    const petalGeo = new THREE.PlaneGeometry(0.24, 0.16);
    const petalMat = new THREE.MeshBasicMaterial({ color: 0xf9a8d4, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });

    // Drifting Sakura petals in Biome 2 (u = 0.16..0.34)
    for (let i = 0; i < 42; i++) {
      const u = 0.16 + Math.random() * 0.18;
      const lat = (Math.random() - 0.5) * 20;
      const { pos } = this.getWorldPos(u, lat, 1.5 + Math.random() * 6.5);
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.position.copy(pos);
      this.worldGroup.add(petal);
      this.ambientParticles.push({
        mesh: petal,
        type: 'petal',
        origin: pos.clone(),
        phase: Math.random() * Math.PI * 2,
        speed: 0.9 + Math.random() * 0.9
      });
    }

    // Glowing fireflies / magic motes in Crystal Grotto & Lantern Harbor (u = 0.68..0.96)
    const fireflyGeo = new THREE.SphereGeometry(0.11, 5, 5);
    const fireflyMats = [
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.9 }),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 })
    ];
    for (let i = 0; i < 44; i++) {
      const isHarbor = i >= 28;
      const u = isHarbor ? (0.88 + Math.random() * 0.08) : (0.68 + Math.random() * 0.18);
      const lat = (Math.random() - 0.5) * 18;
      const { pos } = this.getWorldPos(u, lat, 0.8 + Math.random() * 4.5);
      const mote = new THREE.Mesh(fireflyGeo, fireflyMats[isHarbor ? 1 : 0]);
      mote.position.copy(pos);
      this.worldGroup.add(mote);
      this.ambientParticles.push({
        mesh: mote,
        type: 'firefly',
        origin: pos.clone(),
        phase: Math.random() * Math.PI * 2,
        speed: 1.4 + Math.random() * 1.2
      });
    }
  }

  // =========================================================================
  // 7. COURSE FEATURES: BOULDERS, WHIRLPOOLS, DRIFT LOGS, ROTATING SWEEPERS,
  //    BOOST STREAMS, JUMP RAMPS & GOLDEN STARS (CLEAN PATHING, ZERO GATES!)
  // =========================================================================
  buildCourseFeatures() {
    this.obstacles = [];
    this.whirlpools = [];
    this.driftLogs = [];
    this.rotatingObstacles = [];
    this.boostStreams = [];
    this.slalomGates = [];
    this.aerialRings = [];
    this.floodgates = [];
    this.riverPendulums = [];
    this.rollingBarrels = [];
    this.destructibles = [];
    this.waterSpouts = [];
    this.collectibles = [];
    this.jumpRamps = [];

    // --- A. 7 Hydro Current Boost Streams across 32m wide canyon ---
    const streamSpecs = [
      { u: 0.140, lat: 6.4 },
      { u: 0.258, lat: -8.2 },
      { u: 0.395, lat: 7.4 },
      { u: 0.530, lat: -8.6 },
      { u: 0.635, lat: -7.5 },
      { u: 0.785, lat: 7.8 },
      { u: 0.918, lat: 0.0 }
    ];
    const streamStripMat = new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.52, side: THREE.DoubleSide });
    const streamArrowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.90, side: THREE.DoubleSide });

    streamSpecs.forEach((cfg) => {
      const { pos, sample } = this.getWorldPos(cfg.u, cfg.lat, 0.06);
      const sg = new THREE.Group();
      sg.position.copy(pos);
      sg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

      const strip = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 13.0), streamStripMat);
      strip.rotation.x = -Math.PI / 2;
      sg.add(strip);

      const chevrons = new THREE.Group();
      for (let c = 0; c < 4; c++) {
        const arr = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.32, 3), streamArrowMat);
        arr.rotation.x = -Math.PI / 2;
        arr.rotation.z = -Math.PI / 2;
        arr.position.set(0, 0.04, -4.5 + c * 3.0);
        chevrons.add(arr);
      }
      sg.add(chevrons);
      this.worldGroup.add(sg);

      this.boostStreams.push({
        u: cfg.u,
        lat: cfg.lat,
        halfLenMeters: 6.5,
        halfWidth: 1.8,
        chevrons
      });
    });

    // --- C. Strategic River Boulders (Real physical impact + animated wake!) ---
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.88, flatShading: true });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.9, flatShading: true });
    const foamRingMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.78, side: THREE.DoubleSide });

    const boulderSpecs = [
      // Biome 1: Pine Gorge (wide 32m!)
      { u: 0.055, lat: -6.8, r: 1.75 },
      { u: 0.055, lat: 6.8,  r: 1.70 },
      { u: 0.084, lat: 3.4,  r: 1.80 },
      { u: 0.112, lat: -8.4, r: 1.75 },
      { u: 0.162, lat: -4.8, r: 1.80 },
      // Biome 2: Sakura Gorge
      { u: 0.222, lat: 8.6,  r: 1.80 },
      { u: 0.242, lat: -5.4, r: 1.75 },
      { u: 0.236, lat: 1.5,  r: 1.85 },
      { u: 0.332, lat: -8.8, r: 1.75 },
      // Biome 3: Arches & Bridge
      { u: 0.388, lat: -4.5, r: 1.85 },
      { u: 0.415, lat: 7.8,  r: 1.80 },
      { u: 0.468, lat: 5.2,  r: 1.80 },
      { u: 0.495, lat: -7.6, r: 1.75 },
      // Biome 4: Watermill & Bamboo
      { u: 0.550, lat: 8.8,  r: 1.90 },
      { u: 0.608, lat: -4.2, r: 1.85 },
      { u: 0.638, lat: 6.8,  r: 1.80 },
      // Biome 5: Torch-Lit Crystal Cave (wide cave 32m water!)
      { u: 0.688, lat: 5.8,  r: 1.85 },
      { u: 0.715, lat: -6.4, r: 1.80 },
      { u: 0.772, lat: -8.5, r: 1.75 },
      { u: 0.800, lat: -3.2, r: 1.85 },
      { u: 0.828, lat: 6.6,  r: 1.80 },
      // Final Chute Sprint
      { u: 0.882, lat: -8.8, r: 1.75 },
      { u: 0.910, lat: 6.4,  r: 1.80 }
    ];

    boulderSpecs.forEach((cfg, idx) => {
      const { pos, sample } = this.getWorldPos(cfg.u, cfg.lat, 0);
      const rg = new THREE.Group();
      rg.position.copy(pos);
      rg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

      const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.r, 1), rockMat);
      mainRock.scale.set(1.18, 0.92, 1.08);
      mainRock.position.y = cfg.r * 0.32;
      mainRock.rotation.set(0.3, cfg.u * 15, 0.2);
      mainRock.castShadow = true;
      rg.add(mainRock);

      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.r * 0.74, 1), mossMat);
      moss.scale.set(1.12, 0.36, 1.0);
      moss.position.y = cfg.r * 0.95;
      rg.add(moss);

      const foam = new THREE.Mesh(new THREE.RingGeometry(cfg.r * 0.96, cfg.r * 1.55, 16), foamRingMat.clone());
      foam.rotation.x = -Math.PI / 2;
      foam.position.y = 0.07;
      rg.add(foam);

      this.worldGroup.add(rg);
      this.obstacles.push({
        id: idx,
        u: cfg.u,
        lat: cfg.lat,
        radius: cfg.r * 1.12,
        pos: pos.clone(),
        mesh: rg,
        foam
      });
    });

    // --- D. 8 Active Swirling Whirlpools (True suction, speed drag & hull spin!) ---
    const whirlSpecs = [
      { u: 0.145, lat: -7.2, radius: 3.8 },
      { u: 0.255, lat: 7.4,  radius: 3.9 },
      { u: 0.370, lat: -5.8, radius: 3.9 },
      { u: 0.480, lat: 6.8,  radius: 4.0 },
      { u: 0.590, lat: -6.4, radius: 4.0 },
      { u: 0.700, lat: 5.8,  radius: 3.9 },
      { u: 0.810, lat: -6.8, radius: 4.0 },
      { u: 0.880, lat: 7.2,  radius: 3.8 }
    ];
    whirlSpecs.forEach((cfg) => {
      const { pos } = this.getWorldPos(cfg.u, cfg.lat, 0.05);
      const wg = new THREE.Group();
      wg.position.copy(pos);

      // Dark sunken vortex eye
      const coreCone = new THREE.Mesh(
        new THREE.ConeGeometry(cfg.radius * 0.42, 0.55, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x0c4a6e, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
      );
      coreCone.rotation.x = Math.PI;
      coreCone.position.y = -0.15;
      wg.add(coreCone);

      for (let r = 0; r < 4; r++) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.45 + r * 0.72, 0.72 + r * 0.75, 20, 1, 0, Math.PI * 1.45),
          new THREE.MeshBasicMaterial({
            color: r === 0 ? 0x0284c7 : 0xe0f2fe,
            transparent: true,
            opacity: 0.88 - r * 0.14,
            side: THREE.DoubleSide
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.rotation.z = r * 1.7;
        ring.position.y = 0.04 - r * 0.01;
        wg.add(ring);
      }

      this.worldGroup.add(wg);
      this.whirlpools.push({
        u: cfg.u,
        lat: cfg.lat,
        radius: cfg.radius,
        pos: pos.clone(),
        group: wg
      });
    });

    // --- E. 8 Swaying Drifting River Logs (Dodge or jump cleanly via Ramps!) ---
    const logSpecs = [
      { u: 0.104, baseLat: -0.5, len: 5.0, swayAmp: 0.0, swaySpeed: 0.0, phase: 0.0 },  // Right after Ramp 1
      { u: 0.195, baseLat: 1.4,  len: 4.8, swayAmp: 2.3, swaySpeed: 1.25, phase: 0.4 },
      { u: 0.240, baseLat: -1.4, len: 5.0, swayAmp: 2.5, swaySpeed: 1.35, phase: 1.2 },
      { u: 0.439, baseLat: 0.5,  len: 5.2, swayAmp: 0.0, swaySpeed: 0.0, phase: 0.0 },  // Right after Ramp 4
      { u: 0.455, baseLat: 0.0,  len: 5.0, swayAmp: 2.8, swaySpeed: 1.45, phase: 2.1 },
      { u: 0.659, baseLat: -0.4, len: 5.2, swayAmp: 0.0, swaySpeed: 0.0, phase: 0.0 },  // Right after Ramp 6
      { u: 0.750, baseLat: 1.2,  len: 5.0, swayAmp: 2.6, swaySpeed: 1.50, phase: 0.8 },
      { u: 0.855, baseLat: -1.0, len: 5.2, swayAmp: 2.8, swaySpeed: 1.60, phase: 1.7 }
    ];
    const logBarkMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.9, flatShading: true });
    const logEndMat = new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.8 });
    const logWarnMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.62, side: THREE.DoubleSide });

    logSpecs.forEach((cfg, idx) => {
      const { pos, sample } = this.getWorldPos(cfg.u, cfg.baseLat, 0.14);
      const lg = new THREE.Group();
      lg.position.copy(pos);
      lg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, cfg.len, 8), logBarkMat);
      trunk.rotation.z = Math.PI / 2;
      trunk.castShadow = true;
      lg.add(trunk);

      [-cfg.len * 0.5, cfg.len * 0.5].forEach((ex) => {
        const cap = new THREE.Mesh(new THREE.CircleGeometry(0.45, 8), logEndMat);
        cap.rotation.y = ex > 0 ? Math.PI / 2 : -Math.PI / 2;
        cap.position.x = ex;
        lg.add(cap);
      });

      const mossPatch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), mossMat);
      mossPatch.scale.set(1.8, 0.45, 0.8);
      mossPatch.position.set(0.3, 0.38, 0);
      lg.add(mossPatch);

      const wake = new THREE.Mesh(new THREE.PlaneGeometry(cfg.len + 0.8, 1.3), logWarnMat);
      wake.rotation.x = -Math.PI / 2;
      wake.position.set(0, -0.06, -0.25);
      lg.add(wake);

      this.worldGroup.add(lg);
      this.driftLogs.push({
        id: idx,
        u: cfg.u,
        baseLat: cfg.baseLat,
        lat: cfg.baseLat,
        halfLen: cfg.len * 0.5,
        radius: 0.62,
        swayAmp: cfg.swayAmp,
        swaySpeed: cfg.swaySpeed,
        phase: cfg.phase,
        sample,
        group: lg
      });
    });

    // --- E.5 3 Giant Rotating Windmill Sweeper Obstacles (Boat Together inspired!) ---
    const sweeperSpecs = [
      { u: 0.362, lat: -3.2, armLen: 8.6, speed: 1.20, phase: 0.0 },
      { u: 0.580, lat: 3.2,  armLen: 8.6, speed: -1.30, phase: 0.9 },
      { u: 0.748, lat: 0.0,  armLen: 8.8, speed: 1.35, phase: 1.7 }
    ];
    const pierStoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9, flatShading: true });
    const bladeWoodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 });
    const bladeWarnMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    sweeperSpecs.forEach((cfg, idx) => {
      const { pos } = this.getWorldPos(cfg.u, cfg.lat, 0);
      const sg = new THREE.Group();
      sg.position.copy(pos);

      const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 2.2, 8), pierStoneMat);
      pier.position.y = 0.85;
      pier.castShadow = true;
      sg.add(pier);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.9, 8), bladeWoodMat);
      cap.position.y = 2.35;
      sg.add(cap);

      const foam = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.9, 16), foamRingMat.clone());
      foam.rotation.x = -Math.PI / 2;
      foam.position.y = 0.08;
      sg.add(foam);

      const spinner = new THREE.Group();
      spinner.position.y = 0.68;
      // 2 perpendicular paddle beams (4 rotating blades!)
      [0, Math.PI / 2].forEach((rotY) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(cfg.armLen * 2, 0.42, 0.55), bladeWoodMat);
        beam.rotation.y = rotY;
        beam.castShadow = true;
        spinner.add(beam);

        [-cfg.armLen * 0.88, cfg.armLen * 0.88].forEach((tipDist) => {
          const tip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.48, 0.62), bladeWarnMat);
          tip.position.set(Math.cos(rotY) * tipDist, 0, -Math.sin(rotY) * tipDist);
          tip.rotation.y = rotY;
          spinner.add(tip);
        });
      });
      sg.add(spinner);

      this.worldGroup.add(sg);
      this.rotatingObstacles.push({
        id: idx,
        u: cfg.u,
        lat: cfg.lat,
        pierRadius: 1.35,
        armLen: cfg.armLen,
        rotSpeed: cfg.speed,
        angle: cfg.phase,
        spinner,
        group: sg
      });
    });

    // --- F. 8 Wooden Rapids Jump Ramps ---
    const rampSpecs = [
      { u: 0.095, lat: -0.5 },
      { u: 0.210, lat: -0.8 },
      { u: 0.320, lat: 4.2 },
      { u: 0.430, lat: 0.5 },
      { u: 0.540, lat: -3.8 },
      { u: 0.650, lat: -0.4 },
      { u: 0.760, lat: 0.6 },
      { u: 0.870, lat: 0.0 }
    ];
    const rampWoodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });
    const rampStripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    rampSpecs.forEach((cfg) => {
      const { pos, sample } = this.getWorldPos(cfg.u, cfg.lat, 0);
      const rg = new THREE.Group();
      rg.position.copy(pos);
      rg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.24, 3.8), rampWoodMat);
      deck.rotation.x = -0.25;
      deck.position.set(0, 0.34, 0);
      rg.add(deck);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.26, 0.42), rampStripeMat);
      stripe.rotation.x = -0.25;
      stripe.position.set(0, 0.55, 1.05);
      rg.add(stripe);

      this.worldGroup.add(rg);
      this.jumpRamps.push({ u: cfg.u, lat: cfg.lat, halfW: 2.1, group: rg });
    });

    // --- G. 32 Collectible Golden Stars ---
    const starSpecs = [
      { u: 0.048, lat: 0.0 },  { u: 0.070, lat: 0.0 },
      { u: 0.098, lat: -0.5 }, { u: 0.130, lat: -2.4 },
      { u: 0.155, lat: 1.2 },  { u: 0.180, lat: 2.5 },
      { u: 0.212, lat: -0.8 }, { u: 0.240, lat: 2.2 },
      { u: 0.275, lat: -2.8 }, { u: 0.300, lat: 2.4 },
      { u: 0.324, lat: 0.8 },  { u: 0.355, lat: -2.4 },
      { u: 0.382, lat: 1.4 },  { u: 0.415, lat: 2.0 },
      { u: 0.434, lat: 0.5 },  { u: 0.462, lat: -2.0 },
      { u: 0.490, lat: 1.0 },  { u: 0.520, lat: 2.4 },
      { u: 0.544, lat: -0.6 }, { u: 0.572, lat: -2.4 },
      { u: 0.602, lat: 1.2 },  { u: 0.630, lat: -2.0 },
      { u: 0.654, lat: -0.4 }, { u: 0.682, lat: -2.2 },
      { u: 0.710, lat: 2.2 },  { u: 0.738, lat: 2.0 },
      { u: 0.764, lat: 0.6 },  { u: 0.795, lat: 2.0 },
      { u: 0.822, lat: -0.8 }, { u: 0.850, lat: 2.2 },
      { u: 0.874, lat: 0.0 },  { u: 0.905, lat: 1.8 }
    ];
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.50,
      metalness: 0.6,
      roughness: 0.2
    });
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.48, side: THREE.DoubleSide });

    starSpecs.forEach((cfg) => {
      const { pos } = this.getWorldPos(cfg.u, cfg.lat, 1.0);
      const sg = new THREE.Group();
      sg.position.copy(pos);

      const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.50, 0), starMat);
      starCore.scale.set(1.0, 1.25, 0.65);
      sg.add(starCore);

      const ring = new THREE.Mesh(new THREE.RingGeometry(0.60, 0.78, 16), haloMat);
      sg.add(ring);

      this.worldGroup.add(sg);
      this.collectibles.push({
        u: cfg.u,
        lat: cfg.lat,
        baseY: pos.y,
        pos: pos.clone(),
        group: sg,
        collected: false
      });
    });

    // --- H. Đảo Chia Nhánh Rộng, Đập Cửa Xả, Búa Quả Lắc, Thùng Gỗ Lăn Thác, Rào Gỗ Húc Turbo & Cột Nước! ---
    [
      { uStart: 0.295, uEnd: 0.355, latCenter: 0.5, halfWidth: 2.75 },
      { uStart: 0.505, uEnd: 0.565, latCenter: 0.8, halfWidth: 2.75 }
    ].forEach((cfg) => buildSplitIsland(this, this.worldGroup, cfg, 'canyon'));

    [
      { u: 0.280, numBays: 3, speed: 1.35, basePhase: 0.0 },
      { u: 0.618, numBays: 3, speed: 1.55, basePhase: 1.5 }
    ].forEach((cfg, idx) => buildFloodgate(this, this.worldGroup, cfg, 'canyon', idx));

    [
      { u: 0.145, latCenter: 0.0,  archHalfW: 10.2, armLen: 8.8, maxAngle: 0.80, speed: 1.95, phase: 0.0 },
      { u: 0.478, latCenter: -1.2, archHalfW: 10.4, armLen: 8.9, maxAngle: 0.82, speed: 2.15, phase: 1.3 },
      { u: 0.805, latCenter: 1.0,  archHalfW: 10.4, armLen: 8.9, maxAngle: 0.82, speed: 2.25, phase: 2.4 }
    ].forEach((cfg, idx) => buildRiverPendulum(this, this.worldGroup, cfg, 'canyon', idx));

    [
      { uStart: 0.165, uEnd: 0.215, latCenter: -4.2, swayAmp: 3.4, startOffset: 0.1, speedU: 0.022, radius: 1.30 },
      { uStart: 0.165, uEnd: 0.215, latCenter: 5.0,  swayAmp: 3.2, startOffset: 0.55, speedU: 0.024, radius: 1.28 },
      { uStart: 0.538, uEnd: 0.592, latCenter: -6.5, swayAmp: 3.4, startOffset: 0.2, speedU: 0.025, radius: 1.32 },
      { uStart: 0.822, uEnd: 0.875, latCenter: 3.8,  swayAmp: 3.5, startOffset: 0.35, speedU: 0.024, radius: 1.30 }
    ].forEach((cfg, idx) => buildRollingBarrels(this, this.worldGroup, cfg, 'canyon', idx));

    [
      { u: 0.115, lat: 0.0,  halfW: 3.4 },
      { u: 0.395, lat: 7.4,  halfW: 3.3 },
      { u: 0.635, lat: -7.5, halfW: 3.4 },
      { u: 0.892, lat: 0.0,  halfW: 3.5 }
    ].forEach((cfg, idx) => buildBreakableBarricade(this, this.worldGroup, cfg, 'canyon', idx));

    [
      { u: 0.185, lat: -7.2, radius: 2.0, phase: 0.0 },
      { u: 0.450, lat: 7.2,  radius: 2.0, phase: 1.2 },
      { u: 0.665, lat: 6.4,  radius: 2.0, phase: 2.4 },
      { u: 0.865, lat: -7.6, radius: 2.0, phase: 0.7 }
    ].forEach((cfg) => buildWaterSpout(this, this.worldGroup, cfg));
  }

  // =========================================================================
  // 8. START LAUNCH ARCH & GRAND FINISH PAVILION
  // =========================================================================
  buildStartAndFinishGates(
    startTitle = '🏁 XUẤT PHÁT • RAPIDS START 🏁',
    finishTitle = '🏆 VỀ ĐÍCH • CANYON FINISH 🏆',
    startAccent = 0xef4444,
    startBg = '#0284c7',
    finishBg = '#d97706'
  ) {
    const buildGate = (u, title, colorHex, bgCss, isFinish = false) => {
      const { pos, sample } = this.getWorldPos(u, 0, 0);
      const gate = new THREE.Group();
      gate.position.copy(pos);
      gate.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

      const postMat = new THREE.MeshStandardMaterial({ color: isFinish ? 0xd97706 : 0x78350f, roughness: 0.65 });
      const beamMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.75 });
      const halfSpan = this.riverWidth * 0.5 + 1.2;

      [-halfSpan, halfSpan].forEach((px) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 7.4, 10), postMat);
        post.position.set(px, 3.7, 0);
        post.castShadow = true;
        gate.add(post);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.9, 8), new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4 }));
        cap.position.set(px, 7.7, 0);
        gate.add(cap);
      });

      const beam = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 1.2, 0.64, 0.64), beamMat);
      beam.position.set(0, 6.5, 0);
      gate.add(beam);

      const banner = this.createTextBanner(title, bgCss, '#ffffff');
      banner.position.set(0, 6.5, -0.38);
      banner.rotation.y = Math.PI;
      gate.add(banner);
      const bannerFront = banner.clone();
      bannerFront.position.set(0, 6.5, 0.38);
      bannerFront.rotation.y = 0;
      gate.add(bannerFront);

      if (!isFinish) {
        RAFT_TEAMS.forEach((t) => {
          const buoy = new THREE.Mesh(
            new THREE.SphereGeometry(0.32, 10, 10),
            new THREE.MeshStandardMaterial({ color: t.colorHex, roughness: 0.35 })
          );
          buoy.position.set(t.laneOffset, 0.14, 1.6);
          gate.add(buoy);
        });
      }

      this.worldGroup.add(gate);
    };

    buildGate(this.startU + 0.008, startTitle, startAccent, startBg, false);
    buildGate(this.finishU, finishTitle, 0xf59e0b, finishBg, true);
  }

  createTextBanner(text, bgColor, textColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(10, 10, 620, 108, 20);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.font = '900 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.strokeText(text, 320, 64);
    ctx.fillStyle = textColor;
    ctx.fillText(text, 320, 64);

    const tex = new THREE.CanvasTexture(canvas);
    return new THREE.Mesh(
      new THREE.PlaneGeometry(11.8, 2.25),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true })
    );
  }

  // =========================================================================
  // 9. CRAFTED EXPEDITION WOODEN KAYAK/CANOE & REAL COZY PADDLERS
  // =========================================================================
  initRafts() {
    this.rafts = [];
    RAFT_TEAMS.forEach((teamData, idx) => {
      const entity = this.isSlideMap
        ? this.buildSingleSnowboard(teamData, idx)
        : this.buildSingleKayak(teamData, idx);
      // Bước 3 + 5: mỗi tay đua có physics riêng (bộ tích luỹ fixed-step độc lập)
      entity.physics = new RacerPhysics({
        vehicle: this.isSlideMap ? 'snowboard' : 'boat',
        surface: this.isSlideMap ? 'snow' : 'water'
      });
      entity.hitState = this.hitState;
      entity.airY = entity.airY || 0;
      entity.airVelY = entity.airVelY || 0;
      entity.spinOffset = entity.spinOffset || 0;
      entity.spinVel = entity.spinVel || 0;
      entity.rollJolt = entity.rollJolt || 0;
      entity.headingOffset = entity.headingOffset || 0;
      entity.crouchAmt = entity.crouchAmt || 0;
      entity.rhythmCombo = entity.rhythmCombo || 0;
      entity.turboCharge = entity.turboCharge || 0;
      entity.turboActiveTimer = entity.turboActiveTimer || 0;
      entity.starsCollected = entity.starsCollected || 0;
      entity.stunTimer = entity.stunTimer || 0;
      entity.wipeoutTimer = entity.wipeoutTimer || 0;
      entity.respawnBlinkTimer = entity.respawnBlinkTimer || 0;
      entity.hitCooldown = entity.hitCooldown || 0;
      this.rafts.push(entity);
      this.worldGroup.add(entity.group);
    });
  }

  buildSingleSnowboard(teamData, idx) {
    const boardGroup = new THREE.Group();
    const spinGroup = new THREE.Group(); // Spins 360 cleanly with board + rider!
    boardGroup.add(spinGroup);

    const baseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.35 });
    const teamMat = new THREE.MeshStandardMaterial({ color: teamData.colorHex, roughness: 0.25, metalness: 0.18 });
    const accentMat = new THREE.MeshStandardMaterial({ color: teamData.accentHex, roughness: 0.3 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.2 });

    // Sculpted Twin-Tip Snowboard Deck (+Z forward, curved sidecut waist & upturned rockers!)
    const segZ = 22;
    const halfLen = 1.08;
    const thick = 0.048;
    const deckPos = [];
    const deckIdx = [];
    const stripePos = [];
    const stripeIdx = [];
    const leftEdgePts = [];
    const rightEdgePts = [];

    for (let i = 0; i <= segZ; i++) {
      const t = (i / segZ) * 2 - 1; // -1 (tail) -> +1 (nose)
      const z = t * halfLen;
      const absT = Math.abs(t);
      // Tapered parabolic rounded tips + hourglass sidecut waist
      const tipTaper = absT > 0.68 ? Math.sqrt(Math.max(0.04, 1 - Math.pow((absT - 0.68) / 0.32, 2))) : 1.0;
      const sidecut = 0.24 + 0.055 * (t * t); // narrowest 0.24m halfW at center, wider 0.295m near tips
      const hw = sidecut * tipTaper;
      // Smooth upturned nose & tail rockers
      const rockerY = absT > 0.56 ? Math.pow((absT - 0.56) / 0.44, 1.9) * 0.155 : 0;
      const yTop = 0.065 + rockerY;
      const yBot = yTop - thick;

      // Cross-section ring: 4 verts per Z slice (TopL, TopR, BotR, BotL)
      deckPos.push(-hw, yTop, z, hw, yTop, z, hw * 0.92, yBot, z, -hw * 0.92, yBot, z);
      const sw = hw * 0.38;
      stripePos.push(-sw, yTop + 0.005, z, sw, yTop + 0.005, z);
      leftEdgePts.push(new THREE.Vector3(-hw, (yTop + yBot) * 0.5, z));
      rightEdgePts.push(new THREE.Vector3(hw, (yTop + yBot) * 0.5, z));

      if (i < segZ) {
        const b = i * 4;
        const n = b + 4;
        deckIdx.push(b, n, b + 1, b + 1, n, n + 1); // Top face
        deckIdx.push(b + 3, b + 2, n + 3, b + 2, n + 2, n + 3); // Bottom face
        deckIdx.push(b, b + 3, n, b + 3, n + 3, n); // Left rail
        deckIdx.push(b + 1, n + 1, b + 2, b + 2, n + 1, n + 2); // Right rail

        const sb = i * 2;
        stripeIdx.push(sb, sb + 2, sb + 1, sb + 1, sb + 2, sb + 3);
      }
    }
    const deckGeo = new THREE.BufferGeometry();
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
    deckGeo.setIndex(deckIdx);
    deckGeo.computeVertexNormals();
    const deckMesh = new THREE.Mesh(deckGeo, teamMat);
    deckMesh.castShadow = true;
    deckMesh.receiveShadow = true;
    spinGroup.add(deckMesh);

    const stripeGeo = new THREE.BufferGeometry();
    stripeGeo.setAttribute('position', new THREE.Float32BufferAttribute(stripePos, 3));
    stripeGeo.setIndex(stripeIdx);
    stripeGeo.computeVertexNormals();
    spinGroup.add(new THREE.Mesh(stripeGeo, accentMat));

    // Metallic steel side-edges following the rocker curve cleanly
    [leftEdgePts, rightEdgePts].forEach((pts) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      spinGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.016, 5, false), edgeMat));
    });

    // Two angled 3D Snowboard Bindings (front & rear straps + highbacks)
    [
      { z: 0.30, yaw: 0.24 },
      { z: -0.28, yaw: -0.18 }
    ].forEach((b) => {
      const bind = new THREE.Group();
      bind.position.set(0, 0.068, b.z);
      bind.rotation.y = b.yaw;
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.19), baseMat);
      bind.add(pad);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 6, 12, Math.PI), accentMat);
      strap.rotation.y = Math.PI / 2;
      strap.position.set(0, 0.02, 0);
      bind.add(strap);
      const highback = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.16), baseMat);
      highback.position.set(-0.11, 0.075, 0);
      highback.rotation.z = 0.22;
      bind.add(highback);
      spinGroup.add(bind);
    });

    // Dual crisp carved snow-edge ribbons behind tail edges
    const wakeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    const wakeGroup = new THREE.Group();
    [-1, 1].forEach((side) => {
      const trail = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 3.2), wakeMat);
      trail.rotation.x = -Math.PI / 2;
      trail.rotation.z = side * 0.12;
      trail.position.set(side * 0.24, 0.04, -2.55);
      wakeGroup.add(trail);
    });
    boardGroup.add(wakeGroup);

    // Aerodynamic Twin Nitro Tail Thrusters (NO weird circular ring!)
    const turboGlow = new THREE.Group();
    const jetOuterMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, depthWrite: false });
    const jetCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95, depthWrite: false });
    [-0.14, 0.14].forEach((jx) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.95, 8), jetOuterMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(jx, 0.12, -1.52);
      turboGlow.add(cone);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.58, 6), jetCoreMat);
      inner.rotation.x = -Math.PI / 2;
      inner.position.set(jx, 0.12, -1.35);
      turboGlow.add(inner);
    });
    turboGlow.visible = false;
    spinGroup.add(turboGlow);

    const crewHolder = new THREE.Group();
    spinGroup.add(crewHolder);

    const paddlerFront = this.buildSnowboardRider({
      species: teamData.aiSpecies,
      color: teamData.aiColor,
      accessory: 'none',
      teamColorHex: teamData.colorHex
    });
    paddlerFront.group.position.set(0, 0.068, 0.04);
    crewHolder.add(paddlerFront.group);

    const paddlerRear = this.buildSnowboardRider({
      species: teamData.aiSpecies,
      color: teamData.aiColor,
      accessory: 'none',
      teamColorHex: teamData.colorHex
    });
    paddlerRear.group.position.set(0, 0.068, -0.44);
    paddlerRear.group.visible = false;
    crewHolder.add(paddlerRear.group);

    const startSample = this.getWorldPos(this.startU, teamData.laneOffset, 0.08);
    boardGroup.position.copy(startSample.pos);

    return {
      team: teamData,
      group: boardGroup,
      spinGroup,
      crewHolder,
      paddlerFront,
      paddlerRear,
      flagMesh: null,
      wakeGroup,
      turboGlow,
      isSnowboard: true,
      u: this.startU,
      lateral: teamData.laneOffset,
      latVel: 0,
      speed: 0,
      headingOffset: 0,
      spinOffset: 0,
      spinVel: 0,
      airSpinAngle: 0,
      airSpinRemaining: 0,
      airJumpsUsed: 0,
      didSpinTrick: false,
      landingSquat: 0,
      rollJolt: 0,
      airY: 0,
      airVelY: 0,
      isCrouching: false,
      crouchAmt: 0,
      aiCrouching: false,
      progress: 0,
      rank: idx + 1,
      finished: false,
      finishTime: 0,
      isParticipating: true,
      isAi: true,
      hitCooldown: 0,
      stunTimer: 0,
      wipeoutTimer: 0,
      respawnBlinkTimer: 0,
      whirlpoolTimer: 0,
      sprayTimer: 0,
      paddlePhase: 0,
      paddleDir: 1,
      lastStrokeSide: null,
      lastStrokeTime: 0,
      rhythmCombo: 0,
      turboCharge: 25,
      turboActiveTimer: 0,
      starsCollected: 0,
      gatesHit: 0,
      aiSkill: 0.90 + idx * 0.045,
      aiTargetLat: teamData.laneOffset,
      aiStrokeTimer: 0.3 + Math.random() * 0.3
    };
  }

  buildSnowboardRider({ species = 'cat', color = '#ffaaa5', accessory = 'none', teamColorHex = 0xef4444 }) {
    const root = new THREE.Group();
    const torsoPivot = new THREE.Group();
    torsoPivot.scale.setScalar(0.92);
    root.add(torsoPivot);

    const avatar = new CozyCharacter({ species, color, accessory, scale: 1.0, isSelf: false });
    if (avatar.nameTagSprite) avatar.nameTagSprite.visible = false;
    if (avatar.shadowMesh) avatar.shadowMesh.visible = false;
    if (avatar.bubbleSprite) avatar.bubbleSprite.visible = false;

    // Natural regular snowboarder stance: body angled ~72 deg along deck, feet planted in bindings, head looks FORWARD down the slope!
    avatar.modelGroup.rotation.y = Math.PI * 0.40;
    avatar.modelGroup.position.set(0, 0.0, 0);
    if (avatar.headGroup) avatar.headGroup.rotation.y = -Math.PI * 0.34;
    if (avatar.leftLegPivot) {
      avatar.leftLegPivot.position.set(-0.20, 0.28, 0.02);
      avatar.leftLegPivot.rotation.set(0.08, 0, -0.18);
    }
    if (avatar.rightLegPivot) {
      avatar.rightLegPivot.position.set(0.20, 0.28, -0.02);
      avatar.rightLegPivot.rotation.set(-0.08, 0, 0.18);
    }
    if (avatar.leftArmPivot) avatar.leftArmPivot.rotation.set(0.14, 0, -0.52);
    if (avatar.rightArmPivot) avatar.rightArmPivot.rotation.set(-0.14, 0, 0.52);
    torsoPivot.add(avatar.modelGroup);

    // Slim cozy team scarf attached neatly at the neck with a fluttering tail!
    const scarfMat = new THREE.MeshStandardMaterial({ color: teamColorHex, roughness: 0.42 });
    let scarfTail = null;
    if (avatar.torsoGroup) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 8, 14), scarfMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.27, 0);
      avatar.torsoGroup.add(collar);

      scarfTail = new THREE.Group();
      scarfTail.position.set(-0.15, 0.25, -0.06);
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.065, 0.09), scarfMat);
      ribbon.position.set(-0.12, -0.02, -0.02);
      scarfTail.add(ribbon);
      avatar.torsoGroup.add(scarfTail);
    }

    // Dizzy spinning stars halo above head when stunned!
    const stunHalo = new THREE.Group();
    stunHalo.position.set(0, (avatar.headTopY || 0.36) + 0.32, 0);
    const stunStarMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const stunCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    for (let s = 0; s < 3; s++) {
      const ang = (s / 3) * Math.PI * 2;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), s % 2 === 0 ? stunStarMat : stunCoreMat);
      star.position.set(Math.cos(ang) * 0.34, Math.sin(s * 2) * 0.04, Math.sin(ang) * 0.34);
      stunHalo.add(star);
    }
    stunHalo.visible = false;
    if (avatar.headGroup) {
      avatar.headGroup.add(stunHalo);
    } else {
      torsoPivot.add(stunHalo);
    }

    return {
      group: root,
      torsoPivot,
      modelGroup: avatar.modelGroup,
      torsoGroup: avatar.torsoGroup,
      headGroup: avatar.headGroup,
      leftArmPivot: avatar.leftArmPivot,
      rightArmPivot: avatar.rightArmPivot,
      leftLegPivot: avatar.leftLegPivot,
      rightLegPivot: avatar.rightLegPivot,
      scarfTail,
      stunHalo,
      paddleRig: new THREE.Group()
    };
  }

  buildSingleKayak(teamData, idx) {
    const boatGroup = new THREE.Group();

    const hullWoodMat = new THREE.MeshStandardMaterial({ color: 0xb06d38, roughness: 0.65, flatShading: true });
    const trimWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.78 });
    const teamMat = new THREE.MeshStandardMaterial({ color: teamData.colorHex, roughness: 0.32, metalness: 0.12 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.8 });

    const hullSections = [
      { z: -2.05, w: 0.05, yBot: 0.18, yTop: 0.42 },
      { z: -1.45, w: 0.50, yBot: -0.06, yTop: 0.36 },
      { z: -0.70, w: 0.76, yBot: -0.10, yTop: 0.34 },
      { z:  0.00, w: 0.82, yBot: -0.10, yTop: 0.34 },
      { z:  0.70, w: 0.76, yBot: -0.10, yTop: 0.34 },
      { z:  1.45, w: 0.50, yBot: -0.06, yTop: 0.38 },
      { z:  2.15, w: 0.05, yBot: 0.22, yTop: 0.48 }
    ];

    const hPos = [];
    const hIdx = [];
    const ringPts = 7;
    hullSections.forEach((sec) => {
      const pts = [
        [-sec.w, sec.yTop, sec.z],
        [-sec.w * 0.82, (sec.yBot + sec.yTop) * 0.35, sec.z],
        [-sec.w * 0.35, sec.yBot, sec.z],
        [0, sec.yBot - 0.03, sec.z],
        [sec.w * 0.35, sec.yBot, sec.z],
        [sec.w * 0.82, (sec.yBot + sec.yTop) * 0.35, sec.z],
        [sec.w, sec.yTop, sec.z]
      ];
      pts.forEach((p) => hPos.push(p[0], p[1], p[2]));
    });
    for (let s = 0; s < hullSections.length - 1; s++) {
      for (let r = 0; r < ringPts - 1; r++) {
        const a = s * ringPts + r;
        const b = a + 1;
        const c = a + ringPts;
        const d = c + 1;
        hIdx.push(a, b, c);
        hIdx.push(b, d, c);
      }
    }
    const hullGeo = new THREE.BufferGeometry();
    hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(hPos, 3));
    hullGeo.setIndex(hIdx);
    hullGeo.computeVertexNormals();
    const hullMesh = new THREE.Mesh(hullGeo, hullWoodMat);
    hullMesh.castShadow = true;
    hullMesh.receiveShadow = true;
    boatGroup.add(hullMesh);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 2.7), trimWoodMat);
    deck.position.set(0, 0.05, 0);
    boatGroup.add(deck);

    [-1, 1].forEach((side) => {
      const railCurve = new THREE.CatmullRomCurve3(
        hullSections.map((s) => new THREE.Vector3(side * s.w, s.yTop + 0.02, s.z))
      );
      const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 24, 0.055, 6, false), trimWoodMat);
      boatGroup.add(rail);

      const stripeCurve = new THREE.CatmullRomCurve3(
        hullSections.map((s) => new THREE.Vector3(side * (s.w * 0.96 + 0.02), s.yTop - 0.10, s.z))
      );
      const stripe = new THREE.Mesh(new THREE.TubeGeometry(stripeCurve, 24, 0.042, 6, false), teamMat);
      boatGroup.add(stripe);
    });

    const bowCap = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.72, 6), teamMat);
    bowCap.rotation.x = Math.PI / 2;
    bowCap.position.set(0, 0.34, 1.82);
    boatGroup.add(bowCap);

    // Small warm expedition bow lantern
    const bowLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    bowLamp.position.set(0, 0.56, 1.92);
    boatGroup.add(bowLamp);

    [-0.52, 0.46].forEach((sz) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 0.36), seatMat);
      seat.position.set(0, 0.24, sz);
      boatGroup.add(seat);
    });

    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.55, 6), trimWoodMat);
    flagPole.position.set(0, 1.05, -1.78);
    boatGroup.add(flagPole);

    const flagMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75, 0.44, 4, 1),
      new THREE.MeshStandardMaterial({ color: teamData.colorHex, side: THREE.DoubleSide, roughness: 0.45 })
    );
    flagMesh.position.set(0, 1.52, -2.14);
    flagMesh.rotation.y = Math.PI / 2;
    boatGroup.add(flagMesh);

    const wakeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const wakeGroup = new THREE.Group();
    [-1, 1].forEach((side) => {
      const wakeLine = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 4.0), wakeMat);
      wakeLine.rotation.x = -Math.PI / 2;
      wakeLine.rotation.z = side * 0.24;
      wakeLine.position.set(side * 0.78, 0.05, -3.4);
      wakeGroup.add(wakeLine);
    });
    boatGroup.add(wakeGroup);

    const turboGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.72, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
    );
    turboGlow.rotation.x = -Math.PI / 2;
    turboGlow.position.set(0, 0.08, 0);
    boatGroup.add(turboGlow);

    const crewHolder = new THREE.Group();
    boatGroup.add(crewHolder);

    const paddlerFront = this.buildCozyPaddler({
      species: teamData.aiSpecies,
      color: teamData.aiColor,
      accessory: 'none',
      teamColorHex: teamData.colorHex,
      isDoublePaddle: true
    });
    paddlerFront.group.position.set(0, 0.26, 0.05);
    crewHolder.add(paddlerFront.group);

    const paddlerRear = this.buildCozyPaddler({
      species: teamData.aiSpecies,
      color: teamData.aiColor,
      accessory: 'none',
      teamColorHex: teamData.colorHex,
      isDoublePaddle: false,
      paddleSide: 1
    });
    paddlerRear.group.position.set(0, 0.26, -0.58);
    paddlerRear.group.visible = false;
    crewHolder.add(paddlerRear.group);

    const startSample = this.getWorldPos(this.startU, teamData.laneOffset, 0.08);
    boatGroup.position.copy(startSample.pos);

    return {
      team: teamData,
      group: boatGroup,
      crewHolder,
      paddlerFront,
      paddlerRear,
      flagMesh,
      wakeGroup,
      turboGlow,
      // Spline-based physics state
      u: this.startU,
      lateral: teamData.laneOffset,
      latVel: 0,
      speed: 0,
      headingOffset: 0,
      spinOffset: 0,
      spinVel: 0,
      rollJolt: 0,
      airY: 0,
      airVelY: 0,
      isCrouching: false,
      crouchAmt: 0,
      aiCrouching: false,
      progress: 0,
      rank: idx + 1,
      finished: false,
      finishTime: 0,
      isParticipating: true,
      isAi: true,
      // Hazard timers
      hitCooldown: 0,
      stunTimer: 0,
      wipeoutTimer: 0,
      respawnBlinkTimer: 0,
      whirlpoolTimer: 0,
      sprayTimer: 0,
      // Paddling & Rhythm state (Turbo removed on boat maps)
      paddlePhase: 0,
      paddleDir: 1,
      lastStrokeSide: null,
      lastStrokeTime: 0,
      rhythmCombo: 0,
      turboCharge: 0,
      turboActiveTimer: 0,
      starsCollected: 0,
      gatesHit: 0,
      // AI tuning
      aiSkill: 0.90 + idx * 0.045,
      aiTargetLat: teamData.laneOffset,
      aiStrokeTimer: 0.3 + Math.random() * 0.3
    };
  }

  buildCozyPaddler({ species = 'cat', color = '#ffaaa5', accessory = 'none', teamColorHex = 0xef4444, isDoublePaddle = true, paddleSide = -1 }) {
    const root = new THREE.Group();
    const scale = 0.72;

    const torsoPivot = new THREE.Group();
    torsoPivot.scale.setScalar(scale);
    root.add(torsoPivot);

    const vestMat = new THREE.MeshStandardMaterial({ color: teamColorHex, roughness: 0.42 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const whiteMat = new THREE.MeshToonMaterial({ color: 0xffffff });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.55 });

    const avatar = new CozyCharacter({
      species,
      color,
      accessory,
      scale: 1.0,
      isSelf: false
    });
    if (avatar.nameTagSprite) avatar.nameTagSprite.visible = false;
    if (avatar.shadowMesh) avatar.shadowMesh.visible = false;
    if (avatar.bubbleSprite) avatar.bubbleSprite.visible = false;
    if (avatar.leftLegPivot) avatar.leftLegPivot.visible = false;
    if (avatar.rightLegPivot) avatar.rightLegPivot.visible = false;
    if (avatar.leftArmPivot) avatar.leftArmPivot.rotation.set(-1.18, 0.22, 0);
    if (avatar.rightArmPivot) avatar.rightArmPivot.rotation.set(-1.18, -0.22, 0);
    avatar.modelGroup.position.set(0, -0.14, 0);
    torsoPivot.add(avatar.modelGroup);

    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.34, 14), vestMat);
    vest.position.y = 0.34;
    torsoPivot.add(vest);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.055, 14), strapMat);
    belt.position.y = 0.30;
    torsoPivot.add(belt);

    const paddleRig = new THREE.Group();
    paddleRig.position.set(0, 0.46, 0.42);
    torsoPivot.add(paddleRig);

    const pawGeo = new THREE.SphereGeometry(0.10, 10, 10);
    if (isDoublePaddle) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 3.1, 8), woodMat);
      shaft.rotation.z = Math.PI / 2;
      paddleRig.add(shaft);

      [-1.55, 1.55].forEach((bx) => {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.04), vestMat);
        blade.position.set(bx, 0, 0);
        blade.rotation.x = 0.22;
        paddleRig.add(blade);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.25, 0.045), whiteMat);
        stripe.position.set(bx * 0.92, 0, 0);
        paddleRig.add(stripe);
      });

      const leftPaw = new THREE.Mesh(pawGeo, whiteMat);
      leftPaw.position.set(-0.46, 0, 0);
      paddleRig.add(leftPaw);
      const rightPaw = new THREE.Mesh(pawGeo, whiteMat);
      rightPaw.position.set(0.46, 0, 0);
      paddleRig.add(rightPaw);
    } else {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 2.0, 8), woodMat);
      shaft.position.set(paddleSide * 0.65, -0.25, 0);
      shaft.rotation.z = paddleSide * 0.45;
      paddleRig.add(shaft);

      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, 0.04), vestMat);
      blade.position.set(paddleSide * 1.12, -1.05, 0);
      blade.rotation.z = paddleSide * 0.45;
      paddleRig.add(blade);

      const p1 = new THREE.Mesh(pawGeo, whiteMat);
      p1.position.set(paddleSide * 0.35, 0.25, 0);
      paddleRig.add(p1);
      const p2 = new THREE.Mesh(pawGeo, whiteMat);
      p2.position.set(paddleSide * 0.68, -0.20, 0);
      paddleRig.add(p2);
    }

    return { group: root, torsoPivot, paddleRig };
  }

  _disposeRaftGroup(grp) {
    if (!grp) return;
    grp.traverse?.((obj) => {
      if (obj.geometry && obj.geometry !== this._splashGeo) obj.geometry.dispose?.();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m?.map) m.map.dispose?.();
          m?.dispose?.();
        });
      }
    });
  }

  syncMyAvatarOnRaft(raft) {
    if (!raft || !this.game || !this.game.myPlayer) return;
    const mp = this.game.myPlayer;
    const frontSide = (this.myRole === 'right') ? 1 : -1;

    this._disposeRaftGroup(raft.paddlerFront?.group);
    raft.crewHolder.remove(raft.paddlerFront.group);
    if (this.isSlideMap) {
      raft.paddlerFront = this.buildSnowboardRider({
        species: mp.species || 'cat',
        color: mp.color || '#ffaaa5',
        accessory: mp.accessory || 'sprout',
        teamColorHex: raft.team.colorHex
      });
      raft.paddlerFront.group.position.set(0, 0.068, this.raceMode === 'solo' ? 0.04 : 0.36);
      raft.crewHolder.add(raft.paddlerFront.group);
      if (raft.paddlerRear) {
        this._disposeRaftGroup(raft.paddlerRear.group);
        raft.crewHolder.remove(raft.paddlerRear.group);
        raft.paddlerRear = this.buildSnowboardRider({
          species: raft.team.aiSpecies || 'penguin',
          color: raft.team.aiColor || '#a0c4ff',
          accessory: 'none',
          teamColorHex: raft.team.colorHex
        });
        raft.paddlerRear.group.position.set(0, 0.068, -0.44);
        raft.paddlerRear.group.visible = (this.raceMode === 'duo');
        raft.crewHolder.add(raft.paddlerRear.group);
      }
      return;
    }

    raft.paddlerFront = this.buildCozyPaddler({
      species: mp.species || 'cat',
      color: mp.color || '#ffaaa5',
      accessory: mp.accessory || 'sprout',
      teamColorHex: raft.team.colorHex,
      isDoublePaddle: this.raceMode === 'solo',
      paddleSide: frontSide
    });
    raft.paddlerFront.group.position.set(0, 0.26, this.raceMode === 'solo' ? 0.05 : 0.46);
    raft.crewHolder.add(raft.paddlerFront.group);

    if (raft.paddlerRear) {
      this._disposeRaftGroup(raft.paddlerRear.group);
      raft.crewHolder.remove(raft.paddlerRear.group);
      raft.paddlerRear = this.buildCozyPaddler({
        species: raft.team.aiSpecies || raft.team.species || 'bear',
        color: raft.team.aiColor || raft.team.cssColor,
        accessory: 'none',
        teamColorHex: raft.team.colorHex,
        isDoublePaddle: false,
        paddleSide: -frontSide
      });
      raft.paddlerRear.group.position.set(0, 0.26, -0.58);
      raft.paddlerRear.group.visible = (this.raceMode === 'duo');
      raft.crewHolder.add(raft.paddlerRear.group);
    }
  }

  isSideAllowed(side) {
    if (side !== 'left' && side !== 'right') return false;
    // Trên Trượt Tuyết chế độ Đôi nhưng chỉ có 1 người thật trên ván: mở khóa cả 2 chiều lái!
    if (this.isSlideMap && this.raceMode === 'duo' && !this.hasHumanPartner) return true;
    if (this.myRole === 'left') return side === 'left';
    if (this.myRole === 'right') return side === 'right';
    return true;
  }

  // =========================================================================
  // 10. CONTROLS, PADDLING, RHYTHM SYNC & AUTO HYDRO TURBO (MECHANICS PRESERVED)
  // =========================================================================
  setInput(action, pressed) {
    if (action === 'crouch') {
      const nextCrouch = Boolean(pressed && this.isSlideMap);
      const changed = this.input.crouch !== nextCrouch;
      this.input.crouch = nextCrouch;
      if (changed && this.isSlideMap && this.raceMode === 'duo' && this.hasHumanPartner && this.state === 'RACING' && this.game?.socket?.connected) {
        this.game.socket.emit('raft-steer', { team: this.myTeam, side: 'crouch', pressed: nextCrouch });
      }
      return;
    }
    if (action !== 'left' && action !== 'right') return;
    if (pressed && !this.isSideAllowed(action)) return;

    if (pressed) {
      if (action === 'left') this.input.right = false;
      if (action === 'right') this.input.left = false;
    }
    const nextPressed = Boolean(pressed);
    const changed = this.input[action] !== nextPressed;
    this.input[action] = nextPressed;

    if (changed && this.raceMode === 'duo' && this.hasHumanPartner && this.state === 'RACING' && this.game?.socket?.connected) {
      this.game.socket.emit('raft-steer', { team: this.myTeam, side: action, pressed: nextPressed });
    }
  }

  jump(options = {}) {
    if (this.state !== 'RACING') return;
    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam);
    if (!myRaft || myRaft.finished || myRaft.wipeoutTimer > 0) return;

    const emitDuoJump = () => {
      if (!options.isPartnerAction && this.isSlideMap && this.raceMode === 'duo' && this.hasHumanPartner && this.game?.socket?.connected) {
        this.game.socket.emit('raft-steer', { team: this.myTeam, side: 'jump', pressed: true });
      }
    };

    // Boats also get a crisp Wave Hop [W/↑] to clear logs, whirlpools & hit Aerial Rings!
    if (!this.isSlideMap) {
      if (myRaft.airY <= 0.16) {
        myRaft.airVelY = 7.4;
        myRaft.speed = Math.min(29.0, myRaft.speed + 1.4);
        const { pos } = this.getWorldPos(myRaft.u, myRaft.lateral, 0.2);
        this.spawnSplash(pos, 8, 0xe0f2fe);
        if (window.cozyAudio?.playJump) window.cozyAudio.playJump();
      }
      return;
    }

    const used = myRaft.airJumpsUsed || 0;
    // 1st Jump from snow surface
    if (myRaft.airY <= 0.14 && used === 0) {
      this.input.crouch = false;
      myRaft.isCrouching = false;
      myRaft.airJumpsUsed = 1;
      myRaft.didSpinTrick = false;
      myRaft.airVelY = 7.8;
      myRaft.speed = Math.min(27.0, myRaft.speed + 1.1);
      emitDuoJump();
      const { pos } = this.getWorldPos(myRaft.u, myRaft.lateral, 0.2);
      this.spawnSplash(pos, 8, 0xffffff);
      if (window.cozyAudio && window.cozyAudio.playJump) {
        window.cozyAudio.playJump();
      }
      return;
    }

    // 2nd press W / ArrowUp (fast double-tap OR mid-air): Jump Pop + 360° Spin Trick!
    if (used === 1 && (myRaft.airY > 0.03 || myRaft.airVelY > 1.0)) {
      this.input.crouch = false;
      myRaft.isCrouching = false;
      myRaft.airJumpsUsed = 2;
      myRaft.didSpinTrick = true;
      myRaft.airVelY = Math.min(10.6, Math.max(myRaft.airVelY + 3.8, 7.6));
      myRaft.airSpinRemaining = Math.max(myRaft.airSpinRemaining || 0, 0) + Math.PI * 2;
      myRaft.speed = Math.min(28.0, myRaft.speed + 1.8);
      emitDuoJump();
      this._nitroSourceLabel = '🌀 Xoay Wx2!';
      this._nitroSourceTimer = 1.25;
      const { pos } = this.getWorldPos(myRaft.u, myRaft.lateral, myRaft.airY + 0.35);
      this.spawnSplash(pos, 10, 0x38bdf8);
      this.spawnSplash(pos, 6, 0xfacc15);
      if (window.cozyAudio && window.cozyAudio.playJump) {
        window.cozyAudio.playJump();
      }
    }
  }

  paddle(side, options = {}) {
    if (this.state !== 'RACING') return false;
    const { isPartnerStroke = false, skipSocket = false } = options;
    if (!isPartnerStroke && !this.isSideAllowed(side)) return false;

    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam);
    if (!myRaft || myRaft.finished || myRaft.wipeoutTimer > 0) return false;

    // On Snowboarding auto-slide map, tapping Left/Right performs a crisp Carve impulse & charges Nitro!
    if (this.isSlideMap) {
      const dir = (side === 'left') ? -1 : 1;
      myRaft.latVel = THREE.MathUtils.clamp(myRaft.latVel + dir * 3.8, -9.5, 9.5);
      this.addSlideNitro(myRaft, 4.5, '⚡ Lạng ván +Nitro');
      const { pos } = this.getWorldPos(myRaft.u, myRaft.lateral, 0.15);
      this.spawnSplash(pos, 5, 0x7dd3fc);
      return true;
    }

    const now = performance.now();
    if (!myRaft.lastStrokeBySide) myRaft.lastStrokeBySide = { left: 0, right: 0 };
    const minCooldown = 190;
    if (now - (myRaft.lastStrokeBySide[side] || 0) < minCooldown) return false;

    const dtStroke = now - (myRaft.lastStrokeTime || 0);
    const isAlternating = myRaft.lastStrokeSide && myRaft.lastStrokeSide !== side;

    if (isAlternating && dtStroke <= 850) {
      myRaft.rhythmCombo = Math.min(8, myRaft.rhythmCombo + 1);
      if (myRaft.rhythmCombo >= 3 && myRaft.rhythmCombo % 2 === 1) {
        this.showPopup(`⚡ NHỊP ĐỒNG BỘ x${myRaft.rhythmCombo}!`, '#facc15');
      }
    } else if (dtStroke > 950) {
      myRaft.rhythmCombo = Math.max(0, myRaft.rhythmCombo - 1);
    }

    myRaft.lastStrokeBySide[side] = now;
    myRaft.lastStrokeSide = side;
    myRaft.lastStrokeTime = now;
    myRaft.paddleDir = (side === 'left') ? -1 : 1;
    myRaft.paddlePhase = 1.0;

    const comboMult = 1.0 + Math.min(0.45, myRaft.rhythmCombo * 0.06);
    myRaft.speed = Math.min(27.5, myRaft.speed + 3.2 * comboMult);

    const steerPush = (side === 'left' ? -1 : 1) * (this.raceMode === 'duo' ? 2.4 : 3.1);
    myRaft.latVel = THREE.MathUtils.clamp(myRaft.latVel + steerPush, -7.8, 7.8);

    const { pos, sample } = this.getWorldPos(myRaft.u, myRaft.lateral, 0.15);
    const bladeSide = side === 'left' ? -1.1 : 1.1;
    const splashPos = pos.clone().addScaledVector(sample.right, bladeSide);
    this.spawnSplash(splashPos, 6, 0xe0f2fe);

    if (window.cozyAudio?.playPaddleStroke) {
      window.cozyAudio.playPaddleStroke();
    } else if (window.cozyAudio?.playWaterStep) {
      window.cozyAudio.playWaterStep();
    }

    if (!isPartnerStroke && !skipSocket && this.game && this.game.socket && this.game.socket.connected) {
      this.game.socket.emit('raft-paddle', { team: this.myTeam, side });
    }

    const btnId = side === 'left' ? 'raft-paddle-left-btn' : 'raft-paddle-right-btn';
    const btn = document.getElementById(btnId);
    if (btn && !isPartnerStroke) {
      btn.classList.add('paddle-active');
      setTimeout(() => btn.classList.remove('paddle-active'), 160);
    }
    return true;
  }

  addSlideNitro(raft, amount, sourceLabel = '') {
    if (!raft || amount <= 0) return;
    raft.turboCharge = Math.min(100, raft.turboCharge + amount);
    if (raft.team.id === this.myTeam) {
      if (sourceLabel) {
        this._nitroSourceLabel = sourceLabel;
        this._nitroSourceTimer = 1.35;
      }
      if (amount >= 2.0) {
        const wrap = document.querySelector('.tele-turbo-wrap');
        if (wrap) {
          wrap.classList.add('nitro-gain');
          clearTimeout(this._nitroPulseTimer);
          this._nitroPulseTimer = setTimeout(() => wrap.classList.remove('nitro-gain'), 200);
        }
      }
      if (raft.turboCharge >= 100 && raft.turboActiveTimer <= 0) {
        this.triggerTurbo();
      }
    }
  }

  triggerTurbo(options = {}) {
    // Boat Raft Race maps (canyon / lantern) do not use Turbo — Snowboard (aurora) Nitro only!
    if (!this.isSlideMap) return;
    if (this.state !== 'RACING') return;
    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam);
    if (!myRaft || myRaft.finished || this.hitState?.isFrozen?.(myRaft)) return;
    if (myRaft.turboCharge < 30 || myRaft.turboActiveTimer > 0) return;

    myRaft.turboCharge = 0;
    myRaft.turboActiveTimer = 2.6;
    myRaft.speed = Math.max(myRaft.speed + 7.5, 30.0);
    if (!options.isPartnerAction && this.raceMode === 'duo' && this.hasHumanPartner && this.game?.socket?.connected) {
      this.game.socket.emit('raft-steer', { team: this.myTeam, side: 'turbo', pressed: true });
    }
    this._nitroSourceLabel = '🚀 BÙNG NITRO!';
    this._nitroSourceTimer = 2.6;

    this.showPopup('❄️ AURORA NITRO BOOST! 🚀', '#38bdf8');
    if (window.cozyAudio?.playBoostJet) {
      window.cozyAudio.playBoostJet();
    } else if (window.cozyAudio?.playWhoosh) {
      window.cozyAudio.playWhoosh();
    }
    const { pos } = this.getWorldPos(myRaft.u, myRaft.lateral, 0.25);
    this.spawnSplash(pos, 16, 0xe0f2fe);
    this.spawnSplash(pos, 8, 0xfacc15);
  }

  triggerCameraShake(amp = 0.24, dur = 0.20) {
    this.chaseCamera?.shake?.(amp, dur);
  }

  showPopup(_text, _color = '#facc15', isHazard = false) {
    const hud = document.getElementById('raft-race-hud');
    if (isHazard && hud) {
      hud.classList.add('hit-flash');
      clearTimeout(this._hitFlashTimer);
      this._hitFlashTimer = setTimeout(() => hud.classList.remove('hit-flash'), 240);
    }
  }

  // =========================================================================
  // 11. PARTICLE EFFECTS (WATER SPLASHES, SPARKLES & VICTORY FIREWORKS)
  // =========================================================================
  spawnSplash(worldPos, count = 8, colorHex = 0xffffff) {
    if (this.particles.length >= 65) return;
    if (!this._splashGeo) this._splashGeo = new THREE.SphereGeometry(0.14, 4, 4);
    if (!this._splashMats) this._splashMats = new Map();
    let mat = this._splashMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this._splashMats.set(colorHex, mat);
    }
    const spawnN = Math.min(count, 65 - this.particles.length);
    for (let i = 0; i < spawnN; i++) {
      const drop = new THREE.Mesh(this._splashGeo, mat);
      drop.position.copy(worldPos);
      drop.scale.setScalar(0.8 + Math.random() * 0.6);
      this.worldGroup.add(drop);
      this.particles.push({
        mesh: drop,
        vel: new THREE.Vector3((Math.random() - 0.5) * 4.4, 2.2 + Math.random() * 3.1, (Math.random() - 0.5) * 4.4),
        life: 0.40 + Math.random() * 0.20,
        maxLife: 0.6,
        gravity: 9.8
      });
    }
  }

  spawnFirework(worldPos) {
    const palette = [0xfacc15, 0xef4444, 0x38bdf8, 0x10b981, 0xf472b6];
    const col = palette[Math.floor(Math.random() * palette.length)];
    if (!this._splashGeo) this._splashGeo = new THREE.SphereGeometry(0.14, 4, 4);
    if (!this._splashMats) this._splashMats = new Map();
    let mat = this._splashMats.get(col);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: col });
      this._splashMats.set(col, mat);
    }
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(this._splashGeo, mat);
      m.position.copy(worldPos);
      m.scale.setScalar(1.3);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = 4.5 + Math.random() * 6.0;
      this.worldGroup.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.sin(phi) * Math.cos(theta) * spd, Math.cos(phi) * spd + 2.0, Math.sin(phi) * Math.sin(theta) * spd),
        life: 1.0 + Math.random() * 0.4,
        maxLife: 1.4,
        gravity: 6.0
      });
    }
  }

  // =========================================================================
  // 12. MAIN UPDATE LOOP
  // =========================================================================
  update(delta) {
    if (!this.group.visible) return;
    const dt = Math.min(delta, 0.05);
    this.animTime += dt;

    // 1. Shaders & environment animation
    if (this.waterUniforms) this.waterUniforms.uTime.value = this.animTime;
    if (this.waterfallUniforms) this.waterfallUniforms.uTime.value = this.animTime;
    if (this.auroraSkyUniforms) this.auroraSkyUniforms.uTime.value = this.animTime;

    if (this.skyDome && this.game && this.game.camera) {
      this.skyDome.position.copy(this.game.camera.position);
    }

    // Waterfall mist puffs
    this.waterfalls.forEach((wf) => {
      wf.puffs.forEach((pf) => {
        const s = 0.85 + Math.sin(this.animTime * 4.5 + pf.phase) * 0.28;
        pf.mesh.scale.setScalar(s);
        pf.mesh.position.y = 0.35 + ((this.animTime * 1.2 + pf.phase) % 1.4);
        pf.mesh.material.opacity = 0.55 * (1.0 - ((this.animTime * 1.2 + pf.phase) % 1.4) / 1.4);
      });
    });

    // Drift clouds & soar hawks
    this.clouds.forEach((cl) => {
      cl.position.x += cl.userData.speed * dt;
      if (cl.position.x > 130) cl.position.x = -130;
    });
    this.hawks.forEach((hk) => {
      const ud = hk.userData;
      ud.angle += ud.speed * dt;
      hk.position.set(
        ud.center.x + Math.cos(ud.angle) * ud.radius,
        ud.center.y + Math.sin(ud.angle * 2.0) * 1.4,
        ud.center.z + Math.sin(ud.angle) * ud.radius
      );
      hk.rotation.y = -ud.angle;
      const flap = Math.sin(this.animTime * 5.2 + ud.angle) * 0.32;
      ud.leftPivot.rotation.z = flap;
      ud.rightPivot.rotation.z = -flap;
    });

    // Ambient sakura petals, sky wish lanterns & crystal fireflies
    this.ambientParticles.forEach((ap) => {
      if (ap.type === 'petal') {
        const drop = ((this.animTime * ap.speed + ap.phase) % 6.0);
        ap.mesh.position.set(
          ap.origin.x + Math.sin(this.animTime * 1.6 + ap.phase) * 1.6,
          ap.origin.y - drop,
          ap.origin.z + Math.cos(this.animTime * 1.3 + ap.phase) * 1.4
        );
        ap.mesh.rotation.x = this.animTime * 2.2 + ap.phase;
        ap.mesh.rotation.z = this.animTime * 1.8;
      } else if (ap.type === 'skyLantern') {
        const rise = ((this.animTime * ap.speed + ap.phase) % 14.0);
        ap.mesh.position.set(
          ap.origin.x + Math.sin(this.animTime * 0.9 + ap.phase) * 1.6,
          ap.origin.y + rise,
          ap.origin.z + Math.cos(this.animTime * 0.8 + ap.phase) * 1.2
        );
      } else {
        ap.mesh.position.set(
          ap.origin.x + Math.sin(this.animTime * ap.speed + ap.phase) * 1.4,
          ap.origin.y + Math.sin(this.animTime * 2.3 + ap.phase) * 0.7,
          ap.origin.z + Math.cos(this.animTime * ap.speed + ap.phase) * 1.4
        );
      }
    });

    this.overheadBarriers.forEach((ob, idx) => {
      if (ob.warnStrip) {
        const pulse = 1.0 + Math.sin(this.animTime * 6.5 + idx) * 0.08;
        ob.warnStrip.scale.set(1, pulse, 1);
      }
    });

    this.rollingSnowballs.forEach((sb) => {
      const prevLat = sb.lat;
      sb.lat = sb.baseLat + Math.sin(this.animTime * sb.speed + sb.phase) * sb.amp;
      const dLat = sb.lat - prevLat;
      const { pos } = this.getWorldPos(sb.u, sb.lat, sb.radius * 0.72);
      sb.group.position.copy(pos);
      sb.ball.rotation.z -= dLat / Math.max(0.5, sb.radius);
      sb.ball.rotation.x += dt * 1.4;
    });

    this.frostGeysers.forEach((fg) => {
      const wave = Math.sin(this.animTime * 2.1 + fg.phase);
      fg.erupting = wave > -0.10;
      if (fg.plume) {
        const targetS = fg.erupting ? (0.85 + Math.sin(this.animTime * 14 + fg.phase) * 0.18) : 0.12;
        fg.plume.scale.y = THREE.MathUtils.lerp(fg.plume.scale.y, targetS, Math.min(1, dt * 10));
        fg.plume.visible = fg.plume.scale.y > 0.15;
      }
      if (fg.ring) {
        fg.ring.scale.setScalar(fg.erupting ? 1.15 + Math.sin(this.animTime * 8) * 0.1 : 0.85);
      }
    });

    // Spin watermill, whirlpools, boulder foam pulses, sway drift logs, spectators & lanterns
    if (this.watermillWheel) {
      this.watermillWheel.rotation.x += dt * 1.45;
    }
    this.whirlpools.forEach((w) => {
      w.group.rotation.y += dt * 4.2;
    });
    this.obstacles.forEach((obs) => {
      if (obs.foam) {
        const pulse = 1.0 + Math.sin(this.animTime * 4.2 + obs.id) * 0.08;
        obs.foam.scale.setScalar(pulse);
      }
    });
    this.driftLogs.forEach((log) => {
      log.lat = log.baseLat + Math.sin(this.animTime * log.swaySpeed + log.phase) * log.swayAmp;
      const { pos } = this.getWorldPos(log.u, log.lat, 0.14 + Math.sin(this.animTime * 3.4 + log.phase) * 0.06);
      log.group.position.copy(pos);
      log.group.rotation.z = Math.sin(this.animTime * 2.8 + log.phase) * 0.06;
    });
    this.rotatingObstacles.forEach((sw) => {
      sw.angle += sw.rotSpeed * dt;
      sw.spinner.rotation.y = sw.angle;
    });
    this.caveTorches.forEach((tr) => {
      const flicker = 0.88 + Math.sin(this.animTime * 18.0 + tr.phase) * 0.14 + Math.cos(this.animTime * 11.0 + tr.phase) * 0.08;
      tr.flame.scale.set(1, flicker, 1);
      tr.halo.scale.setScalar(0.9 + flicker * 0.18);
    });
    if (this.currentMap === 'canyon') {
      this.updateCaveAtmosphere(dt);
    }
    this.movingBoats.forEach((mb) => {
      mb.u += mb.speedU * dt;
      if (mb.u > mb.uMax) { mb.u = mb.uMax; mb.speedU = -Math.abs(mb.speedU); }
      if (mb.u < mb.uMin) { mb.u = mb.uMin; mb.speedU = Math.abs(mb.speedU); }
      const { pos, sample } = this.getWorldPos(mb.u, mb.lat, 0.12 + Math.sin(this.animTime * 3.0 + mb.u * 20) * 0.05);
      mb.group.position.copy(pos);
      const yaw = Math.atan2(sample.flatTan.x, sample.flatTan.z);
      mb.group.rotation.y = yaw + (mb.speedU < 0 ? Math.PI : 0);
    });
    this.crosswinds.forEach((cw) => {
      cw.streaks.forEach((st, idx) => {
        st.position.x += cw.dir * cw.force * 1.4 * dt;
        if (st.position.x > 8) st.position.x = -8;
        if (st.position.x < -8) st.position.x = 8;
        st.position.y += Math.sin(this.animTime * 5 + idx) * 0.01;
      });
    });
    this.boostStreams.forEach((st) => {
      if (st?.chevrons) {
        st.chevrons.position.z = ((this.animTime * 5.0) % 3.0) - 1.5;
      }
    });
    this.aerialRings.forEach((ar) => {
      ar.ring.rotation.z += dt * 2.4;
    });
    this.floodgates.forEach((fg) => {
      fg.bays.forEach((bay) => {
        const wave = Math.sin(this.animTime * fg.speed + fg.basePhase + bay.phaseOffset);
        bay.isOpen = wave > -0.15;
        const targetY = bay.isOpen ? 5.15 : 0.72;
        bay.gateMesh.position.y = THREE.MathUtils.lerp(bay.gateMesh.position.y, targetY, Math.min(1, dt * 8.5));
        bay.lightMat.color.setHex(bay.isOpen ? 0x22c55e : 0xef4444);
        bay.waterStripMat.color.setHex(bay.isOpen ? 0x22c55e : 0xef4444);
        bay.waterStripMat.opacity = bay.isOpen ? 0.28 : 0.56;
      });
    });
    this.riverPendulums.forEach((pm) => {
      const ang = Math.sin(this.animTime * pm.speed + pm.phase) * pm.maxAngle;
      pm.pivot.rotation.z = ang;
      pm.pivot.updateMatrixWorld(true);
      pm.mallet.getWorldPosition(pm.headWorld);
      pm.headLat = pm.headWorld.clone().sub(pm.centerPos).dot(pm.rightVec);
      pm.warnMat.opacity = 0.32 + Math.abs(Math.cos(this.animTime * pm.speed + pm.phase)) * 0.25;
    });
    this.rollingBarrels.forEach((rb) => {
      rb.u += rb.speedU * dt;
      if (rb.u > rb.uEnd) rb.u = rb.uStart;
      rb.lat = rb.baseLat + Math.sin(rb.u * 140 + rb.phase) * rb.swayAmp;
      const { pos } = this.getWorldPos(rb.u, rb.lat, rb.radius * 0.80);
      rb.group.position.copy(pos);
      rb.barrelMesh.rotation.x += (rb.speedU * (this.riverLength || 1200) * dt) / Math.max(0.5, rb.radius);
    });
    this.destructibles.forEach((db, idx) => {
      if (db.group && db.group.visible) {
        db.group.position.y = db.pos.y + Math.sin(this.animTime * 3.0 + idx) * 0.08;
      }
    });
    this.waterSpouts.forEach((ws) => {
      const cyc = (this.animTime * 0.95 + ws.phase) % 4.4;
      ws.warning = (cyc >= 1.5 && cyc < 2.6);
      ws.erupting = (cyc >= 2.6);
      ws.plume.visible = ws.erupting;
      if (ws.erupting) {
        const s = 0.85 + Math.sin(this.animTime * 16 + ws.phase) * 0.16;
        ws.plume.scale.set(1, s, 1);
        ws.ringMat.color.setHex(0xe0f2fe);
        ws.ring.scale.setScalar(1.12);
      } else if (ws.warning) {
        const flash = Math.floor(this.animTime * 12) % 2 === 0;
        ws.ringMat.color.setHex(flash ? 0xfbbf24 : 0xef4444);
        ws.ring.scale.setScalar(1.0 + Math.sin(this.animTime * 14) * 0.14);
      } else {
        ws.ringMat.color.setHex(0x38bdf8);
        ws.ring.scale.setScalar(0.88);
      }
    });
    this.collectibles.forEach((c) => {
      if (!c.collected) {
        c.group.rotation.y += dt * 2.6;
        c.group.position.y = c.baseY + Math.sin(this.animTime * 3.2 + c.u * 40) * 0.24;
      }
    });
    this.spectators.forEach((sp) => {
      sp.model.position.y = sp.baseY + Math.abs(Math.sin(this.animTime * 4.8 + sp.phase)) * 0.35;
    });
    this.waterLanterns.forEach((lt) => {
      lt.group.position.y = lt.baseY + Math.sin(this.animTime * 2.4 + lt.phase) * 0.06;
    });

    // Particles (shared geometry/materials -> zero GPU buffer/GC churn)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(Math.max(0.05, p.life / p.maxLife));
      if (p.life <= 0) {
        this.worldGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    // 2. Countdown State
    if (this.state === 'COUNTDOWN') {
      this.countdownTimer -= dt;
      const digit = Math.ceil(this.countdownTimer);
      const countEl = document.getElementById('raft-countdown-number');
      if (digit !== this.lastCountdownDigit && digit >= 0) {
        this.lastCountdownDigit = digit;
        if (window.cozyAudio) {
          if (digit > 0) {
            window.cozyAudio.playCountdownBeep?.(digit);
          } else if (digit === 0) {
            window.cozyAudio.playCountdownGo?.();
            window.cozyAudio.startMinigameBGM?.('raft_race');
          }
        }
      }
      if (countEl) {
        if (this.countdownTimer > 0) {
          countEl.textContent = digit;
          countEl.style.color = '#facc15';
        } else {
          countEl.textContent = 'XUẤT PHÁT!';
          countEl.style.color = '#22c55e';
        }
      }
      if (this.countdownTimer <= -0.65) {
        this.state = 'RACING';
        const modal = document.getElementById('raft-countdown-modal');
        if (modal) modal.style.display = 'none';
      }
    }

    const anyUnfinished = this.rafts.some((r) => r.isParticipating && !r.finished);
    if (this.state === 'RACING' || (this.state === 'FINISHED' && anyUnfinished)) {
      this.raceTimer += dt;
    }

    // 3. Update every active kayak
    this.rafts.forEach((raft) => {
      if (!raft.isParticipating) return;
      this.updateKayakPhysics(raft, dt);
      this.updateKayakAnimations(raft, dt);
      if (raft.isAi && this.isAiAuthority !== false && !this.hitState.isFrozen(raft) && (this.state === 'RACING' || this.state === 'FINISHED') && !raft.finished) {
        this.updateKayakAI(raft, dt);
      }
    });

    // 3.5. Racer-vs-Racer physical bump (gentle push apart + slight speed drop, zero popup text)
    if (this.state === 'RACING') {
      const maxLat = this.riverWidth * 0.5 - 1.45;
      const trackLen = this.riverLength || 1;
      for (let i = 0; i < this.rafts.length; i++) {
        const a = this.rafts[i];
        if (!a.isParticipating || a.finished || a.wipeoutTimer > 0) continue;
        for (let j = i + 1; j < this.rafts.length; j++) {
          const b = this.rafts[j];
          if (!b.isParticipating || b.finished || b.wipeoutTimer > 0) continue;
          if (Math.abs((a.airY || 0) - (b.airY || 0)) > 1.2) continue;
          const sep = CollisionWorld.separate(
            { s: a.u * trackLen, lat: a.lateral },
            { s: b.u * trackLen, lat: b.lateral }
          );
          if (!sep) continue;
          if (!a.isRemoteHuman) {
            a.lateral = THREE.MathUtils.clamp(a.lateral + sep.pushA, -maxLat, maxLat);
            a.latVel += Math.sign(sep.pushA || -1) * 2.4;
            if ((a._bumpCooldown || 0) <= 0) {
              a.speed *= 0.90;
              a._bumpCooldown = 0.45;
            }
          }
          if (!b.isRemoteHuman) {
            b.lateral = THREE.MathUtils.clamp(b.lateral + sep.pushB, -maxLat, maxLat);
            b.latVel += Math.sign(sep.pushB || 1) * 2.4;
            if ((b._bumpCooldown || 0) <= 0) {
              b.speed *= 0.90;
              b._bumpCooldown = 0.45;
            }
          }
          if ((a.team.id === this.myTeam || b.team.id === this.myTeam) && (this._bumpFxCooldown || 0) <= 0) {
            this._bumpFxCooldown = 0.35;
            this.cameraShake = Math.max(this.cameraShake, 0.14);
            const midPos = this.getWorldPos((a.u + b.u) * 0.5, (a.lateral + b.lateral) * 0.5, 0.35).pos;
            this.spawnSplash(midPos, 7, 0xe0f2fe);
            window.cozyAudio?.playHazardHit?.();
          }
        }
      }
      this.rafts.forEach((r) => {
        if (r._bumpCooldown > 0) r._bumpCooldown = Math.max(0, r._bumpCooldown - dt);
      });
      if (this._bumpFxCooldown > 0) this._bumpFxCooldown = Math.max(0, this._bumpFxCooldown - dt);
    }

    if (this._nitroSourceTimer > 0) {
      this._nitroSourceTimer = Math.max(0, this._nitroSourceTimer - dt);
      if (this._nitroSourceTimer === 0) this._nitroSourceLabel = '';
    }

    // 4. Leaderboard & Live HUD (throttle DOM updates ~12 Hz to keep frame time smooth)
    this._hudRefreshTimer = (this._hudRefreshTimer || 0) + dt;
    if (this._hudRefreshTimer >= 0.08) {
      this._hudRefreshTimer = 0;
      this.updateLeaderboardAndHUD();
    }

    // 5. Dynamic chase camera + Shadow light tracking
    this.updateCameraFollow(dt);
    this.updateSunShadowTracking();
  }

  updateSunShadowTracking() {
    if (!this.world || !this.world.dirLight) return;
    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam) || this.rafts[0];
    if (!myRaft) return;
    const p = myRaft.group.position;
    if (!this._lastShadowPos) this._lastShadowPos = new THREE.Vector3(1e6, 1e6, 1e6);
    if (this._lastShadowPos.distanceToSquared(p) < 20) return; // < 4.5m -> skip matrix rebuild
    this._lastShadowPos.copy(p);
    const dl = this.world.dirLight;
    if (!dl.target.parent) this.scene.add(dl.target);
    dl.position.set(p.x + 42, p.y + 68, p.z - 42);
    dl.target.position.copy(p);
    dl.target.updateMatrixWorld();
  }

  updateCaveAtmosphere(dt) {
    if (!this.world || !this.scene) return;
    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam) || this.rafts[0];
    if (!myRaft) return;
    const [caveStart, caveEnd] = this.trackData?.caveSpan || [0.66, 0.77];
    const inCave = myRaft.u >= caveStart && myRaft.u <= caveEnd;
    const targetCave = inCave ? 1.0 : 0.0;
    this._caveBlend = THREE.MathUtils.lerp(this._caveBlend || 0, targetCave, Math.min(1, dt * 4.5));
    const b = this._caveBlend;

    if (this.world.hemiLight) {
      this.world.hemiLight.intensity = THREE.MathUtils.lerp(1.35, 0.42, b);
    }
    if (this.world.dirLight) {
      this.world.dirLight.intensity = THREE.MathUtils.lerp(1.45, 0.25, b);
    }
    if (this.scene.fog && this.scene.fog.color) {
      if (!this._sunFogCol) this._sunFogCol = new THREE.Color(0xf3ded6);
      if (!this._caveFogCol) this._caveFogCol = new THREE.Color(0x131929);
      this.scene.fog.color.lerpColors(this._sunFogCol, this._caveFogCol, b);
      this.scene.fog.density = THREE.MathUtils.lerp(0.0020, 0.0085, b);
    }
  }

  resetRaftFromWipeout(raft) {
    if (!raft) return;
    // Bước 5: HitState nắm quyền reset tại chỗ + chớp nháy miễn nhiễm
    const { pos } = this.getWorldPos(raft.u, raft.lateral, 0.25);
    this.hitState.respawn(raft, {
      isMyBoat: raft.team.id === this.myTeam,
      worldPos: pos,
      splitIslands: this.splitIslands
    }, {
      onRespawn: ({ worldPos }) => {
        this.spawnSplash(worldPos, 16, 0x7dd3fc);
        if (window.cozyAudio && window.cozyAudio.playWhoosh) window.cozyAudio.playWhoosh();
      }
    });
  }

  applySlideHazardHit(raft, opts = {}) {
    const isMyBoat = (raft.team.id === this.myTeam);
    const {
      pushDir = 1,
      speedMult = 0.45,
      shake = 0.36,
      sparkY = 0.6,
      airVelY = 0,
      latVel = 0,
      spinVel = 0,
      rollJolt = 0,
      strength
    } = opts;
    const worldPos = this.getWorldPos(raft.u, raft.lateral, sparkY).pos;

    const result = this.hitState.hit(raft, {
      pushDir,
      speedMult,
      strength: strength ?? (1 - Math.min(1, speedMult)),
      isMyBoat,
      worldPos
    }, {
      onStun: ({ worldPos: wp }) => {
        if (airVelY > 0) raft.airVelY = Math.max(raft.airVelY || 0, airVelY);
        if (latVel) raft.latVel = (raft.latVel || 0) + pushDir * latVel * 0.55;
        if (spinVel) raft.spinVel = (raft.spinVel || 0) + pushDir * spinVel * 0.45;
        if (rollJolt) raft.rollJolt = (raft.rollJolt || 0) + pushDir * rollJolt * 0.5;
        if (isMyBoat) this.cameraShake = Math.max(this.cameraShake, shake);
        this.spawnSplash(wp, 14, 0xffffff);
        if (isMyBoat) window.cozyAudio?.playHazardHit?.();
      },
      onWipeout: ({ worldPos: wp }) => {
        if (isMyBoat) this.cameraShake = Math.max(this.cameraShake, 0.5);
        this.spawnSplash(wp, 22, 0xffffff);
        this.spawnSplash(wp, 10, 0x38bdf8);
        if (isMyBoat) {
          window.cozyAudio?.playHazardHit?.();
          window.cozyAudio?.playHeavySplash?.();
        }
      }
    });
    if (result === 'stun') this._stunPushback(raft);
    return result === 'wipeout';
  }

  /** Đẩy lùi nhẹ khi choáng (0.8 m theo plan mục 2.6). */
  _stunPushback(raft) {
    raft.u = Math.max(this.startU, raft.u - 0.8 / (this.riverLength || 1));
  }

  /**
   * Bước 3–4: nhận sự kiện từ RacerPhysics (launch / land / bank / ramp-side).
   * KHÔNG dùng popup chữ to giữa màn hình cho các sự kiện tốc độ — chỉ HUD/nitro.
   */
  _onPhysicsEvent(raft, ev, isMyBoat) {
    if (!ev) return;
    if (ev.type === 'launch') {
      const ramp = ev.ramp;
      raft.airJumpsUsed = Math.max(raft.airJumpsUsed || 0, 1);
      if (ramp?.isTrickRamp && raft.isSnowboard) {
        raft.didSpinTrick = true;
        raft.airSpinRemaining = Math.max(raft.airSpinRemaining || 0, 0) + Math.PI * 2;
      }
      if (this.isSlideMap) {
        this.addSlideNitro(raft, ramp?.isTrickRamp ? 20 : 12, '🦅 Bay dốc +Nitro');
      }
      if (isMyBoat && window.cozyAudio && window.cozyAudio.playJump) window.cozyAudio.playJump();
      return;
    }

    if (ev.type === 'land') {
      const landedSpin = this.isSlideMap && isMyBoat && raft.didSpinTrick;
      raft.airSpinAngle = 0;
      raft.airSpinRemaining = 0;
      raft.airJumpsUsed = 0;
      raft.didSpinTrick = false;
      raft.landingSquat = 1.0;
      if (isMyBoat) this.chaseCamera?.notifyLanding(ev.impactVel);
      const { pos } = this.getWorldPos(raft.u, raft.lateral, 0.15);
      if (landedSpin) {
        raft.speed = Math.min(28.0, raft.speed + 2.0);
        this.addSlideNitro(raft, 22, '🌀 Tiếp đất xoay +22%');
        this.spawnSplash(pos, 16, 0x38bdf8);
        this.spawnSplash(pos, 8, 0xfacc15);
        window.cozyAudio?.playBoostJet?.();
      } else {
        this.spawnSplash(pos, 14, 0xffffff);
      }
      if (isMyBoat) {
        if (window.cozyAudio && window.cozyAudio.playHeavySplash) window.cozyAudio.playHeavySplash();
      }
      return;
    }

    if (ev.type === 'bank') {
      const { pos } = this.getWorldPos(raft.u, raft.lateral, 0.2);
      this.spawnSplash(pos, 4, 0xffffff);
      return;
    }

    if (ev.type === 'ramp-side') {
      const { pos } = this.getWorldPos(raft.u, raft.lateral, 0.25);
      this.spawnSplash(pos, 4, 0xffffff);
    }
  }

  /** Vòng sao choáng xoay trên đầu (bước 5). Tạo 1 lần, ẩn/hiện theo stunTimer. */
  _ensureStunStars(raft) {
    if (!raft || raft._stunStars) return raft?._stunStars;
    const grp = new THREE.Group();
    grp.name = 'stun_stars';
    grp.visible = false;
    const mat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.95 });
    for (let i = 0; i < 3; i++) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mat);
      const a = (i / 3) * Math.PI * 2;
      star.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
      grp.add(star);
    }
    grp.position.set(0, 1.95, 0);
    raft.group.add(grp);
    raft._stunStars = grp;
    return grp;
  }

  /** Cập nhật hiển thị sao choáng + chớp nháy miễn nhiễm. */
  _updateHitVisuals(raft, dt) {
    const stars = this._ensureStunStars(raft);
    if (stars) {
      const intensity = this.hitState.stunStarIntensity(raft);
      stars.visible = intensity > 0;
      if (stars.visible) {
        stars.rotation.y += dt * 7.5;
        stars.scale.setScalar(0.85 + intensity * 0.35);
        stars.position.y = 1.95 + Math.sin(this.animTime * 4) * 0.05;
      }
    }
    const blink = this.hitState.blinkVisibility(raft, this.animTime);
    if (blink !== null) {
      raft.group.visible = blink;
    } else if (raft.group.visible === false) {
      raft.group.visible = true;
    }
  }

  updateKayakPhysics(raft, dt) {
    const isMyBoat = (raft.team.id === this.myTeam);

    if (this.state !== 'RACING' && this.state !== 'FINISHED') {
      const { pos, sample } = this.getWorldPos(raft.u, raft.lateral, 0.08 + Math.sin(this.animTime * 2.8 + raft.lateral) * 0.06);
      raft.group.position.copy(pos);
      const yaw = Math.atan2(sample.flatTan.x, sample.flatTan.z);
      raft.group.rotation.set(0, yaw, Math.sin(this.animTime * 2.1 + raft.lateral) * 0.035);
      return;
    }

    const sample = this.sampleRiverAtU(raft.u);
    // Bước 5: HitState quản lý mọi timer (cooldown/stun/blink/wipeout)
    const hitTick = this.hitState.tick(raft, dt);
    if (hitTick === 'respawn') this.resetRaftFromWipeout(raft);
    if (raft.turboActiveTimer > 0) raft.turboActiveTimer = Math.max(0, raft.turboActiveTimer - dt);
    const maxLat = this.riverWidth * 0.5 - 1.4;

    if (this.hitState.isFrozen(raft)) {
      this.hitState.applyWipeoutMotion(raft, dt, this.riverLength);
      const { pos, sample: ws } = this.getWorldPos(raft.u, raft.lateral, 0);
      raft.group.position.set(pos.x, pos.y + 0.14, pos.z);
      raft.group.rotation.order = 'YXZ';
      raft.group.rotation.y = Math.atan2(ws.flatTan.x, ws.flatTan.z) + raft.spinOffset;
      raft.group.rotation.z = raft.rollJolt;
      this._updateHitVisuals(raft, dt);
      return;
    }
    this._updateHitVisuals(raft, dt);

    // Remote-controlled boats (other human teams, OR AI boats on non-host clients when Host syncs AI!)
    // Use pure NetSync dead-reckoning & interpolation — NEVER double-simulate local physics or phantom hazard wipeouts!
    const isRemoteControlled = (!isMyBoat && !raft.isAi) || (raft.isAi && this.isAiAuthority === false);
    if (isRemoteControlled) {
      if (this.state === 'RACING' || this.state === 'FINISHED') {
        const applied = this.netSync.apply(raft, dt, this.animTime, this.riverLength, maxLat);
        if (!applied && !raft.finished && raft.speed > 0.2) {
          raft.u = Math.min(0.985, raft.u + (raft.speed * dt) / this.riverLength);
        }
        raft.progress = THREE.MathUtils.clamp((raft.u - this.startU) / (this.finishU - this.startU), 0, 1);
      }
      const { pos: rPos, sample: rSample } = this.getWorldPos(raft.u, raft.lateral, 0);
      const rBob = (raft.airY || 0) > 0 ? 0 : Math.sin(this.animTime * 6.5 + raft.u * 80) * (0.045 + rSample.slope * 0.55);
      raft.rollJolt = (raft.rollJolt || 0) * Math.pow(0.03, dt);
      raft.group.position.set(rPos.x, rPos.y + 0.08 + (raft.airY || 0) + rBob, rPos.z);
      raft.physics.applyTransform(raft, {
        sampleAt: (u) => this.sampleRiverAtU(u),
        fastSampleAt: (u, out) => (this.trackSpline ? this.trackSpline.sampleAt(u, out) : this.sampleRiverAtU(u)),
        dt
      });
      return;
    }

    if (raft.finished) {
      raft.speed = Math.max(0, raft.speed - dt * 5.0);
      raft.u = Math.min(0.985, raft.u + (raft.speed * dt) / this.riverLength);
      raft.latVel *= Math.pow(0.2, dt);
      raft.lateral += raft.latVel * dt;
      if ((raft.airY || 0) > 0 || (raft.airVelY || 0) > 0) {
        raft.airY = (raft.airY || 0) + (raft.airVelY || 0) * dt;
        raft.airVelY = (raft.airVelY || 0) - 24.0 * dt;
        if (raft.airY <= 0) {
          raft.airY = 0;
          raft.airVelY = 0;
        }
      }
      raft.spinOffset = (raft.spinOffset || 0) * Math.pow(0.04, dt);
      raft.spinVel = (raft.spinVel || 0) * Math.pow(0.08, dt);
      raft.rollJolt = (raft.rollJolt || 0) * Math.pow(0.03, dt);
    } else {
      if (isMyBoat && this.state === 'RACING') {
        // Lái cơ bản đã do RacerPhysics lo (lực lái phụ thuộc tốc độ + ly tâm).
        // Ở đây chỉ còn phần PHỐI HỢP của chế độ đôi.
        const steerForce = this.isSlideMap ? 16.5 : 12.8;
        if (this.raceMode === 'duo' && this.hasHumanPartner && this.partnerSteer) {
          if (this.myRole === 'left' && this.partnerSteer.right) {
            raft.latVel += steerForce * dt;
          } else if (this.myRole === 'right' && this.partnerSteer.left) {
            raft.latVel -= steerForce * dt;
          }
        }

        if (!this.isSlideMap && this.raceMode === 'duo' && !this.hasHumanPartner && (this.myRole === 'left' || this.myRole === 'right')) {
          const partnerSide = (this.myRole === 'left') ? 'right' : 'left';
          raft.partnerAiTimer = (raft.partnerAiTimer || 0.45) - dt;
          if (raft.partnerAiTimer <= 0) {
            raft.partnerAiTimer = 0.48 + Math.random() * 0.14;
            this.paddle(partnerSide, { isPartnerStroke: true, skipSocket: true });
          }
        }

        if (this.isSlideMap) {
          // Carving turns on snowboard clearly charges Nitro & sprays snow!
          if (Math.abs(raft.latVel) > 1.6 && raft.airY <= 0.1) {
            const label = Math.abs(raft.latVel) > 3.2 ? '⚡ Lạng ván +Nitro' : '';
            this.addSlideNitro(raft, Math.abs(raft.latVel) * 1.45 * dt, label);
            if (Math.random() < 0.36) {
              const { pos } = this.getWorldPos(raft.u, raft.lateral - Math.sign(raft.latVel) * 0.45, 0.12);
              this.spawnSplash(pos, 2, 0xbae6fd);
            }
          } else {
            this.addSlideNitro(raft, 1.2 * dt);
          }
        }

        const shouldBroadcastBoat = (this.raceMode === 'solo') || (this.myRole === 'left') || (this.myRole === 'right' && !this.hasHumanPartner);
        if (shouldBroadcastBoat && this.game?.socket?.connected) {
          this._boatSyncTimer = (this._boatSyncTimer || 0) + dt;
          if (this._boatSyncTimer >= 0.10) {
            this._boatSyncTimer = 0;
            this.game.socket.emit('raft-boat-sync', {
              team: this.myTeam,
              u: raft.u,
              lateral: raft.lateral,
              speed: raft.speed,
              latVel: raft.latVel,
              airY: raft.airY || 0,
              airVelY: raft.airVelY || 0,
              isCrouching: !!raft.isCrouching,
              turboActive: (raft.turboActiveTimer || 0) > 0,
              wipeout: (raft.wipeoutTimer || 0) > 0,
              stars: raft.starsCollected || 0,
              finished: !!raft.finished,
              finishTime: raft.finishTime || 0
            });
          }
        }
      }

      // Host-Authoritative AI Boat Broadcast (~7Hz) even after host finishes so guests see AI cross finish line!
      if (raft.isAi && this.isAiAuthority !== false && this.hasRemoteHumans && (this.state === 'RACING' || this.state === 'FINISHED') && this.game?.socket?.connected) {
        raft._aiSyncTimer = (raft._aiSyncTimer || 0) + dt;
        if (raft._aiSyncTimer >= 0.14) {
          raft._aiSyncTimer = 0;
          this.game.socket.emit('raft-boat-sync', {
            team: raft.team.id,
            isAiSync: true,
            u: raft.u,
            lateral: raft.lateral,
            speed: raft.speed,
            latVel: raft.latVel,
            airY: raft.airY || 0,
            airVelY: raft.airVelY || 0,
            isCrouching: !!raft.isCrouching,
            turboActive: (raft.turboActiveTimer || 0) > 0,
            wipeout: (raft.wipeoutTimer || 0) > 0,
            stars: raft.starsCollected || 0,
            finished: !!raft.finished,
            finishTime: raft.finishTime || 0
          });
        }
      }

      // Natural downhill & uphill momentum speed (keeps exhilarating momentum climbing hills & rockets downhill!)
      const duoPartnerCrouch = Boolean(isMyBoat && this.raceMode === 'duo' && this.hasHumanPartner && this.partnerSteer?.crouch);
      raft.isCrouching = Boolean(this.isSlideMap && ((isMyBoat && (this.input.crouch || duoPartnerCrouch)) || (raft.isAi && raft.aiCrouching)));
      const climbRes = Math.max(0, sample.tangent.y);
      let currentSpeed = this.isSlideMap
        ? Math.max(12.2, 15.6 + sample.slope * 72.0 - climbRes * 16.0 + (raft.isCrouching && raft.airY <= 0.1 ? 2.2 : 0))
        : (13.0 + sample.slope * 72.0);
      let onMirrorIce = false;
      this.icePatches.forEach((ip) => {
        const duM = Math.abs(raft.u - ip.u) * this.riverLength;
        if (raft.airY < 0.3 && duM < ip.halfLenMeters && Math.abs(raft.lateral - ip.lat) < ip.halfWidth) {
          onMirrorIce = true;
          currentSpeed = Math.max(currentSpeed, 24.5);
          raft.speed = Math.min(27.5, Math.max(raft.speed + 11.0 * dt, 22.5));
          if (isMyBoat) {
            this.addSlideNitro(raft, 15.0 * dt, '🧊 Băng gương +Nitro');
            if (Math.random() < 0.55) {
              const icePos = this.getWorldPos(raft.u, raft.lateral, 0.15).pos;
              this.spawnSplash(icePos, 3, 0x7dd3fc);
            }
          } else {
            raft.turboCharge = Math.min(100, raft.turboCharge + 10.0 * dt);
          }
        }
      });

      // Rival Drafting / Slipstream (Aurora Map 3): trail 4-18m behind a rival to pull speed & Nitro!
      if (this.isSlideMap && isMyBoat && raft.airY < 0.8) {
        let isDrafting = false;
        this.rafts.forEach((other) => {
          if (!other.isParticipating || other === raft || other.finished) return;
          const gapM = (other.u - raft.u) * this.riverLength;
          if (gapM >= 4.0 && gapM <= 18.0 && Math.abs(other.lateral - raft.lateral) < 1.85) {
            isDrafting = true;
          }
        });
        if (isDrafting) {
          currentSpeed += 2.4;
          this.addSlideNitro(raft, 9.5 * dt, '🌬️ Núp gió +Nitro');
          if (Math.random() < 0.45) {
            const dPos = this.getWorldPos(raft.u, raft.lateral, 0.55).pos.addScaledVector(sample.flatTan, 1.8);
            this.spawnSplash(dPos, 2, 0xe0f2fe);
          }
        }
      }

      // Bước 3: tốc độ mục tiêu lấy từ dốc + hiệu ứng map (băng/núp gió),
      // còn tích phân (gia tốc, drag, grip, ly tâm, bờ, airtime) do RacerPhysics.
      raft._speedFloor = currentSpeed;
      raft._onIce = onMirrorIce;

      // Crosswind snow gusts (Aurora map): push + tilt + sideways wind sparks + edge vignette!
      let activeWindDir = 0;
      this.crosswinds.forEach((cw) => {
        const duM = Math.abs(raft.u - cw.u) * this.riverLength;
        if (duM < cw.halfLenMeters) {
          raft.latVel += cw.dir * cw.force * dt;
          raft.rollJolt += cw.dir * 0.75 * dt;
          activeWindDir = cw.dir;
          if (isMyBoat && Math.random() < 0.65) {
            const { pos, sample: ws } = this.getWorldPos(raft.u, raft.lateral - cw.dir * 0.8, 0.7);
            this.spawnSplash(pos.addScaledVector(ws.right, cw.dir * 1.1), 3, 0xe0f2fe);
          }
        }
      });
      if (isMyBoat) {
        const hud = document.getElementById('raft-race-hud');
        if (hud) {
          hud.classList.toggle('wind-left', activeWindDir < 0);
          hud.classList.toggle('wind-right', activeWindDir > 0);
          hud.classList.toggle('turbo-fx', this.isSlideMap && raft.turboActiveTimer > 0);
        }
      }

      // ===== Bước 3: tích phân chuyển động qua RacerPhysics (fixed-step) =====
      const physResult = raft.physics.update(raft, {
        trackLength: this.riverLength,
        sampleAt: (u) => this.sampleRiverAtU(u),
        fastSampleAt: (u, out) => (this.trackSpline ? this.trackSpline.sampleAt(u, out) : this.sampleRiverAtU(u)),
        curvatureAt: (u) => (this.trackSpline ? this.trackSpline.curvatureAt(u) : 0),
        input: isMyBoat ? this.input : null,
        canSteer: (side) => this.isSideAllowed(side),
        maxLat: this.riverWidth * 0.5 - 1.4,
        groundHeight: (s, lat, airY, sPrev) => this.collision.query(s, lat, airY, sPrev, raft.team.id),
        speedFloor: raft._speedFloor,
        speedBonus: raft._speedBonus || 0,
        onIce: raft._onIce,
        frozen: this.hitState.isFrozen(raft),
        stunSteerMult: this.hitState.steerMultiplier(raft)
      }, dt);
      physResult.events.forEach((ev) => this._onPhysicsEvent(raft, ev, isMyBoat));

      // Continuous high-speed bow spray & turbo jet sparks
      if (raft.airY <= 0.1 && (raft.speed > 13.5 || raft.turboActiveTimer > 0)) {
        raft.sprayTimer -= dt;
        if (raft.sprayTimer <= 0) {
          raft.sprayTimer = raft.turboActiveTimer > 0 ? 0.035 : 0.12;
          const tailPos = this.getWorldPos(raft.u, raft.lateral, 0.18).pos.addScaledVector(sample.flatTan, raft.turboActiveTimer > 0 ? -1.4 : 1.8);
          this.spawnSplash(tailPos, raft.turboActiveTimer > 0 ? 5 : 2, raft.turboActiveTimer > 0 ? 0x38bdf8 : 0xffffff);
          if (raft.turboActiveTimer > 0 && isMyBoat) {
            this.spawnSplash(tailPos, 2, 0xfacc15);
          }
        }
      }

      // Hydro Boost Streams (Fast-water slipstream!)
      this.boostStreams.forEach((st) => {
        const duMeters = Math.abs(raft.u - st.u) * this.riverLength;
        const dLat = Math.abs(raft.lateral - st.lat);
        if (raft.airY < 0.4 && duMeters < st.halfLenMeters && dLat < st.halfWidth) {
          raft.speed = Math.min(24.5, Math.max(raft.speed + 9.0 * dt, 16.5));
          if (this.isSlideMap) {
            raft.turboCharge = Math.min(100, raft.turboCharge + 14.0 * dt);
          }
          if (isMyBoat && (!raft._lastStreamSfxAt || this.animTime - raft._lastStreamSfxAt > 0.9)) {
            raft._lastStreamSfxAt = this.animTime;
            window.cozyAudio?.playBoostJet?.();
          }
        }
      });

      // Bước 4: ramp/airtime đã do Collision + RacerPhysics xử lý (swept, không
      // xuyên ramp). Ở đây chỉ còn hoạt ảnh xoay trên không.
      if (raft.airSpinRemaining > 0) {
        const stepSpin = Math.min(raft.airSpinRemaining, dt * 9.6);
        raft.airSpinAngle += stepSpin;
        raft.airSpinRemaining -= stepSpin;
      }
      if (raft.airY <= 0.02 && raft.landingSquat > 0) {
        raft.landingSquat = Math.max(0, raft.landingSquat - dt * 3.5);
      }

      // Collectibles (Golden Stars / Lotus Lanterns / Aurora Crystals - meter-accurate!)
      if (isMyBoat) {
        this.collectibles.forEach((star) => {
          const duMeters = Math.abs(raft.u - star.u) * this.riverLength;
          if (!star.collected &&
              duMeters < 3.8 &&
              Math.abs(raft.lateral - star.lat) < 1.95) {
            star.collected = true;
            star.group.visible = false;
            raft.starsCollected++;
            if (this.isSlideMap) {
              this.addSlideNitro(raft, 16, '💎 Pha lê +16%');
            }
            raft.speed = Math.min(27.0, raft.speed + 1.8);
            const label = star.isLotus ? '🏮 +1 HOA ĐĂNG' : (this.isSlideMap ? '💎 +1 PHA LÊ' : '⭐ +1 SAO VÀNG');
            this.showPopup(`${label} (${raft.starsCollected}/${this.collectibles.length})`, '#facc15');
            window.cozyAudio?.playCollectStar?.();
            this.spawnSplash(star.pos, 10, 0xfacc15);
          }
        });
      }

      // 1. Đập Cửa Xả Lên Xuống Theo Nhịp (Floodgates: Cửa đỏ cản & bật lùi; Cửa xanh mở thông & +12% Turbo!)
      this.floodgates.forEach((fg) => {
        const duM = Math.abs(raft.u - fg.u) * this.riverLength;
        if (duM < 1.35) {
          // Tìm khoang gần nhất theo vị trí ngang
          let closestBay = fg.bays[0];
          let minD = Infinity;
          for (const bay of fg.bays) {
            const d = Math.abs(raft.lateral - bay.lat);
            if (d < minD) { minD = d; closestBay = bay; }
          }
          if (closestBay && minD < closestBay.halfW - 0.15) {
            if (!closestBay.isOpen && raft.airY < 2.25 && raft.hitCooldown <= 0 && raft.respawnBlinkTimer <= 0 && raft.wipeoutTimer <= 0) {
              raft.u = Math.max(this.startU, raft.u - 2.0 / this.riverLength);
              this.applySlideHazardHit(raft, {
                pushDir: raft.lateral >= closestBay.lat ? 1 : -1,
                latVel: 4.5,
                speedMult: 0.34,
                shake: 0.42,
                msg: '🚧 CỬA XẢ ĐANG ĐÓNG! NÉ SANG LUỒNG ĐÈN XANH!',
                color: '#ef4444',
                sparkY: 1.0
              });
              const bPos = this.getWorldPos(fg.u, raft.lateral, 0.8).pos;
              this.spawnSplash(bPos, 16, 0xef4444);
            } else if (closestBay.isOpen && !fg.passedBy.has(raft.team.id)) {
              fg.passedBy.add(raft.team.id);
              raft.speed = Math.min(29.5, Math.max(raft.speed + 2.5, 22.0));
              if (this.isSlideMap) this.addSlideNitro(raft, 12, '🚦 Vượt Cửa Xả +12%');
              if (isMyBoat) {
                this.showPopup(this.isSlideMap ? '🚦 XUYÊN CỬA XẢ XANH! +12% NITRO!' : '🚦 XUYÊN CỬA XẢ XANH! TĂNG TỐC!', '#22c55e');
                window.cozyAudio?.playFloodgatePass?.();
              }
            }
          } else if (closestBay && minD >= closestBay.halfW - 0.15 && raft.hitCooldown <= 0 && raft.respawnBlinkTimer <= 0) {
            // Va nhẹ vào trụ bê tông ngăn khoang -> đẩy lệch vào giữa khoang + đặt hitCooldown tránh giảm tốc mỗi frame!
            const pushIn = raft.lateral >= closestBay.lat ? -1 : 1;
            raft.latVel += pushIn * 7.5;
            raft.speed *= 0.78;
            raft.hitCooldown = 0.45;
          }
        }
      });

      // 2. Búa Quả Lắc Khổng Lồ (River Pendulum Hammers — va chạm chính xác theo 3D headWorld)
      if (raft.hitCooldown <= 0 && raft.respawnBlinkTimer <= 0 && raft.wipeoutTimer <= 0 && raft.airY < 2.25) {
        const boatWorldNow = this.getWorldPos(raft.u, raft.lateral, raft.airY + 0.6).pos;
        this.riverPendulums.forEach((pm) => {
          if (raft.hitCooldown > 0) return;
          const dist = boatWorldNow.distanceTo(pm.headWorld);
          if (dist < pm.malletRadius + 0.95) {
            const pushDir = raft.lateral >= pm.headLat ? 1 : -1;
            this.applySlideHazardHit(raft, {
              pushDir,
              uPush: 0.7,
              latVel: 9.5,
              spinVel: 5.5,
              rollJolt: 0.55,
              speedMult: 0.42,
              shake: 0.44,
              msg: '🔨 BỊ BÚA QUẢ LẮC QUẬT NGANG!',
              color: '#ef4444',
              sparkY: 1.0
            });
            this.spawnSplash(pm.headWorld, 16, 0xfef08a);
          }
        });
      }

      // 3. Thùng Gỗ Lăn Xuống Thác (Rolling Barrels — nhảy [W] hoặc lái tránh!)
      if (raft.hitCooldown <= 0 && raft.respawnBlinkTimer <= 0 && raft.wipeoutTimer <= 0) {
        this.rollingBarrels.forEach((rb) => {
          if (raft.hitCooldown > 0 || raft.airY >= rb.radius * 1.45) return;
          const duMeters = (raft.u - rb.u) * this.riverLength;
          const dLat = raft.lateral - rb.lat;
          if (Math.hypot(duMeters, dLat) < rb.radius + 0.90) {
            const bPos = this.getWorldPos(rb.u, rb.lat, 0.7).pos;
            this.applySlideHazardHit(raft, {
              pushDir: dLat >= 0 ? 1 : -1,
              uPush: 0.6,
              latVel: 8.2,
              spinVel: 4.8,
              rollJolt: 0.45,
              speedMult: 0.46,
              shake: 0.36,
              msg: '🛢️ VA THÙNG GỖ LĂN XUỐNG THÁC!',
              color: '#f97316',
              sparkY: 0.8
            });
            this.spawnSplash(bPos, 14, 0xfbbf24);
          }
        });
      }

      // 4. Rào Gỗ / Tre Phá Chắn (Breakable Barricades)
      this.destructibles.forEach((db) => {
        if (db.smashedBy.has(raft.team.id)) return;
        const duM = Math.abs(raft.u - db.u) * this.riverLength;
        if (duM < 1.55 && Math.abs(raft.lateral - db.lat) < db.halfW + 0.55 && raft.airY < 1.35) {
          db.smashedBy.add(raft.team.id);
          if (isMyBoat && db.group) db.group.visible = false;
          const fastSmash = this.isSlideMap
            ? (raft.turboActiveTimer > 0 || raft.speed >= 20.5)
            : (raft.speed >= 17.0);
          if (fastSmash) {
            raft.speed = Math.min(this.isSlideMap ? 31.0 : 28.0, raft.speed + 2.2);
            if (this.isSlideMap) {
              raft.turboActiveTimer = Math.max(raft.turboActiveTimer, 0.9) + 0.35;
              this.addSlideNitro(raft, 22, '💥 Húc Rào +22%');
            }
            if (isMyBoat) {
              this.triggerCameraShake?.(0.18);
              this.spawnSplash(db.pos, 18, 0xfacc15);
              this.showPopup(this.isSlideMap ? '💥 HÚC VỠ RÀO CHẮN! +22% NITRO!' : '💥 HÚC VỠ RÀO CHẮN! TĂNG TỐC!', '#facc15');
              window.cozyAudio?.playWoodSmash?.();
            }
          } else {
            raft.speed *= 0.62;
            if (isMyBoat) {
              this.triggerCameraShake?.(0.24);
              this.spawnSplash(db.pos, 12, 0xd97706);
              window.cozyAudio?.playHazardHit?.();
            }
          }
        }
      });

      // 5. Pulsing Water Spouts (Erupting geyser knocks boat up!)
      this.waterSpouts.forEach((ws) => {
        if (!ws.erupting || raft.hitCooldown > 0 || raft.respawnBlinkTimer > 0 || raft.wipeoutTimer > 0 || raft.airY > 1.6) return;
        const duM = (raft.u - ws.u) * this.riverLength;
        const dLat = raft.lateral - ws.lat;
        if (Math.hypot(duM, dLat) < ws.radius + 0.7) {
          raft.hitCooldown = 0.85;
          raft.airVelY = Math.max(raft.airVelY, 7.0);
          raft.speed *= 0.58;
          if (isMyBoat) {
            const wPos = this.getWorldPos(ws.u, ws.lat, 0.5).pos;
            this.spawnSplash(wPos, 14, 0xbae6fd);
            if (window.cozyAudio?.playBounce) window.cozyAudio.playBounce();
          }
        }
      });

      // 4. Corner-Exit Speed Boost!
      if (isMyBoat && this.trackSpline && raft.airY <= 0.15) {
        const curK = Math.abs(this.trackSpline.curvatureAt(raft.u));
        const isSteer = this.input.left || this.input.right || Math.abs(raft.latVel) > 1.8;
        if (curK > 0.012 && isSteer) {
          raft.cornerDriftCharge = Math.min(100, (raft.cornerDriftCharge || 0) + 65 * dt);
        } else if (curK < 0.007) {
          if ((raft.cornerDriftCharge || 0) >= 60) {
            raft.speed = Math.min(28.0, raft.speed + 2.6);
            if (this.isSlideMap) this.addSlideNitro(raft, 12, '🔥 Thoát cua +12%');
            this.showPopup(this.isSlideMap ? '🔥 THOÁT CUA MINI-NITRO! +12%' : '🌊 THOÁT CUA MƯỢT! TĂNG TỐC!', '#f97316');
            window.cozyAudio?.playBoostJet?.();
          }
          raft.cornerDriftCharge = 0;
        }
      }

      // Split Canal Islands (All 3 Maps)
      if (raft.airY < 1.25 && raft.hitCooldown <= 0 && raft.respawnBlinkTimer <= 0 && raft.wipeoutTimer <= 0) {
        this.canalIslands.forEach((isl) => {
          if (raft.u >= isl.uStart && raft.u <= isl.uEnd) {
            const dLat = raft.lateral - isl.latCenter;
            const minLatDist = isl.halfWidth + 0.9;
            if (Math.abs(dLat) < minLatDist) {
              const pushDir = dLat >= 0 ? 1 : -1;
              raft.lateral = isl.latCenter + pushDir * minLatDist;
              raft.latVel = pushDir * Math.max(3.5, Math.abs(raft.latVel) * 0.7);
              raft.speed *= 0.76;
              raft.hitCooldown = 0.35;
              if (isMyBoat) {
                this.cameraShake = Math.max(this.cameraShake, 0.18);
                window.cozyAudio?.playHazardHit?.();
              }
            }
          }
        });
      }

      // Moving Merchant Dragon Boats (Map 2 Lantern Canal)
      if (raft.airY < 0.9 && raft.respawnBlinkTimer <= 0 && raft.wipeoutTimer <= 0) {
        this.movingBoats.forEach((mb) => {
          const duMeters = Math.abs(raft.u - mb.u) * this.riverLength;
          const dLat = raft.lateral - mb.lat;
          if (raft.hitCooldown <= 0 && duMeters < mb.halfLenMeters + 1.2 && Math.abs(dLat) < mb.halfW + 0.8) {
            this.applySlideHazardHit(raft, {
              pushDir: dLat >= 0 ? 1 : -1,
              latVel: 7.5,
              speedMult: 0.52,
              shake: 0.35,
              msg: '🚢 VA PHẢI THUYỀN BUÔN!',
              color: '#ef4444',
              sparkY: 0.6
            });
          } else if (duMeters < mb.halfLenMeters + 3.0 && Math.abs(dLat) < mb.halfW + 2.4) {
            // Side wake turbulence gently nudges boat outward
            raft.latVel += Math.sign(dLat || 1) * 5.5 * dt;
          }
        });
      }

      // Low Grind Rails / Frosted Hurdles (Map 3: Jump [W/↑] cleanly over or trip!)
      this.lowHurdles.forEach((hr) => {
        const duMeters = Math.abs(raft.u - hr.u) * this.riverLength;
        const dLat = raft.lateral - hr.lat;
        if (duMeters < 1.35 && Math.abs(dLat) < hr.halfLen + 0.45) {
          if (raft.airY >= 0.42) {
            if (isMyBoat && !hr.jumpedByMe) {
              hr.jumpedByMe = true;
              this.addSlideNitro(raft, 15, '🏂 Vượt thanh +15%');
              raft.speed = Math.min(27.5, raft.speed + 2.0);
              this.showPopup('🏂 NHẢY VƯỢT THANH TRƯỢT! +14% NITRO', '#38bdf8');
              if (window.cozyAudio && window.cozyAudio.playEmote) window.cozyAudio.playEmote();
            }
          } else if (raft.hitCooldown <= 0 && raft.respawnBlinkTimer <= 0 && raft.wipeoutTimer <= 0) {
            this.applySlideHazardHit(raft, {
              pushDir: dLat >= 0 ? 1 : -1,
              uPush: 0.7,
              latVel: 3.2,
              spinVel: 2.2,
              rollJolt: 0.45,
              speedMult: 0.45,
              shake: 0.34,
              msg: '💥 VẤP THANH TRƯỢT! ẤN [W/↑] ĐỂ NHẢY QUA!',
              color: '#f97316',
              sparkY: 0.4
            });
          }
        }
      });

      // Rolling Giant Snowballs (Map 3)
      this.rollingSnowballs.forEach((sb) => {
        if (raft.hitCooldown > 0 || raft.respawnBlinkTimer > 0 || raft.wipeoutTimer > 0 || raft.airY >= sb.radius * 1.45) return;
        const duMeters = (raft.u - sb.u) * this.riverLength;
        const dLat = raft.lateral - sb.lat;
        if (Math.hypot(duMeters, dLat) < sb.radius + 0.85) {
          this.applySlideHazardHit(raft, {
            pushDir: dLat >= 0 ? 1 : -1,
            uPush: 0.85,
            latVel: 8.6,
            spinVel: 5.2,
            rollJolt: 0.50,
            speedMult: 0.42,
            shake: 0.40,
            msg: '❄️ BỊ CẦU TUYẾT KHỔNG LỒ ĐỤNG!',
            color: '#ef4444',
            sparkY: 0.8
          });
        }
      });

      // Erupting Frost Geysers (Map 3)
      this.frostGeysers.forEach((fg) => {
        if (!fg.erupting || raft.hitCooldown > 0 || raft.respawnBlinkTimer > 0 || raft.wipeoutTimer > 0 || raft.airY > 1.65) return;
        const duMeters = (raft.u - fg.u) * this.riverLength;
        const dLat = raft.lateral - fg.lat;
        if (Math.hypot(duMeters, dLat) < fg.radius + 0.75) {
          this.applySlideHazardHit(raft, {
            pushDir: dLat !== 0 ? Math.sign(dLat) : 1,
            uPush: 0.25,
            latVel: 7.5,
            spinVel: 3.5,
            rollJolt: 0.40,
            speedMult: 0.54,
            airVelY: 5.2,
            shake: 0.32,
            msg: '💨 TRÚNG MẠCH BĂNG PHUN!',
            color: '#7dd3fc',
            sparkY: 0.7
          });
        }
      });

      // Overhead Duck Barriers (Snowboard Map 3: Hold [S/↓] to crouch under cleanly!)
      this.overheadBarriers.forEach((ob) => {
        const duMeters = Math.abs(raft.u - ob.u) * this.riverLength;
        if (duMeters < 1.85 && Math.abs(raft.lateral - ob.lat) < ob.halfW) {
          if (!raft.isCrouching && raft.airY < 2.2) {
            if (raft.hitCooldown <= 0 && raft.respawnBlinkTimer <= 0 && raft.wipeoutTimer <= 0) {
              this.applySlideHazardHit(raft, {
                pushDir: Math.random() > 0.5 ? 1 : -1,
                uPush: 0.75,
                latVel: 3.5,
                spinVel: 3.0,
                rollJolt: 0.45,
                speedMult: 0.46,
                shake: 0.38,
                msg: '💥 ĐỤNG XÀ BĂNG! GIỮ [S/↓] ĐỂ NHÚN NÉ!',
                color: '#ef4444',
                sparkY: 1.3
              });
            }
          } else if (raft.isCrouching) {
            if (isMyBoat && !ob.dodgedByMe) {
              ob.dodgedByMe = true;
              raft.speed = Math.min(27.5, raft.speed + 2.8);
              this.addSlideNitro(raft, 18, '⬇️ Né xà +18%');
              if (window.cozyAudio && window.cozyAudio.playEmote) window.cozyAudio.playEmote();
            }
          }
        }
      });

      // Water / Glacier Hazards (only when low to surface; high jumps clear them!)
      if (raft.airY < 0.80) {
        const boatWorld = this.getWorldPos(raft.u, raft.lateral, 0).pos;

        // 1. River Boulders / Glacier Crystal Clusters (consistent invulnerability on ALL maps!)
        this.obstacles.forEach((obs) => {
          if (raft.hitCooldown > 0 || raft.respawnBlinkTimer > 0 || raft.wipeoutTimer > 0) return;
          const duMeters = (raft.u - obs.u) * this.riverLength;
          const dLat = raft.lateral - obs.lat;
          const hitRadius = obs.radius + 0.85;
          if (Math.abs(duMeters) < hitRadius + 0.9 && Math.abs(dLat) < hitRadius) {
            const normDist = Math.hypot(duMeters / 1.45, dLat);
            if (normDist < hitRadius) {
              const pushDir = dLat !== 0 ? Math.sign(dLat) : (raft.lateral > 0 ? -1 : 1);
              if (this.isSlideMap) {
                raft.lateral = THREE.MathUtils.clamp(raft.lateral + pushDir * 0.9, -maxLat, maxLat);
                this.applySlideHazardHit(raft, {
                  pushDir,
                  uPush: 0.65,
                  latVel: 7.2,
                  spinVel: 4.5,
                  rollJolt: 0.48,
                  speedMult: 0.42,
                  shake: 0.36,
                  msg: '💥 VA TINH THỂ BĂNG!',
                  color: '#ef4444',
                  sparkY: 0.4
                });
              } else {
                raft.lateral = THREE.MathUtils.clamp(raft.lateral + pushDir * 0.9, -maxLat, maxLat);
                this.applySlideHazardHit(raft, {
                  pushDir,
                  latVel: 7.2,
                  speedMult: raft.turboActiveTimer > 0 ? 0.68 : 0.42,
                  shake: 0.36,
                  msg: raft.turboActiveTimer > 0 ? '💥 VA ĐÁ NGẦM!' : '💥 ĐỤNG ĐÁ NGẦM! MẤT ĐÀ!',
                  color: raft.turboActiveTimer > 0 ? '#fb923c' : '#ef4444',
                  sparkY: 0.4
                });
                this.spawnSplash(boatWorld, 14, 0xffffff);
              }
            }
          }
        });

        // 2. Drifting River Logs (Swaying barriers - real thud unless jumped over!)
        this.driftLogs.forEach((log) => {
          if (raft.hitCooldown > 0) return;
          const duMeters = (raft.u - log.u) * this.riverLength;
          const dLat = raft.lateral - log.lat;
          if (Math.abs(duMeters) < 1.85 && Math.abs(dLat) < log.halfLen + 0.55) {
            if (raft.airY >= 0.62) {
              if (isMyBoat && !log.lastJumpOverByMe) {
                log.lastJumpOverByMe = true;
                this.showPopup('🦅 NHẢY VƯỢT KHÚC GỖ!', '#38bdf8');
              }
              return;
            }
            const pushDir = dLat !== 0 ? Math.sign(dLat) : 1;
            this.applySlideHazardHit(raft, {
              pushDir,
              latVel: 5.6,
              speedMult: raft.turboActiveTimer > 0 ? 0.65 : 0.45,
              shake: 0.34,
              msg: '🪵 VA KHÚC GỖ TRÔI!',
              color: '#f97316',
              sparkY: 0.5
            });
            this.spawnSplash(boatWorld, 12, 0xe0f2fe);
          }
        });

        // 3. Active Swirling Whirlpools (True suction + speed trap + hull spin!)
        this.whirlpools.forEach((w) => {
          const duMeters = (raft.u - w.u) * this.riverLength;
          const dLat = raft.lateral - w.lat;
          const dist = Math.hypot(duMeters, dLat);
          if (dist < w.radius) {
            const strength = 1 - dist / w.radius; // 0 at edge -> 1 at eye
            const turboResist = raft.turboActiveTimer > 0 ? 0.35 : 1.0;

            // Pull laterally toward vortex eye & drag downstream progress back toward core
            raft.latVel -= Math.sign(dLat) * strength * 22.0 * turboResist * dt;
            if (duMeters > 0) {
              raft.u -= (strength * 3.4 * turboResist * dt) / this.riverLength;
            }
            // Speed trap inside vortex
            if (raft.turboActiveTimer <= 0) {
              raft.speed = THREE.MathUtils.lerp(raft.speed, 4.4, Math.min(1, dt * (2.5 + strength * 4.5)));
              if (strength > 0.45) raft.rhythmCombo = 0;
            }
            // Real persistent spin turbulence
            raft.spinVel += (6.5 + strength * 9.0) * turboResist * dt;
          }
        });

        // 4. Giant Rotating Windmill Sweeper Obstacles (pier + sweeping blades!)
        this.rotatingObstacles.forEach((sw) => {
          if (raft.hitCooldown > 0) return;
          const duMeters = (raft.u - sw.u) * this.riverLength;
          if (Math.abs(duMeters) > sw.armLen + 2.2) return;

          const cx = sw.group.position.x;
          const cz = sw.group.position.z;
          const bx = boatWorld.x - cx;
          const bz = boatWorld.z - cz;
          const pierDist = Math.hypot(bx, bz);

          let hit = pierDist < (sw.pierRadius + 0.85);
          let pushDir = raft.lateral >= sw.lat ? 1 : -1;

          if (!hit && raft.airY < 1.15) {
            // Check distance to both perpendicular rotating beams in XZ plane
            for (const angOff of [0, Math.PI / 2]) {
              const theta = sw.angle + angOff;
              const ux = Math.cos(theta);
              const uz = -Math.sin(theta);
              const proj = THREE.MathUtils.clamp(bx * ux + bz * uz, -sw.armLen, sw.armLen);
              const px = bx - ux * proj;
              const pz = bz - uz * proj;
              if (Math.hypot(px, pz) < 0.92) {
                hit = true;
                // Tangential sweep direction
                const tanLat = Math.sign(sw.rotSpeed) * (proj >= 0 ? 1 : -1);
                pushDir = tanLat !== 0 ? tanLat : pushDir;
                break;
              }
            }
          }

          if (hit && raft.respawnBlinkTimer <= 0 && raft.wipeoutTimer <= 0) {
            if (this.isSlideMap) {
              this.applySlideHazardHit(raft, {
                pushDir,
                uPush: 0.85,
                latVel: 8.2,
                spinVel: 6.5,
                rollJolt: 0.52,
                speedMult: 0.42,
                shake: 0.40,
                msg: '⚙️ VA TUA-BIN BĂNG!',
                color: '#facc15',
                sparkY: 0.6
              });
            } else {
              this.applySlideHazardHit(raft, {
                pushDir,
                latVel: 8.2,
                speedMult: raft.turboActiveTimer > 0 ? 0.62 : 0.42,
                shake: 0.40,
                msg: '⚙️ BỊ GUỒNG QUAY ĐÁNH BẬT!',
                color: '#facc15',
                sparkY: 0.6
              });
              this.spawnSplash(boatWorld, 15, 0xffffff);
            }
          }
        });
      }

      // Near-Miss Nitro Reward (Map 3 Snowboard: skim right past obstacles/snowballs!)
      if (this.isSlideMap && isMyBoat && raft.hitCooldown <= 0 && raft.respawnBlinkTimer <= 0 && raft.wipeoutTimer <= 0) {
        const triggerNearMiss = (item, worldPos) => {
          if (this.animTime - (item._lastNearMissTime || -9) < 2.0) return;
          item._lastNearMissTime = this.animTime;
          this.addSlideNitro(raft, 14, '⚡ Lách sát +14%');
          raft.speed = Math.min(28.0, raft.speed + 1.1);
          this.spawnSplash(worldPos, 8, 0xfacc15);
          if (window.cozyAudio && window.cozyAudio.playEmote) window.cozyAudio.playEmote();
        };
        this.obstacles.forEach((obs) => {
          const duM = (raft.u - obs.u) * this.riverLength;
          const dLat = raft.lateral - obs.lat;
          const hitR = obs.radius + 0.85;
          const dist = Math.hypot(duM / 1.45, dLat);
          if (dist >= hitR && dist <= hitR + 1.45) {
            triggerNearMiss(obs, this.getWorldPos(raft.u, raft.lateral, 0.5).pos);
          }
        });
        this.rollingSnowballs.forEach((sb) => {
          const duM = (raft.u - sb.u) * this.riverLength;
          const dLat = raft.lateral - sb.lat;
          const hitR = sb.radius + 0.85;
          const dist = Math.hypot(duM, dLat);
          if (dist >= hitR && dist <= hitR + 1.55) {
            triggerNearMiss(sb, this.getWorldPos(raft.u, raft.lateral, 0.6).pos);
          }
        });
      }

      // Spin & roll jolt spring decay
      raft.spinOffset += raft.spinVel * dt;
      raft.spinVel *= Math.pow(0.08, dt);
      raft.spinOffset *= Math.pow(0.04, dt);
      raft.rollJolt *= Math.pow(0.03, dt);

      // Progress & Finish Line
      raft.progress = THREE.MathUtils.clamp((raft.u - this.startU) / (this.finishU - this.startU), 0, 1);
      if (raft.u >= this.finishU && !raft.finished) {
        raft.finished = true;
        raft.finishTime = this.raceTimer;
        if (isMyBoat) {
          this.onMyBoatFinished();
        } else if (raft.isAi && this.isAiAuthority !== false && this.hasRemoteHumans && this.game?.socket?.connected) {
          // Immediately broadcast authoritative AI finish so guest podiums match Host 100%
          this.game.socket.emit('raft-boat-sync', {
            team: raft.team.id,
            isAiSync: true,
            u: raft.u,
            lateral: raft.lateral,
            speed: raft.speed,
            latVel: raft.latVel,
            airY: raft.airY || 0,
            airVelY: raft.airVelY || 0,
            stars: raft.starsCollected || 0,
            finished: true,
            finishTime: raft.finishTime
          });
        }
      }
    }

    // Apply smooth world transform (heading theo vận tốc — bước 3)
    const { pos, sample: curSample } = this.getWorldPos(raft.u, raft.lateral, 0);
    const waveBob = raft.airY > 0 ? 0 : Math.sin(this.animTime * 6.5 + raft.u * 80) * (0.045 + curSample.slope * 0.55);
    raft.group.position.set(pos.x, pos.y + 0.08 + raft.airY + waveBob, pos.z);

    raft.physics.applyTransform(raft, {
      sampleAt: (u) => this.sampleRiverAtU(u),
      fastSampleAt: (u, out) => (this.trackSpline ? this.trackSpline.sampleAt(u, out) : this.sampleRiverAtU(u)),
      dt
    });
  }

  updateKayakAnimations(raft, dt) {
    if (raft.spinGroup) {
      raft.spinGroup.rotation.y = raft.airSpinAngle || 0;
      raft.spinGroup.rotation.x = raft.airSpinRemaining > 0
        ? Math.sin(THREE.MathUtils.clamp(raft.airSpinAngle / (Math.PI * 2), 0, 1) * Math.PI) * 0.22
        : 0;
      if (raft.isSnowboard) {
        // Blink is already handled uniformly on raft.group.visible via HitState.blinkVisibility
        raft.spinGroup.visible = true;
      }
    }

    if (raft.flagMesh) {
      raft.flagMesh.rotation.y = Math.PI / 2 + Math.sin(this.animTime * 13 + raft.lateral) * 0.25;
    }

    if (raft.wakeGroup) {
      const wakeStrength = THREE.MathUtils.clamp(raft.speed / 16.0, 0.1, 1.5);
      raft.wakeGroup.scale.set(0.7 + wakeStrength * 0.4, 1, wakeStrength);
      raft.wakeGroup.visible = raft.airY < 0.25;
    }

    if (raft.turboGlow) {
      if (raft.isSnowboard) {
        const active = raft.turboActiveTimer > 0;
        raft.turboGlow.visible = active;
        if (active) {
          const pulse = 0.85 + Math.sin(this.animTime * 28) * 0.25;
          raft.turboGlow.scale.set(1.0, 1.0, pulse);
        }
      } else {
        const targetOp = raft.turboActiveTimer > 0 ? 0.75 : 0.0;
        raft.turboGlow.material.opacity = THREE.MathUtils.lerp(raft.turboGlow.material.opacity, targetOp, Math.min(1, dt * 8));
        raft.turboGlow.rotation.z += dt * 4.5;
      }
    }

    if (raft.isSnowboard) {
      const carveLean = THREE.MathUtils.clamp(raft.latVel * 0.065, -0.36, 0.36);
      const isAir = raft.airY > 0.08;
      const isSpin = (raft.airSpinRemaining || 0) > 0;
      raft.landingSquat = Math.max(0, (raft.landingSquat || 0) - dt * 4.5);
      raft.crouchAmt = THREE.MathUtils.lerp(raft.crouchAmt || 0, raft.isCrouching ? 1.0 : 0.0, Math.min(1, dt * 15));
      const c = raft.crouchAmt;
      const absorb = raft.landingSquat * 0.075;
      const spdFactor = THREE.MathUtils.clamp(raft.speed / 24, 0, 1);

      const applyRiderPose = (rider, leanScale) => {
        if (!rider || !rider.torsoPivot) return;
        const lerpK = Math.min(1, dt * 13);

        // Keep head & torso un-squashed! Lower torsoGroup vertically + bend legs like real knees
        rider.torsoPivot.scale.setScalar(0.92);
        rider.torsoPivot.position.y = 0;
        rider.torsoPivot.rotation.z = THREE.MathUtils.lerp(rider.torsoPivot.rotation.z, carveLean * leanScale, lerpK);

        if (rider.torsoGroup) {
          const targetTorsoY = isAir ? 0.52 : (0.45 - c * 0.14 - absorb);
          const targetTorsoPitch = isAir ? -0.10 : (0.08 + spdFactor * 0.10 + c * 0.40 + absorb * 1.4);
          rider.torsoGroup.position.y = THREE.MathUtils.lerp(rider.torsoGroup.position.y, targetTorsoY, lerpK);
          rider.torsoGroup.rotation.x = THREE.MathUtils.lerp(rider.torsoGroup.rotation.x, targetTorsoPitch, lerpK);
          rider.torsoGroup.rotation.z = THREE.MathUtils.lerp(rider.torsoGroup.rotation.z, carveLean * 0.35 * leanScale, lerpK);
        }

        if (rider.headGroup) {
          // Keep head level and looking DOWN the slope toward upcoming gates/obstacles
          rider.headGroup.rotation.y = THREE.MathUtils.lerp(rider.headGroup.rotation.y, -Math.PI * 0.34 - carveLean * 0.35, lerpK);
          rider.headGroup.rotation.x = THREE.MathUtils.lerp(rider.headGroup.rotation.x, -c * 0.34 - spdFactor * 0.08, lerpK);
          rider.headGroup.rotation.z = (raft.stunTimer > 0)
            ? Math.sin(this.animTime * 16) * 0.16
            : THREE.MathUtils.lerp(rider.headGroup.rotation.z, 0, lerpK);
        }

        if (rider.stunHalo) {
          const isStunned = (raft.stunTimer || 0) > 0 && (raft.wipeoutTimer || 0) <= 0;
          rider.stunHalo.visible = isStunned;
          if (isStunned) {
            rider.stunHalo.rotation.y += dt * 7.8;
            rider.stunHalo.rotation.z = Math.sin(this.animTime * 10) * 0.16;
          }
        }

        if (rider.leftLegPivot && rider.rightLegPivot) {
          const legY = isAir ? 0.34 : (0.28 - c * 0.075 - absorb * 0.6);
          const spreadZ = isAir ? 0.28 : (0.18 + c * 0.24 + absorb * 0.9);
          rider.leftLegPivot.position.y = THREE.MathUtils.lerp(rider.leftLegPivot.position.y, legY, lerpK);
          rider.rightLegPivot.position.y = THREE.MathUtils.lerp(rider.rightLegPivot.position.y, legY, lerpK);
          rider.leftLegPivot.rotation.z = THREE.MathUtils.lerp(rider.leftLegPivot.rotation.z, -spreadZ, lerpK);
          rider.rightLegPivot.rotation.z = THREE.MathUtils.lerp(rider.rightLegPivot.rotation.z, spreadZ, lerpK);
        }

        if (rider.leftArmPivot && rider.rightArmPivot) {
          let lX = 0.12 + spdFactor * 0.12, lZ = -0.48 + carveLean * 0.35;
          let rX = -0.12 + spdFactor * 0.12, rZ = 0.48 + carveLean * 0.35;
          if (c > 0.15) {
            // Sleek aero downhill tuck (arms swept back by hips!)
            lX = THREE.MathUtils.lerp(lX, 0.58, c);
            lZ = THREE.MathUtils.lerp(lZ, -0.32, c);
            rX = THREE.MathUtils.lerp(rX, 0.58, c);
            rZ = THREE.MathUtils.lerp(rZ, 0.32, c);
          } else if (isSpin) {
            // Freestyle Grab Spin pose!
            lX = 0.45; lZ = -0.28;
            rX = -0.35; rZ = 1.05;
          } else if (isAir) {
            // Balanced air jump arms
            lX = -0.20; lZ = -0.78;
            rX = -0.10; rZ = 0.78;
          }
          rider.leftArmPivot.rotation.x = THREE.MathUtils.lerp(rider.leftArmPivot.rotation.x, lX, lerpK);
          rider.leftArmPivot.rotation.z = THREE.MathUtils.lerp(rider.leftArmPivot.rotation.z, lZ, lerpK);
          rider.rightArmPivot.rotation.x = THREE.MathUtils.lerp(rider.rightArmPivot.rotation.x, rX, lerpK);
          rider.rightArmPivot.rotation.z = THREE.MathUtils.lerp(rider.rightArmPivot.rotation.z, rZ, lerpK);
        }

        if (rider.scarfTail) {
          rider.scarfTail.rotation.z = Math.sin(this.animTime * (10 + spdFactor * 14)) * (0.08 + spdFactor * 0.16);
          rider.scarfTail.rotation.y = 0.25 + Math.cos(this.animTime * 9) * 0.14;
        }
      };
      applyRiderPose(raft.paddlerFront, 1.0);
      if (raft.paddlerRear && raft.paddlerRear.group.visible) {
        applyRiderPose(raft.paddlerRear, 0.9);
      }
      return;
    }

    if (raft.paddlePhase > 0) {
      raft.paddlePhase = Math.max(0, raft.paddlePhase - dt * 3.8);
      const p = 1.0 - raft.paddlePhase;
      const s = Math.sin(p * Math.PI);
      const d = raft.paddleDir;

      raft.paddlerFront.torsoPivot.rotation.y = -d * s * 0.36;
      raft.paddlerFront.torsoPivot.rotation.x = s * 0.22;

      raft.paddlerFront.paddleRig.rotation.z = d * (0.55 * s);
      raft.paddlerFront.paddleRig.rotation.y = -d * (0.65 * Math.sin(p * Math.PI - 0.3));
      raft.paddlerFront.paddleRig.rotation.x = 0.35 * s;

      if (raft.paddlerRear && raft.paddlerRear.group.visible) {
        raft.paddlerRear.torsoPivot.rotation.y = d * s * 0.28;
        raft.paddlerRear.torsoPivot.rotation.x = s * 0.20;
        raft.paddlerRear.paddleRig.rotation.x = 0.55 * s;
      }
    } else {
      raft.paddlerFront.torsoPivot.rotation.set(0, 0, 0);
      raft.paddlerFront.paddleRig.rotation.set(0, 0, Math.sin(this.animTime * 2.5) * 0.06);
      if (raft.paddlerRear && raft.paddlerRear.group.visible) {
        raft.paddlerRear.torsoPivot.rotation.set(0, 0, 0);
        raft.paddlerRear.paddleRig.rotation.set(0, 0, 0);
      }
    }
  }

  updateKayakAI(raft, dt) {
    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam);
    this.aiController.update(raft, {
      trackLength: this.riverLength,
      riverWidth: this.riverWidth,
      isSlideMap: this.isSlideMap,
      animTime: this.animTime,
      myProgress: myRaft?.progress,
      curvatureAt: (u) => (this.trackSpline ? this.trackSpline.curvatureAt(u) : 0),
      boostStreams: this.boostStreams,
      jumpRamps: this.jumpRamps,
      collectibles: this.collectibles,
      obstacles: this.obstacles,
      whirlpools: this.whirlpools,
      driftLogs: this.driftLogs,
      rotatingObstacles: this.rotatingObstacles,
      canalIslands: this.canalIslands,
      movingBoats: this.movingBoats,
      crosswinds: this.crosswinds,
      overheadBarriers: this.overheadBarriers,
      rollingSnowballs: this.rollingSnowballs,
      frostGeysers: this.frostGeysers,
      waterSpouts: this.waterSpouts,
      floodgates: this.floodgates,
      riverPendulums: this.riverPendulums,
      rollingBarrels: this.rollingBarrels,
      destructibles: this.destructibles,
      lowHurdles: this.lowHurdles
    }, dt);
  }

  // =========================================================================
  // 13. DYNAMIC CINEMATIC CHASE CAMERA
  // =========================================================================
  updateCameraFollow(dt, snap = false) {
    if (this.freeCam) return;
    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam) || this.rafts[0];
    if (!myRaft || !this.game || !this.game.camera) return;

    // Bước 6: ChaseCamera — spring tới hạn, tangent 3D, kẹp độ cao, không tụt khi lao dốc
    if (!this.chaseCamera.camera) {
      this.chaseCamera.camera = this.game.camera;
      this.chaseCamera.controls = this.game.controls || null;
    }
    const { pos } = this.getWorldPos(myRaft.u, myRaft.lateral, 0);
    pos.y += 0.08 + myRaft.airY;
    this.chaseCamera.update({
      pos,
      u: myRaft.u,
      speed: myRaft.speed,
      turbo: myRaft.turboActiveTimer > 0,
      airY: myRaft.airY,
      sampleAt: (u) => this.sampleRiverAtU(u),
      fastSampleAt: (u, out) => (this.trackSpline ? this.trackSpline.sampleAt(u, out) : this.sampleRiverAtU(u)),
      trackLength: this.riverLength,
      trackYAt: (u) => (this.trackSpline ? this.trackSpline.heightAt(u) : this.getWorldPos(u, 0, 0).pos.y),
      ceilingAt: (u) => {
        const span = this.trackData?.caveSpan;
        if (!span || u < span[0] || u > span[1]) return Infinity;
        const baseY = this.trackSpline ? this.trackSpline.heightAt(u) : this.getWorldPos(u, 0, 0).pos.y;
        return baseY + (this.trackData.caveCeilingOffset || 10.6);
      }
    }, dt, snap);

    // Kênh shake va chạm cũ vẫn dùng this.cameraShake → đẩy vào ChaseCamera
    if (this.cameraShake > 0) {
      this.chaseCamera.shake(Math.min(1, this.cameraShake));
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.15);
    }

    // SpeedFX (bước 6): vệt gió/vignette, KHÔNG popup chữ to
    if (this.speedFX) {
      this.speedFX.setVisible(this.group.visible);
      this.speedFX.update(dt, myRaft.speed, myRaft.turboActiveTimer > 0);
    }
  }

  snapCameraToStart() {
    this.updateCameraFollow(1.0, true);
    this.updateSunShadowTracking();
  }

  // =========================================================================
  // 14. LIVE HUD & LEADERBOARD UPDATES
  // =========================================================================
  updateLeaderboardAndHUD() {
    const active = this.rafts.filter((r) => r.isParticipating);
    const sorted = [...active].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });

    sorted.forEach((r, idx) => {
      r.rank = idx + 1;
      const row = document.getElementById(`raft-rank-row-${idx + 1}`);
      if (row) {
        row.style.display = 'flex';
        const isMe = r.team.id === this.myTeam;
        row.className = `rank-row${isMe ? ' is-me' : ''}`;
        row.innerHTML = `
          <span class="rank-num">#${idx + 1}</span>
          <span class="team-dot" style="background:${r.team.cssColor};"></span>
          <span class="team-name">${r.team.flagEmoji} ${r.team.name}</span>
          <span class="team-progress">${Math.round(r.progress * 100)}%</span>
        `;
      }
      const pin = document.getElementById(`raft-prog-pin-${r.team.id}`);
      if (pin) {
        pin.style.display = 'block';
        pin.style.left = `${Math.min(96, Math.max(2, r.progress * 100))}%`;
      }
    });

    for (let k = sorted.length + 1; k <= 4; k++) {
      const row = document.getElementById(`raft-rank-row-${k}`);
      if (row) row.style.display = 'none';
    }
    this.rafts.forEach((r) => {
      if (!r.isParticipating) {
        const pin = document.getElementById(`raft-prog-pin-${r.team.id}`);
        if (pin) pin.style.display = 'none';
      }
    });

    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam);
    if (myRaft) {
      const speedEl = document.getElementById('raft-hud-speed');
      if (speedEl) speedEl.textContent = `${Math.round(myRaft.speed * 3.2)}`;

      const starEl = document.getElementById('raft-hud-stars');
      if (starEl) starEl.textContent = `${myRaft.starsCollected}/${this.collectibles.length}`;

      const timeEl = document.getElementById('raft-hud-timer');
      if (timeEl) {
        const m = Math.floor(this.raceTimer / 60);
        const s = Math.floor(this.raceTimer % 60);
        const d = Math.floor((this.raceTimer % 1) * 10);
        timeEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
      }

      if (this.isSlideMap) {
        const isActive = myRaft.turboActiveTimer > 0;
        const fillPct = isActive
          ? (myRaft.turboActiveTimer / 2.6) * 100
          : myRaft.turboCharge;
        const clampedPct = Math.round(THREE.MathUtils.clamp(fillPct, 0, 100));

        const turboFill = document.getElementById('raft-turbo-fill');
        if (turboFill) {
          turboFill.style.width = `${clampedPct}%`;
        }

        const turboBtn = document.getElementById('raft-turbo-btn');
        if (turboBtn) {
          turboBtn.classList.toggle('ready', myRaft.turboCharge >= 30 && !isActive);
          turboBtn.classList.toggle('active-boost', isActive);
        }
        const turboPct = document.getElementById('raft-turbo-pct');
        if (turboPct) {
          turboPct.textContent = `${clampedPct}%`;
        }
      }
    }
  }

  applyRemotePaddle(teamId, side) {
    if (this.state !== 'RACING' || !teamId) return;
    if (teamId === this.myTeam) {
      this.paddle(side, { isPartnerStroke: true, skipSocket: true });
      return;
    }
    const opponent = this.rafts.find((r) => r.team.id === teamId && !r.isAi);
    if (!opponent || opponent.finished) return;
    opponent.paddleDir = (side === 'left') ? -1 : 1;
    opponent.paddlePhase = 1.0;
  }

  applyRemoteSteer(data) {
    if (!data || data.team !== this.myTeam || this.raceMode !== 'duo') return;
    if (!this.partnerSteer) this.partnerSteer = { left: false, right: false, crouch: false };
    if (data.side === 'left' || data.side === 'right' || data.side === 'crouch') {
      this.partnerSteer[data.side] = !!data.pressed;
    } else if (data.side === 'jump' && data.pressed) {
      this.jump({ isPartnerAction: true });
    } else if (data.side === 'turbo' && data.pressed) {
      this.triggerTurbo({ isPartnerAction: true });
    }
  }

  applyPartnerBoatSync(data) {
    if (!data || (this.state !== 'RACING' && this.state !== 'FINISHED')) return;
    if (data.team === this.myTeam && !data.isAiSync) {
      if (this.state !== 'RACING') return;
      const myRaft = this.rafts.find((r) => r.team.id === this.myTeam);
      if (!myRaft || myRaft.finished) return;
      if (this.myRole === 'right') {
        if (typeof data.u === 'number') myRaft.u = THREE.MathUtils.lerp(myRaft.u, data.u, 0.45);
        if (typeof data.lateral === 'number') myRaft.lateral = THREE.MathUtils.lerp(myRaft.lateral, data.lateral, 0.45);
        if (typeof data.speed === 'number') myRaft.speed = THREE.MathUtils.lerp(myRaft.speed, data.speed, 0.35);
        if (typeof data.latVel === 'number') myRaft.latVel = THREE.MathUtils.lerp(myRaft.latVel || 0, data.latVel, 0.45);
        if (typeof data.airY === 'number') myRaft.airY = THREE.MathUtils.lerp(myRaft.airY || 0, data.airY, 0.5);
        if (typeof data.airVelY === 'number') myRaft.airVelY = THREE.MathUtils.lerp(myRaft.airVelY || 0, data.airVelY, 0.45);
        if (typeof data.stars === 'number') myRaft.starsCollected = Math.max(myRaft.starsCollected || 0, data.stars);
        if (typeof data.isCrouching === 'boolean') myRaft.isCrouching = data.isCrouching;
        if (this.isSlideMap && data.turboActive) myRaft.turboActiveTimer = Math.max(myRaft.turboActiveTimer || 0, 0.25);
      }
      if (data.finished && !myRaft.finished) {
        myRaft.u = Math.max(myRaft.u, data.u || this.finishU);
        myRaft.progress = 1;
        myRaft.finished = true;
        myRaft.finishTime = data.finishTime || this.raceTimer;
        this.onMyBoatFinished();
      }
      return;
    }
    const targetRaft = data.isAiSync
      ? this.rafts.find((r) => r.team.id === data.team && r.isAi && this.isAiAuthority === false)
      : this.rafts.find((r) => r.team.id === data.team && !r.isAi);
    if (!targetRaft) return;
    this.netSync.record(targetRaft, data, this.animTime);
    if (data.finished && !targetRaft.finished) {
      targetRaft.u = Math.max(targetRaft.u, data.u || this.finishU);
      targetRaft.progress = 1;
      targetRaft.finished = true;
      targetRaft.finishTime = data.finishTime || this.raceTimer;
      if (this.state === 'FINISHED') {
        this.renderRaceResultList?.();
      }
    } else if (this.state === 'FINISHED') {
      this.renderRaceResultList?.();
    }
  }

  // =========================================================================
  // 15. RACE START & FINISH CEREMONY
  // =========================================================================
  startRace(userTeam = 'red', userRole = 'solo', activeTeamIds = null, options = {}) {
    this.clearFinishTimers();
    this.myTeam = userTeam;
    this.myRole = userRole;
    this.raceMode = (userRole === 'solo') ? 'solo' : 'duo';
    this.hasHumanPartner = Boolean(options.hasHumanPartner);
    this.partyMode = Boolean(options.partyMode);
    this.onPartyFinish = typeof options.onPartyFinish === 'function' ? options.onPartyFinish : null;
    this._partyFinishReported = false;
    this._boatSyncTimer = 0;
    this.isAiAuthority = (typeof options.isAiAuthority === 'boolean') ? options.isAiAuthority : true;
    this.hasRemoteHumans = Boolean(options.hasRemoteHumans);
    this._humanSlotsByTeam = {};
    if (options.slots && typeof options.slots === 'object') {
      Object.values(options.slots).forEach((sl) => {
        if (sl && sl.team) {
          this._humanSlotsByTeam[sl.team] = (this._humanSlotsByTeam[sl.team] || 0) + 1;
        }
      });
    }
    // Synchronize moving obstacle phase (floodgates, pendulums, barrels, spouts) across all clients!
    if (typeof options.raceSeed === 'number') {
      this.animTime = (options.raceSeed % 1000) * 0.01;
    } else {
      this.animTime = 0;
    }

    if (options.mapId) {
      this.setMap(options.mapId);
    }

    const humanTeamSet = new Set(
      Array.isArray(options.humanTeams) && options.humanTeams.length > 0 ? options.humanTeams : [userTeam]
    );
    const participatingIds = activeTeamIds || ['red', 'blue', 'yellow', 'green'];
    const totalTeams = participatingIds.length;

    // Reset course features
    this.slalomGates.forEach((g) => g.triggeredBy.clear());
    this.aerialRings.forEach((a) => {
      a.collectedBy.clear();
      if (a.group) a.group.visible = true;
    });
    this.floodgates.forEach((fg) => fg.passedBy.clear());
    this.destructibles.forEach((db) => {
      db.smashedBy.clear();
      if (db.group) db.group.visible = true;
    });
    this.driftLogs.forEach((log) => { log.lastJumpOverByMe = false; });
    this.icePatches.forEach((p) => { p.notified = false; });
    this.overheadBarriers.forEach((ob) => { ob.dodgedByMe = false; });
    this.lowHurdles.forEach((hr) => { hr.jumpedByMe = false; });
    this.collectibles.forEach((c) => {
      c.collected = false;
      c.group.visible = true;
    });
    // Reset Round 2 moving hazards, collision ramp launch sets, particles & chase camera
    (this.movingBoats || []).forEach((mb) => {
      if (mb._initU === undefined) mb._initU = mb.u;
      mb.u = mb._initU;
    });
    (this.rollingBarrels || []).forEach((rb) => {
      if (rb._initU === undefined) rb._initU = rb.u;
      rb.u = rb._initU;
    });
    (this.rotatingObstacles || []).forEach((sw) => {
      if (sw._initAngle === undefined) sw._initAngle = sw.angle;
      sw.angle = sw._initAngle;
    });
    if (this.collision && Array.isArray(this.collision.ramps)) {
      this.collision.ramps.forEach((rm) => rm._launched?.clear?.());
    }
    if (Array.isArray(this.particles) && this.particles.length > 0) {
      this.particles.forEach((pt) => {
        if (pt?.mesh) {
          if (pt.mesh.parent) pt.mesh.parent.remove(pt.mesh);
          // NOTE: Do NOT dispose shared cached this._splashGeo / this._splashMats!
        }
      });
      this.particles.length = 0;
    }
    this.cameraShake = 0;
    this.chaseCamera?.reset?.();

    // Reset kayaks / snowboards
    this.rafts.forEach((r, idx) => {
      const isParticipating = participatingIds.includes(r.team.id);
      r.group.visible = isParticipating;
      r.isParticipating = isParticipating;
      if (!isParticipating) return;

      const pIdx = participatingIds.indexOf(r.team.id);
      let laneLat = r.team.laneOffset;
      if (totalTeams === 1) laneLat = 0;
      else if (totalTeams === 2) laneLat = pIdx === 0 ? -2.4 : 2.4;

      r.u = this.startU;
      r.lateral = laneLat;
      r.latVel = 0;
      r.speed = 0;
      r.headingOffset = 0;
      r._headingOffset = 0;
      if (r._stunStars) r._stunStars.visible = false;
      r.spinOffset = 0;
      r.spinVel = 0;
      r.airSpinAngle = 0;
      r.airSpinRemaining = 0;
      r.airJumpsUsed = 0;
      r.didSpinTrick = false;
      r.isCrouching = false;
      r.crouchAmt = 0;
      r.aiCrouching = false;
      if (r.spinGroup) {
        r.spinGroup.rotation.set(0, 0, 0);
        r.spinGroup.visible = true;
      }
      r.rollJolt = 0;
      r.hitCooldown = 0;
      r.stunTimer = 0;
      r.wipeoutTimer = 0;
      r.respawnBlinkTimer = 0;
      r.sprayTimer = 0;
      r.airY = 0;
      r.airVelY = 0;
      r.progress = 0;
      r.rank = idx + 1;
      r.finished = false;
      r.finishTime = 0;
      r.paddlePhase = 0;
      r.lastStrokeSide = null;
      r.lastStrokeTime = 0;
      r.lastStrokeBySide = { left: 0, right: 0 };
      r.partnerAiTimer = 0.45;
      r.rhythmCombo = 0;
      r.slalomCombo = 0;
      r.cornerDriftCharge = 0;
      r.turboCharge = this.isSlideMap ? 35 : 0;
      r.turboActiveTimer = 0;
      r.starsCollected = 0;
      r.gatesHit = 0;
      r._netTarget = null;
      r.physics?.reset?.();
      r.isAi = !humanTeamSet.has(r.team.id);

      if (r.team.id === this.myTeam) {
        this.syncMyAvatarOnRaft(r);
      }

      if (r.paddlerRear) {
        r.paddlerRear.group.visible = (this.raceMode === 'duo');
      }

      const { pos, sample } = this.getWorldPos(r.u, r.lateral, 0.08);
      r.group.position.copy(pos);
      r.group.rotation.set(0, Math.atan2(sample.flatTan.x, sample.flatTan.z), 0);
    });

    this.state = 'COUNTDOWN';
    this.countdownTimer = 3.0;
    this.lastCountdownDigit = 4;
    this.raceTimer = 0;
    this._nitroSourceLabel = '';
    this._nitroSourceTimer = 0;
    this.obstacles.forEach((o) => { o._lastNearMissTime = -9; });
    this.rollingSnowballs.forEach((s) => { s._lastNearMissTime = -9; });
    this.clearHudFx();
    this.input = { left: false, right: false, forward: false, turbo: false, crouch: false };
    this.partnerSteer = { left: false, right: false };

    const raftHud = document.getElementById('raft-race-hud');
    if (raftHud) raftHud.style.display = 'block';

    // Show Nitro bar only on Snowboard map (Aurora); hide Turbo bar on Boat Raft Race maps!
    const turboDivider = document.getElementById('raft-turbo-divider');
    const turboWrap = document.getElementById('raft-turbo-wrap');
    if (turboDivider) turboDivider.style.display = this.isSlideMap ? '' : 'none';
    if (turboWrap) turboWrap.style.display = this.isSlideMap ? 'flex' : 'none';

    const leftBtn = document.getElementById('raft-paddle-left-btn');
    const rightBtn = document.getElementById('raft-paddle-right-btn');
    if (leftBtn) {
      const showLeft = (userRole !== 'right');
      leftBtn.style.display = showLeft ? 'flex' : 'none';
      leftBtn.disabled = !showLeft;
      const lbl = leftBtn.querySelector('.paddle-label');
      if (lbl) lbl.textContent = 'TRÁI [A/←]';
    }
    if (rightBtn) {
      const showRight = (userRole !== 'left');
      rightBtn.style.display = showRight ? 'flex' : 'none';
      rightBtn.disabled = !showRight;
      const lbl = rightBtn.querySelector('.paddle-label');
      if (lbl) lbl.textContent = 'PHẢI [D/→]';
    }

    const roleBadge = document.getElementById('raft-role-badge');
    if (roleBadge) {
      roleBadge.style.display = 'none';
    }

    const countdownModal = document.getElementById('raft-countdown-modal');
    if (countdownModal) countdownModal.style.display = 'flex';
    const lobbyModal = document.getElementById('raft-lobby-modal');
    if (lobbyModal) lobbyModal.style.display = 'none';
    const resultModal = document.getElementById('raft-results-modal');
    if (resultModal) resultModal.style.display = 'none';

    this.snapCameraToStart();
  }

  /** Xử lý khi người chơi khác thoát giữa trận: chuyển đồng đội / đối thủ về AI hợp lệ & nhận quyền AI Host nếu cần. */
  handleRemotePlayerLeft(data) {
    if (!data || !this.group?.visible) return;
    if (data.newRaceHostId && this.game?.socket?.id && data.newRaceHostId === this.game.socket.id) {
      this.isAiAuthority = true;
    }
    if (data.team === this.myTeam && (data.role === 'left' || data.role === 'right')) {
      this.hasHumanPartner = false;
      this.partnerSteer = { left: false, right: false };
      // Unlock full solo steering on BOTH snowboard & boat maps so remaining player isn't locked out of one side!
      this.myRole = 'solo';
      this.raceMode = 'solo';
      ['raft-paddle-left-btn', 'raft-paddle-right-btn'].forEach((id) => {
        const btn = document.getElementById(id);
        if (btn) {
          btn.style.display = 'flex';
          btn.disabled = false;
        }
      });
      return;
    }
    if (data.team && this._humanSlotsByTeam && this._humanSlotsByTeam[data.team] > 1) {
      this._humanSlotsByTeam[data.team] -= 1;
      return; // Still has a human teammate driving that boat!
    }
    const leftRaft = this.rafts.find((r) => r.team.id === data.team);
    if (leftRaft) {
      leftRaft.isAi = true;
    }
  }

  clearFinishTimers() {
    if (Array.isArray(this._finishTimers)) {
      this._finishTimers.forEach((tid) => clearTimeout(tid));
    }
    this._finishTimers = [];
  }

  onMyBoatFinished() {
    this.state = 'FINISHED';
    this.clearFinishTimers();
    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam);
    if (myRaft && this.game?.socket?.connected) {
      this.game.socket.emit('raft-boat-sync', {
        team: this.myTeam,
        u: myRaft.u,
        lateral: myRaft.lateral,
        speed: myRaft.speed,
        latVel: myRaft.latVel,
        finished: true,
        finishTime: myRaft.finishTime || this.raceTimer
      });
    }
    window.cozyAudio?.stopMinigameBGM?.();
    const active = this.rafts.filter((r) => r.isParticipating);
    const finishedBeforeMe = active.filter((r) => r.finished && r.team.id !== this.myTeam).length;
    const finishRank = finishedBeforeMe + 1;
    window.cozyAudio?.playVictoryFanfare?.(finishRank);
    const { pos } = this.getWorldPos(this.finishU, 0, 5.5);
    for (let i = 0; i < 6; i++) {
      this._finishTimers.push(setTimeout(() => {
        if (!this.group?.visible || this.state !== 'FINISHED') return;
        this.spawnFirework(pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 16, Math.random() * 6, (Math.random() - 0.5) * 12)));
        window.cozyAudio?.playFireworkPop?.();
      }, i * 260));
    }
    this._finishTimers.push(setTimeout(() => {
      if (!this.group?.visible || this.state !== 'FINISHED') return;
      this.showRaceResults();
    }, 1100));
  }

  showRaceResults() {
    if (this.game && typeof this.game.onRaftRaceFinished === 'function') {
      this.game.onRaftRaceFinished();
    }
    const modal = document.getElementById('raft-results-modal');
    if (!modal) return;
    modal.style.display = 'flex';

    const active = this.rafts.filter((r) => r.isParticipating);
    const sorted = [...active].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });

    const myRank = sorted.findIndex((r) => r.team.id === this.myTeam) + 1;

    const titleEl = document.getElementById('raft-result-title');
    if (titleEl) {
      if (this.partyMode) {
        titleEl.textContent = `🏁 VỀ ĐÍCH HẠNG ${myRank} • ĐANG TỔNG KẾT ĐIỂM...`;
        titleEl.style.color = myRank === 1 ? '#eab308' : '#0284c7';
      } else if (myRank === 1) {
        titleEl.textContent = '🏆 VÔ ĐỊCH VƯỢT THÁC • HẠNG 1! 🏆';
        titleEl.style.color = '#eab308';
      } else {
        titleEl.textContent = `🚣 HOÀN THÀNH CHẶNG ĐUA • HẠNG ${myRank}`;
        titleEl.style.color = '#0284c7';
      }
    }

    const replayBtn = document.getElementById('raft-replay-btn');
    if (replayBtn) {
      replayBtn.style.display = this.partyMode ? 'none' : '';
    }

    if (this.partyMode && !this._partyFinishReported && typeof this.onPartyFinish === 'function') {
      this._partyFinishReported = true;
      this.onPartyFinish({
        myTeam: this.myTeam,
        myRank,
        standings: sorted.map((r) => ({
          teamId: r.team.id,
          name: r.team.name,
          isAi: Boolean(r.isAi),
          finished: Boolean(r.finished),
          finishTime: r.finishTime || 0,
          progress: r.progress || 0,
          stars: r.starsCollected || 0
        }))
      });
    }

    this.renderRaceResultList();
  }

  renderRaceResultList() {
    const listEl = document.getElementById('raft-result-ranking-list');
    if (!listEl) return;
    const active = this.rafts.filter((r) => r.isParticipating);
    const sorted = [...active].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    listEl.innerHTML = sorted.map((r, idx) => {
      const mins = Math.floor(r.finishTime / 60);
      const secs = (r.finishTime % 60).toFixed(1);
      const timeStr = r.finished ? `${mins > 0 ? mins + 'm ' : ''}${secs}s` : `${Math.round(r.progress * 100)}% (Đang đua...)`;
      const isMe = r.team.id === this.myTeam;
      const starsBadge = isMe ? ` • ⭐ ${r.starsCollected}/${this.collectibles.length}` : '';
      return `
        <div class="result-rank-card ${isMe ? 'highlight' : ''}" style="border-left: 6px solid ${r.team.cssColor};">
          <span class="rank-badge rank-${idx + 1}">${idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '🎖️'} #${idx + 1}</span>
          <span class="team-label">${r.team.flagEmoji} ${r.team.name} ${isMe ? '(Bạn)' : ''}${starsBadge}</span>
          <span class="finish-time">${timeStr}</span>
        </div>
      `;
    }).join('');
  }

  clearHudFx() {
    const hudEl = document.getElementById('raft-race-hud');
    if (hudEl) {
      hudEl.classList.remove('turbo-fx', 'wind-left', 'wind-right', 'hit-flash');
    }
  }

  setVisible(visible) {
    const wasVisible = Boolean(this.group.visible);
    this.group.visible = visible;
    this.caveLights.forEach((pl) => { pl.visible = visible; });
    if (this.game && this.game.camera) {
      if (visible) {
        window.cozyAudio?.preloadMinigameBGM?.('raft_race');
        this.game.camera.far = 1100;
        this.game.camera.updateProjectionMatrix();
        this._caveBlend = 0;
        this.applyMapAtmosphereImmediate();
      } else if (wasVisible) {
        // Only reset camera when actually LEAVING raft race — never clobber Parkour/Study/FT lighting!
        this.game.camera.fov = 52;
        this.game.camera.far = 700;
        this.game.camera.updateProjectionMatrix();
      }
    }
    const raftHud = document.getElementById('raft-race-hud');
    if (raftHud) {
      raftHud.style.display = visible ? 'block' : 'none';
      if (!visible) this.clearHudFx();
    }
    if (!visible) {
      this.clearFinishTimers();
      window.cozyAudio?.stopMinigameBGM?.();
      ['raft-lobby-modal', 'raft-tutorial-modal', 'raft-results-modal', 'raft-countdown-modal'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
    }
    // Bước 6: bật/tắt overlay SpeedFX theo phòng
    this.speedFX?.setVisible(visible);
  }
}
