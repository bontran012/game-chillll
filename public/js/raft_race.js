import * as THREE from '/three/build/three.module.js';
import { CozyCharacter } from './character.js?v=6.1';

// =============================================================================
// SUNLIT CANYON KAYAK & WHITEWATER RAPIDS (ĐUA XUỒNG VƯỢT THÁC 3D)
// Completely rebuilt from scratch:
//  - Procedural golden-hour alpine sky dome + drifting sunlit clouds + soaring hawks
//  - Downhill 290m winding canyon river (Y: 12m -> 0m) with 3 whitewater rapids chutes
//  - Custom GLSL stylized rapids water shader (waves, caustics, shoreline & chute foam)
//  - Continuous sculpted canyon terrain & layered sandstone/mossy cliffs (zero gaps!)
//  - Multi-layer animated cliff waterfalls, catenary suspension bridge, pine forests
//  - Crafted curved wooden kayaks/canoes with V-wake ribbons & physically linked paddles
//  - Real Cozy animal/chibi paddlers (synced to player's chosen species/color/accessory!)
//  - Intuitive controls + Rhythm Combo + Hydro Turbo + Slalom Gates + Golden Stars + Ramps
// =============================================================================

export const RAFT_TEAMS = [
  {
    id: 'red',
    name: 'Rồng Lửa',
    colorHex: 0xef4444,
    accentHex: 0xfca5a5,
    cssColor: '#ef4444',
    bgGradient: 'linear-gradient(135deg, #ef4444, #b91c1c)',
    flagEmoji: '🔥',
    aiSpecies: 'cat',
    aiColor: '#ff9f43',
    laneOffset: -4.8
  },
  {
    id: 'blue',
    name: 'Cá Voi Xanh',
    colorHex: 0x0ea5e9,
    accentHex: 0x7dd3fc,
    cssColor: '#0ea5e9',
    bgGradient: 'linear-gradient(135deg, #0ea5e9, #0369a1)',
    flagEmoji: '🌊',
    aiSpecies: 'penguin',
    aiColor: '#a0c4ff',
    laneOffset: -1.6
  },
  {
    id: 'yellow',
    name: 'Rái Cá Vàng',
    colorHex: 0xf59e0b,
    accentHex: 0xfde68a,
    cssColor: '#f59e0b',
    bgGradient: 'linear-gradient(135deg, #f59e0b, #b45309)',
    flagEmoji: '⚡',
    aiSpecies: 'dog',
    aiColor: '#ffd3b6',
    laneOffset: 1.6
  },
  {
    id: 'green',
    name: 'Ếch Xanh',
    colorHex: 0x10b981,
    accentHex: 0x6ee7b7,
    cssColor: '#10b981',
    bgGradient: 'linear-gradient(135deg, #10b981, #047857)',
    flagEmoji: '🍃',
    aiSpecies: 'frog',
    aiColor: '#a8e6cf',
    laneOffset: 4.8
  }
];

export class RaftRaceGame {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.world = game.world;

    this.group = new THREE.Group();
    this.group.name = 'canyon_kayak_rapids';
    this.group.visible = false;
    this.scene.add(this.group);

    // River geometry parameters (Expanded 420m Multi-Biome Canyon!)
    this.riverWidth = 18.0;
    this.startU = 0.042;
    this.finishU = 0.945;

    // Epic 420m winding downhill canyon river spline (Y: 18m -> 0m across 4 scenic chutes)
    this.splinePoints = [
      new THREE.Vector3(0, 18.0, 24),       // Calm alpine staging lagoon
      new THREE.Vector3(0, 18.0, 4),        // Start Gate
      new THREE.Vector3(-2, 17.6, -24),     // Biome 1: Sunlit Pine Gorge
      new THREE.Vector3(-14, 16.0, -54),    // Chute 1 entry
      new THREE.Vector3(-24, 13.5, -86),    // Biome 2: Sakura Blossom Rapids
      new THREE.Vector3(-18, 12.8, -118),   // Sakura bend sweeping right
      new THREE.Vector3(-2, 12.2, -150),    // Giant Natural Stone Arch #1
      new THREE.Vector3(16, 10.2, -182),    // Chute 2 rapids drop
      new THREE.Vector3(26, 7.6, -214),     // Grand Suspension Bridge Gorge
      new THREE.Vector3(18, 7.2, -246),     // Riverside Watermill Cabin
      new THREE.Vector3(2, 6.4, -278),      // S-bend boulder slalom
      new THREE.Vector3(-14, 4.4, -310),    // Giant Natural Stone Arch #2 & Chute 3
      new THREE.Vector3(-10, 2.2, -342),    // Twin Waterfalls Emerald Gorge
      new THREE.Vector3(0, 0.8, -372),      // Final Chute 4 sprint
      new THREE.Vector3(0, 0.1, -402),      // Finish Gate & Lantern Harbor
      new THREE.Vector3(0, 0.0, -432)       // Victory Lagoon
    ];
    this.riverCurve = new THREE.CatmullRomCurve3(this.splinePoints, false, 'catmullrom', 0.45);
    this.riverLength = this.riverCurve.getLength();

    // Pre-sampled dense spline lookup for ultra-fast physics & smooth elevation
    this.riverSamples = [];
    this.initRiverSamples(440);

    // Game state
    this.state = 'LOBBY'; // LOBBY, COUNTDOWN, RACING, FINISHED
    this.animTime = 0;
    this.raceTimer = 0;
    this.countdownTimer = 3.0;
    this.lastCountdownDigit = 4;
    this.myTeam = 'red';
    this.myRole = 'solo';
    this.raceMode = 'solo';
    this.freeCam = false;

    // Continuous input state (for smooth steering + rhythm tapping)
    this.input = {
      left: false,
      right: false,
      forward: false,
      turbo: false
    };

    // Camera FX
    this.cameraShake = 0;
    this.currentFov = 50;

    // Entities & FX collections
    this.rafts = [];
    this.obstacles = [];
    this.whirlpools = [];
    this.slalomGates = [];
    this.collectibles = [];
    this.jumpRamps = [];
    this.waterfalls = [];
    this.clouds = [];
    this.hawks = [];
    this.particles = [];
    this.fireworks = [];

    // Custom shader uniforms
    this.waterUniforms = null;
    this.waterfallUniforms = null;
    this.skyDome = null;

    // Build entire expanded multi-biome canyon river world
    this.buildSkyAndSun();
    this.buildRiverAndCanyonTerrain();
    this.buildWaterfalls();
    this.buildSuspensionBridge();
    this.buildCanyonLandmarks();
    this.buildForestAndRiversideProps();
    this.buildCloudsAndHawks();
    this.buildCourseFeatures();
    this.buildStartAndFinishGates();
    this.initRafts();
  }

  // =========================================================================
  // 0. SPLINE SAMPLING & COORDINATE TRANSFORMS
  // =========================================================================
  initRiverSamples(count) {
    this.riverSamples = [];
    for (let i = 0; i <= count; i++) {
      const u = i / count;
      const point = this.riverCurve.getPointAt(u);
      const tangent = this.riverCurve.getTangentAt(u).normalize();
      // Horizontal right vector: cross(tangent, up) -> points to RIGHT bank when looking downstream
      const flatTan = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
      const right = new THREE.Vector3(-flatTan.z, 0, flatTan.x).normalize();
      // Slope steepness (positive when flowing downhill)
      const slope = Math.max(0, -tangent.y);
      this.riverSamples.push({ u, point, tangent, flatTan, right, slope });
    }
  }

  sampleRiverAtU(u) {
    const clamped = Math.max(0, Math.min(1, u));
    const idxFloat = clamped * (this.riverSamples.length - 1);
    const i0 = Math.floor(idxFloat);
    const i1 = Math.min(this.riverSamples.length - 1, i0 + 1);
    const frac = idxFloat - i0;
    const s0 = this.riverSamples[i0];
    const s1 = this.riverSamples[i1];

    const point = new THREE.Vector3().lerpVectors(s0.point, s1.point, frac);
    const tangent = new THREE.Vector3().lerpVectors(s0.tangent, s1.tangent, frac).normalize();
    const flatTan = new THREE.Vector3().lerpVectors(s0.flatTan, s1.flatTan, frac).normalize();
    const right = new THREE.Vector3().lerpVectors(s0.right, s1.right, frac).normalize();
    const slope = THREE.MathUtils.lerp(s0.slope, s1.slope, frac);
    return { u: clamped, point, tangent, flatTan, right, slope };
  }

  getWorldPos(u, lateralOffset = 0, heightOffset = 0) {
    const s = this.sampleRiverAtU(u);
    const pos = s.point.clone().addScaledVector(s.right, lateralOffset);
    pos.y += heightOffset;
    return { pos, sample: s };
  }

  // Deterministic pseudo-noise for natural terrain sculpting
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

  // =========================================================================
  // 1. PROCEDURAL GOLDEN-HOUR ALPINE SKY DOME
  // =========================================================================
  buildSkyAndSun() {
    const skyGeo = new THREE.SphereGeometry(420, 32, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x1a73d9) },
        uMidColor: { value: new THREE.Color(0x63c5fb) },
        uHorizonColor: { value: new THREE.Color(0xdcf3ff) },
        uSunDir: { value: new THREE.Vector3(0.45, 0.42, -0.78).normalize() }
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
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.22, 0.85, h));
          // Sun disc + warm atmospheric halo
          float sunDot = max(dot(dir, uSunDir), 0.0);
          col += vec3(1.0, 0.92, 0.68) * pow(sunDot, 12.0) * 0.42;
          col += vec3(1.0, 0.98, 0.90) * smoothstep(0.9965, 0.9992, sunDot) * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.position.set(0, 0, -130);
    this.group.add(this.skyDome);
  }

  // =========================================================================
  // 2. STYLIZED GLSL RAPIDS WATER + CONTINUOUS SCULPTED CANYON TERRAIN
  // =========================================================================
  buildRiverAndCanyonTerrain() {
    const lengthSegs = 220;
    const widthSegs = 14;
    const halfW = this.riverWidth * 0.5;

    // --- A. River Water Surface Mesh (High-res spline ribbon with slope attribute) ---
    const waterPos = [];
    const waterUvs = [];
    const waterSlope = [];
    const waterIdx = [];

    for (let i = 0; i <= lengthSegs; i++) {
      const u = i / lengthSegs;
      const s = this.sampleRiverAtU(u);
      for (let j = 0; j <= widthSegs; j++) {
        const v = j / widthSegs; // 0 = left bank, 1 = right bank
        const lat = (v - 0.5) * (this.riverWidth + 1.4); // slight tuck under shore
        const p = s.point.clone().addScaledVector(s.right, lat);
        waterPos.push(p.x, p.y, p.z);
        waterUvs.push(v, u * 34.0);
        waterSlope.push(s.slope);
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
    waterGeo.setIndex(waterIdx);
    waterGeo.computeVertexNormals();

    this.waterUniforms = {
      uTime: { value: 0.0 },
      uDeepColor: { value: new THREE.Color(0x0284c7) },
      uMidColor: { value: new THREE.Color(0x06b6d4) },
      uShallowColor: { value: new THREE.Color(0x2dd4bf) },
      uFoamColor: { value: new THREE.Color(0xffffff) }
    };

    const waterMat = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime;
        attribute float aSlope;
        varying vec2 vUv;
        varying float vSlope;
        varying float vWave;
        varying vec3 vWorldPos;

        void main() {
          vUv = uv;
          vSlope = aSlope;
          vec3 pos = position;
          float chop = 0.06 + aSlope * 1.4;
          float w1 = sin(uv.y * 4.2 - uTime * 5.8 + uv.x * 5.0);
          float w2 = cos(uv.y * 7.5 - uTime * 8.2 - uv.x * 8.0);
          float elev = (w1 * 0.6 + w2 * 0.4) * chop;
          pos.y += elev;
          vWave = elev;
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
        varying vec2 vUv;
        varying float vSlope;
        varying float vWave;
        varying vec3 vWorldPos;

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
          // Scroll UVs strictly downstream
          vec2 flow1 = vec2(vUv.x * 5.5, vUv.y * 1.4 - uTime * 2.4);
          vec2 flow2 = vec2(vUv.x * 9.5 + 1.7, vUv.y * 2.3 - uTime * 3.7);
          float n1 = noise(flow1);
          float n2 = noise(flow2);
          float caustic = smoothstep(0.56, 0.85, n1 * 0.6 + n2 * 0.4);

          // Center-to-bank depth gradient
          float bankDist = min(vUv.x, 1.0 - vUv.x) * 2.0; // 0 at edge, 1 at center
          vec3 waterCol = mix(uShallowColor, uMidColor, smoothstep(0.06, 0.42, bankDist));
          waterCol = mix(waterCol, uDeepColor, smoothstep(0.35, 0.92, bankDist));

          // Bright sunlit caustics & sparkling specular highlights
          waterCol += vec3(0.20, 0.34, 0.38) * caustic * 0.72;

          // Shoreline frothy foam
          float edgeFoamMask = 1.0 - smoothstep(0.02, 0.14 + n1 * 0.08, bankDist);

          // Rapid whitewater streaks on steep chutes & wave peaks
          float rapidIntensity = smoothstep(0.025, 0.11, vSlope);
          float streakNoise = noise(vec2(vUv.x * 14.0, vUv.y * 0.9 - uTime * 4.8));
          float chuteFoam = smoothstep(0.42, 0.68, streakNoise + rapidIntensity * 0.48 + vWave * 2.5) * (0.28 + rapidIntensity * 0.72);
          float centerStreak = smoothstep(0.76, 0.90, n2 + vWave * 1.8) * 0.32;

          float foam = clamp(edgeFoamMask * 0.92 + chuteFoam + centerStreak, 0.0, 1.0);
          vec3 finalCol = mix(waterCol, uFoamColor, foam);

          // Subtle atmospheric distance fog blending
          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-pow(dist * 0.0032, 2.0));
          finalCol = mix(finalCol, vec3(0.78, 0.90, 0.98), clamp(fogFactor, 0.0, 0.75));

          gl_FragColor = vec4(finalCol, 0.93);
        }
      `
    });

    const riverMesh = new THREE.Mesh(waterGeo, waterMat);
    riverMesh.receiveShadow = true;
    this.group.add(riverMesh);

    // --- B. Continuous Sculpted Riverbed + Canyon Cliffs Terrain (Left & Right) ---
    // Profile offsets from river center -> seamless riverbed, pebble beach, grassy bench, terraced cliff, mountain rim!
    const profile = [
      { dist: 0.0,   yOff: -1.45, type: 'bed' },
      { dist: halfW - 1.2, yOff: -1.05, type: 'bed' },
      { dist: halfW + 0.2, yOff: 0.08,  type: 'pebble' },
      { dist: halfW + 2.8, yOff: 0.95,  type: 'grass' },
      { dist: halfW + 5.8, yOff: 2.10,  type: 'grass' },
      { dist: halfW + 9.2, yOff: 6.80,  type: 'cliff_low' },
      { dist: halfW + 12.2, yOff: 7.40, type: 'ledge' },
      { dist: halfW + 16.5, yOff: 15.5, type: 'cliff_high' },
      { dist: halfW + 24.0, yOff: 18.2, type: 'meadow' },
      { dist: halfW + 46.0, yOff: 28.0, type: 'peak' }
    ];

    const terrainLengthSegs = 130;
    const cols = profile.length;

    [-1, 1].forEach((side) => {
      const tPos = [];
      const tColors = [];
      const tIdx = [];

      const cBed = new THREE.Color(0x164e63);
      const cPebble = new THREE.Color(0xd6bfa2);
      const cGrass = new THREE.Color(0x52a447);
      const cMoss = new THREE.Color(0x3f8f38);
      const cCliffWarm = new THREE.Color(0xc87d4b);
      const cCliffDark = new THREE.Color(0x9a5632);
      const cLedge = new THREE.Color(0x65a30d);
      const cPeak = new THREE.Color(0x64748b);

      for (let i = 0; i <= terrainLengthSegs; i++) {
        const u = i / terrainLengthSegs;
        const s = this.sampleRiverAtU(u);
        // Open up terrain slightly at start & finish lagoons
        const lagoonOpen = (u < 0.07 || u > 0.90) ? 1.35 : 1.0;

        for (let j = 0; j < cols; j++) {
          const prof = profile[j];
          const d = prof.dist * (j >= 3 ? lagoonOpen : 1.0);
          const base = s.point.clone().addScaledVector(s.right, side * d);

          // Natural canyon height undulation
          const n = this.fbm(base.x * 0.055 + side * 4.2, base.z * 0.055);
          const nDetail = this.smoothNoise(base.x * 0.18, base.z * 0.18);

          let y = s.point.y + prof.yOff;
          if (prof.type === 'grass') {
            y += (n - 0.5) * 1.1;
          } else if (prof.type === 'cliff_low') {
            y += (n - 0.35) * 4.2 + (nDetail - 0.5) * 1.4;
          } else if (prof.type === 'ledge') {
            y += (n - 0.35) * 4.8;
          } else if (prof.type === 'cliff_high') {
            y += (n - 0.3) * 10.0 + Math.sin(u * 24.0 + side * 1.7) * 2.5;
          } else if (prof.type === 'meadow') {
            y += (n - 0.25) * 12.0;
          } else if (prof.type === 'peak') {
            y += (n - 0.2) * 22.0 + Math.cos(u * 14.0 + side) * 6.0;
          }

          // Slightly perturb lateral rock cliff faces for organic crags
          if (j >= 5) {
            base.addScaledVector(s.right, side * (nDetail - 0.5) * 2.6);
          }

          tPos.push(base.x, y, base.z);

          // Rich vertex coloring per geological stratum
          const col = new THREE.Color();
          if (prof.type === 'bed') col.copy(cBed);
          else if (prof.type === 'pebble') col.copy(cPebble).lerp(cGrass, 0.15);
          else if (prof.type === 'grass') col.copy(cGrass).lerp(cMoss, nDetail);
          else if (prof.type === 'cliff_low') col.copy(cCliffDark).lerp(cCliffWarm, n);
          else if (prof.type === 'ledge') col.copy(cLedge).lerp(cCliffWarm, 0.35);
          else if (prof.type === 'cliff_high') col.copy(cCliffWarm).lerp(cCliffDark, nDetail * 0.7);
          else if (prof.type === 'meadow') col.copy(cMoss).lerp(cGrass, n);
          else col.copy(cPeak).lerp(cMoss, 0.45);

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
      mesh.castShadow = true;
      this.group.add(mesh);
    });

    // Distant serene mountain ring behind the 420m finish harbor
    const mountainMat = new THREE.MeshStandardMaterial({
      color: 0x6488a8,
      roughness: 0.95,
      flatShading: true
    });
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.7,
      flatShading: true
    });
    const peaks = [
      { x: -95, z: -480, r: 68, h: 92 },
      { x: -10, z: -515, r: 85, h: 118 },
      { x: 82,  z: -485, r: 70, h: 98 },
      { x: -125, z: -340, r: 62, h: 78 },
      { x: 128, z: -320, r: 64, h: 82 },
      { x: -110, z: -180, r: 54, h: 68 }
    ];
    peaks.forEach((pk) => {
      const g = new THREE.Group();
      g.position.set(pk.x, -4, pk.z);
      const body = new THREE.Mesh(new THREE.ConeGeometry(pk.r, pk.h, 7), mountainMat);
      body.position.y = pk.h * 0.5;
      g.add(body);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(pk.r * 0.34, pk.h * 0.32, 7), snowMat);
      cap.position.y = pk.h * 0.85;
      g.add(cap);
      this.group.add(g);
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
          // Gentle natural outward curve at bottom of waterfall
          p.z += pow(1.0 - uv.y, 1.8) * 1.4;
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
          float n1 = noise(vec2(vUv.x * 7.0, vUv.y * 4.5 + uTime * 3.8));
          float n2 = noise(vec2(vUv.x * 14.0, vUv.y * 8.0 + uTime * 5.6));
          float edgeFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
          float foam = smoothstep(0.45, 0.78, n1 * 0.65 + n2 * 0.35);
          float bottomMist = smoothstep(0.28, 0.0, vUv.y);
          vec3 col = mix(vec3(0.22, 0.76, 0.96), vec3(0.96, 0.99, 1.0), clamp(foam + bottomMist * 0.85, 0.0, 1.0));
          float alpha = edgeFade * (0.72 + foam * 0.25);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const fallSpecs = [
      { u: 0.22, side: -1, width: 5.0, height: 15.5 },
      { u: 0.48, side: 1,  width: 5.4, height: 16.5 },
      { u: 0.78, side: -1, width: 5.8, height: 17.0 },
      { u: 0.80, side: 1,  width: 5.6, height: 16.5 }
    ];

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, flatShading: true });
    const mistMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });

    fallSpecs.forEach((cfg) => {
      const { pos, sample } = this.getWorldPos(cfg.u, cfg.side * (this.riverWidth * 0.5 + 3.2), 0);
      const fg = new THREE.Group();
      fg.position.copy(pos);
      // Face inward toward river center
      const inward = sample.right.clone().multiplyScalar(-cfg.side);
      fg.rotation.y = Math.atan2(inward.x, inward.z);

      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(cfg.width, cfg.height, 8, 16), fallMat);
      sheet.position.set(0, cfg.height * 0.48, 0);
      fg.add(sheet);

      // Wet dark framing cliff rocks at top lip & base
      [-cfg.width * 0.52, cfg.width * 0.52].forEach((rx) => {
        const b = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 1), rockMat);
        b.scale.set(1.1, 1.8, 1.0);
        b.position.set(rx, 0.8, 0.9);
        fg.add(b);
      });

      // Churning animated mist puffs at plunge base
      const puffs = [];
      for (let p = 0; p < 6; p++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 + Math.random() * 0.5, 1), mistMat.clone());
        puff.position.set((p - 2.5) * 0.85, 0.35 + Math.random() * 0.6, 1.7 + Math.random() * 0.8);
        fg.add(puff);
        puffs.push({ mesh: puff, phase: p * 1.1 });
      }

      this.group.add(fg);
      this.waterfalls.push({ group: fg, puffs });
    });
  }

  // =========================================================================
  // 4. GRAND CATENARY SUSPENSION FOOTBRIDGE
  // =========================================================================
  buildSuspensionBridge() {
    const { pos, sample } = this.getWorldPos(0.45, 0, 8.2);
    const bridge = new THREE.Group();
    bridge.position.copy(pos);
    bridge.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x854d27, roughness: 0.85 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.9 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92, flatShading: true });

    const span = 30.0;
    const numPlanks = 26;
    const cablePtsL = [];
    const cablePtsR = [];

    for (let i = 0; i <= numPlanks; i++) {
      const t = i / numPlanks;
      const x = (t - 0.5) * span;
      const sag = Math.sin(t * Math.PI) * 1.5;
      const y = -sag;

      // Individual wooden planks
      if (i < numPlanks) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 2.7), woodMat);
        plank.position.set(x + span / numPlanks * 0.5, y, 0);
        plank.castShadow = true;
        bridge.add(plank);
      }

      // Main catenary cables
      const cableY = y + 1.85 + Math.pow(Math.abs(t - 0.5) * 2, 2.0) * 1.4;
      cablePtsL.push(new THREE.Vector3(x, cableY, -1.35));
      cablePtsR.push(new THREE.Vector3(x, cableY, 1.35));

      // Vertical hanger ropes every 2 planks
      if (i % 2 === 0 && i > 0 && i < numPlanks) {
        [-1.35, 1.35].forEach((rz) => {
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

    // Anchor towers on both cliffs
    [-span * 0.5, span * 0.5].forEach((tx) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.5, 4.2), stoneMat);
      base.position.set(tx, -2.0, 0);
      bridge.add(base);
      [-1.35, 1.35].forEach((pz) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 4.2, 8), darkWoodMat);
        post.position.set(tx, 1.9, pz);
        bridge.add(post);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.35, 3.2), darkWoodMat);
      beam.position.set(tx, 3.7, 0);
      bridge.add(beam);
    });

    // Festive colorful pennants under the bridge
    const colors = [0xef4444, 0xf59e0b, 0x10b981, 0x38bdf8, 0xf472b6];
    for (let i = 1; i < 15; i++) {
      const t = i / 15;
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

    this.group.add(bridge);
  }

  // =========================================================================
  // 4.5 EXPANDED CANYON LANDMARKS: GIANT STONE ARCHES, WATERMILL & LANTERN HARBOR
  // =========================================================================
  buildCanyonLandmarks() {
    const archRockMat = new THREE.MeshStandardMaterial({ color: 0xb06b42, roughness: 0.9, flatShading: true });
    const archMossMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.88, flatShading: true });

    // 1. Two Giant Natural Sculpted Stone Rock Arches Spanning Over the Canyon!
    [0.36, 0.72].forEach((archU) => {
      const { pos, sample } = this.getWorldPos(archU, 0, 0);
      const ag = new THREE.Group();
      ag.position.copy(pos);
      ag.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

      const spanR = this.riverWidth * 0.65;
      const archMesh = new THREE.Mesh(new THREE.TorusGeometry(spanR, 2.35, 7, 18, Math.PI), archRockMat);
      archMesh.position.y = 1.5;
      archMesh.castShadow = true;
      ag.add(archMesh);

      const mossTop = new THREE.Mesh(new THREE.TorusGeometry(spanR + 1.65, 0.95, 6, 14, Math.PI * 0.55), archMossMat);
      mossTop.position.y = 1.8;
      mossTop.rotation.z = Math.PI * 0.225;
      ag.add(mossTop);

      this.group.add(ag);
    });

    // 2. Charming Riverside Wooden Watermill Cabin with Spinning Wheel (u = 0.58)
    const { pos: millPos, sample: millSample } = this.getWorldPos(0.58, -(this.riverWidth * 0.5 + 3.2), 1.0);
    const mill = new THREE.Group();
    mill.position.copy(millPos);
    mill.rotation.y = Math.atan2(millSample.flatTan.x, millSample.flatTan.z);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78 });

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 5.2), wallMat);
    cabin.position.y = 1.8;
    cabin.castShadow = true;
    mill.add(cabin);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.5, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 4.8;
    mill.add(roof);

    // Animated waterwheel dipping toward river!
    const wheel = new THREE.Group();
    wheel.position.set(2.55, 0.85, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.14, 6, 16), woodMat);
    rim.rotation.y = Math.PI / 2;
    wheel.add(rim);
    for (let s = 0; s < 8; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 0.35), woodMat);
      spoke.rotation.x = (s * Math.PI) / 4;
      wheel.add(spoke);
    }
    mill.add(wheel);
    this.watermillWheel = wheel;
    this.group.add(mill);

    // 3. Festive Lantern Finish Harbor Docks flanking the Finish Line!
    const { pos: finPos, sample: finSample } = this.getWorldPos(this.finishU + 0.012, 0, 0);
    const harbor = new THREE.Group();
    harbor.position.copy(finPos);
    harbor.rotation.y = Math.atan2(finSample.flatTan.x, finSample.flatTan.z);

    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const dockWood = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
    [-1, 1].forEach((side) => {
      const dockX = side * (this.riverWidth * 0.5 + 1.8);
      const dock = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 14.0), dockWood);
      dock.position.set(dockX, 0.55, 0);
      harbor.add(dock);

      for (let z = -5.5; z <= 5.5; z += 3.6) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 2.8, 6), woodMat);
        post.position.set(dockX - side * 1.1, 1.9, z);
        harbor.add(post);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), lanternMat);
        lamp.position.set(dockX - side * 1.1, 3.35, z);
        harbor.add(lamp);
      }
    });
    this.group.add(harbor);
  }

  // =========================================================================
  // 5. LUSH ALPINE FOREST, RIVERSIDE BOULDERS & WILDFLOWERS
  // =========================================================================
  buildForestAndRiversideProps() {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92 });
    const pineMats = [
      new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x1e5631, roughness: 0.85, flatShading: true })
    ];
    const blossomMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.75, flatShading: true });
    const boulderMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92, flatShading: true });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.9, flatShading: true });
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.85 });

    const createPine = (x, y, z, scale = 1.0, isBlossom = false) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(scale);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 2.2, 6), trunkMat);
      trunk.position.y = 1.1;
      trunk.castShadow = true;
      g.add(trunk);

      if (isBlossom) {
        for (let k = 0; k < 4; k++) {
          const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15 - k * 0.12, 1), blossomMat);
          puff.position.set(Math.cos(k * 1.9) * 0.65, 2.4 + (k % 2) * 0.55, Math.sin(k * 1.9) * 0.65);
          puff.castShadow = true;
          g.add(puff);
        }
      } else {
        const mat = pineMats[Math.floor(Math.abs(x * 7 + z * 3)) % pineMats.length];
        for (let c = 0; c < 4; c++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(1.55 - c * 0.30, 1.55, 7), mat);
          cone.position.y = 1.9 + c * 0.95;
          cone.rotation.y = c * 0.5;
          cone.castShadow = true;
          g.add(cone);
        }
      }
      this.group.add(g);
    };

    // Place dense riverside & cliff-ledge trees (Biome 2 u=0.18..0.38 is lush Sakura Blossom Gorge!)
    for (let i = 3; i < 126; i += 2) {
      const u = i / 130;
      const inSakuraBiome = (u >= 0.17 && u <= 0.37);
      [-1, 1].forEach((side) => {
        if ((i + (side > 0 ? 1 : 0)) % 3 !== 0) {
          const bankDist = this.riverWidth * 0.5 + 3.4 + this.hashNoise(i, side) * 2.6;
          const { pos } = this.getWorldPos(u, side * bankDist, 1.15);
          const isBlossom = inSakuraBiome || ((i * 3 + (side > 0 ? 1 : 0)) % 11 === 0);
          createPine(pos.x, pos.y, pos.z, 0.9 + this.hashNoise(i + 2, side) * 0.65, isBlossom);
        }

        // Upper cliff ridge pines
        if (i % 4 === 0) {
          const ridgeDist = this.riverWidth * 0.5 + 12.0 + this.hashNoise(i + 5, side) * 3.5;
          const { pos } = this.getWorldPos(u, side * ridgeDist, 7.6);
          createPine(pos.x, pos.y, pos.z, 1.2 + this.hashNoise(i + 9, side) * 0.7, false);
        }

        // Smooth mossy shoreline boulders & reed tufts
        if (i % 3 === 0) {
          const shoreDist = this.riverWidth * 0.5 + 0.6 + this.hashNoise(i + 11, side) * 1.4;
          const { pos } = this.getWorldPos(u, side * shoreDist, -0.05);
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65 + this.hashNoise(i, side + 2) * 0.55, 1), boulderMat);
          rock.scale.set(1.3, 0.72, 1.1);
          rock.position.copy(pos);
          rock.rotation.y = i * 1.3;
          this.group.add(rock);

          const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 1), mossMat);
          cap.scale.set(1.2, 0.35, 1.0);
          cap.position.set(pos.x, pos.y + 0.36, pos.z);
          this.group.add(cap);
        }

        if (i % 4 === 2) {
          const reedDist = this.riverWidth * 0.5 + 0.55;
          const { pos } = this.getWorldPos(u, side * reedDist, 0.02);
          for (let r = 0; r < 5; r++) {
            const blade = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.95 + (r % 3) * 0.25, 4), reedMat);
            blade.position.set(pos.x + (r - 2) * 0.16, pos.y + 0.45, pos.z + Math.sin(r) * 0.15);
            blade.rotation.z = (r - 2) * 0.12;
            this.group.add(blade);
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

    for (let i = 0; i < 16; i++) {
      const u = i / 16;
      const { pos } = this.getWorldPos(u, (Math.random() - 0.5) * 90, 38 + Math.random() * 18);
      const cloud = new THREE.Group();
      cloud.position.copy(pos);
      const puffs = 4 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const r = 3.5 + (p === 1 ? 2.2 : Math.random() * 1.8);
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat);
        m.scale.set(1.3, 0.68, 1.0);
        m.position.set((p - puffs * 0.5) * 3.1, (p % 2) * 0.8, (Math.random() - 0.5) * 1.8);
        cloud.add(m);
      }
      cloud.userData = { speed: 0.8 + Math.random() * 0.8 };
      this.group.add(cloud);
      this.clouds.push(cloud);
    }

    // Articulated soaring hawks
    const hawkBodyMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
    const hawkWingMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.8, side: THREE.DoubleSide });
    for (let h = 0; h < 4; h++) {
      const { pos } = this.getWorldPos(0.18 + h * 0.21, 0, 26 + h * 2.5);
      const hawk = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 5), hawkBodyMat);
      body.rotation.x = Math.PI / 2;
      hawk.add(body);

      const wingGeo = new THREE.BoxGeometry(1.4, 0.05, 0.42);
      const leftPivot = new THREE.Group();
      const lw = new THREE.Mesh(wingGeo, hawkWingMat);
      lw.position.x = -0.7;
      leftPivot.add(lw);
      hawk.add(leftPivot);

      const rightPivot = new THREE.Group();
      const rw = new THREE.Mesh(wingGeo, hawkWingMat);
      rw.position.x = 0.7;
      rightPivot.add(rw);
      hawk.add(rightPivot);

      hawk.userData = {
        center: pos.clone(),
        radius: 16 + h * 3.5,
        angle: h * 1.7,
        speed: 0.45 + h * 0.06,
        leftPivot,
        rightPivot
      };
      this.group.add(hawk);
      this.hawks.push(hawk);
    }
  }

  // =========================================================================
  // 7. COURSE FEATURES: SLALOM GATES, BOULDERS, WHIRLPOOLS, STARS & RAMPS
  // =========================================================================
  buildCourseFeatures() {
    this.obstacles = [];
    this.whirlpools = [];
    this.slalomGates = [];
    this.collectibles = [];
    this.jumpRamps = [];

    // --- A. 9 Slalom Boost Gates (Passing between twin poles gives Speed + Turbo!) ---
    const gateConfigs = [
      { u: 0.10, lat: 0.0 },
      { u: 0.21, lat: -2.4 },
      { u: 0.31, lat: 2.2 },
      { u: 0.42, lat: -1.8 },
      { u: 0.53, lat: 2.4 },
      { u: 0.63, lat: -2.0 },
      { u: 0.73, lat: 1.6 },
      { u: 0.83, lat: -1.6 },
      { u: 0.90, lat: 0.0 }
    ];
    const poleGreen = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4 });
    const poleWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const chevronMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, side: THREE.DoubleSide });

    gateConfigs.forEach((cfg, idx) => {
      const { pos, sample } = this.getWorldPos(cfg.u, cfg.lat, 0);
      const g = new THREE.Group();
      g.position.copy(pos);
      g.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

      const halfGate = 2.4;
      [-halfGate, halfGate].forEach((gx) => {
        // Striped slalom gate pole hanging from overhead wire/buoy
        const buoy = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.4, 10), poleGreen);
        buoy.position.set(gx, 0.12, 0);
        g.add(buoy);

        for (let s = 0; s < 5; s++) {
          const seg = new THREE.Mesh(
            new THREE.CylinderGeometry(0.10, 0.10, 0.58, 8),
            s % 2 === 0 ? poleGreen : poleWhite
          );
          seg.position.set(gx, 0.55 + s * 0.58, 0);
          g.add(seg);
        }
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
        tip.position.set(gx, 3.55, 0);
        g.add(tip);
      });

      // Glowing arch ribbon connecting the two poles
      const archBanner = new THREE.Mesh(
        new THREE.BoxGeometry(halfGate * 2, 0.28, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      archBanner.position.set(0, 3.25, 0);
      g.add(archBanner);

      // Subtle glowing current chevrons on water surface
      const chevGroup = new THREE.Group();
      for (let c = 0; c < 3; c++) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.38, 3), chevronMat.clone());
        ring.rotation.x = -Math.PI / 2;
        ring.rotation.z = -Math.PI / 2;
        ring.position.set(0, 0.08, -1.6 + c * 1.6);
        chevGroup.add(ring);
      }
      g.add(chevGroup);

      this.group.add(g);
      this.slalomGates.push({
        id: idx,
        u: cfg.u,
        lat: cfg.lat,
        halfWidth: halfGate + 0.5,
        pos: pos.clone(),
        group: g,
        chevGroup,
        triggeredBy: new Set()
      });
    });

    // --- B. Mossy River Boulders (Clear silhouettes + upstream whitewater foam) ---
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, flatShading: true });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.9, flatShading: true });
    const foamRingMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.72, side: THREE.DoubleSide });

    const boulderSpecs = [
      { u: 0.14, lat: -3.4, r: 1.25 },
      { u: 0.17, lat: 3.5,  r: 1.35 },
      { u: 0.26, lat: 2.6,  r: 1.40 },
      { u: 0.34, lat: -3.5, r: 1.30 },
      { u: 0.45, lat: 2.8,  r: 1.45 },
      { u: 0.49, lat: -2.6, r: 1.35 },
      { u: 0.56, lat: -3.2, r: 1.40 },
      { u: 0.61, lat: 3.1,  r: 1.35 },
      { u: 0.67, lat: 1.8,  r: 1.45 },
      { u: 0.71, lat: -3.4, r: 1.35 },
      { u: 0.77, lat: 3.2,  r: 1.30 },
      { u: 0.81, lat: -2.2, r: 1.35 },
      { u: 0.86, lat: 3.4,  r: 1.25 },
      { u: 0.88, lat: -3.2, r: 1.25 }
    ];

    boulderSpecs.forEach((cfg) => {
      const { pos } = this.getWorldPos(cfg.u, cfg.lat, 0);
      const rg = new THREE.Group();
      rg.position.copy(pos);

      const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.r, 1), rockMat);
      mainRock.scale.set(1.15, 0.85, 1.05);
      mainRock.position.y = cfg.r * 0.28;
      mainRock.rotation.set(0.3, cfg.u * 12, 0.2);
      mainRock.castShadow = true;
      rg.add(mainRock);

      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.r * 0.72, 1), mossMat);
      moss.scale.set(1.1, 0.35, 1.0);
      moss.position.y = cfg.r * 0.85;
      rg.add(moss);

      const foam = new THREE.Mesh(new THREE.RingGeometry(cfg.r * 0.95, cfg.r * 1.48, 16), foamRingMat.clone());
      foam.rotation.x = -Math.PI / 2;
      foam.position.y = 0.06;
      rg.add(foam);

      this.group.add(rg);
      this.obstacles.push({
        u: cfg.u,
        lat: cfg.lat,
        radius: cfg.r * 1.08,
        pos: pos.clone(),
        mesh: rg,
        foam
      });
    });

    // --- C. 4 Swirling 3D Whirlpools ---
    const whirlSpecs = [
      { u: 0.24, lat: 3.8, radius: 2.7 },
      { u: 0.47, lat: -3.8, radius: 2.8 },
      { u: 0.69, lat: -3.4, radius: 2.6 },
      { u: 0.85, lat: 3.5, radius: 2.6 }
    ];
    whirlSpecs.forEach((cfg) => {
      const { pos } = this.getWorldPos(cfg.u, cfg.lat, 0.05);
      const wg = new THREE.Group();
      wg.position.copy(pos);

      // Multi-ring animated vortex
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.45 + r * 0.72, 0.65 + r * 0.75, 18, 1, 0, Math.PI * 1.45),
          new THREE.MeshBasicMaterial({
            color: r === 0 ? 0x0c4a6e : 0xe0f2fe,
            transparent: true,
            opacity: 0.82 - r * 0.15,
            side: THREE.DoubleSide
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.rotation.z = r * 2.1;
        ring.position.y = 0.03 - r * 0.01;
        wg.add(ring);
      }

      this.group.add(wg);
      this.whirlpools.push({
        u: cfg.u,
        lat: cfg.lat,
        radius: cfg.radius,
        pos: pos.clone(),
        group: wg
      });
    });

    // --- D. 4 Wooden Rapids Jump Ramps (at the 4 chute drops!) ---
    const rampSpecs = [
      { u: 0.20, lat: -0.6 },
      { u: 0.44, lat: 0.6 },
      { u: 0.70, lat: -0.4 },
      { u: 0.87, lat: 0.0 }
    ];
    const rampWoodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });
    const rampStripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    rampSpecs.forEach((cfg) => {
      const { pos, sample } = this.getWorldPos(cfg.u, cfg.lat, 0);
      const rg = new THREE.Group();
      rg.position.copy(pos);
      rg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 3.6), rampWoodMat);
      deck.rotation.x = -0.24;
      deck.position.set(0, 0.32, 0);
      rg.add(deck);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 0.35), rampStripeMat);
      stripe.rotation.x = -0.24;
      stripe.position.set(0, 0.52, 1.0);
      rg.add(stripe);

      this.group.add(rg);
      this.jumpRamps.push({ u: cfg.u, lat: cfg.lat, halfW: 2.0, group: rg });
    });

    // --- E. 18 Collectible Golden Stars (Charge Turbo + Score!) ---
    const starSpecs = [
      { u: 0.08, lat: -2.2 }, { u: 0.13, lat: 2.4 },
      { u: 0.19, lat: -1.6 }, { u: 0.25, lat: -3.2 },
      { u: 0.30, lat: 1.8 },  { u: 0.36, lat: 0.0 },
      { u: 0.41, lat: 3.2 },  { u: 0.46, lat: -1.8 },
      { u: 0.52, lat: 2.2 },  { u: 0.57, lat: -2.6 },
      { u: 0.62, lat: 1.6 },  { u: 0.68, lat: -2.2 },
      { u: 0.73, lat: 1.8 },  { u: 0.78, lat: -1.4 },
      { u: 0.82, lat: 2.4 },  { u: 0.86, lat: -2.0 },
      { u: 0.89, lat: 0.0 },  { u: 0.92, lat: 1.6 }
    ];
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      metalness: 0.6,
      roughness: 0.2
    });
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.45, side: THREE.DoubleSide });

    starSpecs.forEach((cfg) => {
      const { pos } = this.getWorldPos(cfg.u, cfg.lat, 0.95);
      const sg = new THREE.Group();
      sg.position.copy(pos);

      const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), starMat);
      starCore.scale.set(1.0, 1.25, 0.65);
      sg.add(starCore);

      const ring = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.74, 16), haloMat);
      sg.add(ring);

      this.group.add(sg);
      this.collectibles.push({
        u: cfg.u,
        lat: cfg.lat,
        baseY: pos.y,
        pos: pos.clone(),
        group: sg,
        collected: false
      });
    });
  }

  // =========================================================================
  // 8. START LAUNCH ARCH & GRAND FINISH PAVILION
  // =========================================================================
  buildStartAndFinishGates() {
    const buildGate = (u, title, colorHex, bgCss, isFinish = false) => {
      const { pos, sample } = this.getWorldPos(u, 0, 0);
      const gate = new THREE.Group();
      gate.position.copy(pos);
      gate.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

      const postMat = new THREE.MeshStandardMaterial({ color: isFinish ? 0xd97706 : 0x78350f, roughness: 0.65 });
      const beamMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.75 });
      const halfSpan = this.riverWidth * 0.5 + 1.2;

      [-halfSpan, halfSpan].forEach((px) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 7.2, 10), postMat);
        post.position.set(px, 3.6, 0);
        post.castShadow = true;
        gate.add(post);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.85, 8), new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4 }));
        cap.position.set(px, 7.5, 0);
        gate.add(cap);
      });

      const beam = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 1.2, 0.62, 0.62), beamMat);
      beam.position.set(0, 6.4, 0);
      gate.add(beam);

      const banner = this.createTextBanner(title, bgCss, '#ffffff');
      banner.position.set(0, 6.4, -0.36);
      banner.rotation.y = Math.PI;
      gate.add(banner);
      const bannerFront = banner.clone();
      bannerFront.position.set(0, 6.4, 0.36);
      bannerFront.rotation.y = 0;
      gate.add(bannerFront);

      // Floating starting lane buoys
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

      this.group.add(gate);
    };

    buildGate(this.startU + 0.015, '🏁 XUẤT PHÁT • RAPIDS START 🏁', 0xef4444, '#0284c7', false);
    buildGate(this.finishU, '🏆 VỀ ĐÍCH • CANYON FINISH 🏆', 0xf59e0b, '#d97706', true);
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

    ctx.fillStyle = textColor;
    ctx.font = '900 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 320, 64);

    const tex = new THREE.CanvasTexture(canvas);
    return new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 2.2),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true })
    );
  }

  // =========================================================================
  // 9. CRAFTED EXPEDITION WOODEN KAYAK/CANOE & REAL COZY PADDLERS
  // =========================================================================
  initRafts() {
    this.rafts = [];
    RAFT_TEAMS.forEach((teamData, idx) => {
      const entity = this.buildSingleKayak(teamData, idx);
      this.rafts.push(entity);
      this.group.add(entity.group);
    });
  }

  buildSingleKayak(teamData, idx) {
    const boatGroup = new THREE.Group();

    const hullWoodMat = new THREE.MeshStandardMaterial({ color: 0xb06d38, roughness: 0.65, flatShading: true });
    const trimWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.78 });
    const teamMat = new THREE.MeshStandardMaterial({ color: teamData.colorHex, roughness: 0.32, metalness: 0.12 });
    const accentMat = new THREE.MeshStandardMaterial({ color: teamData.accentHex, roughness: 0.4 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.8 });

    // 1. Sculpted Tapered Kayak/Canoe Hull (Custom lofted curved cross-sections!)
    // Forward is +Z in boat local space (we align boat +Z with river downstream tangent!)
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
    const ringPts = 7; // left gunwale -> left chine -> keel -> right chine -> right gunwale -> inner cockpit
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

    // Interior floor deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 2.7), trimWoodMat);
    deck.position.set(0, 0.05, 0);
    boatGroup.add(deck);

    // Curved Gunwale Rails & Team Racing Stripes along both sides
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

    // Bow & Stern painted accent caps
    const bowCap = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.72, 6), teamMat);
    bowCap.rotation.x = Math.PI / 2;
    bowCap.position.set(0, 0.34, 1.82);
    boatGroup.add(bowCap);

    // Wooden bench seats (Solo center + Tandem front/rear)
    [-0.52, 0.46].forEach((sz) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 0.36), seatMat);
      seat.position.set(0, 0.24, sz);
      boatGroup.add(seat);
    });

    // Stern Team Pennant Flag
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

    // Dynamic V-shaped water wake foam trailing behind the stern
    const wakeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const wakeGroup = new THREE.Group();
    [-1, 1].forEach((side) => {
      const wakeLine = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 3.6), wakeMat);
      wakeLine.rotation.x = -Math.PI / 2;
      wakeLine.rotation.z = side * 0.24;
      wakeLine.position.set(side * 0.75, 0.05, -3.2);
      wakeGroup.add(wakeLine);
    });
    boatGroup.add(wakeGroup);

    // Turbo aura glow ring under hull (visible during Hydro Turbo!)
    const turboGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.65, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
    );
    turboGlow.rotation.x = -Math.PI / 2;
    turboGlow.position.set(0, 0.08, 0);
    boatGroup.add(turboGlow);

    // 2. Real Cozy Character Paddlers with Physically Attached Double-Bladed Paddle!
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
      speed: 0,          // m/s downstream
      headingOffset: 0,  // visual yaw relative to river tangent
      airY: 0,           // vertical height above water when jumping ramps
      airVelY: 0,
      progress: 0,
      rank: idx + 1,
      finished: false,
      finishTime: 0,
      isParticipating: true,
      isAi: true,
      // Paddling, Rhythm & Turbo state
      paddlePhase: 0,
      paddleDir: 1,       // -1 = left stroke, +1 = right stroke
      lastStrokeSide: null,
      lastStrokeTime: 0,
      rhythmCombo: 0,
      turboCharge: 25,    // 0..100
      turboActiveTimer: 0,
      starsCollected: 0,
      gatesHit: 0,
      // AI tuning
      aiSkill: 0.90 + idx * 0.045,
      aiTargetLat: teamData.laneOffset,
      aiStrokeTimer: 0.3 + Math.random() * 0.3
    };
  }

  // Build our true sculpted 3D Animal/Chibi character seated inside the kayak gripping the paddle!
  buildCozyPaddler({ species = 'cat', color = '#ffaaa5', accessory = 'none', teamColorHex = 0xef4444, isDoublePaddle = true, paddleSide = -1 }) {
    const root = new THREE.Group();
    const scale = 0.72;

    const torsoPivot = new THREE.Group(); // Leans & twists with each stroke!
    torsoPivot.scale.setScalar(scale);
    root.add(torsoPivot);

    const vestMat = new THREE.MeshStandardMaterial({ color: teamColorHex, roughness: 0.42 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const whiteMat = new THREE.MeshToonMaterial({ color: 0xffffff });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.55 });

    // Reuse our full sculpted 18-species CozyCharacter rig inside the kayak!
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
    // Reach both articulated arms forward onto the kayak paddle!
    if (avatar.leftArmPivot) avatar.leftArmPivot.rotation.set(-1.18, 0.22, 0);
    if (avatar.rightArmPivot) avatar.rightArmPivot.rotation.set(-1.18, -0.22, 0);
    avatar.modelGroup.position.set(0, -0.14, 0);
    torsoPivot.add(avatar.modelGroup);

    // Sporty Fitted Life Vest snugly worn over the sculpted animal torso
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.34, 14), vestMat);
    vest.position.y = 0.34;
    torsoPivot.add(vest);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.055, 14), strapMat);
    belt.position.y = 0.30;
    torsoPivot.add(belt);

    // Physically Linked Paddle Rig + Gripping Paws!
    const paddleRig = new THREE.Group();
    paddleRig.position.set(0, 0.46, 0.42);
    torsoPivot.add(paddleRig);

    const pawGeo = new THREE.SphereGeometry(0.10, 10, 10);
    if (isDoublePaddle) {
      // Double-bladed kayak paddle gripped squarely by both paws!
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
      // Single-bladed canoe paddle for Tandem Duo mode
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

  // Sync player's actual Cozy Avatar into their team's kayak!
  syncMyAvatarOnRaft(raft) {
    if (!raft || !this.game || !this.game.myPlayer) return;
    const mp = this.game.myPlayer;
    const frontSide = (this.myRole === 'right') ? 1 : -1;

    raft.crewHolder.remove(raft.paddlerFront.group);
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
      raft.crewHolder.remove(raft.paddlerRear.group);
      raft.paddlerRear = this.buildCozyPaddler({
        species: raft.team.species || 'bear',
        color: raft.team.cssColor,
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
    if (this.myRole === 'left') return side === 'left';
    if (this.myRole === 'right') return side === 'right';
    return true;
  }

  // =========================================================================
  // 10. CONTROLS, PADDLING, RHYTHM SYNC & AUTO HYDRO TURBO
  // =========================================================================
  setInput(action, pressed) {
    // Only Left / Right inputs are permitted in Raft Race (no W / ArrowUp auto-paddle hack)
    if (action !== 'left' && action !== 'right') return;
    if (pressed && !this.isSideAllowed(action)) return;

    // Prevent simultaneous left + right hold conflict
    if (pressed) {
      if (action === 'left') this.input.right = false;
      if (action === 'right') this.input.left = false;
    }
    const nextPressed = Boolean(pressed);
    const changed = this.input[action] !== nextPressed;
    this.input[action] = nextPressed;

    // In Duo mode, sync allowed steer hold state to partner so boat steering stays smooth without rubber-banding
    if (changed && this.raceMode === 'duo' && this.hasHumanPartner && this.state === 'RACING' && this.game?.socket?.connected) {
      this.game.socket.emit('raft-steer', { team: this.myTeam, side: action, pressed: nextPressed });
    }
  }

  // Called on tap/click of A/ArrowLeft or D/ArrowRight (strictly locked by myRole in Duo mode)
  paddle(side, options = {}) {
    if (this.state !== 'RACING') return false;
    const { isPartnerStroke = false, skipSocket = false } = options;
    if (!isPartnerStroke && !this.isSideAllowed(side)) return false;

    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam);
    if (!myRaft || myRaft.finished) return false;

    const now = performance.now();
    if (!myRaft.lastStrokeBySide) myRaft.lastStrokeBySide = { left: 0, right: 0 };
    const minCooldown = 190; // crisp & responsive per paddle side
    if (now - (myRaft.lastStrokeBySide[side] || 0) < minCooldown) return false;

    const dtStroke = now - (myRaft.lastStrokeTime || 0);
    const isAlternating = myRaft.lastStrokeSide && myRaft.lastStrokeSide !== side;

    // Rhythm Sync Check: alternating left/right builds combo & Turbo charge!
    if (isAlternating && dtStroke <= 850) {
      myRaft.rhythmCombo = Math.min(8, myRaft.rhythmCombo + 1);
      myRaft.turboCharge = Math.min(100, myRaft.turboCharge + 7 + myRaft.rhythmCombo * 1.5);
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
    myRaft.speed = Math.min(24.0, myRaft.speed + 2.6 * comboMult);

    // INTUITIVE STEERING: Left tap curves LEFT (-lateral), Right tap curves RIGHT (+lateral)
    const steerPush = (side === 'left' ? -1 : 1) * (this.raceMode === 'duo' ? 2.4 : 3.1);
    myRaft.latVel = THREE.MathUtils.clamp(myRaft.latVel + steerPush, -7.5, 7.5);

    // Auto-activate Hydro Turbo at 100% charge so players only ever need Left/Right controls
    if (myRaft.turboCharge >= 100 && myRaft.turboActiveTimer <= 0) {
      this.triggerTurbo();
    }

    // Visual splash at active paddle blade side
    const { pos, sample } = this.getWorldPos(myRaft.u, myRaft.lateral, 0.15);
    const bladeSide = side === 'left' ? -1.1 : 1.1;
    const splashPos = pos.clone().addScaledVector(sample.right, bladeSide);
    this.spawnSplash(splashPos, 6, 0xe0f2fe);

    // Audio feedback
    if (window.cozyAudio && window.cozyAudio.playWaterStep) {
      window.cozyAudio.playWaterStep();
    }

    // Broadcast player's paddle stroke in multiplayer (Duo partner & Solo/Duo opponents)
    if (!isPartnerStroke && !skipSocket && this.game && this.game.socket && this.game.socket.connected) {
      this.game.socket.emit('raft-paddle', { team: this.myTeam, side });
    }

    // Button press visual pulse
    const btnId = side === 'left' ? 'raft-paddle-left-btn' : 'raft-paddle-right-btn';
    const btn = document.getElementById(btnId);
    if (btn && !isPartnerStroke) {
      btn.classList.add('paddle-active');
      setTimeout(() => btn.classList.remove('paddle-active'), 160);
    }
    return true;
  }

  triggerTurbo() {
    if (this.state !== 'RACING') return;
    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam);
    if (!myRaft || myRaft.finished) return;
    if (myRaft.turboCharge < 30 || myRaft.turboActiveTimer > 0) return;

    myRaft.turboCharge = Math.max(0, myRaft.turboCharge - 45);
    myRaft.turboActiveTimer = 2.0;
    myRaft.speed = Math.max(myRaft.speed + 6.5, 22.0);
    this.cameraShake = 0.25;

    this.showPopup('🌊 HYDRO TURBO BOOST! 🚀', '#38bdf8');
    if (window.cozyAudio && window.cozyAudio.playWhoosh) {
      window.cozyAudio.playWhoosh();
    }
    const { pos } = this.getWorldPos(myRaft.u, myRaft.lateral, 0.25);
    this.spawnSplash(pos, 16, 0x7dd3fc);
  }

  showPopup(text, color = '#facc15') {
    const pop = document.getElementById('raft-sync-popup');
    if (!pop) return;
    pop.textContent = text;
    pop.style.color = color;
    pop.classList.remove('active');
    void pop.offsetWidth;
    pop.classList.add('active');
    clearTimeout(this._syncPopTimeout);
    this._syncPopTimeout = setTimeout(() => pop.classList.remove('active'), 900);
  }

  // =========================================================================
  // 11. PARTICLE EFFECTS (WATER SPLASHES, SPARKLES & VICTORY FIREWORKS)
  // =========================================================================
  spawnSplash(worldPos, count = 8, colorHex = 0xffffff) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.11 + Math.random() * 0.11, 5, 5), mat.clone());
      drop.position.copy(worldPos);
      this.group.add(drop);
      this.particles.push({
        mesh: drop,
        vel: new THREE.Vector3((Math.random() - 0.5) * 4.2, 2.2 + Math.random() * 3.0, (Math.random() - 0.5) * 4.2),
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        gravity: 9.8
      });
    }
  }

  spawnFirework(worldPos) {
    const palette = [0xfacc15, 0xef4444, 0x38bdf8, 0x10b981, 0xf472b6];
    const col = palette[Math.floor(Math.random() * palette.length)];
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 5, 5),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 1.0 })
      );
      m.position.copy(worldPos);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = 4.5 + Math.random() * 6.0;
      this.group.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.sin(phi) * Math.cos(theta) * spd, Math.cos(phi) * spd + 2.0, Math.sin(phi) * Math.sin(theta) * spd),
        life: 1.1 + Math.random() * 0.5,
        maxLife: 1.6,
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

    // Keep sky dome centered on camera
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
      if (cl.position.x > 110) cl.position.x = -110;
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

    // Spin watermill wheel, whirlpools & bob collectibles
    if (this.watermillWheel) {
      this.watermillWheel.rotation.x += dt * 1.4;
    }
    this.whirlpools.forEach((w) => {
      w.group.rotation.y += dt * 3.2;
    });
    this.collectibles.forEach((c) => {
      if (!c.collected) {
        c.group.rotation.y += dt * 2.6;
        c.group.position.y = c.baseY + Math.sin(this.animTime * 3.2 + c.u * 20) * 0.22;
      }
    });
    this.slalomGates.forEach((g) => {
      g.chevGroup.position.z = ((this.animTime * 3.0) % 1.6) - 0.8;
    });

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
      p.mesh.scale.setScalar(Math.max(0.1, p.life / p.maxLife));
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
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
          if (digit > 0 && window.cozyAudio.playEmote) window.cozyAudio.playEmote();
          else if (digit === 0 && window.cozyAudio.playQuizSuccess) window.cozyAudio.playQuizSuccess();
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
      if (raft.isAi && (this.state === 'RACING' || this.state === 'FINISHED') && !raft.finished) {
        this.updateKayakAI(raft, dt);
      }
    });

    // 4. Leaderboard & Live HUD
    this.updateLeaderboardAndHUD();

    // 5. Dynamic chase camera
    this.updateCameraFollow(dt);
  }

  updateKayakPhysics(raft, dt) {
    const isMyBoat = (raft.team.id === this.myTeam);

    // Pre-race gentle water bobbing
    if (this.state !== 'RACING' && this.state !== 'FINISHED') {
      const { pos, sample } = this.getWorldPos(raft.u, raft.lateral, 0.08 + Math.sin(this.animTime * 2.8 + raft.lateral) * 0.06);
      raft.group.position.copy(pos);
      const yaw = Math.atan2(sample.flatTan.x, sample.flatTan.z);
      raft.group.rotation.set(0, yaw, Math.sin(this.animTime * 2.1 + raft.lateral) * 0.035);
      return;
    }

    const sample = this.sampleRiverAtU(raft.u);

    if (raft.finished) {
      raft.speed = Math.max(0, raft.speed - dt * 5.0);
      raft.u = Math.min(0.985, raft.u + (raft.speed * dt) / this.riverLength);
      raft.latVel *= Math.pow(0.2, dt);
      raft.lateral += raft.latVel * dt;
    } else {
      // Continuous steering ONLY for the player's allowed side (NO auto-paddle W/ArrowUp hack!)
      if (isMyBoat && this.state === 'RACING') {
        const steerForce = 12.5;
        if (this.input.left && !this.input.right && this.isSideAllowed('left')) {
          raft.latVel -= steerForce * dt;
        } else if (this.input.right && !this.input.left && this.isSideAllowed('right')) {
          raft.latVel += steerForce * dt;
        }
        if (this.raceMode === 'duo' && this.hasHumanPartner && this.partnerSteer) {
          if (this.myRole === 'left' && this.partnerSteer.right) {
            raft.latVel += steerForce * dt;
          } else if (this.myRole === 'right' && this.partnerSteer.left) {
            raft.latVel -= steerForce * dt;
          }
        }

        // In Duo mode without a second human player on the opposite paddle, AI teammate paddles the opposite side
        if (this.raceMode === 'duo' && !this.hasHumanPartner && (this.myRole === 'left' || this.myRole === 'right')) {
          const partnerSide = (this.myRole === 'left') ? 'right' : 'left';
          raft.partnerAiTimer = (raft.partnerAiTimer || 0.45) - dt;
          if (raft.partnerAiTimer <= 0) {
            raft.partnerAiTimer = 0.48 + Math.random() * 0.14;
            this.paddle(partnerSide, { isPartnerStroke: true, skipSocket: true });
          }
        }

        // Passive turbo trickle in rapids (auto-fires Turbo when full)
        if (sample.slope > 0.03) {
          raft.turboCharge = Math.min(100, raft.turboCharge + sample.slope * 30 * dt);
          if (raft.turboCharge >= 100 && raft.turboActiveTimer <= 0) {
            this.triggerTurbo();
          }
        }

        // Sync boat position periodically to partner & opposing human players
        const shouldBroadcastBoat = (this.raceMode === 'solo') || (this.myRole === 'left') || (this.myRole === 'right' && !this.hasHumanPartner);
        if (shouldBroadcastBoat && this.game?.socket?.connected) {
          this._boatSyncTimer = (this._boatSyncTimer || 0) + dt;
          if (this._boatSyncTimer >= 0.12) {
            this._boatSyncTimer = 0;
            this.game.socket.emit('raft-boat-sync', {
              team: this.myTeam,
              u: raft.u,
              lateral: raft.lateral,
              speed: raft.speed,
              latVel: raft.latVel,
              finished: !!raft.finished,
              finishTime: raft.finishTime || 0
            });
          }
        }
      }

      // Natural downhill whitewater river current (faster in steep chutes!)
      const currentSpeed = 4.2 + sample.slope * 58.0;
      const targetCruise = raft.turboActiveTimer > 0 ? 22.5 : currentSpeed;
      if (raft.speed < targetCruise) {
        raft.speed += (targetCruise - raft.speed) * Math.min(1, dt * 3.5);
      }

      // Water drag
      const drag = raft.turboActiveTimer > 0 ? 0.96 : 0.62;
      raft.speed = Math.max(currentSpeed * 0.7, raft.speed - (raft.speed - currentSpeed) * drag * dt);
      raft.latVel *= Math.pow(0.06, dt);

      if (raft.turboActiveTimer > 0) {
        raft.turboActiveTimer -= dt;
      }

      // Advance along river spline
      raft.u += (raft.speed * dt) / this.riverLength;
      raft.lateral += raft.latVel * dt;

      // Smooth elastic bank collision (never clips canyon walls!)
      const maxLat = this.riverWidth * 0.5 - 1.35;
      if (Math.abs(raft.lateral) > maxLat) {
        const sign = Math.sign(raft.lateral);
        raft.lateral = sign * maxLat;
        raft.latVel = -sign * Math.max(2.2, Math.abs(raft.latVel) * 0.6);
        raft.speed *= 0.85;
        if (isMyBoat) this.cameraShake = Math.max(this.cameraShake, 0.14);
        const { pos } = this.getWorldPos(raft.u, raft.lateral, 0.2);
        this.spawnSplash(pos, 5, 0xffffff);
      }

      // Jump Ramps -> brief exhilarating airtime!
      this.jumpRamps.forEach((ramp) => {
        if (raft.airY <= 0.05 && Math.abs(raft.u - ramp.u) < 0.008 && Math.abs(raft.lateral - ramp.lat) < ramp.halfW) {
          raft.airVelY = 6.2 + raft.speed * 0.16;
          raft.speed += 3.5;
          if (isMyBoat) {
            this.showPopup('🦅 VƯỢT THÁC BAY CAO!', '#38bdf8');
            if (window.cozyAudio && window.cozyAudio.playJump) window.cozyAudio.playJump();
          }
        }
      });

      // Vertical airtime gravity & splashdown
      if (raft.airY > 0 || raft.airVelY > 0) {
        raft.airY += raft.airVelY * dt;
        raft.airVelY -= 19.0 * dt;
        if (raft.airY <= 0) {
          raft.airY = 0;
          raft.airVelY = 0;
          if (isMyBoat) {
            this.cameraShake = 0.22;
            if (window.cozyAudio && window.cozyAudio.playHeavySplash) window.cozyAudio.playHeavySplash();
          }
          const { pos } = this.getWorldPos(raft.u, raft.lateral, 0.15);
          this.spawnSplash(pos, 14, 0xffffff);
        }
      }

      // Slalom Boost Gates
      this.slalomGates.forEach((gate) => {
        if (!gate.triggeredBy.has(raft.team.id) &&
            Math.abs(raft.u - gate.u) < 0.012 &&
            Math.abs(raft.lateral - gate.lat) < gate.halfWidth) {
          gate.triggeredBy.add(raft.team.id);
          raft.gatesHit++;
          raft.speed = Math.min(24.0, raft.speed + 5.2);
          raft.turboCharge = Math.min(100, raft.turboCharge + 28);
          if (isMyBoat) {
            this.showPopup('⚡ QUA CỔNG THÀNH CÔNG! +TURBO', '#4ade80');
            if (window.cozyAudio && window.cozyAudio.playQuizSuccess) window.cozyAudio.playQuizSuccess();
          }
          this.spawnSplash(gate.pos, 10, 0xfef08a);
        }
      });

      // Collectibles (Golden Stars)
      if (isMyBoat) {
        this.collectibles.forEach((star) => {
          if (!star.collected &&
              Math.abs(raft.u - star.u) < 0.014 &&
              Math.abs(raft.lateral - star.lat) < 1.85) {
            star.collected = true;
            star.group.visible = false;
            raft.starsCollected++;
            raft.turboCharge = Math.min(100, raft.turboCharge + 18);
            raft.speed += 1.8;
            this.showPopup(`⭐ +1 SAO VÀNG (${raft.starsCollected}/${this.collectibles.length})`, '#facc15');
            if (window.cozyAudio && window.cozyAudio.playEmote) window.cozyAudio.playEmote();
            this.spawnSplash(star.pos, 10, 0xfacc15);
          }
        });
      }

      // Boulder collisions (when on water)
      if (raft.airY < 0.8) {
        const boatWorld = this.getWorldPos(raft.u, raft.lateral, 0).pos;
        this.obstacles.forEach((obs) => {
          const dx = boatWorld.x - obs.pos.x;
          const dz = boatWorld.z - obs.pos.z;
          const dist = Math.hypot(dx, dz);
          const minDist = obs.radius + 0.92;
          if (dist < minDist) {
            const pushDir = raft.lateral >= obs.lat ? 1 : -1;
            raft.latVel += pushDir * 5.2;
            raft.lateral += pushDir * (minDist - dist) * 0.65;
            if (raft.turboActiveTimer <= 0) {
              raft.speed *= 0.55;
              raft.rhythmCombo = 0;
            }
            if (isMyBoat) {
              this.cameraShake = 0.25;
              if (window.cozyAudio && window.cozyAudio.playHeavySplash) window.cozyAudio.playHeavySplash();
            }
            this.spawnSplash(boatWorld, 10, 0xffffff);
          }
        });

        // Whirlpools
        this.whirlpools.forEach((w) => {
          const dU = (raft.u - w.u) * this.riverLength;
          const dLat = raft.lateral - w.lat;
          const dist = Math.hypot(dU, dLat);
          if (dist < w.radius && raft.turboActiveTimer <= 0) {
            const pull = (1 - dist / w.radius) * 7.5 * dt;
            raft.latVel -= Math.sign(dLat) * pull;
            raft.speed *= (1 - 0.5 * dt);
            raft.headingOffset += Math.sin(this.animTime * 10) * 0.08;
          }
        });
      }

      // Progress & Finish Line
      raft.progress = THREE.MathUtils.clamp((raft.u - this.startU) / (this.finishU - this.startU), 0, 1);
      if (raft.u >= this.finishU && !raft.finished) {
        raft.finished = true;
        raft.finishTime = this.raceTimer;
        if (isMyBoat) {
          this.onMyBoatFinished();
        }
      }
    }

    // Apply smooth world transform (position, slope pitch, turn banking, buoyancy wave bob)
    const { pos, sample: curSample } = this.getWorldPos(raft.u, raft.lateral, 0);
    const waveBob = raft.airY > 0 ? 0 : Math.sin(this.animTime * 6.5 + raft.u * 40) * (0.04 + curSample.slope * 0.5);
    raft.group.position.set(pos.x, pos.y + 0.08 + raft.airY + waveBob, pos.z);

    const riverYaw = Math.atan2(curSample.flatTan.x, curSample.flatTan.z);
    const targetHeading = THREE.MathUtils.clamp(-raft.latVel * 0.075, -0.45, 0.45);
    raft.headingOffset = THREE.MathUtils.lerp(raft.headingOffset, targetHeading, Math.min(1, dt * 8));

    // Pitch tilts down on downhill rapids or noses up on jump ramps!
    const slopePitch = Math.atan2(-curSample.tangent.y, Math.hypot(curSample.tangent.x, curSample.tangent.z));
    const airPitch = raft.airY > 0 ? -THREE.MathUtils.clamp(raft.airVelY * 0.055, -0.35, 0.35) : slopePitch;
    const bankRoll = THREE.MathUtils.clamp(-raft.latVel * 0.055, -0.28, 0.28);

    raft.group.rotation.order = 'YXZ';
    raft.group.rotation.y = riverYaw + raft.headingOffset;
    raft.group.rotation.x = THREE.MathUtils.lerp(raft.group.rotation.x, airPitch, Math.min(1, dt * 10));
    raft.group.rotation.z = THREE.MathUtils.lerp(raft.group.rotation.z, bankRoll, Math.min(1, dt * 10));
  }

  updateKayakAnimations(raft, dt) {
    // Flag wave
    if (raft.flagMesh) {
      raft.flagMesh.rotation.y = Math.PI / 2 + Math.sin(this.animTime * 13 + raft.lateral) * 0.25;
    }

    // Wake scale responds to speed
    if (raft.wakeGroup) {
      const wakeStrength = THREE.MathUtils.clamp(raft.speed / 16.0, 0.1, 1.45);
      raft.wakeGroup.scale.set(0.7 + wakeStrength * 0.4, 1, wakeStrength);
      raft.wakeGroup.visible = raft.airY < 0.25;
    }

    // Turbo glow ring
    if (raft.turboGlow) {
      const targetOp = raft.turboActiveTimer > 0 ? 0.72 : 0.0;
      raft.turboGlow.material.opacity = THREE.MathUtils.lerp(raft.turboGlow.material.opacity, targetOp, Math.min(1, dt * 8));
      raft.turboGlow.rotation.z += dt * 4.5;
    }

    // Physically linked paddle stroke animation
    if (raft.paddlePhase > 0) {
      raft.paddlePhase = Math.max(0, raft.paddlePhase - dt * 3.8);
      const p = 1.0 - raft.paddlePhase; // 0 -> 1
      const s = Math.sin(p * Math.PI);
      const d = raft.paddleDir; // -1 left, +1 right

      // Torso rotates & leans smoothly into the stroke
      raft.paddlerFront.torsoPivot.rotation.y = -d * s * 0.36;
      raft.paddlerFront.torsoPivot.rotation.x = s * 0.22;

      // Double paddle dips active blade down into water & pulls backward!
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
    // Look ahead for upcoming slalom gates & boulders!
    let targetLat = raft.team.laneOffset * 0.55;

    // Aim for nearest upcoming slalom gate
    const nextGate = this.slalomGates.find((g) => g.u > raft.u && g.u - raft.u < 0.09);
    if (nextGate) {
      targetLat = nextGate.lat + (raft.team.laneOffset * 0.18);
    }

    // Dodge upcoming boulders smoothly
    this.obstacles.forEach((obs) => {
      const du = obs.u - raft.u;
      if (du > 0 && du < 0.065) {
        const dLat = raft.lateral - obs.lat;
        if (Math.abs(dLat) < obs.radius + 1.8) {
          targetLat = obs.lat + (dLat >= 0 ? 3.2 : -3.2);
        }
      }
    });

    targetLat = THREE.MathUtils.clamp(targetLat, -this.riverWidth * 0.38, this.riverWidth * 0.38);
    const latErr = targetLat - raft.lateral;
    raft.latVel += THREE.MathUtils.clamp(latErr * 2.8, -6.5, 6.5) * dt;

    // Fair rubber-banding relative to player so races stay exciting & competitive
    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam);
    let rubberBand = 1.0;
    if (myRaft) {
      const gap = myRaft.progress - raft.progress;
      if (gap > 0.06) rubberBand = 1.12;      // Catch up slightly if far behind
      else if (gap < -0.08) rubberBand = 0.90; // Ease slightly if way ahead
    }

    raft.aiStrokeTimer -= dt;
    if (raft.aiStrokeTimer <= 0) {
      raft.aiStrokeTimer = (0.42 + Math.random() * 0.22) / (raft.aiSkill * rubberBand);
      raft.paddleDir = -raft.paddleDir;
      raft.paddlePhase = 1.0;
      raft.speed = Math.min(20.5, raft.speed + (2.35 * raft.aiSkill * rubberBand));
    }
  }

  // =========================================================================
  // 13. DYNAMIC CINEMATIC CHASE CAMERA
  // =========================================================================
  updateCameraFollow(dt, snap = false) {
    if (this.freeCam) return;
    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam) || this.rafts[0];
    if (!myRaft || !this.game || !this.game.camera) return;

    const cam = this.game.camera;
    const sample = this.sampleRiverAtU(myRaft.u);
    const lookAheadSample = this.sampleRiverAtU(Math.min(1, myRaft.u + 0.028));

    // Panoramic elevated chase camera: keeps player's kayak + character clearly framed in lower-third while showing bends ahead
    const backDist = myRaft.turboActiveTimer > 0 ? 7.8 : 7.1;
    const heightOff = 3.55 + myRaft.airY * 0.42;
    const targetCamPos = myRaft.group.position.clone()
      .addScaledVector(sample.flatTan, -backDist)
      .add(new THREE.Vector3(0, heightOff, 0));

    // Dynamic FOV punch during Turbo / high speed rapids
    const speedRatio = THREE.MathUtils.clamp((myRaft.speed - 8) / 14, 0, 1);
    const desiredFov = 50 + speedRatio * 9 + (myRaft.turboActiveTimer > 0 ? 6 : 0);
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, desiredFov, snap ? 1 : Math.min(1, dt * 5));
    if (Math.abs(cam.fov - this.currentFov) > 0.05) {
      cam.fov = this.currentFov;
      cam.updateProjectionMatrix();
    }

    if (snap) {
      cam.position.copy(targetCamPos);
    } else {
      cam.position.lerp(targetCamPos, Math.min(1, dt * 5.8));
    }

    // Subtle impact screen shake
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.1);
      cam.position.x += (Math.random() - 0.5) * this.cameraShake;
      cam.position.y += (Math.random() - 0.5) * this.cameraShake;
    }

    const lookTarget = lookAheadSample.point.clone()
      .addScaledVector(lookAheadSample.right, myRaft.lateral * 0.42)
      .add(new THREE.Vector3(0, 0.95, 0));

    cam.lookAt(lookTarget);
    if (this.game.controls) {
      this.game.controls.target.copy(lookTarget);
    }
  }

  snapCameraToStart() {
    this.updateCameraFollow(1.0, true);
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

    // Hide unused rows/pins (e.g. Solo time trial)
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

    // Update Telemetry Gauges (Speed, Turbo, Combo, Stars, Timer)
    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam);
    if (myRaft) {
      const speedEl = document.getElementById('raft-hud-speed');
      if (speedEl) speedEl.textContent = `${Math.round(myRaft.speed * 3.2)}`;

      const comboEl = document.getElementById('raft-hud-combo');
      if (comboEl) {
        comboEl.textContent = myRaft.rhythmCombo >= 2 ? `⚡ x${myRaft.rhythmCombo}` : 'Nhịp A-D';
        comboEl.classList.toggle('hot', myRaft.rhythmCombo >= 3);
      }

      const starEl = document.getElementById('raft-hud-stars');
      if (starEl) starEl.textContent = `${myRaft.starsCollected}/${this.collectibles.length}`;

      const timeEl = document.getElementById('raft-hud-timer');
      if (timeEl) {
        const m = Math.floor(this.raceTimer / 60);
        const s = Math.floor(this.raceTimer % 60);
        const d = Math.floor((this.raceTimer % 1) * 10);
        timeEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
      }

      const turboFill = document.getElementById('raft-turbo-fill');
      if (turboFill) turboFill.style.width = `${Math.round(myRaft.turboCharge)}%`;

      const turboBtn = document.getElementById('raft-turbo-btn');
      if (turboBtn) {
        const pct = Math.round(myRaft.turboCharge);
        turboBtn.classList.toggle('ready', pct >= 85 && myRaft.turboActiveTimer <= 0);
        turboBtn.classList.toggle('active-boost', myRaft.turboActiveTimer > 0);
        turboBtn.textContent = myRaft.turboActiveTimer > 0 ? '🚀 ĐANG TURBO!' : `🌊 TURBO ${pct}%`;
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
    if (!this.partnerSteer) this.partnerSteer = { left: false, right: false };
    if (data.side === 'left' || data.side === 'right') {
      this.partnerSteer[data.side] = !!data.pressed;
    }
  }

  applyPartnerBoatSync(data) {
    if (!data || (this.state !== 'RACING' && this.state !== 'FINISHED')) return;
    if (data.team === this.myTeam) {
      if (this.state !== 'RACING' || this.myRole !== 'right') return;
      const myRaft = this.rafts.find((r) => r.team.id === this.myTeam);
      if (!myRaft || myRaft.finished) return;
      if (typeof data.u === 'number') myRaft.u = THREE.MathUtils.lerp(myRaft.u, data.u, 0.45);
      if (typeof data.lateral === 'number') myRaft.lateral = THREE.MathUtils.lerp(myRaft.lateral, data.lateral, 0.45);
      if (typeof data.speed === 'number') myRaft.speed = THREE.MathUtils.lerp(myRaft.speed, data.speed, 0.35);
      if (data.finished && !myRaft.finished) {
        myRaft.u = Math.max(myRaft.u, data.u || this.finishU);
        myRaft.progress = 1;
        myRaft.finished = true;
        myRaft.finishTime = data.finishTime || this.raceTimer;
        this.onMyBoatFinished();
      }
      return;
    }
    const oppRaft = this.rafts.find((r) => r.team.id === data.team && !r.isAi);
    if (!oppRaft) return;
    if (typeof data.u === 'number') oppRaft.u = THREE.MathUtils.lerp(oppRaft.u, data.u, 0.5);
    if (typeof data.lateral === 'number') oppRaft.lateral = THREE.MathUtils.lerp(oppRaft.lateral, data.lateral, 0.5);
    if (typeof data.speed === 'number') oppRaft.speed = THREE.MathUtils.lerp(oppRaft.speed, data.speed, 0.45);
    if (typeof data.latVel === 'number') oppRaft.latVel = data.latVel;
    if (data.finished && !oppRaft.finished) {
      oppRaft.u = Math.max(oppRaft.u, data.u || this.finishU);
      oppRaft.progress = 1;
      oppRaft.finished = true;
      oppRaft.finishTime = data.finishTime || this.raceTimer;
    }
  }

  // =========================================================================
  // 15. RACE START & FINISH CEREMONY
  // =========================================================================
  startRace(userTeam = 'red', userRole = 'solo', activeTeamIds = null, options = {}) {
    this.myTeam = userTeam;
    this.myRole = userRole;
    this.raceMode = (userRole === 'solo') ? 'solo' : 'duo';
    this.hasHumanPartner = Boolean(options.hasHumanPartner);
    this._boatSyncTimer = 0;

    const humanTeamSet = new Set(
      Array.isArray(options.humanTeams) && options.humanTeams.length > 0 ? options.humanTeams : [userTeam]
    );
    const participatingIds = activeTeamIds || (this.raceMode === 'solo' ? ['red', 'blue', 'yellow', 'green'] : ['red', 'blue', 'yellow', 'green']);
    const totalTeams = participatingIds.length;

    // Reset course features
    this.slalomGates.forEach((g) => g.triggeredBy.clear());
    this.collectibles.forEach((c) => {
      c.collected = false;
      c.group.visible = true;
    });

    // Reset kayaks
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
      r.turboCharge = 35;
      r.turboActiveTimer = 0;
      r.starsCollected = 0;
      r.gatesHit = 0;
      r.isAi = !humanTeamSet.has(r.team.id);

      // Sync player's actual Cozy Avatar onto their kayak!
      if (r.team.id === this.myTeam) {
        this.syncMyAvatarOnRaft(r);
      }

      // Show tandem rear paddler in duo mode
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
    this.input = { left: false, right: false, forward: false, turbo: false };
    this.partnerSteer = { left: false, right: false };

    const raftHud = document.getElementById('raft-race-hud');
    if (raftHud) raftHud.style.display = 'block';

    const leftBtn = document.getElementById('raft-paddle-left-btn');
    const rightBtn = document.getElementById('raft-paddle-right-btn');
    if (leftBtn) {
      const showLeft = (userRole !== 'right');
      leftBtn.style.display = showLeft ? 'flex' : 'none';
      leftBtn.disabled = !showLeft;
    }
    if (rightBtn) {
      const showRight = (userRole !== 'left');
      rightBtn.style.display = showRight ? 'flex' : 'none';
      rightBtn.disabled = !showRight;
    }

    const roleBadge = document.getElementById('raft-role-badge');
    if (roleBadge) {
      if (userRole === 'left') {
        roleBadge.textContent = '👈 Vị trí của bạn: MÁI CHÈO TRÁI • Chỉ bấm phím [A] / [←]';
        roleBadge.style.borderColor = '#0284c7';
      } else if (userRole === 'right') {
        roleBadge.textContent = '👉 Vị trí của bạn: MÁI CHÈO PHẢI • Chỉ bấm phím [D] / [→]';
        roleBadge.style.borderColor = '#dc2626';
      } else {
        roleBadge.textContent = '🚣 Đấu Đơn: Chỉ dùng ◀ Trái [A/←] & ▶ Phải [D/→]';
        roleBadge.style.borderColor = 'rgba(2, 132, 199, 0.5)';
      }
    }

    const countdownModal = document.getElementById('raft-countdown-modal');
    if (countdownModal) countdownModal.style.display = 'flex';
    const lobbyModal = document.getElementById('raft-lobby-modal');
    if (lobbyModal) lobbyModal.style.display = 'none';
    const resultModal = document.getElementById('raft-results-modal');
    if (resultModal) resultModal.style.display = 'none';

    this.snapCameraToStart();
  }

  onMyBoatFinished() {
    this.state = 'FINISHED';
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
    if (window.cozyAudio && window.cozyAudio.playQuizSuccess) {
      window.cozyAudio.playQuizSuccess();
    }
    const { pos } = this.getWorldPos(this.finishU, 0, 5.5);
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        this.spawnFirework(pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 14, Math.random() * 6, (Math.random() - 0.5) * 10)));
      }, i * 280);
    }
    setTimeout(() => this.showRaceResults(), 1100);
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

    const myRaft = this.rafts.find((r) => r.team.id === this.myTeam);
    const myRank = sorted.findIndex((r) => r.team.id === this.myTeam) + 1;

    const titleEl = document.getElementById('raft-result-title');
    if (titleEl) {
      if (myRank === 1) {
        titleEl.textContent = '🏆 VÔ ĐỊCH VƯỢT THÁC • HẠNG 1! 🏆';
        titleEl.style.color = '#eab308';
      } else {
        titleEl.textContent = `🚣 HOÀN THÀNH CHẶNG ĐUA • HẠNG ${myRank}`;
        titleEl.style.color = '#0284c7';
      }
    }

    const listEl = document.getElementById('raft-result-ranking-list');
    if (listEl) {
      listEl.innerHTML = sorted.map((r, idx) => {
        const mins = Math.floor(r.finishTime / 60);
        const secs = (r.finishTime % 60).toFixed(1);
        const timeStr = r.finished ? `${mins > 0 ? mins + 'm ' : ''}${secs}s` : `${Math.round(r.progress * 100)}%`;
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
  }

  setVisible(visible) {
    this.group.visible = visible;
    if (!visible && this.game && this.game.camera) {
      // Restore default FOV cleanly when returning to Island
      this.game.camera.fov = 45;
      this.game.camera.updateProjectionMatrix();
    }
    const raftHud = document.getElementById('raft-race-hud');
    if (raftHud) raftHud.style.display = visible ? 'block' : 'none';
    if (!visible) {
      ['raft-lobby-modal', 'raft-tutorial-modal', 'raft-results-modal', 'raft-countdown-modal'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
    }
  }
}
