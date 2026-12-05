// =============================================================================
// REBUILT RAFT RACE WATERFALL MAPS (V2 — ZERO OVERLAPS, REAL WATERFALL DROPS)
// Map 1: Hẻm Núi Hoàng Hôn (canyon) — Sunset Gorge, 3 Plunges & Crystal Cavern
// Map 2: Lễ Hội Hoa Đăng Phố Cổ (lantern) — Hội An Canal & 3 Lotus Stone Weirs
// =============================================================================
import * as THREE from '/three/build/three.module.js';
import { getTrackData } from './index.js?v=2.0';
import {
  buildSplitIsland,
  buildFloodgate,
  buildRiverPendulum,
  buildRollingBarrels,
  buildBreakableBarricade,
  buildWaterSpout,
  buildTurnChevronSigns
} from '../../raft_race_maps.js?v=2.0';

/**
 * Helper: Build sloped Jump Ramp whose visual deck & pitch match CollisionWorld 100%!
 */
function buildPitchedJumpRamp(game, wg, cfg, theme = 'canyon') {
  const halfLen = cfg.halfLen || 2.2;
  const halfW = cfg.halfW || 2.35;
  const lipHeight = cfg.lipHeight || 1.05;
  const { pos, sample } = game.getWorldPos(cfg.u, cfg.lat, 0.04);

  const rg = new THREE.Group();
  rg.position.copy(pos);
  rg.rotation.order = 'YXZ';
  rg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
  // Align ramp base cleanly with river slope so it never floats or digs into waterfalls!
  const pitch = Math.asin(THREE.MathUtils.clamp(-sample.tangent.y, -0.5, 0.5));
  rg.rotation.x = pitch;

  const deckLen = halfLen * 2;
  const deckW = halfW * 2;
  const deckAngle = Math.atan2(lipHeight, deckLen);

  // Wedge profile extruded across deckW
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(-halfLen, 0);
  wedgeShape.lineTo(halfLen, 0);
  wedgeShape.lineTo(halfLen, lipHeight);
  wedgeShape.lineTo(halfLen * 0.84, lipHeight);
  wedgeShape.closePath();

  const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, { depth: deckW, bevelEnabled: false });
  // Rotate so length is along +Z (track forward) and width is along X
  wedgeGeo.rotateY(-Math.PI / 2);
  wedgeGeo.translate(deckW * 0.5, 0, 0);

  const isLantern = theme === 'lantern';
  const deckMat = new THREE.MeshStandardMaterial({
    color: isLantern ? 0x991b1b : 0xb45309,
    roughness: 0.62
  });
  const trimMat = new THREE.MeshBasicMaterial({ color: isLantern ? 0xfde047 : 0x38bdf8 });

  const wedge = new THREE.Mesh(wedgeGeo, deckMat);
  rg.add(wedge);

  // Glowing side guide rails + chevron arrows on ramp deck
  [-halfW + 0.14, halfW - 0.14].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, deckLen), trimMat);
    rail.position.set(rx, lipHeight * 0.54, 0);
    rail.rotation.x = -deckAngle;
    rg.add(rail);
  });

  for (let c = 0; c < 3; c++) {
    const zOff = -halfLen * 0.45 + c * (halfLen * 0.48);
    const yOff = ((zOff + halfLen) / deckLen) * lipHeight + 0.08;
    const chev = new THREE.Mesh(new THREE.BoxGeometry(deckW * 0.58, 0.06, 0.28), trimMat);
    chev.position.set(0, yOff, zOff);
    chev.rotation.x = -deckAngle;
    rg.add(chev);
  }

  wg.add(rg);
  game.jumpRamps.push({
    u: cfg.u,
    lat: cfg.lat,
    halfW,
    halfLen,
    lipHeight,
    angle: deckAngle,
    isTrickRamp: Boolean(cfg.isTrickRamp),
    group: rg
  });
}

/**
 * Helper: Build a real roaring Waterfall Drop / Stone Weir Cascade aligned with track plunges!
 */
function buildTrackWaterfallPlunge(game, wg, dropCfg, theme = 'canyon') {
  const isLantern = theme === 'lantern';
  const halfW = game.riverWidth * 0.5;
  const uMid = (dropCfg.uStart + dropCfg.uEnd) * 0.5;

  // 1. Whitewater foaming crest lip & mist pool at bottom
  const { pos: topPos, sample: topS } = game.getWorldPos(dropCfg.uStart, 0, 0.25);
  const { pos: botPos, sample: botS } = game.getWorldPos(dropCfg.uEnd, 0, 0.2);

  const foamMat = new THREE.MeshBasicMaterial({
    color: isLantern ? 0xfef9c3 : 0xe0f2fe,
    transparent: true,
    opacity: 0.85
  });

  // Stone weir arch pillars for Lantern / timber dam beams for Canyon
  const pillarMat = new THREE.MeshStandardMaterial({
    color: isLantern ? 0x64748b : 0x78350f,
    roughness: 0.78
  });
  const lanternGlowMat = new THREE.MeshBasicMaterial({
    color: isLantern ? 0xfbbf24 : 0x38bdf8
  });

  [-halfW - 1.2, halfW + 1.2].forEach((sideLat) => {
    const pTop = game.getWorldPos(dropCfg.uStart, sideLat, 0);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.45, 7.5, 8), pillarMat);
    col.position.set(pTop.pos.x, pTop.pos.y + 3.2, pTop.pos.z);
    wg.add(col);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), lanternGlowMat);
    cap.position.set(pTop.pos.x, pTop.pos.y + 7.2, pTop.pos.z);
    wg.add(cap);
  });

  // Crest foaming crest ribbon
  const crestGroup = new THREE.Group();
  crestGroup.position.copy(topPos);
  crestGroup.rotation.y = Math.atan2(topS.flatTan.x, topS.flatTan.z);
  for (let i = -5; i <= 5; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1.15 + (Math.abs(i) % 2) * 0.35, 8, 6), foamMat);
    puff.scale.set(1.5, 0.45, 0.9);
    puff.position.set((i / 5) * (halfW - 1.2), 0.05, 0);
    crestGroup.add(puff);
  }
  wg.add(crestGroup);

  // Roaring plunge-pool mist clouds at bottom of drop
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.42
  });
  const poolGroup = new THREE.Group();
  poolGroup.position.copy(botPos);
  poolGroup.rotation.y = Math.atan2(botS.flatTan.x, botS.flatTan.z);
  for (let i = -4; i <= 4; i++) {
    const mist = new THREE.Mesh(new THREE.SphereGeometry(2.1 + (i % 2) * 0.55, 8, 8), mistMat);
    mist.scale.set(1.6, 0.62, 1.15);
    mist.position.set((i / 4) * (halfW - 1.5), 0.35, 0);
    poolGroup.add(mist);
  }
  wg.add(poolGroup);

  // Twin dramatic side-cliff cascading waterfall sheets flanking the plunge!
  const sheetMat = new THREE.MeshBasicMaterial({
    color: isLantern ? 0x67e8f9 : 0xbae6fd,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide
  });
  [-1, 1].forEach((side) => {
    const { pos: wfPos, sample: wfS } = game.getWorldPos(uMid, side * (halfW + 3.2), 0);
    const wfHeight = isLantern ? 12.0 : 18.0;
    const wfGroup = new THREE.Group();
    wfGroup.position.set(wfPos.x, wfPos.y + wfHeight * 0.45, wfPos.z);
    wfGroup.rotation.y = Math.atan2(wfS.flatTan.x, wfS.flatTan.z) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);

    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(5.6, wfHeight), sheetMat);
    wfGroup.add(sheet);
    const baseFoam = new THREE.Mesh(new THREE.SphereGeometry(2.4, 8, 8), foamMat);
    baseFoam.scale.set(1.3, 0.5, 1.0);
    baseFoam.position.set(0, -wfHeight * 0.45, -0.8);
    wfGroup.add(baseFoam);
    wg.add(wfGroup);
  });

  // Register a fast turquoise boost current down the waterfall chute with animated chevrons!
  const { pos: bPos, sample: bS } = game.getWorldPos(uMid, 0, 0.14);
  const bg = new THREE.Group();
  bg.position.copy(bPos);
  bg.rotation.order = 'YXZ';
  bg.rotation.y = Math.atan2(bS.flatTan.x, bS.flatTan.z);
  bg.rotation.x = Math.asin(THREE.MathUtils.clamp(-bS.tangent.y, -0.5, 0.5));
  const streamMat = new THREE.MeshBasicMaterial({
    color: isLantern ? 0xfef08a : 0x38bdf8,
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide
  });
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 1.05, 20), streamMat);
  strip.rotation.x = -Math.PI / 2;
  bg.add(strip);

  const chevrons = new THREE.Group();
  const arrowMat = new THREE.MeshBasicMaterial({
    color: isLantern ? 0xfef08a : 0xe0f2fe,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide
  });
  for (let c = 0; c < 4; c++) {
    const arr = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.55, 3), arrowMat);
    arr.rotation.x = -Math.PI / 2;
    arr.rotation.z = -Math.PI / 2;
    arr.position.set(0, 0.06, -6.0 + c * 4.0);
    chevrons.add(arr);
  }
  bg.add(chevrons);
  wg.add(bg);
  game.boostStreams.push({
    u: uMid,
    lat: 0,
    halfWidth: halfW * 0.58,
    halfLenMeters: 15,
    chevrons,
    group: bg
  });
}

/**
 * Helper: Build smooth, non-folding river water surface + terraced banks/cliffs!
 * Clamps outer cliff width safely to avoid inner-bend triangle fold-over.
 */
function buildRiverAndBanksRibbon(game, wg, theme = 'canyon') {
  const isLantern = theme === 'lantern';
  const segs = 280;
  const halfW = game.riverWidth * 0.5;

  // 1. Vibrant GLSL Water Ribbon
  const waterPos = [];
  const waterUvs = [];
  const waterIdx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const s = game.sampleRiverAtU(u);
    const leftP = s.point.clone().addScaledVector(s.right, -halfW - 0.5);
    const rightP = s.point.clone().addScaledVector(s.right, halfW + 0.5);
    waterPos.push(leftP.x, leftP.y, leftP.z, rightP.x, rightP.y, rightP.z);
    waterUvs.push(0, u * 44, 1, u * 44);
    if (i < segs) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      // Upward-facing (+Y) winding for right = (-flatTan.z, 0, flatTan.x)
      waterIdx.push(a, b, c, b, d, c);
    }
  }
  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(waterPos, 3));
  waterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(waterUvs, 2));
  waterGeo.setIndex(waterIdx);
  waterGeo.computeVertexNormals();

  game.waterUniforms = {
    uTime: { value: 0 },
    uShallow: { value: new THREE.Color(isLantern ? 0x0e7490 : 0x06b6d4) },
    uDeep: { value: new THREE.Color(isLantern ? 0x0f172a : 0x0369a1) },
    uFoam: { value: new THREE.Color(isLantern ? 0xfef3c7 : 0xe0f2fe) }
  };

  const waterMat = new THREE.ShaderMaterial({
    uniforms: game.waterUniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying float vSlope;
      void main() {
        vUv = uv;
        vSlope = clamp(1.0 - abs(normal.y), 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vSlope;
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uFoam;
      float hash2(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }
      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        float edge = abs(vUv.x - 0.5) * 2.0;
        vec2 flowUv = vec2(vUv.x * 5.0, vUv.y * 1.4 - uTime * 2.4);
        float n1 = noise2(flowUv);
        float n2 = noise2(flowUv * 2.1 + vec2(n1 * 0.8, -uTime * 1.3));
        vec3 col = mix(uDeep, uShallow, 0.35 + 0.55 * n1);
        float streak = smoothstep(0.62, 0.90, n2);
        col = mix(col, uFoam, streak * (0.28 + vSlope * 0.62));
        float bankFoam = smoothstep(0.84, 0.99, edge) * (0.5 + 0.5 * n2);
        col = mix(col, uFoam, bankFoam * 0.72);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  wg.add(waterMesh);
  game.waterMesh = waterMesh;

  // 2. Non-folding Terraced Banks & Canyon Cliffs (clamped lateral offset <= 28m!)
  const bankProfile = isLantern
    ? [
      [0.0, -0.6],
      [1.2, 1.6],
      [4.5, 1.85],   // Stone festival promenade
      [10.5, 2.1],
      [20.0, 6.2],
      [28.0, 12.0]
    ]
    : [
      [0.0, -0.6],
      [1.8, 1.8],
      [6.5, 4.8],    // Red-rock ledge
      [13.5, 13.5],  // Canyon cliff wall
      [22.0, 21.0],
      [30.0, 27.5]
    ];

  const bankMat = new THREE.MeshStandardMaterial({
    color: isLantern ? 0x3e4756 : 0xb45309,
    roughness: 0.88,
    flatShading: true
  });
  const topTrimMat = new THREE.MeshStandardMaterial({
    color: isLantern ? 0x6b5b4d : 0x4d7c0f,
    roughness: 0.84
  });

  [-1, 1].forEach((side) => {
    const verts = [];
    const idxs = [];
    const P = bankProfile.length;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const s = game.sampleRiverAtU(u);
      const curv = game.trackSpline ? Math.abs(game.trackSpline.curvatureAt(u)) : 0;
      // Dynamically tighten outer cliff width on bends so inner triangles NEVER fold over!
      const safeMaxExtra = curv > 0.002 ? Math.min(28.0, Math.max(8.0, (0.78 / curv) - halfW)) : 28.0;
      const scaleOut = Math.min(1.0, safeMaxExtra / 28.0);
      for (let p = 0; p < P; p++) {
        const extra = bankProfile[p][0] * scaleOut;
        const hBase = bankProfile[p][1];
        const jitter = (!isLantern && p >= 2) ? Math.sin(u * 95 + p * 2.1 + side) * 1.4 : 0;
        const wp = s.point.clone().addScaledVector(s.right, side * (halfW + extra));
        wp.y += hBase + jitter;
        verts.push(wp.x, wp.y, wp.z);
      }
      if (i < segs) {
        for (let p = 0; p < P - 1; p++) {
          const a = i * P + p;
          const b = a + 1;
          const c = (i + 1) * P + p;
          const d = c + 1;
          if (side > 0) idxs.push(a, b, c, b, d, c);
          else idxs.push(a, c, b, b, c, d);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idxs);
    g.computeVertexNormals();
    wg.add(new THREE.Mesh(g, bankMat));

    // Scenic top curb / parapet wall along river edge (Lantern uses continuous stone quay curb built below)
    if (!isLantern) {
      for (let i = 6; i < segs - 4; i += 6) {
        const u = i / segs;
        const { pos, sample } = game.getWorldPos(u, side * (halfW + 1.4), 1.9);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 6.2), topTrimMat);
        rail.position.copy(pos);
        rail.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
        wg.add(rail);
      }
    }
  });
}

/**
 * Helper: Build Golden Star / Floating Lantern Collectibles (guaranteed conflict-free!)
 */
function buildCollectibleArcs(game, wg, list, theme = 'canyon') {
  const isLantern = theme === 'lantern';
  const mat = new THREE.MeshStandardMaterial({
    color: isLantern ? 0xfef08a : 0xfacc15,
    emissive: isLantern ? 0xf59e0b : 0xd97706,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.45
  });
  const geo = isLantern ? new THREE.SphereGeometry(0.72, 10, 10) : new THREE.OctahedronGeometry(0.85, 0);

  list.forEach((item, idx) => {
    const h = item.yOffset ?? 1.25;
    const { pos } = game.getWorldPos(item.u, item.lat, h);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    wg.add(mesh);
    game.collectibles.push({
      id: idx,
      u: item.u,
      lat: item.lat,
      baseY: pos.y,
      pos: pos.clone(),
      group: mesh,
      mesh,
      isLotus: isLantern,
      collected: false,
      collectedBy: new Set()
    });
  });
}

/**
 * Helper: Build Scenic Rocks / Boulders in open water
 */
function buildRiverBoulders(game, wg, list, theme = 'canyon') {
  const rockMat = new THREE.MeshStandardMaterial({
    color: theme === 'lantern' ? 0x475569 : 0x78716c,
    roughness: 0.88,
    flatShading: true
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: theme === 'lantern' ? 0x15803d : 0x65a30d,
    roughness: 0.85
  });
  list.forEach((b, idx) => {
    const r = b.radius || 1.65;
    const { pos } = game.getWorldPos(b.u, b.lat, 0.25);
    const g = new THREE.Group();
    g.position.copy(pos);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), rockMat);
    rock.scale.set(1.1, 0.82, 1.05);
    g.add(rock);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.65, 8, 6), mossMat);
    cap.scale.set(1.1, 0.35, 1.0);
    cap.position.y = r * 0.55;
    g.add(cap);
    wg.add(g);
    game.obstacles.push({
      id: idx,
      u: b.u,
      lat: b.lat,
      radius: r,
      group: g,
      pos: pos.clone()
    });
  });
}

/**
 * Helper: Build Clean Rotating Sweeper Arm (guaranteed in open water!)
 */
function buildCleanSweeper(game, wg, cfg, theme = 'canyon', id = 0) {
  const isLantern = theme === 'lantern';
  const armLen = cfg.armLen || 7.5;
  const { pos } = game.getWorldPos(cfg.u, cfg.lat, 0);

  const baseGroup = new THREE.Group();
  baseGroup.position.copy(pos);
  const hubMat = new THREE.MeshStandardMaterial({ color: isLantern ? 0x991b1b : 0x57534e, roughness: 0.65 });
  const armMat = new THREE.MeshStandardMaterial({ color: isLantern ? 0xd97706 : 0x92400e, roughness: 0.6 });
  const tipMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 2.2, 10), hubMat);
  hub.position.y = 0.85;
  baseGroup.add(hub);

  const rotor = new THREE.Group();
  rotor.position.y = 1.15;
  const arm1 = new THREE.Mesh(new THREE.BoxGeometry(armLen * 2, 0.52, 0.62), armMat);
  const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, armLen * 2), armMat);
  rotor.add(arm1, arm2);
  [[-armLen, 0], [armLen, 0], [0, -armLen], [0, armLen]].forEach(([tx, tz]) => {
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), tipMat);
    tip.position.set(tx, 0, tz);
    rotor.add(tip);
  });
  baseGroup.add(rotor);
  wg.add(baseGroup);

  game.rotatingObstacles.push({
    id,
    u: cfg.u,
    lat: cfg.lat,
    pierRadius: 1.25,
    armLen,
    rotSpeed: cfg.speed || 1.45,
    angle: cfg.phase || 0,
    spinner: rotor,
    group: baseGroup
  });
}

// =============================================================================
// REBUILT MAP 1: 🏔️ HẺM NÚI HOÀNG HÔN V2 (SUNSET WATERFALL CANYON)
// =============================================================================
export function buildRebuiltCanyonMap(game) {
  const wg = game.worldGroup;
  const track = getTrackData('canyon');
  game.applyTrackData(track);

  // 1. Sunset Sky, Sun & Atmospheric Lighting
  if (typeof game.buildSkyAndSun === 'function') game.buildSkyAndSun();

  // 2. Smooth Non-Folding River & Red-Rock Canyon Cliffs
  buildRiverAndBanksRibbon(game, wg, 'canyon');

  // 3. 3 REAL ROARING WATERFALL PLUNGES (100% aligned with track vertical drops!)
  (track.waterfallDrops || []).forEach((drop) => {
    buildTrackWaterfallPlunge(game, wg, drop, 'canyon');
  });

  // 4. Crystal Lantern Cavern (u: 0.66..0.77, high +12.5m arch, ZERO waterfalls poking through!)
  const [caveStart, caveEnd] = track.caveSpan || [0.66, 0.77];
  const halfW = game.riverWidth * 0.5;
  const caveMat = new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.9, flatShading: true });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.85,
    roughness: 0.2
  });
  const amethystMat = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: 0x7e22ce,
    emissiveIntensity: 0.8,
    roughness: 0.25
  });
  const archSteps = 16;
  for (let i = 0; i <= archSteps; i++) {
    const u = THREE.MathUtils.lerp(caveStart, caveEnd, i / archSteps);
    const { pos, sample } = game.getWorldPos(u, 0, 0);
    const archG = new THREE.Group();
    archG.position.copy(pos);
    archG.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(halfW + 1.8, 3.2, 7, 16, Math.PI),
      caveMat
    );
    arch.position.y = 0.2;
    archG.add(arch);

    // Glowing crystals hanging from ceiling & flanking walls
    [-halfW + 1.5, 0, halfW - 1.5].forEach((cx, ci) => {
      const crys = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.8, 5), (i + ci) % 2 === 0 ? crystalMat : amethystMat);
      crys.position.set(cx, ci === 1 ? 13.8 : 6.5, 0);
      crys.rotation.z = ci === 1 ? Math.PI : (cx > 0 ? 0.5 : -0.5);
      archG.add(crys);
    });
    wg.add(archG);
  }

  // 5. Scenic Pines, Sunset Palms, Wooden Suspension Bridge & Cliff Boulders
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82, flatShading: true });
  const autumnMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.8, flatShading: true });
  for (let i = 0; i < 64; i++) {
    const u = 0.04 + (i / 64) * 0.90;
    if (u > caveStart - 0.015 && u < caveEnd + 0.015) continue;
    const side = i % 2 === 0 ? 1 : -1;
    const latOff = side * (halfW + 4.8 + (i % 3) * 2.4);
    const { pos } = game.getWorldPos(u, latOff, 3.6 + (i % 3) * 1.4);
    const tG = new THREE.Group();
    tG.position.copy(pos);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 3.2, 6), trunkMat);
    trunk.position.y = 1.6;
    const foliage = new THREE.Mesh(new THREE.ConeGeometry(2.1, 5.2, 6), i % 3 === 0 ? autumnMat : pineMat);
    foliage.position.y = 4.6;
    tG.add(trunk, foliage);
    wg.add(tG);
  }

  // Overhead Suspension Bridge at u = 0.49 (clear of Plunge #2 and Pendulum #1)
  {
    const { pos, sample } = game.getWorldPos(0.49, 0, 10.2);
    const br = new THREE.Group();
    br.position.copy(pos);
    br.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(game.riverWidth + 10, 0.6, 3.2), trunkMat);
    br.add(deck);
    [-1.4, 1.4].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(game.riverWidth + 10, 0.35, 0.25), autumnMat);
      rail.position.set(0, 1.4, rz);
      br.add(rail);
    });
    wg.add(br);
  }

  // 6. CONFLICT-FREE SET-PIECE OBSTACLES & RAMPS (Verified Zero Overlap!)
  // Zone 1 (0.06..0.12): Opening Boost Ramp #1 into Plunge #1
  buildPitchedJumpRamp(game, wg, { u: 0.105, lat: -3.5, halfW: 2.5, halfLen: 2.2, lipHeight: 1.05, isTrickRamp: true }, 'canyon');

  // Zone 2 (0.20..0.34): Emerald Split Island (u: 0.24..0.31, lat: 0 ± 2.8)
  buildSplitIsland(game, wg, { uStart: 0.24, uEnd: 0.31, latCenter: 0.0, halfWidth: 2.8 }, 'canyon');
  // Left lane (lat = -8.5): Jump Ramp #2! Right lane (lat = +8.5): Breakable Turbo Barricade!
  buildPitchedJumpRamp(game, wg, { u: 0.275, lat: -8.5, halfW: 2.4, halfLen: 2.2, lipHeight: 1.05 }, 'canyon');
  buildBreakableBarricade(game, wg, { u: 0.275, lat: 8.5, halfW: 3.1 }, 'canyon', 0);

  // Zone 3 (0.36..0.46): Floodgate #1 (u = 0.37) -> Ramp #3 at Plunge #2 crest (u = 0.415)
  buildFloodgate(game, wg, { u: 0.37, numBays: 3, speed: 1.35, basePhase: 0.4 }, 'canyon', 0);
  buildPitchedJumpRamp(game, wg, { u: 0.412, lat: 4.0, halfW: 2.5, halfLen: 2.2, lipHeight: 1.1, isTrickRamp: true }, 'canyon');

  // Zone 4 (0.50..0.64): Pendulum #1 (u = 0.52) -> Rolling Barrels (0.55..0.59) -> Water Spout Slalom (0.61..0.635)
  buildRiverPendulum(game, wg, { u: 0.52, latCenter: 0, archHalfW: 11.5, pivotY: 10.2, armLen: 8.9, speed: 1.9, phase: 0.2 }, 'canyon', 0);
  buildRollingBarrels(game, wg, { uStart: 0.55, uEnd: 0.595, latCenter: -5.5, swayAmp: 3.2, speedU: 0.022, phase: 0.0 }, 'canyon', 0);
  buildRollingBarrels(game, wg, { uStart: 0.55, uEnd: 0.595, latCenter: 5.5, swayAmp: 3.2, speedU: 0.022, phase: 3.1 }, 'canyon', 1);
  buildWaterSpout(game, wg, { u: 0.612, lat: -5.5, radius: 2.1, phase: 0.0 });
  buildWaterSpout(game, wg, { u: 0.625, lat: 4.5, radius: 2.1, phase: 2.1 });
  buildWaterSpout(game, wg, { u: 0.638, lat: -2.0, radius: 2.1, phase: 4.2 });

  // Zone 5 (0.66..0.77): Crystal Cavern — Open Ramp #4 + Clean Sweeper #1
  buildPitchedJumpRamp(game, wg, { u: 0.695, lat: 0.0, halfW: 2.6, halfLen: 2.2, lipHeight: 1.05 }, 'canyon');
  buildCleanSweeper(game, wg, { u: 0.74, lat: 3.5, armLen: 7.4, speed: 1.5, phase: 0.5 }, 'canyon', 0);

  // Zone 6 (0.79..0.93): Plunge #3 Ramp #5 (u = 0.805) -> Breakable Turbo Gate (u = 0.88) -> Pendulum #2 (u = 0.915)
  buildPitchedJumpRamp(game, wg, { u: 0.802, lat: -3.5, halfW: 2.6, halfLen: 2.2, lipHeight: 1.12, isTrickRamp: true }, 'canyon');
  buildBreakableBarricade(game, wg, { u: 0.885, lat: 0.0, halfW: 3.6 }, 'canyon', 1);
  buildRiverPendulum(game, wg, { u: 0.915, latCenter: 0, archHalfW: 11.5, pivotY: 10.2, armLen: 8.9, speed: 2.15, phase: 1.6 }, 'canyon', 1);

  // Scenic Boulders strictly outside islands/ramps/floodgates
  buildRiverBoulders(game, wg, [
    { u: 0.075, lat: 6.5, radius: 1.8 },
    { u: 0.205, lat: -6.8, radius: 1.85 },
    { u: 0.340, lat: 5.8, radius: 1.75 },
    { u: 0.478, lat: -6.2, radius: 1.85 },
    { u: 0.780, lat: 6.8, radius: 1.8 },
    { u: 0.868, lat: -7.5, radius: 1.8 }
  ], 'canyon');

  // Golden Stars along jump lines & clean racing lanes (ZERO buried in islands!)
  buildCollectibleArcs(game, wg, [
    { u: 0.085, lat: -3.5, yOffset: 1.2 },
    { u: 0.115, lat: -3.5, yOffset: 2.6 },
    { u: 0.265, lat: -8.5, yOffset: 1.2 },
    { u: 0.285, lat: -8.5, yOffset: 2.5 },
    { u: 0.275, lat: 8.5, yOffset: 1.3 },
    { u: 0.422, lat: 4.0, yOffset: 2.7 },
    { u: 0.575, lat: 0.0, yOffset: 1.2 },
    { u: 0.705, lat: 0.0, yOffset: 2.5 },
    { u: 0.812, lat: -3.5, yOffset: 2.8 },
    { u: 0.885, lat: 0.0, yOffset: 1.5 },
    { u: 0.935, lat: 0.0, yOffset: 1.2 }
  ], 'canyon');

  buildTurnChevronSigns(game, wg, 0xfacc15, '#1e293b');
  if (typeof game.buildStartAndFinishGates === 'function') game.buildStartAndFinishGates();
}

// =============================================================================
// REBUILT MAP 2: 🏮 LỄ HỘI HOA ĐĂNG PHỐ CỔ V2 (IMPERIAL LANTERN CANAL & WEIRS)
// =============================================================================
export function buildRebuiltLanternMap(game) {
  const wg = game.worldGroup;
  const track = getTrackData('lantern');
  game.applyTrackData(track);

  const halfW = game.riverWidth * 0.5;

  // 1. Moonlit Festival Sky Dome & Harvest Moon
  const skyGeo = new THREE.SphereGeometry(950, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uMoonDir: { value: new THREE.Vector3(-0.22, 0.30, -0.92).normalize() }
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uMoonDir;
      varying vec3 vWorldDir;
      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 horizon = vec3(0.14, 0.17, 0.38);
        vec3 zenith = vec3(0.03, 0.05, 0.16);
        vec3 col = mix(horizon, zenith, smoothstep(0.45, 0.92, h));
        float moonDot = max(dot(dir, uMoonDir), 0.0);
        col += vec3(0.85, 0.78, 0.98) * pow(moonDot, 8.0) * 0.36;
        col += vec3(1.0, 0.93, 0.72) * smoothstep(0.994, 0.998, moonDot) * 1.4;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  game.skyDome = new THREE.Mesh(skyGeo, skyMat);
  wg.add(game.skyDome);

  // 2. Smooth Non-Folding Imperial Canal & Stone Promenades
  buildRiverAndBanksRibbon(game, wg, 'lantern');

  // 3. 3 BRAND-NEW SCULPTED LOTUS STONE WEIR WATERFALLS!
  (track.weirDrops || []).forEach((drop) => {
    buildTrackWaterfallPlunge(game, wg, drop, 'lantern');
  });

  // 4. Bustling, Dense, Layered Hội An Ancient Town Skyline along BOTH Riverbanks!
  // Warm lantern-lit ochre/cream/terracotta plaster (subtle warm emissive so facades glow richly at night!)
  const wallMats = [
    new THREE.MeshStandardMaterial({ color: 0xebb134, emissive: 0x4a2a08, emissiveIntensity: 0.55, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ color: 0xf0c96e, emissive: 0x452b0d, emissiveIntensity: 0.50, roughness: 0.80 }),
    new THREE.MeshStandardMaterial({ color: 0xd98a3b, emissive: 0x42200a, emissiveIntensity: 0.52, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ color: 0xf4deb0, emissive: 0x3d2a12, emissiveIntensity: 0.48, roughness: 0.82 })
  ];
  const stonePlinthMat = new THREE.MeshStandardMaterial({ color: 0x57606f, roughness: 0.86 });
  const quayStoneMat = new THREE.MeshStandardMaterial({ color: 0x69707d, roughness: 0.84 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x4a2511, emissive: 0x1a0b04, emissiveIntensity: 0.35, roughness: 0.76 });
  const timberLightMat = new THREE.MeshStandardMaterial({ color: 0x7c4522, emissive: 0x241206, emissiveIntensity: 0.38, roughness: 0.74 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xa61e1e, emissive: 0x3b0808, emissiveIntensity: 0.45, roughness: 0.62 });
  const tileRoofMat = new THREE.MeshStandardMaterial({ color: 0x7a281e, emissive: 0x1f0805, emissiveIntensity: 0.35, roughness: 0.74 });
  const tileRoofDarkMat = new THREE.MeshStandardMaterial({ color: 0x4f211c, emissive: 0x160705, emissiveIntensity: 0.30, roughness: 0.78 });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x3b1c15, roughness: 0.70 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x784205, emissiveIntensity: 0.55, metalness: 0.45, roughness: 0.32 });
  const winGlowWarmMat = new THREE.MeshBasicMaterial({ color: 0xffdf7a });
  const winGlowSoftMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
  const winGlowAmberMat = new THREE.MeshBasicMaterial({ color: 0xfdb44b });
  const willowLeafMat = new THREE.MeshStandardMaterial({ color: 0x1c5c3a, emissive: 0x091f14, emissiveIntensity: 0.45, roughness: 0.82 });
  const willowLightMat = new THREE.MeshStandardMaterial({ color: 0x2f8252, emissive: 0x0d2918, emissiveIntensity: 0.45, roughness: 0.78 });
  const hillFoliageMat = new THREE.MeshStandardMaterial({ color: 0x183d32, emissive: 0x071713, emissiveIntensity: 0.40, roughness: 0.88 });
  const blossomPinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0x5c1839, emissiveIntensity: 0.55, roughness: 0.66 });
  const bougPinkMat = new THREE.MeshStandardMaterial({ color: 0xe11d74, emissive: 0x520b2b, emissiveIntensity: 0.55, roughness: 0.64 });
  const bougCoralMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x591220, emissiveIntensity: 0.52, roughness: 0.64 });
  const lanternPalette = [0xff4b4b, 0xffa62b, 0xff7aa2, 0xffe066, 0x38d9f5];
  const lanternMats = lanternPalette.map((c) => new THREE.MeshBasicMaterial({ color: c }));
  const lanternCapMat = new THREE.MeshStandardMaterial({ color: 0xe69f1a, metalness: 0.35, roughness: 0.38 });
  const cordMat = new THREE.MeshBasicMaterial({ color: 0x1e1b18 });
  const skyLanternMat = new THREE.MeshBasicMaterial({ color: 0xffd275, transparent: true, opacity: 0.90 });

  // Deterministic PRNG so town clustering feels naturally varied & hand-crafted
  let lSeed = 202607;
  const lRand = () => {
    lSeed = (lSeed * 1664525 + 1013904223) >>> 0;
    return lSeed / 4294967296;
  };

  // Helper: pitched Hội An clay-tile roof (two sloped overhanging eaves + ridge beam + golden upturned tips)
  const addPitchedTileRoof = (parent, widthX, lengthZ, baseY, peakH, mat, withGoldTips = false) => {
    const halfX = widthX * 0.5;
    const slopeLen = Math.hypot(halfX, peakH);
    const slopeAng = Math.atan2(peakH, halfX);
    [-1, 1].forEach((s) => {
      const plane = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.42, 0.24, lengthZ), mat);
      plane.position.set(s * (halfX * 0.5), baseY + peakH * 0.5, 0);
      plane.rotation.z = -s * slopeAng;
      parent.add(plane);
    });
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, lengthZ + 0.4), ridgeMat);
    ridge.position.set(0, baseY + peakH + 0.08, 0);
    parent.add(ridge);
    if (withGoldTips) {
      [-lengthZ * 0.5 - 0.15, lengthZ * 0.5 + 0.15].forEach((rz) => {
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 5), goldMat);
        finial.position.set(0, baseY + peakH + 0.38, rz);
        parent.add(finial);
      });
    }
  };

  // Helper: sculpted silk lantern with gold caps & tassel
  const createSilkLantern = (r, matIdx) => {
    const lg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 6), lanternMats[matIdx % lanternMats.length]);
    body.scale.set(0.92, 1.24, 0.92);
    lg.add(body);
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.42, r * 0.48, r * 0.22, 6), lanternCapMat);
    topCap.position.y = r * 1.15;
    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.42, r * 0.36, r * 0.22, 6), lanternCapMat);
    botCap.position.y = -r * 1.15;
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.09, r * 0.14, r * 0.68, 5), lanternMats[0]);
    tassel.position.y = -r * 1.55;
    lg.add(topCap, botCap, tassel);
    return lg;
  };

  // Helper: weeping willow or glowing blossom tree
  const createRiversideTree = (canalDirX, isBlossom, seedIdx) => {
    const tg = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.48, 3.9, 6), timberMat);
    trunk.position.y = 1.95;
    trunk.rotation.z = -canalDirX * 0.18;
    tg.add(trunk);

    const puffs = [
      [canalDirX * 0.7, 4.5, 0.0, 2.5, 1.65],
      [canalDirX * 1.6, 3.8, -1.25, 1.85, 1.50],
      [canalDirX * 1.4, 3.9, 1.35, 1.90, 1.45],
      [-canalDirX * 0.5, 5.1, 0.3, 2.0, 1.45],
      [canalDirX * 2.1, 3.1, 0.15, 1.35, 1.35]
    ];
    puffs.forEach(([ox, oy, oz, r, sy], pi) => {
      const m = isBlossom
        ? (pi % 3 === 0 ? willowLightMat : blossomPinkMat)
        : (pi % 2 === 0 ? willowLeafMat : willowLightMat);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 6), m);
      puff.scale.set(1.0, sy / r, 1.0);
      puff.position.set(ox, oy, oz);
      tg.add(puff);
    });
    const boughLantern = createSilkLantern(0.36, seedIdx);
    boughLantern.position.set(canalDirX * 2.25, 2.55, 0.1);
    tg.add(boughLantern);
    return tg;
  };

  // Helper: moored traditional Hội An wooden sampan with bamboo awning & glowing bow lamp
  const createMooredSampan = (seedIdx) => {
    const sampan = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.44, 3.8), timberLightMat);
    hull.position.y = 0.15;
    const bowF = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.15, 4), timberLightMat);
    bowF.rotation.x = Math.PI / 2;
    bowF.rotation.y = Math.PI / 4;
    bowF.position.set(0, 0.18, 2.45);
    const bowB = bowF.clone();
    bowB.rotation.x = -Math.PI / 2;
    bowB.position.set(0, 0.18, -2.45);
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.8, 7, 1, false, 0, Math.PI), tileRoofDarkMat);
    canopy.rotation.z = Math.PI / 2;
    canopy.rotation.y = Math.PI / 2;
    canopy.position.set(0, 0.44, -0.1);
    const bowLamp = createSilkLantern(0.24, seedIdx);
    bowLamp.position.set(0, 0.82, 2.1);
    sampan.add(hull, bowF, bowB, canopy, bowLamp);
    return sampan;
  };

  // Helper: build one varied Hội An building (archetype 0 = 2-story shophouse, 1 = 1-story tea house, 2 = 3-story Hội Quán pagoda)
  const createHoiAnBuilding = (archetype, canalDirX, idx) => {
    const house = new THREE.Group();
    const wX = archetype === 2 ? 6.4 : (5.0 + lRand() * 1.4);
    const lenZ = archetype === 2 ? 8.2 : (5.4 + lRand() * 2.4);
    const h1 = archetype === 1 ? 3.1 : 3.4;
    const h2 = archetype === 0 ? (2.6 + lRand() * 0.7) : (archetype === 2 ? 3.1 : 0);
    const h3 = archetype === 2 ? 2.5 : 0;
    const totalH = h1 + h2;
    const frontX = canalDirX * (wX * 0.5);

    // Stone plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(wX + 0.55, 0.7, lenZ + 0.35), stonePlinthMat);
    plinth.position.y = 0.30;
    house.add(plinth);

    // Main plaster body
    const wallMat = wallMats[idx % wallMats.length];
    const body = new THREE.Mesh(new THREE.BoxGeometry(wX, totalH, lenZ), wallMat);
    body.position.y = 0.60 + totalH * 0.5;
    house.add(body);

    // Dark timber corner columns (or crimson pillars for Hội Quán Guildhall!)
    const colMat = archetype === 2 ? crimsonMat : timberMat;
    [-lenZ * 0.47, lenZ * 0.47].forEach((cz) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.36, totalH + 0.12, 0.36), colMat);
      col.position.set(frontX + canalDirX * 0.04, 0.60 + totalH * 0.5, cz);
      house.add(col);
    });
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(wX + 0.4, 0.26, lenZ + 0.3), colMat);
    cornice.position.y = 0.60 + h1;
    house.add(cornice);

    // Ground-floor warm glowing shopfront + vertical wooden lattice
    const shopW = lenZ * (archetype === 1 ? 0.78 : 0.68);
    const shopFrame = new THREE.Mesh(new THREE.BoxGeometry(0.20, 2.35, shopW), timberMat);
    shopFrame.position.set(frontX + canalDirX * 0.05, 0.60 + 1.25, 0);
    const glowM = (idx % 3 === 0) ? winGlowAmberMat : winGlowWarmMat;
    const shopGlow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.95, shopW - 0.5), glowM);
    shopGlow.position.set(frontX + canalDirX * 0.11, 0.60 + 1.22, 0);
    house.add(shopFrame, shopGlow);
    for (let m = -1; m <= 1; m++) {
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.02, 0.14), timberMat);
      mul.position.set(frontX + canalDirX * 0.13, 0.60 + 1.22, m * (shopW * 0.22));
      house.add(mul);
    }

    // Overhanging ground-floor veranda awning roof
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, lenZ + 0.45), tileRoofDarkMat);
    awning.position.set(frontX + canalDirX * 0.72, 0.60 + h1 - 0.18, 0);
    awning.rotation.z = -canalDirX * 0.32;
    house.add(awning);

    // 2nd floor protruding wooden balcony, railings & warm glowing shuttered windows
    if (h2 > 0) {
      const balcFloor = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.18, lenZ * 0.88), timberLightMat);
      balcFloor.position.set(frontX + canalDirX * 0.66, 0.60 + h1 + 0.08, 0);
      const balcRail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, lenZ * 0.88), colMat);
      balcRail.position.set(frontX + canalDirX * 1.28, 0.60 + h1 + 0.90, 0);
      house.add(balcFloor, balcRail);
      for (let bp = -2; bp <= 2; bp++) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.12), colMat);
        post.position.set(frontX + canalDirX * 1.28, 0.60 + h1 + 0.48, bp * (lenZ * 0.19));
        house.add(post);
      }
      [-lenZ * 0.22, lenZ * 0.22].forEach((wz) => {
        const uFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.52, 1.48), timberMat);
        uFrame.position.set(frontX + canalDirX * 0.05, 0.60 + h1 + h2 * 0.52, wz);
        const uGlow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.20, 1.12), winGlowSoftMat);
        uGlow.position.set(frontX + canalDirX * 0.10, 0.60 + h1 + h2 * 0.52, wz);
        house.add(uFrame, uGlow);
      });
    }

    // Main pitched Hội An clay-tile roof
    const mainRoofMat = (idx % 2 === 0) ? tileRoofMat : tileRoofDarkMat;
    addPitchedTileRoof(house, wX + 2.2, lenZ + 1.0, 0.60 + totalH - 0.06, 1.65 + (archetype === 1 ? 0.2 : 0.35), mainRoofMat, archetype === 2);

    // 3rd-story tiered pagoda lantern tower for Hội Quán Guildhall
    if (h3 > 0) {
      const topBody = new THREE.Mesh(new THREE.BoxGeometry(wX * 0.64, h3, lenZ * 0.62), crimsonMat);
      topBody.position.y = 0.60 + totalH + 1.35 + h3 * 0.5;
      house.add(topBody);
      const topGlow = new THREE.Mesh(new THREE.BoxGeometry(wX * 0.66, h3 * 0.52, lenZ * 0.40), winGlowSoftMat);
      topGlow.position.y = 0.60 + totalH + 1.35 + h3 * 0.5;
      house.add(topGlow);
      addPitchedTileRoof(house, wX * 0.88 + 1.5, lenZ * 0.72 + 0.8, 0.60 + totalH + 1.35 + h3 - 0.05, 1.45, tileRoofMat, true);
    }

    // Hanging glowing silk lanterns under every veranda eave
    [-lenZ * 0.30, 0, lenZ * 0.30].forEach((lz, li) => {
      if (archetype === 0 && li === 1) return;
      const porchLantern = createSilkLantern(0.36, idx + li * 2);
      porchLantern.position.set(frontX + canalDirX * 1.25, 0.60 + h1 - 0.82, lz);
      house.add(porchLantern);
    });

    // Vibrant Hội An magenta/coral bougainvillea vines cascading over balconies & eaves
    if (idx % 2 === 0) {
      const fMat = idx % 4 === 0 ? bougPinkMat : bougCoralMat;
      const zBias = (idx % 3 - 1) * (lenZ * 0.22);
      for (let f = 0; f < 5; f++) {
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.48 + (f % 2) * 0.20, 6, 5), fMat);
        bloom.position.set(
          frontX + canalDirX * (1.12 + (f % 2) * 0.26),
          0.60 + h1 + 0.55 - f * 0.26,
          zBias + (f - 2) * 0.62
        );
        house.add(bloom);
      }
      const vineLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.62, 6, 5), willowLightMat);
      vineLeaf.position.set(frontX + canalDirX * 0.95, 0.60 + h1 + 0.62, zBias);
      house.add(vineLeaf);
    }

    return { group: house, lenZ };
  };

  // A. Walk BOTH riverbanks independently in meters so streetfronts are rich, dense & organically clustered!
  const totalLen = Math.max(400, game.riverLength || 900);
  const weirSpans = (track.weirDrops || []).map((d) => [d.uStart - 0.015, d.uEnd + 0.015]);
  const nearWeir = (u) => weirSpans.some(([a, b]) => u >= a && u <= b);

  [-1, 1].forEach((side) => {
    const canalDirX = side > 0 ? 1 : -1;
    let sDist = 22 + (side > 0 ? 3.5 : 0);
    let slotIdx = side > 0 ? 1 : 0;
    let clusterLeft = 3 + Math.floor(lRand() * 2); // 3-4 dense buildings per street block!

    while (sDist < totalLen - 30) {
      const u = THREE.MathUtils.clamp(sDist / totalLen, 0.025, 0.965);
      const curv = game.trackSpline ? Math.abs(game.trackSpline.curvatureAt(u)) : 0;
      const inWeir = nearWeir(u);

      if (inWeir || clusterLeft <= 0) {
        // Scenic breathing pocket: weeping willow / cherry blossom garden + moored sampan!
        const { pos: tPos, sample: tS } = game.getWorldPos(u, side * (halfW + 4.8 + lRand() * 1.4), 1.9);
        const treeG = createRiversideTree(canalDirX, slotIdx % 3 === 0, slotIdx);
        treeG.position.copy(tPos);
        treeG.rotation.y = Math.atan2(tS.flatTan.x, tS.flatTan.z);
        wg.add(treeG);

        // Add moored wooden sampan gently docked near the tree courtyard (outside racing lane)
        if (!inWeir && slotIdx % 2 === 0) {
          const { pos: sPos } = game.getWorldPos(u, side * (halfW + 0.15), 0.08);
          const sampan = createMooredSampan(slotIdx + 2);
          sampan.position.copy(sPos);
          sampan.rotation.y = Math.atan2(tS.flatTan.x, tS.flatTan.z) + (lRand() - 0.5) * 0.14;
          wg.add(sampan);
        }

        sDist += inWeir ? 13.5 : (8.5 + lRand() * 3.5);
        if (!inWeir) clusterLeft = 3 + Math.floor(lRand() * 3); // next dense block of 3-5 shophouses
      } else {
        // Dense Hội An shophouse block (varied heights, widths & slight organic setback)
        const archetype = (slotIdx % 7 === 0) ? 2 : (slotIdx % 4 === 1 ? 1 : 0);
        const setback = 5.4 + (archetype === 2 ? 0.9 : 0) + (lRand() - 0.5) * 1.1;
        const { pos, sample } = game.getWorldPos(u, side * (halfW + setback), 1.85);
        const built = createHoiAnBuilding(archetype, canalDirX, slotIdx);
        built.group.position.copy(pos);
        built.group.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
        wg.add(built.group);

        // Tight urban Hội An spacing (0.6..2.0m alley gap between neighboring shophouses; slightly wider on tight bends)
        const bendExtra = curv > 0.008 ? 2.4 : 0;
        sDist += built.lenZ + 0.8 + lRand() * 1.6 + bendExtra;
        clusterLeft--;
      }
      slotIdx++;
    }

    // B. Continuous Carved Stone Quay Promenade + Warm Lantern Bollards + Floating Lotus Lanterns!
    const quayStep = 14.5;
    for (let qs = 20; qs < totalLen - 24; qs += quayStep) {
      const u = qs / totalLen;
      const { pos: qPos, sample: qS } = game.getWorldPos(u, side * (halfW + 1.45), 1.65);
      const qg = new THREE.Group();
      qg.position.copy(qPos);
      qg.rotation.y = Math.atan2(qS.flatTan.x, qS.flatTan.z);

      // Low carved stone waterfront balustrade rail
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 11.2), quayStoneMat);
      rail.position.y = 0.35;
      qg.add(rail);

      // Warm wooden lantern post arching over the canal
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.5, 6), timberMat);
      post.position.y = 1.25;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.10, 0.10), timberMat);
      arm.position.set(canalDirX * 0.36, 2.42, 0);
      const qLantern = createSilkLantern(0.30, Math.floor(qs));
      qLantern.position.set(canalDirX * 0.72, 1.98, 0);
      qg.add(post, arm, qLantern);
      wg.add(qg);

      // Glowing floating lotus flower lantern drifting peacefully near the bank (safely outside boat line)
      if (Math.floor(qs) % 2 === 0 && !nearWeir(u)) {
        const { pos: lPos } = game.getWorldPos(u, side * (halfW - 0.95), 0.08);
        const lotus = new THREE.Group();
        lotus.position.copy(lPos);
        const petal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.22, 0.16, 6), lanternMats[(Math.floor(qs) + 2) % lanternMats.length]);
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), winGlowSoftMat);
        core.position.y = 0.14;
        lotus.add(petal, core);
        wg.add(lotus);
      }
    }

    // C. 2nd-Tier Hillside Ancient Rooftops, Temples & Lush Dark-Emerald Trees (eliminates bare grey hills!)
    for (let hs = 28; hs < totalLen - 34; hs += 18.5) {
      const u = hs / totalLen;
      const curv = game.trackSpline ? Math.abs(game.trackSpline.curvatureAt(u)) : 0;
      if (curv > 0.011) continue; // Keep tight inner bends uncluttered
      const hLat = side * (halfW + 15.0 + lRand() * 4.5);
      const { pos: hPos, sample: hS } = game.getWorldPos(u, hLat, 4.6 + lRand() * 1.8);
      const hg = new THREE.Group();
      hg.position.copy(hPos);
      hg.rotation.y = Math.atan2(hS.flatTan.x, hS.flatTan.z);

      if (Math.floor(hs) % 3 === 0) {
        // Tiered Hillside Temple / Pagoda Silhouette with warm glowing upper windows
        const bw = 6.2, bl = 7.4, bh = 5.4;
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bl), wallMats[Math.floor(hs) % wallMats.length]);
        b1.position.y = bh * 0.5;
        const w1 = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.12, 1.3, bl * 0.55), winGlowWarmMat);
        w1.position.y = bh * 0.62;
        hg.add(b1, w1);
        addPitchedTileRoof(hg, bw + 2.4, bl + 1.4, bh - 0.1, 2.0, tileRoofDarkMat, true);
      } else {
        // Layered dark-emerald hillside pine/banyan tree grove
        for (let k = -1; k <= 1; k++) {
          const r = 2.6 + lRand() * 1.6;
          const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 6), k === 0 ? willowLeafMat : hillFoliageMat);
          dome.scale.set(1.1, 1.25, 1.1);
          dome.position.set((lRand() - 0.5) * 2.4, r * 0.85, k * 3.1);
          hg.add(dome);
        }
      }
      wg.add(hg);
    }
  });

  // D. Warm Glowing Floating Sky Lanterns (Đèn Trời) rising into the night sky above the canal!
  for (let sl = 0; sl < 56; sl++) {
    const u = 0.03 + (sl / 56) * 0.92;
    const lat = (lRand() - 0.5) * (game.riverWidth + 24);
    const alt = 13.5 + lRand() * 19.0;
    const { pos } = game.getWorldPos(u, lat, alt);
    const slMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.28, 0.72, 6), skyLanternMat);
    slMesh.position.copy(pos);
    wg.add(slMesh);
  }

  // E. Overhead Hội An Covered Bridges (Chùa Cầu) & Catenary Silk Lantern Garlands!
  for (let g = 0; g < 15; g++) {
    const u = 0.05 + g * 0.062;
    const { pos, sample } = game.getWorldPos(u, 0, 0);
    const arch = new THREE.Group();
    arch.position.copy(pos);
    arch.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

    if (g % 3 === 0) {
      // Grand Hội An Chùa Cầu (Japanese Covered Bridge): timber piers + glowing gallery windows + double-tiered clay-tile roof!
      [-halfW - 1.5, halfW + 1.5].forEach((px) => {
        const ped = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.2, 2.4), stonePlinthMat);
        ped.position.set(px, 1.0, 0);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 10.6, 8), crimsonMat);
        col.position.set(px, 6.4, 0);
        arch.add(ped, col);
      });
      const bridgeW = game.riverWidth + 5.6;
      const deckBeam = new THREE.Mesh(new THREE.BoxGeometry(bridgeW, 0.85, 2.4), timberMat);
      deckBeam.position.y = 10.2;
      const galleryBody = new THREE.Mesh(new THREE.BoxGeometry(bridgeW - 1.2, 2.0, 1.9), crimsonMat);
      galleryBody.position.y = 11.45;
      arch.add(deckBeam, galleryBody);
      // Warm lit paper-window gallery bays spanning across the covered bridge
      for (let b = -3; b <= 3; b++) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.15, 2.02), winGlowWarmMat);
        win.position.set((b / 3.4) * (halfW - 1.0), 11.55, 0);
        arch.add(win);
      }
      // Double-tiered overhanging clay-tile pagoda roof over the bridge
      const lowerEave = new THREE.Mesh(new THREE.BoxGeometry(bridgeW + 1.8, 0.42, 3.4), tileRoofMat);
      lowerEave.position.y = 12.62;
      const upperEave = new THREE.Mesh(new THREE.BoxGeometry(bridgeW * 0.70, 0.48, 2.5), tileRoofDarkMat);
      upperEave.position.y = 13.38;
      const goldRidge = new THREE.Mesh(new THREE.BoxGeometry(bridgeW * 0.66, 0.30, 0.44), goldMat);
      goldRidge.position.y = 13.85;
      arch.add(lowerEave, upperEave, goldRidge);
    }

    // Catenary dark cord cable + 7 sculpted silk lanterns draped across canal
    const spanW = halfW - 1.0;
    for (let k = -3; k <= 3; k++) {
      const lx = (k / 3) * spanW;
      const sag = (1 - (k * k) / 9) * 1.45;
      const ly = 9.4 - sag;
      const lantern = createSilkLantern(0.60, g + k + 6);
      lantern.position.set(lx, ly - 0.55, 0);
      arch.add(lantern);

      if (k < 3) {
        const nx = ((k + 1) / 3) * spanW;
        const ny = 9.4 - (1 - ((k + 1) * (k + 1)) / 9) * 1.45;
        const dx = nx - lx;
        const dy = ny - ly;
        const segLen = Math.hypot(dx, dy);
        const cord = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.08, 0.08), cordMat);
        cord.position.set((lx + nx) * 0.5, (ly + ny) * 0.5, 0);
        cord.rotation.z = Math.atan2(dy, dx);
        arch.add(cord);
      }
    }
    wg.add(arch);
  }

  // Detailed Twin Illuminated Wooden Waterwheels flanking Weir #2 Terrace (u = 0.515)
  const wheelWoodMat = new THREE.MeshStandardMaterial({ color: 0x925414, emissive: 0x261204, emissiveIntensity: 0.35, roughness: 0.72 });
  [-1, 1].forEach((side) => {
    const { pos, sample } = game.getWorldPos(0.515, side * (halfW + 1.9), 3.6);
    const wGroup = new THREE.Group();
    wGroup.position.copy(pos);
    wGroup.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z) + Math.PI / 2;

    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.36, 8, 20), wheelWoodMat);
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.22, 6, 16), timberMat);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.5, 10), timberMat);
    hub.rotation.x = Math.PI / 2;
    wGroup.add(outerRim, innerRim, hub);

    for (let sp = 0; sp < 8; sp++) {
      const a = (sp / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.24, 8.2, 0.24), timberMat);
      spoke.rotation.z = a;
      wGroup.add(spoke);
      const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 1.35), wheelWoodMat);
      paddle.position.set(Math.cos(a) * 4.25, Math.sin(a) * 4.25, 0);
      paddle.rotation.z = a;
      wGroup.add(paddle);
    }
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.2, 0.55), timberMat);
    leg.position.set(0, -2.5, side > 0 ? 0.85 : -0.85);
    wGroup.add(leg);
    wg.add(wGroup);
  });

  // 5. CONFLICT-FREE SET-PIECE OBSTACLES & RAMPS (Verified Zero Overlap!)
  // Zone 1 (0.06..0.19): Opening Ramp #1 right at Stone Weir #1 crest (u = 0.145)
  buildPitchedJumpRamp(game, wg, { u: 0.142, lat: 0.0, halfW: 2.7, halfLen: 2.2, lipHeight: 1.08, isTrickRamp: true }, 'lantern');

  // Zone 2 (0.25..0.38): Floating Market Split Island #1 (u: 0.27..0.35, lat: 0 ± 2.9)
  buildSplitIsland(game, wg, { uStart: 0.27, uEnd: 0.35, latCenter: 0.0, halfWidth: 2.9 }, 'lantern');
  // Left channel (lat = -9.2): Ramp #2; Right channel (lat = +9.2): Breakable Bamboo Barricade!
  buildPitchedJumpRamp(game, wg, { u: 0.31, lat: -9.2, halfW: 2.5, halfLen: 2.2, lipHeight: 1.05 }, 'lantern');
  buildBreakableBarricade(game, wg, { u: 0.31, lat: 9.2, halfW: 3.3 }, 'lantern', 0);

  // Zone 3 (0.40..0.50): Imperial Floodgate #1 (u = 0.405) -> Weir #2 Ramp #3 (u = 0.445)
  buildFloodgate(game, wg, { u: 0.405, numBays: 3, speed: 1.38, basePhase: 1.1 }, 'lantern', 0);
  buildPitchedJumpRamp(game, wg, { u: 0.442, lat: -4.2, halfW: 2.6, halfLen: 2.2, lipHeight: 1.1, isTrickRamp: true }, 'lantern');

  // Zone 4 (0.54..0.74): Swinging Lantern Pendulum (u = 0.56) -> Clean Open Sweeper (u = 0.625) -> Rolling Lantern Barrels (0.67..0.73)
  buildRiverPendulum(game, wg, { u: 0.56, latCenter: 0, archHalfW: 12.2, pivotY: 10.4, armLen: 9.1, speed: 1.95, phase: 0.5 }, 'lantern', 0);
  buildCleanSweeper(game, wg, { u: 0.625, lat: -3.2, armLen: 7.8, speed: -1.45, phase: 0.0 }, 'lantern', 0);
  buildRollingBarrels(game, wg, { uStart: 0.665, uEnd: 0.725, latCenter: -6.2, swayAmp: 3.2, speedU: 0.021, phase: 0.4 }, 'lantern', 0);
  buildRollingBarrels(game, wg, { uStart: 0.665, uEnd: 0.725, latCenter: 6.2, swayAmp: 3.2, speedU: 0.021, phase: 3.5 }, 'lantern', 1);

  // Zone 5 (0.75..0.83): Floating Market Split Island #2 (u: 0.76..0.82, lat: 0 ± 2.8) — ZERO sweepers or barrels inside!
  buildSplitIsland(game, wg, { uStart: 0.76, uEnd: 0.82, latCenter: 0.0, halfWidth: 2.8 }, 'lantern');
  buildWaterSpout(game, wg, { u: 0.785, lat: -9.5, radius: 2.0, phase: 0.0 });
  buildBreakableBarricade(game, wg, { u: 0.79, lat: 9.5, halfW: 3.2 }, 'lantern', 1);

  // Zone 6 (0.84..0.94): Final Dragon Weir #3 Ramp #4 (u = 0.85) -> Finale Water Spouts (u = 0.915)
  buildPitchedJumpRamp(game, wg, { u: 0.848, lat: 3.5, halfW: 2.7, halfLen: 2.2, lipHeight: 1.12, isTrickRamp: true }, 'lantern');
  buildWaterSpout(game, wg, { u: 0.912, lat: -5.5, radius: 2.1, phase: 1.2 });
  buildWaterSpout(game, wg, { u: 0.922, lat: 5.5, radius: 2.1, phase: 3.4 });

  // Canal Rocks strictly outside islands/ramps
  buildRiverBoulders(game, wg, [
    { u: 0.09, lat: -7.5, radius: 1.8 },
    { u: 0.225, lat: 6.8, radius: 1.85 },
    { u: 0.525, lat: 7.2, radius: 1.8 },
    { u: 0.742, lat: 0.0, radius: 1.75 }
  ], 'lantern');

  // Floating Golden Lotus Lanterns along clean lines & jump arcs!
  buildCollectibleArcs(game, wg, [
    { u: 0.10, lat: 0.0, yOffset: 1.2 },
    { u: 0.152, lat: 0.0, yOffset: 2.7 },
    { u: 0.30, lat: -9.2, yOffset: 1.2 },
    { u: 0.32, lat: -9.2, yOffset: 2.6 },
    { u: 0.31, lat: 9.2, yOffset: 1.4 },
    { u: 0.452, lat: -4.2, yOffset: 2.7 },
    { u: 0.595, lat: 5.2, yOffset: 1.2 },
    { u: 0.695, lat: 0.0, yOffset: 1.2 },
    { u: 0.79, lat: 9.5, yOffset: 1.4 },
    { u: 0.858, lat: 3.5, yOffset: 2.8 },
    { u: 0.935, lat: 0.0, yOffset: 1.2 }
  ], 'lantern');

  buildTurnChevronSigns(game, wg, 0xfef08a, '#450a0a');
  if (typeof game.buildStartAndFinishGates === 'function') game.buildStartAndFinishGates();
}
