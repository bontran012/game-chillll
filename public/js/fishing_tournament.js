import * as THREE from '/three/build/three.module.js';
import { CozyCharacter } from './character.js?v=7.1';

// =========================================================================
// CUỘC THI CÂU CÁ 3D — VỊNH NGỌC BÍCH (EMERALD FISHING LAGOON)
// Dedicated scenic 3D tournament arena with crystal GLSL water, 4 lantern
// piers, twin waterfalls, sakura & torii islets, golden fish hotspots,
// 3 animated 3D AI rival anglers, and transparent multi-criteria scoring!
// =========================================================================

export const TOURNAMENT_DURATION_SEC = 150; // 2 phút 30 giây

export const RARITY_POINTS = {
  common:    { pts: 15,  label: 'Phổ biến',    color: '#64748b', bg: '#f1f5f9' },
  uncommon:  { pts: 35,  label: 'Đặc biệt',    color: '#0284c7', bg: '#e0f2fe' },
  rare:      { pts: 75,  label: 'Quý hiếm',    color: '#7c3aed', bg: '#f3e8ff' },
  epic:      { pts: 140, label: 'Cực phẩm',    color: '#d97706', bg: '#fef3c7' },
  legendary: { pts: 260, label: 'Huyền thoại', color: '#dc2626', bg: '#fee2e2' }
};

export function getWeightBonus(weightKg) {
  const kg = Number(weightKg) || 0;
  if (kg >= 20.0) return { pts: 110, tier: 'Khổng lồ (≥20kg)' };
  if (kg >= 10.0) return { pts: 65,  tier: 'Rất lớn (10–19.9kg)' };
  if (kg >= 5.0)  return { pts: 35,  tier: 'Cá lớn (5–9.9kg)' };
  if (kg >= 1.0)  return { pts: 15,  tier: 'Cỡ vừa (1–4.9kg)' };
  return { pts: 5, tier: 'Cỡ nhỏ (<1kg)' };
}

export function getQuantityMilestoneBonus(count) {
  if (count >= 12) return { pts: 150, label: 'Mốc 12+ con (+150đ)' };
  if (count >= 8)  return { pts: 80,  label: 'Mốc 8+ con (+80đ)' };
  if (count >= 5)  return { pts: 40,  label: 'Mốc 5+ con (+40đ)' };
  return { pts: 0, label: 'Chưa đạt mốc (5 con: +40đ)' };
}

export function calculateFishPoints(fish) {
  const rInfo = RARITY_POINTS[fish.rarity] || RARITY_POINTS.common;
  const wInfo = getWeightBonus(fish.weightKg);
  const qtyPts = 10; // +10 điểm cơ bản mỗi con câu được
  const total = rInfo.pts + wInfo.pts + qtyPts;
  return {
    rarityPts: rInfo.pts,
    rarityLabel: rInfo.label,
    rarityColor: rInfo.color,
    weightPts: wInfo.pts,
    weightTier: wInfo.tier,
    qtyPts,
    total
  };
}

export function computeContestantBreakdown(catches, isBiggestWinner = false) {
  let rarityTotal = 0;
  let weightTotal = 0;
  let qtyBaseTotal = 0;
  let totalKg = 0;
  let biggestKg = 0;
  let biggestName = '—';
  const speciesSet = new Set();
  const rarityCounts = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 };

  for (const c of catches) {
    const p = calculateFishPoints(c);
    rarityTotal += p.rarityPts;
    weightTotal += p.weightPts;
    qtyBaseTotal += p.qtyPts;
    const kg = Number(c.weightKg) || 0;
    totalKg += kg;
    if (kg > biggestKg) {
      biggestKg = kg;
      biggestName = `${c.emoji || '🐟'} ${c.name}`;
    }
    speciesSet.add(c.id || c.name);
    if (rarityCounts[c.rarity] !== undefined) rarityCounts[c.rarity]++;
  }

  const count = catches.length;
  const milestone = getQuantityMilestoneBonus(count);
  const varietyCount = speciesSet.size;
  const varietyBonus = varietyCount >= 4 ? (varietyCount - 3) * 15 : 0;
  const biggestBonus = (isBiggestWinner && biggestKg > 0) ? 50 : 0;
  const grandTotal = rarityTotal + weightTotal + qtyBaseTotal + milestone.pts + varietyBonus + biggestBonus;

  return {
    count,
    totalKg: Number(totalKg.toFixed(2)),
    biggestKg: Number(biggestKg.toFixed(2)),
    biggestName,
    rarityTotal,
    weightTotal,
    qtyBaseTotal,
    milestonePts: milestone.pts,
    milestoneLabel: milestone.label,
    varietyCount,
    varietyBonus,
    biggestBonus,
    rarityCounts,
    grandTotal
  };
}

export class FishingTournamentGame {
  constructor(scene, camera, getLootFn, world = null) {
    this.scene = scene;
    this.camera = camera;
    this.getLootFn = getLootFn;
    this.world = world;

    this.group = new THREE.Group();
    this.group.visible = false;
    this.scene.add(this.group);

    this.isActive = false;
    this.phase = 'READY'; // READY | RUNNING | FINISHED
    this.durationSec = TOURNAMENT_DURATION_SEC;
    this.timeLeft = this.durationSec;
    this.animTime = 0;

    this.playerCatches = [];
    this.rivals = [];
    this.rivalMeshes = [];
    this.waterUniforms = null;
    this.waterfallSheets = [];
    this.floatingBoats = [];
    this.seagulls = [];
    this.lanternGlows = [];
    this.petals = [];
    this.fishShadows = [];
    this.splashParticles = [];

    // Fair equal-chance lagoon water everywhere (no hotspot bonus bias)
    this.hotspot = { active: false, x: 0, z: 0, radius: 0, timer: 0, group: null, ringMesh: null };
    this.remoteHumanContestants = []; // Synchronized real players in same tournament room

    // Walkable arena bounds (4 scenic piers + circular outer timber promenade)
    // Inner crystal lagoon: radius ~13.5m centered at (0, 0), surrounded by circular boardwalk R = 14.2..17.6
    // Plus 4 piers extending inward from the boardwalk toward the lagoon center!
    this.lagoonRadius = 13.6;
    this.boardwalkInnerR = 13.8;
    this.boardwalkOuterR = 17.6;
    this.pierDefs = [
      { id: 'south', label: 'Cầu Câu Nam (Bạn)', x0: -2.4, x1: 2.4, z0: 6.2,  z1: 14.8, playerPier: true },
      { id: 'north', label: 'Cầu Câu Bắc',       x0: -2.6, x1: 2.6, z0: -14.8, z1: -6.4 },
      { id: 'east',  label: 'Cầu Câu Đông',      x0: 6.2,  x1: 14.8, z0: -2.2, z1: 2.2 },
      { id: 'west',  label: 'Cầu Câu Tây',       x0: -14.8, x1: -6.2, z0: -2.2, z1: 2.2 }
    ];

    this.onHUDUpdate = null;
    this.onFinish = null;
    this.onRivalCatch = null;

    this.buildArena();
    this.buildRivalAnglers();
  }

  // =========================================================================
  // 1. BUILD GORGEOUS 3D EMERALD LAGOON ARENA
  // =========================================================================
  buildArena() {
    // 1A. Shimmering Turquoise GLSL Lagoon Water (Radius 95m extends seamlessly to horizon!)
    const waterGeo = new THREE.CircleGeometry(95, 72);
    waterGeo.rotateX(-Math.PI / 2);

    this.waterUniforms = {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color(0x2dd4bf) },
      uDeepColor: { value: new THREE.Color(0x0369a1) },
      uFoamColor: { value: new THREE.Color(0xe0f2fe) },
      uSunDir: { value: new THREE.Vector3(-0.45, 0.55, -0.7).normalize() }
    };

    const waterMat = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      transparent: true,
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float wave = sin(pos.x * 0.28 + uTime * 1.6) * 0.06
                     + cos(pos.z * 0.24 - uTime * 1.35) * 0.06
                     + sin((pos.x + pos.z) * 0.14 + uTime * 0.9) * 0.04;
          pos.y += wave;
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPos;
        uniform float uTime;
        uniform vec3 uShallowColor;
        uniform vec3 uDeepColor;
        uniform vec3 uFoamColor;
        uniform vec3 uSunDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 3; i++) {
            v += amp * vnoise(p);
            p = rot * p * 2.03 + vec2(1.7, 9.2);
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          float dist = length(vWorldPos.xz);
          // Rich jade-turquoise inside the lagoon, deeper sapphire further out
          float depthMix = smoothstep(4.5, 36.0, dist);
          vec3 col = mix(uShallowColor, uDeepColor, depthMix);

          // Organic multi-octave water caustics (no Cartesian grid dots!)
          vec2 uv1 = vWorldPos.xz * 0.24 + vec2(uTime * 0.14, -uTime * 0.11);
          vec2 uv2 = vWorldPos.xz * 0.31 + vec2(-uTime * 0.12, uTime * 0.16);
          float n1 = fbm(uv1);
          float n2 = fbm(uv2 + vec2(n1 * 1.15));
          float ridge = 1.0 - abs(n2 * 2.0 - 1.0);
          float caustic = smoothstep(0.68, 0.96, ridge) * (1.0 - smoothstep(14.0, 48.0, dist) * 0.65);
          col = mix(col, vec3(0.76, 0.98, 0.96), caustic * 0.28);

          // Soft organic surface wave shading
          float waveShade = fbm(vWorldPos.xz * 0.16 + vec2(uTime * 0.18, uTime * 0.09));
          col += (waveShade - 0.5) * vec3(0.06, 0.10, 0.11);

          // Foam ring hugging the circular boardwalk
          float angle = atan(vWorldPos.z, vWorldPos.x);
          float foamNoise = vnoise(vec2(angle * 7.0 + uTime * 0.4, dist * 1.2));
          float shoreFoam = exp(-pow(abs(dist - 13.85) * 1.55, 2.0)) * (0.42 + 0.55 * foamNoise);
          col = mix(col, uFoamColor, clamp(shoreFoam * 0.72, 0.0, 0.78));

          // Subtle organic sunlight shimmer (noise-warped, never polka-dotted!)
          float glintField = vnoise(vWorldPos.xz * 0.65 + vec2(uTime * 0.55, -uTime * 0.42))
                           * vnoise(vWorldPos.xz * 0.95 - vec2(uTime * 0.38, uTime * 0.51));
          float sparkle = smoothstep(0.66, 0.86, glintField);
          col += vec3(1.0, 0.96, 0.82) * sparkle * 0.28 * (1.0 - smoothstep(22.0, 70.0, dist));

          gl_FragColor = vec4(col, 0.93);
        }
      `
    });

    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = -0.22;
    this.group.add(waterMesh);

    // Sandy lagoon seabed underneath for crystal-clear depth look
    const seabed = new THREE.Mesh(
      new THREE.CircleGeometry(42, 48),
      new THREE.MeshLambertMaterial({ color: 0x0e7490 })
    );
    seabed.rotation.x = -Math.PI / 2;
    seabed.position.y = -1.6;
    this.group.add(seabed);

    // 1B. Grand Circular Timber Festival Boardwalk (Ring R = 13.7 .. 17.8, y = 0.0)
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xb97a45, roughness: 0.78 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.85 });
    const trimWoodMat = new THREE.MeshStandardMaterial({ color: 0xdba063, roughness: 0.72 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.55, roughness: 0.28 });

    // Solid circular deck ring
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, this.boardwalkOuterR + 0.2, 0, Math.PI * 2, false);
    const holePath = new THREE.Path();
    holePath.absarc(0, 0, this.boardwalkInnerR - 0.1, 0, Math.PI * 2, true);
    ringShape.holes.push(holePath);

    const ringGeo = new THREE.ExtrudeGeometry(ringShape, { depth: 0.36, bevelEnabled: false, curveSegments: 48 });
    ringGeo.rotateX(Math.PI / 2);
    const ringMesh = new THREE.Mesh(ringGeo, deckMat);
    ringMesh.position.y = 0.0;
    ringMesh.receiveShadow = true;
    this.group.add(ringMesh);
    this.walkableDeckMesh = ringMesh;

    // Decorative plank seams & outer timber railing posts + warm hanging festival lanterns!
    const POST_COUNT = 28;
    const postPositions = [];
    for (let i = 0; i < POST_COUNT; i++) {
      const a = (i / POST_COUNT) * Math.PI * 2;
      const rx = Math.cos(a) * (this.boardwalkOuterR - 0.15);
      const rz = Math.sin(a) * (this.boardwalkOuterR - 0.15);
      postPositions.push(new THREE.Vector3(rx, 2.7, rz));

      // Support piling down into water
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.2, 8), darkWoodMat);
      piling.position.set(rx, -0.9, rz);
      this.group.add(piling);

      // Outer railing post (every other post is a tall festival lantern pole!)
      const isTall = (i % 2 === 0);
      const postH = isTall ? 2.85 : 1.05;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, postH, 8), darkWoodMat);
      post.position.set(rx, postH / 2, rz);
      post.castShadow = true;
      this.group.add(post);

      if (isTall) {
        // Warm glowing paper festival lantern hanging slightly inward
        const lx = Math.cos(a) * (this.boardwalkOuterR - 0.55);
        const lz = Math.sin(a) * (this.boardwalkOuterR - 0.55);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.07), darkWoodMat);
        arm.position.set((rx + lx) * 0.5, 2.65, (rz + lz) * 0.5);
        arm.rotation.y = -a;
        this.group.add(arm);

        const lanternColors = [0xff6b6b, 0xffd166, 0x38bdf8, 0xf472b6, 0x34d399];
        const lCol = lanternColors[i % lanternColors.length];
        const lantern = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 10, 10),
          new THREE.MeshBasicMaterial({ color: lCol })
        );
        lantern.scale.set(0.88, 1.22, 0.88);
        lantern.position.set(lx, 2.34, lz);
        this.group.add(lantern);
        this.lanternGlows.push({ mesh: lantern, baseY: 2.34, phase: i * 0.7 });
      }
    }

    // Outer wooden handrail ring
    const railRing = new THREE.Mesh(
      new THREE.TorusGeometry(this.boardwalkOuterR - 0.15, 0.065, 8, 56),
      trimWoodMat
    );
    railRing.rotation.x = Math.PI / 2;
    railRing.position.y = 0.95;
    this.group.add(railRing);

    // Inner boardwalk curb trim
    const innerTrim = new THREE.Mesh(
      new THREE.TorusGeometry(this.boardwalkInnerR, 0.08, 8, 56),
      trimWoodMat
    );
    innerTrim.rotation.x = Math.PI / 2;
    innerTrim.position.y = 0.04;
    this.group.add(innerTrim);

    // 1C. Four Scenic Fishing Piers jutting inward into the Emerald Lagoon
    this.pierWalkables = [ringMesh];
    for (const p of this.pierDefs) {
      const pw = p.x1 - p.x0;
      const pd = p.z1 - p.z0;
      const cx = (p.x0 + p.x1) * 0.5;
      const cz = (p.z0 + p.z1) * 0.5;

      const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.36, pd), trimWoodMat);
      pierDeck.position.set(cx, -0.17, cz);
      pierDeck.receiveShadow = true;
      pierDeck.castShadow = true;
      this.group.add(pierDeck);
      this.pierWalkables.push(pierDeck);

      // Corner pilings + warm pier-tip lanterns
      const corners = [
        [p.x0 + 0.22, p.z0 + 0.22],
        [p.x1 - 0.22, p.z0 + 0.22],
        [p.x0 + 0.22, p.z1 - 0.22],
        [p.x1 - 0.22, p.z1 - 0.22]
      ];
      corners.forEach(([px, pz], ci) => {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 2.3, 8), darkWoodMat);
        pile.position.set(px, -0.75, pz);
        this.group.add(pile);

        // Tip bollards with golden cap
        const distFromCenter = Math.hypot(px, pz);
        if (distFromCenter < 9.5) {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), p.playerPier ? goldMat : new THREE.MeshBasicMaterial({ color: 0xfef08a }));
          cap.position.set(px, 0.45, pz);
          this.group.add(cap);
        }
      });

      // Decorative wooden bait bucket + tackle box on the side of each pier
      const bucket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.20, 0.36, 10),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 })
      );
      const bx = p.id === 'south' ? p.x1 - 0.45 : (p.id === 'north' ? p.x0 + 0.45 : cx);
      const bz = p.id === 'south' ? p.z0 + 1.1 : (p.id === 'north' ? p.z1 - 1.1 : p.z0 + 0.42);
      bucket.position.set(bx, 0.18, bz);
      this.group.add(bucket);
    }

    // 1D. Grand Festival Arch & Golden Trophy Pavilion on North Boardwalk (z = -16.8)
    const stageGroup = new THREE.Group();
    stageGroup.position.set(0, 0, -16.5);
    const stageBase = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.8, 0.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.75 })
    );
    stageBase.position.y = 0.25;
    stageGroup.add(stageBase);

    // 4 Red Festival Pillars + Curved Pagoda Roof
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.6 });
    [[-2.2, -1.8], [2.2, -1.8], [-2.2, 1.8], [2.2, 1.8]].forEach(([px, pz]) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.8, 10), redMat);
      col.position.set(px, 2.2, pz);
      col.castShadow = true;
      stageGroup.add(col);
    });
    const roof1 = new THREE.Mesh(new THREE.ConeGeometry(4.4, 1.6, 8), roofMat);
    roof1.position.y = 4.75;
    roof1.castShadow = true;
    stageGroup.add(roof1);
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.1, 8), roofMat);
    roof2.position.y = 5.8;
    stageGroup.add(roof2);
    const spire = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), goldMat);
    spire.position.y = 6.5;
    stageGroup.add(spire);

    // Giant Golden Fish Trophy Statue on Stage!
    const trophyPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 }));
    trophyPedestal.position.set(0, 0.95, 0);
    stageGroup.add(trophyPedestal);
    const trophyCup = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.22, 0.95, 14), goldMat);
    trophyCup.position.set(0, 1.9, 0);
    stageGroup.add(trophyCup);
    this.trophyMesh = trophyCup;

    this.group.add(stageGroup);

    // 1E. Lush Surrounding Emerald Cliffs + Twin Cascading Waterfalls!
    this.buildCliffWithWaterfall(-28, -26, 1.15, 0.65);
    this.buildCliffWithWaterfall(28, -26, 1.10, -0.65);

    // Outer scenic mountain silhouettes around the bay
    const mountainMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.92, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, flatShading: true });
    const outerIslets = [
      { x: -34, z: 4,   r: 8.5, h: 7.5, sakura: true,  torii: true },
      { x: 35,  z: 8,   r: 9.2, h: 8.8, sakura: true,  torii: false },
      { x: -25, z: 29,  r: 7.5, h: 6.2, sakura: false, torii: false },
      { x: 26,  z: 28,  r: 8.0, h: 6.8, sakura: true,  torii: false },
      { x: 0,   z: -38, r: 13.0, h: 14.5, sakura: true, torii: false }
    ];
    for (const isl of outerIslets) {
      const ig = new THREE.Group();
      ig.position.set(isl.x, -0.5, isl.z);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(isl.r * 0.78, isl.r, 1.6, 12), rockMat);
      base.position.y = 0.4;
      ig.add(base);

      const hill = new THREE.Mesh(new THREE.ConeGeometry(isl.r * 0.85, isl.h, 9), mountainMat);
      hill.position.y = 1.0 + isl.h * 0.48;
      ig.add(hill);

      // Trees on islet
      for (let t = 0; t < 4; t++) {
        const ta = (t / 4) * Math.PI * 2 + 0.5;
        const tr = isl.r * 0.42;
        const tree = this.createScenicTree(isl.sakura && t % 2 === 0);
        tree.position.set(Math.cos(ta) * tr, 1.1, Math.sin(ta) * tr);
        tree.scale.setScalar(0.95 + (t % 3) * 0.22);
        ig.add(tree);
      }

      // Red Torii Arch on West Sakura Islet!
      if (isl.torii) {
        const torii = new THREE.Group();
        torii.position.set(isl.r * 0.55, 1.2, 0);
        torii.rotation.y = Math.PI / 2;
        const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.2, 8), redMat);
        p1.position.set(-1.3, 2.1, 0);
        const p2 = p1.clone();
        p2.position.x = 1.3;
        const topBeam = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 0.4), redMat);
        topBeam.position.set(0, 4.2, 0);
        const subBeam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 0.26), redMat);
        subBeam.position.set(0, 3.4, 0);
        torii.add(p1, p2, topBeam, subBeam);
        ig.add(torii);
      }

      this.group.add(ig);
    }

    // 1F. Traditional Wooden Fishing Boats bobbing gently outside the boardwalk
    const boatConfigs = [
      { x: -21, z: -12, rot: 0.7 },
      { x: 22,  z: -10, rot: -0.9 },
      { x: -22, z: 16,  rot: 2.3 },
      { x: 21,  z: 18,  rot: -2.2 }
    ];
    for (let i = 0; i < boatConfigs.length; i++) {
      const bc = boatConfigs[i];
      const boat = this.createWoodenBoat();
      boat.position.set(bc.x, -0.08, bc.z);
      boat.rotation.y = bc.rot;
      this.group.add(boat);
      this.floatingBoats.push({ mesh: boat, baseY: -0.08, phase: i * 1.4 });
    }

    // 1G. Floating Lily Pads & Glowing Lotus Flowers inside the lagoon edges
    const lilyMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });
    const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, emissive: 0xf472b6, emissiveIntensity: 0.22 });
    const lilyAngles = [0.42, 0.65, 1.15, 2.02, 2.48, 3.65, 4.15, 5.18, 5.62];
    lilyAngles.forEach((a, idx) => {
      const lr = 10.6 + (idx % 3) * 0.9;
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 12, 1, false, 0, Math.PI * 1.82), lilyMat);
      pad.position.set(Math.cos(a) * lr, -0.15, Math.sin(a) * lr);
      pad.rotation.y = idx * 1.1;
      this.group.add(pad);

      if (idx % 2 === 0) {
        const lotus = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), lotusMat);
        lotus.scale.set(1.2, 0.65, 1.2);
        lotus.position.set(Math.cos(a) * lr, -0.04, Math.sin(a) * lr);
        this.group.add(lotus);
      }
    });

    // 1H. Eco-Island Identical Organic Fish Silhouettes swimming in the Crystal Lagoon!
    this.lakeFishPopulation = [];
    this.initLagoonFishPopulation();

    // 1I. Circling White Seagulls overhead + Drifting Sakura Petals
    const gullMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const lw = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.24), gullMat);
      lw.position.x = -0.42;
      const rw = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.24), gullMat);
      rw.position.x = 0.42;
      g.add(lw, rw);
      this.group.add(g);
      this.seagulls.push({
        group: g,
        lw,
        rw,
        radius: 16 + i * 3.5,
        height: 11.5 + (i % 3) * 2.5,
        angle: (i / 6) * Math.PI * 2,
        speed: 0.28 + (i % 3) * 0.07
      });
    }

    const petalMat = new THREE.MeshBasicMaterial({ color: 0xfbcfe8, side: THREE.DoubleSide });
    for (let i = 0; i < 36; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.12), petalMat);
      p.position.set((Math.random() - 0.5) * 44, 1.5 + Math.random() * 11, (Math.random() - 0.5) * 44);
      this.group.add(p);
      this.petals.push({
        mesh: p,
        speedY: 0.45 + Math.random() * 0.45,
        swayPhase: Math.random() * Math.PI * 2,
        driftX: 0.35 + Math.random() * 0.35
      });
    }
  }

  buildCliffWithWaterfall(cx, cz, scale, rotY) {
    const cg = new THREE.Group();
    cg.position.set(cx, -0.5, cz);
    cg.rotation.y = rotY;
    cg.scale.setScalar(scale);

    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92, flatShading: true });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.88, flatShading: true });

    const leftRock = new THREE.Mesh(new THREE.DodecahedronGeometry(6.8, 1), cliffMat);
    leftRock.scale.set(1.1, 2.2, 1.0);
    leftRock.position.set(-4.5, 6.2, 0);
    cg.add(leftRock);

    const rightRock = new THREE.Mesh(new THREE.DodecahedronGeometry(6.4, 1), cliffMat);
    rightRock.scale.set(1.1, 2.0, 1.0);
    rightRock.position.set(4.5, 5.8, 0.4);
    cg.add(rightRock);

    const centerCliff = new THREE.Mesh(new THREE.BoxGeometry(6.5, 11.5, 5.2), cliffMat);
    centerCliff.position.set(0, 5.6, -1.6);
    cg.add(centerCliff);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 9.0, 1.8, 9), mossMat);
    topCap.position.set(0, 11.5, -1.0);
    cg.add(topCap);

    // Sakura trees atop the cliff
    const t1 = this.createScenicTree(true);
    t1.position.set(-4.0, 12.2, -0.8);
    const t2 = this.createScenicTree(false);
    t2.position.set(4.2, 12.2, -1.2);
    cg.add(t1, t2);

    // Cascading Waterfall Sheet + Splash Foam
    const wfMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.86
    });
    const wfSheet = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 11.6, 1, 10), wfMat);
    wfSheet.position.set(0, 5.8, 1.15);
    cg.add(wfSheet);

    const foamRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.42, 8, 18),
      new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.78 })
    );
    foamRing.rotation.x = Math.PI / 2;
    foamRing.position.set(0, 0.45, 2.0);
    cg.add(foamRing);

    this.waterfallSheets.push({ sheet: wfSheet, foam: foamRing, phase: cx * 0.2 });
    this.group.add(cg);
  }

  createScenicTree(isSakura = false) {
    const tg = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.34, 2.8, 7),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
    );
    trunk.position.y = 1.4;
    tg.add(trunk);

    if (isSakura) {
      const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.85, flatShading: true });
      [[0, 3.4, 0, 1.8], [-1.1, 2.9, 0.6, 1.25], [1.1, 3.0, -0.5, 1.3]].forEach(([x, y, z, r]) => {
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), pinkMat);
        crown.position.set(x, y, z);
        tg.add(crown);
      });
    } else {
      const pineMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.88, flatShading: true });
      [
        [2.2, 2.2, 1.9],
        [3.3, 1.9, 1.5],
        [4.2, 1.5, 1.05]
      ].forEach(([y, h, r]) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), pineMat);
        cone.position.y = y;
        tg.add(cone);
      });
    }
    return tg;
  }

  createWoodenBoat() {
    const bg = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.52, 4.2), hullMat);
    hull.position.y = 0.1;
    bg.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.3, 4), hullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.12, 2.65);
    bg.add(bow);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    lantern.position.set(0, 1.05, 1.8);
    bg.add(lantern);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.0, 6), hullMat);
    pole.position.set(0, 0.55, 1.8);
    bg.add(pole);
    return bg;
  }

  // =========================================================================
  // 2. GOLDEN FISH HOTSPOT (VÙNG CÁ VÀNG — BONUS HIẾM & CÂN NẶNG!)
  // =========================================================================
  buildHotspotVisual() {
    const hg = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.75, 36), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.10;
    hg.add(ring);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.2, 28),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = -0.09;
    hg.add(innerRing);

    // Rising golden sparkle particles
    const sparkles = [];
    const spMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), spMat);
      const a = (i / 10) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 1.8, 0.2 + (i % 4) * 0.4, Math.sin(a) * 1.8);
      hg.add(sp);
      sparkles.push({ mesh: sp, angle: a, r: 1.0 + (i % 3) * 0.75, phase: i * 0.65 });
    }

    hg.visible = false;
    this.group.add(hg);
    this.hotspot.group = hg;
    this.hotspot.ringMesh = ring;
    this.hotspot.innerRing = innerRing;
    this.hotspot.sparkles = sparkles;
  }

  spawnNewHotspot() {
    // Spawn in an inviting sector reachable from the piers!
    const spots = [
      { x: 0,    z: 2.2 },
      { x: -3.2, z: 3.5 },
      { x: 3.4,  z: 3.4 },
      { x: -3.8, z: -2.8 },
      { x: 3.8,  z: -2.8 },
      { x: 0,    z: -2.6 }
    ];
    const pick = spots[Math.floor(Math.random() * spots.length)];
    this.hotspot.active = true;
    this.hotspot.x = pick.x;
    this.hotspot.z = pick.z;
    this.hotspot.radius = 4.6;
    this.hotspot.timer = 22.0;
    if (this.hotspot.group) {
      this.hotspot.group.position.set(pick.x, 0, pick.z);
      this.hotspot.group.visible = true;
    }
  }

  isPointInHotspot() {
    return false;
  }

  // =========================================================================
  // 3. THREE 3D ANIMATED AI RIVAL ANGLERS ON THE OTHER 3 PIERS
  // =========================================================================
  buildRivalAnglers() {
    const rivalConfigs = [
      {
        id: 'rival_cat',
        name: 'Mèo Ngư Phủ',
        emoji: '🐱',
        species: 'cat',
        color: '#f59e0b',
        rodSkin: 'coral',
        pos: { x: 0.0, y: 0, z: -7.1 },
        rotY: 0,
        skill: 0.92 // balanced competitive rival
      },
      {
        id: 'rival_bear',
        name: 'Gấu Biển Khơi',
        emoji: '🐻',
        species: 'bear',
        color: '#8b5a2b',
        rodSkin: 'gold_dragon',
        pos: { x: 7.0, y: 0, z: 0.0 },
        rotY: -Math.PI / 2,
        skill: 1.05 // strong rival
      },
      {
        id: 'rival_fox',
        name: 'Cáo Thần Câu',
        emoji: '🦊',
        species: 'fox',
        color: '#ea580c',
        rodSkin: 'starlight',
        pos: { x: -7.0, y: 0, z: 0.0 },
        rotY: Math.PI / 2,
        skill: 0.85 // friendly rival
      }
    ];

    this.rivals = [];
    for (const rc of rivalConfigs) {
      const char = new CozyCharacter({
        id: rc.id,
        name: rc.name,
        color: rc.color,
        avatarModel: rc.species,
        accessory: 'none',
        isSelf: false,
        rotation: rc.rotY
      });
      char.group.position.set(rc.pos.x, rc.pos.y, rc.pos.z);
      char.group.rotation.y = rc.rotY;
      if (char.targetPos) char.targetPos.set(rc.pos.x, rc.pos.y, rc.pos.z);
      char.targetRot = rc.rotY;
      char.setRodSkin(rc.rodSkin);
      char.setFishing(true);
      this.group.add(char.group);

      // Rival floating bobber & dynamic curved fishing line in front of their pier
      const dirX = Math.sin(rc.rotY);
      const dirZ = Math.cos(rc.rotY);
      const bobX = rc.pos.x + dirX * 3.8;
      const bobZ = rc.pos.z + dirZ * 3.8;
      const bobberGroup = new THREE.Group();
      bobberGroup.position.set(bobX, -0.14, bobZ);
      const topMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xff3333 })
      );
      const botMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.24, 16), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      bobberGroup.add(topMesh, botMesh, ringMesh);
      this.group.add(bobberGroup);

      const lineSegs = 12;
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((lineSegs + 1) * 3), 3));
      const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
      const lineMesh = new THREE.Line(lineGeo, lineMat);
      lineMesh.frustumCulled = false;
      this.group.add(lineMesh);

      this.rivals.push({
        ...rc,
        isActiveBot: true,
        char,
        bobberGroup,
        bobberRing: ringMesh,
        bobberBaseX: bobX,
        bobberBaseZ: bobZ,
        bobberX: bobX,
        bobberZ: bobZ,
        bobberDip: 0,
        lineMesh,
        lineSegs,
        aiState: 'WAIT', // WAIT | NIBBLE | REEL | RECOVER | CAST
        aiPhaseTimer: 0,
        catches: [],
        nextCatchTimer: 9 + Math.random() * 10
      });
    }
  }

  initLagoonFishPopulation() {
    if (this.lakeFishPopulation && this.lakeFishPopulation.length > 0) return;
    this.lakeFishPopulation = [];
    const buildShadow = (fData) => {
      if (this.world && typeof this.world.buildSingleFishShadowMesh === 'function') {
        return this.world.buildSingleFishShadowMesh(fData);
      }
      const group = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
      const bodyMesh = new THREE.Mesh(new THREE.CircleGeometry(0.28, 14), mat);
      bodyMesh.rotation.x = -Math.PI / 2;
      bodyMesh.scale.set(1.5, 0.55, 1);
      const tailGroup = new THREE.Group();
      group.add(bodyMesh, tailGroup);
      return { group, bodyMesh, tailGroup };
    };

    const lagoonFishList = [
      { id: 'clownfish', name: 'Cá Hề', shadowScale: 0.58, modelType: 'streamlined', startAngle: 0.3, orbitRadius: 4.2 },
      { id: 'goldfish', name: 'Cá Chép Vàng', shadowScale: 0.86, modelType: 'deep_bodied', startAngle: 1.0, orbitRadius: 5.4 },
      { id: 'black_bass', name: 'Cá Vược Đen', shadowScale: 1.06, modelType: 'streamlined', startAngle: 1.7, orbitRadius: 6.4 },
      { id: 'salmon', name: 'Cá Hồi Vàng', shadowScale: 1.28, modelType: 'streamlined', startAngle: 2.35, orbitRadius: 7.4 },
      { id: 'ancient_sturgeon', name: 'Cá Tầm Cổ Đại', shadowScale: 1.52, modelType: 'ancient_giant', startAngle: 3.1, orbitRadius: 8.6 },
      { id: 'koi_king', name: 'Cá Koi Hoàng Kim', shadowScale: 1.16, modelType: 'deep_bodied', startAngle: 3.8, orbitRadius: 4.8 },
      { id: 'silver_carp', name: 'Cá Trắm Bạc', shadowScale: 0.94, modelType: 'streamlined', startAngle: 4.45, orbitRadius: 6.9 },
      { id: 'blue_tang', name: 'Cá Đuôi Gai Xanh', shadowScale: 0.70, modelType: 'deep_bodied', startAngle: 5.15, orbitRadius: 3.9 },
      { id: 'golden_carp', name: 'Cá Chép Ngũ Sắc', shadowScale: 1.10, modelType: 'streamlined', startAngle: 5.75, orbitRadius: 9.2 },
      { id: 'giant_catfish', name: 'Cá Trê Khổng Lồ', shadowScale: 1.42, modelType: 'ancient_giant', startAngle: 0.7, orbitRadius: 9.8 }
    ];

    lagoonFishList.forEach((fData, idx) => {
      const shadowObj = buildShadow(fData);
      const group = shadowObj.group;
      const orbitRadius = fData.orbitRadius;
      const startAngle = fData.startAngle;
      group.position.set(Math.cos(startAngle) * orbitRadius, -0.118, Math.sin(startAngle) * orbitRadius);
      this.group.add(group);
      this.lakeFishPopulation.push({
        group,
        bodyMesh: shadowObj.bodyMesh,
        tailGroup: shadowObj.tailGroup,
        fishData: fData,
        state: 'FREE_SWIM',
        orbitRadius,
        orbitAngle: startAngle,
        swimSpeed: (0.26 + (idx % 3) * 0.06) * (idx % 2 === 0 ? 1 : -1),
        swimTime: Math.random() * 10,
        targetLocalX: 0,
        targetLocalZ: 0,
        nibbleCount: 0,
        nibbleTimer: 0
      });
    });
  }

  attractFishToBobber(targetWorldX, targetWorldZ, chosenLoot = null) {
    this.initLagoonFishPopulation();
    let bestFish = null;
    let bestDist = Infinity;
    for (const fish of this.lakeFishPopulation) {
      if (fish.state !== 'FREE_SWIM') continue;
      const d = Math.hypot(fish.group.position.x - targetWorldX, fish.group.position.z - targetWorldZ);
      if (d >= 2.2 && d <= 12.5 && d < bestDist) {
        bestDist = d;
        bestFish = fish;
      }
    }
    if (!bestFish) {
      bestFish = this.lakeFishPopulation.find(f => f.state === 'FREE_SWIM') || this.lakeFishPopulation[0];
    }
    if (chosenLoot) {
      bestFish.fishData = chosenLoot;
      const scale = Math.min(2.05, Math.max(0.45, chosenLoot.shadowScale ? chosenLoot.shadowScale * 0.78 : 0.90));
      bestFish.group.scale.setScalar(scale);
    }
    bestFish.state = 'APPROACHING_BAIT';
    bestFish.approachSpeed = 0.85 + Math.random() * 0.22;
    bestFish.targetLocalX = targetWorldX;
    bestFish.targetLocalZ = targetWorldZ;
    bestFish.targetX = targetWorldX;
    bestFish.targetZ = targetWorldZ;
    bestFish.nibbleCount = 0;
    bestFish.nibbleTimer = 0;
    bestFish.targetNibbles = 2 + Math.floor(Math.random() * 2);
    bestFish.didFakeOut = false;
    return bestFish;
  }

  updateLagoonFish(delta) {
    for (const fish of (this.lakeFishPopulation || [])) {
      fish.swimTime += delta;
      const isFrenzy = (fish.state === 'FIGHTING' && window.game && window.game.fishMood === 'FRENZY');
      const freq = isFrenzy ? 30 : (fish.state === 'FIGHTING' ? 14 : 8.5);
      if (fish.tailGroup) {
        fish.tailGroup.rotation.y = Math.sin(fish.swimTime * freq) * (isFrenzy ? 0.5 : 0.32);
      }
      if (fish.bodyMesh) {
        fish.bodyMesh.rotation.y = Math.sin(fish.swimTime * freq - 0.75) * (isFrenzy ? 0.14 : 0.075);
      }
      if (fish.state === 'FREE_SWIM' || fish.state === 'FLED') {
        if (fish.state === 'FLED') fish.state = 'FREE_SWIM';
        fish.orbitAngle += fish.swimSpeed * delta * 0.24;
        fish.group.position.x = Math.cos(fish.orbitAngle) * fish.orbitRadius;
        fish.group.position.z = Math.sin(fish.orbitAngle) * fish.orbitRadius;
        fish.group.position.y = -0.118 + Math.sin(fish.swimTime * 2.0) * 0.003;
        fish.group.rotation.y = Math.atan2(-Math.cos(fish.orbitAngle), -Math.sin(fish.orbitAngle)) + (fish.swimSpeed < 0 ? Math.PI : 0);
      }
    }
  }

  // =========================================================================
  // 4. WALKABLE COLLISION & WATER VALIDATION FOR TOURNAMENT LAGOON
  // =========================================================================
  isWalkablePoint(x, z) {
    // 1. On Circular Boardwalk ring (R = 14.0 .. 17.3)
    const r = Math.hypot(x, z);
    if (r >= this.boardwalkInnerR + 0.15 && r <= this.boardwalkOuterR - 0.35) {
      // Keep out of the North Trophy Stage pedestal
      if (z < -14.2 && Math.abs(x) < 3.4) return false;
      return true;
    }
    // 2. On any of the 4 scenic piers
    for (const p of this.pierDefs) {
      if (x >= p.x0 + 0.25 && x <= p.x1 - 0.25 && z >= p.z0 + 0.25 && z <= p.z1 - 0.25) {
        return true;
      }
    }
    return false;
  }

  resolveMovement(curX, curZ, moveX, moveZ) {
    const nx = curX + moveX;
    const nz = curZ + moveZ;
    if (this.isWalkablePoint(nx, nz)) return { x: nx, z: nz };
    if (this.isWalkablePoint(nx, curZ)) return { x: nx, z: curZ };
    if (this.isWalkablePoint(curX, nz)) return { x: curX, z: nz };
    return { x: curX, z: curZ };
  }

  isWaterPoint(tx, tz) {
    const r = Math.hypot(tx, tz);
    if (r > this.lagoonRadius - 0.5) return false;
    // Must not land on any pier deck
    for (const p of this.pierDefs) {
      if (tx >= p.x0 - 0.3 && tx <= p.x1 + 0.3 && tz >= p.z0 - 0.3 && tz <= p.z1 + 0.3) {
        return false;
      }
    }
    return true;
  }

  canPlayerFishAt(pPos) {
    const r = Math.hypot(pPos.x, pPos.z);
    // Anywhere on the 4 piers or along the inner rim of the boardwalk!
    if (r <= this.boardwalkInnerR + 2.4) return true;
    return false;
  }

  getValidWaterCastTarget(pPos, currentAngle) {
    // 1. Try casting in player's facing direction into open lagoon water
    const fx = Math.sin(currentAngle);
    const fz = Math.cos(currentAngle);
    for (let dist = 2.4; dist <= 6.2; dist += 0.4) {
      const tx = pPos.x + fx * dist;
      const tz = pPos.z + fz * dist;
      if (this.isWaterPoint(tx, tz)) {
        return { x: tx, z: tz, angle: currentAngle };
      }
    }
    // 2. Otherwise cast cleanly toward the center of the lagoon (or Golden Hotspot if nearby!)
    const toCenterAngle = Math.atan2(-pPos.x, -pPos.z);
    for (let dist = 2.6; dist <= 6.5; dist += 0.4) {
      const tx = pPos.x + Math.sin(toCenterAngle) * dist;
      const tz = pPos.z + Math.cos(toCenterAngle) * dist;
      if (this.isWaterPoint(tx, tz)) {
        return { x: tx, z: tz, angle: toCenterAngle };
      }
    }
    return { x: 0, z: 2.2, angle: Math.atan2(-pPos.x, 2.2 - pPos.z) };
  }

  // Spawn water splash particles inside the tournament arena
  spawnSplash(x, z, count = 16, power = 1.0) {
    if (!this._sharedSplashMat) {
      this._sharedSplashMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.9 });
    }
    if (!this._sharedSplashGeo) {
      this._sharedSplashGeo = new THREE.SphereGeometry(0.1, 6, 6);
    }
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this._sharedSplashGeo, this._sharedSplashMat);
      m.scale.setScalar(0.7 + Math.random() * 0.6);
      m.position.set(x, -0.1, z);
      this.group.add(m);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.8 + Math.random() * 1.6) * power;
      this.splashParticles.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: (2.2 + Math.random() * 2.2) * power,
        vz: Math.sin(a) * spd,
        life: 0.55 + Math.random() * 0.35
      });
    }
  }

  _clearSplashParticles() {
    for (const sp of this.splashParticles) {
      if (sp?.mesh) this.group.remove(sp.mesh);
    }
    this.splashParticles.length = 0;
  }

  _resetLakeFishStates() {
    if (!Array.isArray(this.lakeFishPopulation)) return;
    for (const f of this.lakeFishPopulation) {
      if (!f) continue;
      f.state = 'FREE_SWIM';
      f.targetX = null;
      f.targetZ = null;
      f.fightIntensity = 0;
    }
  }

  // =========================================================================
  // 5. TOURNAMENT LIFECYCLE, RIVAL SIMULATION & LEADERBOARD
  // =========================================================================
  setVisible(visible) {
    this.group.visible = visible;
    this.isActive = visible;
    if (!visible) {
      this.phase = 'READY';
      this._clearSplashParticles();
      this._resetLakeFishStates();
    }
  }

  setDurationSeconds(seconds) {
    const clamped = Math.max(30, Math.min(1800, Math.round(Number(seconds) || TOURNAMENT_DURATION_SEC)));
    this.durationSec = clamped;
    return this.durationSec;
  }

  prepareLobby(player) {
    this.phase = 'READY';
    this.timeLeft = this.durationSec || TOURNAMENT_DURATION_SEC;
    this.playerCatches = [];
    this.remoteHumanContestants = [];
    this._clearSplashParticles();
    this._resetLakeFishStates();

    for (const r of this.rivals) {
      r.catches = [];
      r.mappedPeerId = null;
      r.isActiveBot = true;
      r.nextCatchTimer = 10 + Math.random() * 9;
      r.aiState = 'WAIT';
      r.bobberX = r.bobberBaseX;
      r.bobberZ = r.bobberBaseZ;
      r.bobberDip = 0;
      if (r.bobberGroup) {
        r.bobberGroup.visible = true;
        r.bobberGroup.position.set(r.bobberX, -0.14, r.bobberZ);
      }
      if (r.lineMesh) r.lineMesh.visible = true;
      if (r.char) {
        r.char.group.visible = true;
        r.char.setStruggling?.(false);
        r.char.setFishing(true);
      }
    }

    if (player && player.group) {
      player.group.position.set(0, 0, 7.4);
      player.group.rotation.y = Math.PI;
    }

    this.emitHUD();
  }

  configureContestants(humanPeers = [], aiCount = 3) {
    // Track up to 7 real remote human peers (max 8 players total); remaining AI slots up to 3 use the pier bots
    this.remoteHumanContestants = (humanPeers || []).map((hp, idx) => ({
      id: hp.id,
      name: hp.name || `Cần thủ ${idx + 1}`,
      emoji: '🎣',
      isHuman: true,
      catches: Array.isArray(hp.catches) ? hp.catches : []
    }));

    const botSlots = Math.max(0, Math.min(this.rivals.length, aiCount));
    this.rivals.forEach((r, idx) => {
      r.mappedPeerId = null;
      if (idx < botSlots) {
        r.isActiveBot = true;
        if (r.char) {
          r.char.group.visible = true;
          r.char.updateAppearance(r.color, 'none', r.name);
          r.char.setFishing(true);
        }
        if (r.bobberGroup) r.bobberGroup.visible = true;
        if (r.lineMesh) r.lineMesh.visible = true;
      } else {
        r.isActiveBot = false;
        if (r.char) r.char.group.visible = false;
        if (r.bobberGroup) r.bobberGroup.visible = false;
        if (r.lineMesh) r.lineMesh.visible = false;
      }
    });
  }

  syncRemoteHumanCatch(peerId, catches, latestFish = null) {
    const peer = this.remoteHumanContestants.find(p => p.id === peerId);
    if (peer) {
      peer.catches = Array.isArray(catches) ? catches : peer.catches;
    }
    this.emitHUD();
  }

  syncRemoteAiCatch(botId, catches, latestFish = null) {
    const r = this.rivals.find(x => x.id === botId);
    if (!r) return;
    if (Array.isArray(catches)) {
      r.catches = catches;
    } else if (latestFish) {
      r.catches.push(latestFish);
    }
    if (latestFish) {
      r.aiState = 'RECOVER';
      r.aiPhaseTimer = 1.1;
      r.bobberDip = 0;
      if (r.char) {
        r.char.setStruggling?.(false);
        r.char.playJerkAnimation('land');
        r.char.showBubble(`${latestFish.emoji || '🐟'} +${calculateFishPoints(latestFish).total}đ!`, true);
      }
      this.spawnSplash(r.bobberX, r.bobberZ, 16, 1.1);
      if (typeof this.onRivalCatch === 'function') {
        this.onRivalCatch(r, latestFish, calculateFishPoints(latestFish));
      }
    }
    this.emitHUD();
  }

  applyAuthoritativeEnd(endedPlayers = [], endedAiCatches = {}) {
    if (Array.isArray(endedPlayers)) {
      for (const ep of endedPlayers) {
        const peer = this.remoteHumanContestants.find(p => p.id === ep.id);
        if (peer && Array.isArray(ep.catches)) {
          peer.catches = ep.catches;
        }
      }
    }
    if (endedAiCatches && typeof endedAiCatches === 'object') {
      for (const [botId, catches] of Object.entries(endedAiCatches)) {
        const r = this.rivals.find(x => x.id === botId);
        if (r && Array.isArray(catches)) {
          r.catches = catches;
        }
      }
    }
    this.emitHUD();
  }

  handleRemotePlayerLeft(peerId, peerName = '') {
    if (!peerId || !Array.isArray(this.remoteHumanContestants)) return;
    const idx = this.remoteHumanContestants.findIndex(p => p.id === peerId);
    if (idx === -1) return;
    const peer = this.remoteHumanContestants[idx];
    peer.leftMatch = true;
    if (!Array.isArray(peer.catches) || peer.catches.length === 0) {
      this.remoteHumanContestants.splice(idx, 1);
    } else if (!String(peer.name || '').includes('(Đã thoát)')) {
      peer.name = `${peer.name || peerName || 'Cần thủ'} (Đã thoát)`;
    }
    this.emitHUD();
  }

  resetTournament(player, customDurationSec = null, matchConfig = null) {
    if (customDurationSec !== null && customDurationSec !== undefined) {
      this.setDurationSeconds(customDurationSec);
    }
    this.phase = 'RUNNING';
    this.timeLeft = this.durationSec || TOURNAMENT_DURATION_SEC;
    this.playerCatches = [];
    this.isAiAuthority = (matchConfig && typeof matchConfig.isAiAuthority === 'boolean')
      ? matchConfig.isAiAuthority
      : true;

    this._clearSplashParticles();
    this._resetLakeFishStates();
    for (const r of this.rivals) {
      r.catches = [];
      r.isActiveBot = true;
      r.mappedPeerId = null;
      // CRITICAL: Start in 'WAIT' so update() AI catch state machine progresses (previously 'IDLE' froze all bots at 0 pts!)
      r.aiState = 'WAIT';
      r.aiPhaseTimer = 0;
      r.bobberDip = 0;
      r.nextCatchTimer = 8 + Math.random() * 9;
      if (r.char) {
        r.char.group.visible = true;
        r.char.targetRot = r.rotY;
        r.char.group.rotation.y = r.rotY;
        r.char.updateAppearance(r.color, 'none', r.name);
        r.char.setStruggling?.(false);
        r.char.setRodTension?.(0, false);
        r.char.setFishing(true);
      }
    }

    if (matchConfig && Array.isArray(matchConfig.humanPeers)) {
      const aiCount = (typeof matchConfig.aiCount === 'number')
        ? matchConfig.aiCount
        : Math.max(0, 3 - matchConfig.humanPeers.length);
      this.configureContestants(matchConfig.humanPeers, aiCount);
    } else {
      this.remoteHumanContestants = [];
    }

    // Spread up to 8 human players around piers & circular boardwalk facing the center lagoon
    const spawnSpots = [
      { x: 0, z: 7.4, rotY: Math.PI },
      { x: -10.8, z: 10.8, rotY: Math.PI * 0.75 },
      { x: 10.8, z: 10.8, rotY: -Math.PI * 0.75 },
      { x: -15.2, z: 0, rotY: Math.PI * 0.5 },
      { x: 15.2, z: 0, rotY: -Math.PI * 0.5 },
      { x: -10.8, z: -10.8, rotY: Math.PI * 0.25 },
      { x: 10.8, z: -10.8, rotY: -Math.PI * 0.25 },
      { x: 0, z: 15.2, rotY: Math.PI }
    ];
    const slotIdx = (matchConfig && typeof matchConfig.mySlotIndex === 'number')
      ? (matchConfig.mySlotIndex % spawnSpots.length)
      : 0;
    const sp = spawnSpots[slotIdx];
    if (player && player.group) {
      player.group.position.set(sp.x, 0, sp.z);
      player.group.rotation.y = sp.rotY;
    }

    this.emitHUD();
  }

  recordPlayerCatch(fish, inHotspot = false) {
    if (this.phase !== 'RUNNING') return null;
    const caughtCopy = { ...fish, inHotspot: false };
    this.playerCatches.push(caughtCopy);
    const pts = calculateFishPoints(caughtCopy);
    this.emitHUD();
    return pts;
  }

  finishNow() {
    if (this.phase !== 'RUNNING') return;
    this.phase = 'FINISHED';
    this.timeLeft = 0;
    this.emitHUD();
    if (typeof this.onFinish === 'function') {
      this.onFinish(this.getStandings());
    }
  }

  getStandings(playerName = 'Bạn') {
    const rivalEntries = [];
    for (const peer of (this.remoteHumanContestants || [])) {
      rivalEntries.push({
        id: peer.id,
        name: peer.name,
        emoji: '👤',
        isMe: false,
        isHuman: true,
        catches: peer.catches || []
      });
    }
    for (const r of this.rivals) {
      if (r.isActiveBot !== false) {
        rivalEntries.push({ id: r.id, name: r.name, emoji: r.emoji, isMe: false, isHuman: false, catches: r.catches });
      }
    }

    const allEntries = [
      { id: 'player', name: playerName, emoji: '🎣', isMe: true, isHuman: true, catches: this.playerCatches },
      ...rivalEntries
    ];

    // Find single biggest fish weight across all contestants for the +50pt Biggest Catch Trophy
    let maxWeightOverall = 0;
    for (const e of allEntries) {
      for (const c of e.catches) {
        if ((Number(c.weightKg) || 0) > maxWeightOverall) {
          maxWeightOverall = Number(c.weightKg) || 0;
        }
      }
    }

    const scored = allEntries.map(e => {
      const hasBiggest = maxWeightOverall > 0 && e.catches.some(c => Number(c.weightKg) === maxWeightOverall);
      const breakdown = computeContestantBreakdown(e.catches, hasBiggest);
      return {
        ...e,
        hasBiggest,
        ...breakdown
      };
    });

    scored.sort((a, b) => b.grandTotal - a.grandTotal || b.biggestKg - a.biggestKg || b.count - a.count);
    scored.forEach((entry, idx) => {
      entry.rank = idx + 1;
    });
    return scored;
  }

  emitHUD() {
    if (typeof this.onHUDUpdate === 'function') {
      this.onHUDUpdate({
        phase: this.phase,
        timeLeft: this.timeLeft,
        hotspotActive: this.hotspot.active,
        standings: this.getStandings()
      });
    }
  }

  // =========================================================================
  // 6. PER-FRAME ANIMATION & TOURNAMENT TICK
  // =========================================================================
  update(delta) {
    if (!this.isActive) return;
    const dt = Math.min(delta, 0.05);
    this.animTime += dt;

    // 1. Animate GLSL Water
    if (this.waterUniforms) {
      this.waterUniforms.uTime.value = this.animTime;
    }

    // 2. Animate Waterfalls & Foam
    for (const wf of this.waterfallSheets) {
      wf.foam.scale.setScalar(0.92 + Math.sin(this.animTime * 4.5 + wf.phase) * 0.14);
      wf.sheet.material.opacity = 0.78 + Math.sin(this.animTime * 6.0 + wf.phase) * 0.10;
    }

    // 3. Floating Boats, Festival Lanterns, Golden Trophy
    for (const b of this.floatingBoats) {
      b.mesh.position.y = b.baseY + Math.sin(this.animTime * 1.6 + b.phase) * 0.08;
      b.mesh.rotation.z = Math.sin(this.animTime * 1.3 + b.phase) * 0.05;
    }
    for (const l of this.lanternGlows) {
      l.mesh.position.y = l.baseY + Math.sin(this.animTime * 2.0 + l.phase) * 0.04;
    }
    if (this.trophyMesh) {
      this.trophyMesh.rotation.y += dt * 0.9;
    }

    // 4. Swimming Lagoon Fish Shadows (exact Eco Island silhouettes)
    this.updateLagoonFish(dt);

    // 5. Circling Seagulls & Drifting Sakura Petals
    for (const g of this.seagulls) {
      g.angle += g.speed * dt;
      g.group.position.set(Math.cos(g.angle) * g.radius, g.height + Math.sin(this.animTime * 1.5 + g.angle) * 0.6, Math.sin(g.angle) * g.radius);
      g.group.rotation.y = -g.angle;
      const flap = Math.sin(this.animTime * 7.5 + g.angle * 3) * 0.38;
      g.lw.rotation.z = flap;
      g.rw.rotation.z = -flap;
    }
    for (const p of this.petals) {
      p.mesh.position.y -= p.speedY * dt;
      p.mesh.position.x += Math.sin(this.animTime * 1.5 + p.swayPhase) * 0.35 * dt + p.driftX * dt;
      p.mesh.rotation.x += dt * 1.4;
      p.mesh.rotation.y += dt * 1.1;
      if (p.mesh.position.y < -0.1) {
        p.mesh.position.y = 10.5 + Math.random() * 3.5;
        p.mesh.position.x = (Math.random() - 0.5) * 42;
      }
    }

    // 7. Splash Particles
    for (let i = this.splashParticles.length - 1; i >= 0; i--) {
      const sp = this.splashParticles[i];
      sp.life -= dt;
      sp.vy -= 9.8 * dt;
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y += sp.vy * dt;
      sp.mesh.position.z += sp.vz * dt;
      if (sp.life <= 0 || sp.mesh.position.y < -0.4) {
        this.group.remove(sp.mesh);
        this.splashParticles.splice(i, 1);
      }
    }

    // 8. Rival Angler Animations, Bobbers, Fishing Lines & Host-Authoritative AI Catch Simulation
    const tipVec = new THREE.Vector3();
    for (const r of this.rivals) {
      if (r.char && r.char.group.visible) {
        r.char.targetRot = r.rotY;
        r.char.update(dt);
      }
      const showGear = Boolean(r.char && r.char.group.visible && r.isActiveBot !== false);
      if (!showGear) {
        if (r.bobberGroup) r.bobberGroup.visible = false;
        if (r.lineMesh) r.lineMesh.visible = false;
        continue;
      }

      // Advance AI catch rolls ONLY on the authoritative client (Host / Solo);
      // non-host clients receive exact catches via syncRemoteAiCatch so every player sees identical scores & +50pt bonus!
      if (this.phase === 'RUNNING' && !r.mappedPeerId) {
        if (this.isAiAuthority !== false) {
          if (r.aiState === 'IDLE') r.aiState = 'WAIT';
          r.nextCatchTimer -= dt;
          if (r.aiState === 'WAIT' && r.nextCatchTimer <= 4.2 && r.nextCatchTimer > 2.4) {
            r.aiState = 'NIBBLE';
            r.bobberDip = 0.16;
            this.spawnSplash(r.bobberX, r.bobberZ, 7, 0.5);
          } else if ((r.aiState === 'WAIT' || r.aiState === 'NIBBLE') && r.nextCatchTimer <= 2.4 && r.nextCatchTimer > 0) {
            r.aiState = 'REEL';
            r.char?.setStruggling?.(true, 'TIRED', false);
            r.char?.setRodTension?.(0.65, true);
            r.char?.showBubble('❗', true);
            this.spawnSplash(r.bobberX, r.bobberZ, 12, 0.85);
          } else if (r.nextCatchTimer <= 0) {
            if (r.aiState === 'REEL' || r.aiState === 'WAIT' || r.aiState === 'NIBBLE') {
              const loot = this.getLootFn ? this.getLootFn(false) : {
                id: 'tilapia', name: 'Cá Rô Phi', emoji: '🐟', rarity: 'common', rarityLabel: 'Phổ biến', weightKg: 1.2
              };
              r.catches.push(loot);
              r.aiState = 'RECOVER';
              r.aiPhaseTimer = 1.1;
              r.nextCatchTimer = (12.5 + Math.random() * 10.5) / r.skill;
              r.bobberDip = 0;
              if (r.char) {
                r.char.setStruggling?.(false);
                r.char.setRodTension?.(0, false);
                r.char.playJerkAnimation('land');
                r.char.showBubble(`${loot.emoji} +${calculateFishPoints(loot).total}đ!`, true);
              }
              this.spawnSplash(r.bobberX, r.bobberZ, 16, 1.1);
              if (typeof this.onRivalCatch === 'function') {
                this.onRivalCatch(r, loot, calculateFishPoints(loot));
              }
              if (typeof this.onAiCatchAuthority === 'function') {
                this.onAiCatchAuthority(r, loot);
              }
              this.emitHUD();
            }
          }
        }
        if (r.aiState === 'RECOVER') {
          r.aiPhaseTimer -= dt;
          if (r.aiPhaseTimer <= 0) {
            r.aiState = 'CAST';
            r.bobberX = r.bobberBaseX + (Math.random() - 0.5) * 0.9;
            r.bobberZ = r.bobberBaseZ + (Math.random() - 0.5) * 0.9;
            r.char?.playCastAnimation?.(
              () => this.spawnSplash(r.bobberX, r.bobberZ, 10, 0.7),
              () => { r.aiState = 'WAIT'; }
            );
            // Failsafe transition if animation callback timing differs
            r.aiPhaseTimer = 0.65;
          }
        } else if (r.aiState === 'CAST') {
          r.aiPhaseTimer -= dt;
          if (r.aiPhaseTimer <= 0) r.aiState = 'WAIT';
        }
      } else {
        r.aiState = 'WAIT';
        r.char?.setStruggling?.(false);
        r.char?.setRodTension?.(0, false);
      }

      // Animate Rival Bobber position & dip
      if (r.bobberDip > 0) r.bobberDip = Math.max(0, r.bobberDip - dt * 0.45);
      const isReeling = r.aiState === 'REEL';
      const bobY = -0.14 + Math.sin(this.animTime * (isReeling ? 14 : 2.6) + r.pos.x) * (isReeling ? 0.05 : 0.018) - r.bobberDip;
      const swayX = isReeling ? Math.sin(this.animTime * 4.2 + r.pos.z) * 0.35 : 0;
      const swayZ = isReeling ? Math.cos(this.animTime * 3.7 + r.pos.x) * 0.35 : 0;
      if (r.bobberGroup) {
        r.bobberGroup.visible = (r.aiState !== 'RECOVER' && r.aiState !== 'CAST');
        r.bobberGroup.position.set(r.bobberX + swayX, bobY, r.bobberZ + swayZ);
        if (r.bobberRing) {
          const rs = isReeling ? 1.8 + Math.sin(this.animTime * 10) * 0.5 : 1.0 + Math.sin(this.animTime * 3.2) * 0.25;
          r.bobberRing.scale.setScalar(rs);
        }
      }

      // Update Curved 3D Fishing Line from rival rod tip to bobber
      if (r.lineMesh && r.char) {
        const showLine = (r.aiState !== 'RECOVER' && r.aiState !== 'CAST');
        r.lineMesh.visible = showLine;
        if (showLine && r.bobberGroup) {
          r.char.getRodTipWorldPosition(tipVec);
          const bp = r.bobberGroup.position;
          const posAttr = r.lineMesh.geometry.attributes.position;
          const arr = posAttr.array;
          const N = r.lineSegs || 12;
          r.lineMesh.material.color.setHex(isReeling ? 0x38bdf8 : 0xffffff);
          for (let i = 0; i <= N; i++) {
            const p = i / N;
            const lx = THREE.MathUtils.lerp(tipVec.x, bp.x, p);
            const ly = THREE.MathUtils.lerp(tipVec.y, bp.y + 0.05, p) - (isReeling ? 0.01 : Math.sin(p * Math.PI) * 0.14);
            const lz = THREE.MathUtils.lerp(tipVec.z, bp.z, p);
            arr[i * 3 + 0] = lx;
            arr[i * 3 + 1] = ly;
            arr[i * 3 + 2] = lz;
          }
          posAttr.needsUpdate = true;
        }
      }
    }

    // 9. Tournament Countdown Timer
    if (this.phase === 'RUNNING') {
      const prevSec = Math.ceil(this.timeLeft);
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      const curSec = Math.ceil(this.timeLeft);
      if (curSec !== prevSec) {
        if (curSec > 0 && curSec <= 5) {
          window.cozyAudio?.playTickAlert?.();
        }
        this.emitHUD();
      }
      if (this.timeLeft <= 0) {
        this.finishNow();
      }
    }
  }
}
