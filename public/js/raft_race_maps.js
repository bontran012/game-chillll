import * as THREE from '/three/build/three.module.js';
import { CozyCharacter } from './character.js?v=7.1';
import { getTrackData } from './raft/maps/index.js?v=2.0';

// =============================================================================
// MULTI-MAP CATALOG & BUILDERS FOR COZY CANYON / LANTERN / AURORA RACES
// =============================================================================

export const RAFT_MAPS = [
  {
    id: 'canyon',
    name: 'Hẻm Núi Hoàng Hôn',
    icon: '🏔️',
    badge: 'Chèo Xuồng • Rộng 32m',
    desc: 'Lòng sông rộng 32m với 3 tầng thác đổ, Đập Cửa Xả đóng/mở nhịp, Búa Quả Lắc, Thùng Gỗ lăn thác & Rào Gỗ Phá Chắn.',
    vehicle: 'boat',
    autoSlide: false
  },
  {
    id: 'lantern',
    name: 'Lễ Hội Hoa Đăng Phố Cổ',
    icon: '🏮',
    badge: 'Chèo Xuồng • Rộng 34m',
    desc: 'Đại kênh rộng 34m với 3 đập thác, Cửa Xả Đèn Lồng, Búa Quả Lắc, Thùng Lăn Dốc, Chợ Nổi & Rào Tre Phá Chắn.',
    vehicle: 'boat',
    autoSlide: false
  },
  {
    id: 'aurora',
    name: 'Vịnh Băng Cực Quang',
    icon: '❄️',
    badge: 'Snowboard • ~2.225m',
    desc: 'Đổ đèo núi tuyết ~2.225m qua Đảo Băng chia nhánh, Xà Băng Cúi Né [S], Thanh Trượt Nhảy [W], Cầu Tuyết Lăn & Mạch Băng Phun!',
    vehicle: 'snowboard',
    autoSlide: true
  }
];

/** Dựng đảo chia nhánh trên đường đua (Canyon / Lantern / Aurora) và đăng ký vào game.canalIslands. */
export function buildSplitIsland(game, wg, cfg, theme = 'canyon') {
  const topColor = theme === 'aurora' ? 0xf8fafc : (theme === 'lantern' ? 0x166534 : 0x4d7c0f);
  const curbColor = theme === 'aurora' ? 0x38bdf8 : (theme === 'lantern' ? 0x64748b : 0x57534e);
  const topMat = new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.78, flatShading: true });
  const curbMat = new THREE.MeshStandardMaterial({ color: curbColor, roughness: 0.85, flatShading: true });
  const accentMat = new THREE.MeshStandardMaterial({
    color: theme === 'aurora' ? 0x67e8f9 : (theme === 'lantern' ? 0xfacc15 : 0xf472b6),
    emissive: theme === 'aurora' ? 0x0284c7 : 0xb45309,
    emissiveIntensity: 0.35,
    roughness: 0.45
  });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });

  const segs = 14;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const taper = Math.sin(t * Math.PI) * 0.45 + 0.55;
    const u = THREE.MathUtils.lerp(cfg.uStart, cfg.uEnd, t);
    const { pos, sample } = game.getWorldPos(u, cfg.latCenter, 0.55);
    const curb = new THREE.Mesh(
      new THREE.CylinderGeometry(cfg.halfWidth * taper, cfg.halfWidth * taper * 1.1, 1.35, 10),
      curbMat
    );
    curb.position.copy(pos);
    wg.add(curb);

    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(cfg.halfWidth * taper * 0.88, cfg.halfWidth * taper * 0.94, 0.32, 10),
      topMat
    );
    top.position.set(pos.x, pos.y + 0.75, pos.z);
    wg.add(top);

    if (i % 4 === 2) {
      if (theme === 'aurora') {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(cfg.halfWidth * 0.48, 3.8, 5), accentMat);
        spire.position.set(pos.x, pos.y + 2.6, pos.z);
        wg.add(spire);
      } else if (theme === 'lantern') {
        const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.25, 8), accentMat);
        umbrella.position.set(pos.x, pos.y + 2.35, pos.z);
        umbrella.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
        wg.add(umbrella);
        const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 6), poleMat);
        uPole.position.set(pos.x, pos.y + 1.5, pos.z);
        wg.add(uPole);
      } else {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6), poleMat);
        trunk.position.set(pos.x, pos.y + 1.8, pos.z);
        wg.add(trunk);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), accentMat);
        crown.position.set(pos.x, pos.y + 3.1, pos.z);
        wg.add(crown);
      }
    }
  }
  game.canalIslands.push(cfg);
}

/**
 * Đập Cửa Xả Thủy Lợi (Closing Sluice / Floodgate) bắc ngang toàn bộ chiều rộng sông:
 * chia thành 2-3 khoang luân phiên đóng/mở bằng đèn tín hiệu Xanh (mở) / Đỏ (đóng).
 */
export function buildFloodgate(game, wg, cfg, theme = 'canyon', id = 0) {
  const halfW = game.riverWidth * 0.5;
  const numBays = cfg.numBays || 3;
  const totalSpan = game.riverWidth - 1.2;
  const slotW = totalSpan / numBays;
  const bayHalfW = slotW * 0.44;
  const speed = cfg.speed || 1.35;
  const basePhase = cfg.basePhase || 0;

  const isLantern = theme === 'lantern';
  const frameMat = new THREE.MeshStandardMaterial({
    color: isLantern ? 0x7f1d1d : 0x334155,
    roughness: 0.72,
    metalness: 0.25
  });
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, flatShading: true });
  const gateBodyMat = new THREE.MeshStandardMaterial({
    color: isLantern ? 0x991b1b : 0xb45309,
    roughness: 0.58,
    metalness: 0.2
  });
  const hazardStripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  // Khung dầm bắc ngang toàn sông (tĩnh — được batch)
  const { pos: cPos, sample: cSample } = game.getWorldPos(cfg.u, 0, 0);
  const frameGroup = new THREE.Group();
  frameGroup.position.copy(cPos);
  frameGroup.rotation.y = Math.atan2(cSample.flatTan.x, cSample.flatTan.z);

  const overheadBeam = new THREE.Mesh(new THREE.BoxGeometry(game.riverWidth + 3.2, 0.95, 1.45), frameMat);
  overheadBeam.position.set(0, 6.2, 0);
  frameGroup.add(overheadBeam);

  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(game.riverWidth + 3.6, 0.28, 1.75), hazardStripeMat);
  roofTrim.position.set(0, 6.75, 0);
  frameGroup.add(roofTrim);
  wg.add(frameGroup);

  // Trụ bê tông / gỗ ngăn khoang đặt đúng vị trí ngang trên sông
  for (let p = 0; p <= numBays; p++) {
    const pLat = -totalSpan * 0.5 + p * slotW;
    const { pos: pPos, sample: pSample } = game.getWorldPos(cfg.u, pLat, 0);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.15, 6.6, 1.75), pierMat);
    pier.position.set(pPos.x, pPos.y + 3.1, pPos.z);
    pier.rotation.y = Math.atan2(pSample.flatTan.x, pSample.flatTan.z);
    wg.add(pier);
  }

  const bays = [];
  for (let b = 0; b < numBays; b++) {
    const bayLat = -totalSpan * 0.5 + (b + 0.5) * slotW;
    const { pos: bPos, sample: bSample } = game.getWorldPos(cfg.u, bayLat, 0);
    const bg = new THREE.Group();
    bg.position.copy(bPos);
    bg.rotation.y = Math.atan2(bSample.flatTan.x, bSample.flatTan.z);

    // Cửa xả trượt lên xuống
    const gateMesh = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(bayHalfW * 1.92, 3.6, 0.95), gateBodyMat);
    gateMesh.add(slab);
    [-1.1, 0, 1.1].forEach((sy) => {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(bayHalfW * 1.88, 0.28, 1.04), hazardStripeMat);
      stripe.position.y = sy;
      gateMesh.add(stripe);
    });
    gateMesh.position.y = 1.6;
    bg.add(gateMesh);

    // Đèn báo hiệu Xanh/Đỏ cỡ lớn gắn ngay dưới dầm cửa xả để không bị HUD che
    const lightMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const lightOrb = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 10), lightMat);
    lightOrb.position.set(0, 4.15, 0.95);
    bg.add(lightOrb);

    // Dải màu trên mặt nước dưới cửa xả
    const waterStripMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
    const waterStrip = new THREE.Mesh(new THREE.PlaneGeometry(bayHalfW * 1.75, 4.4), waterStripMat);
    waterStrip.rotation.x = -Math.PI / 2;
    waterStrip.position.y = 0.08;
    bg.add(waterStrip);

    wg.add(bg);
    bays.push({
      lat: bayLat,
      halfW: bayHalfW,
      phaseOffset: b * ((Math.PI * 2) / numBays),
      gateMesh,
      lightMat,
      waterStripMat,
      group: bg,
      isOpen: true
    });
  }

  game.floodgates.push({
    id,
    u: cfg.u,
    speed,
    basePhase,
    bays,
    passedBy: new Set(),
    frameGroup
  });
}

/**
 * Búa Quả Lắc Khổng Lồ (Swinging River Pendulum Hammer) kèm dải đỏ cảnh báo trên mặt nước.
 * Kiểm tra va chạm trực tiếp bằng tọa độ thế giới của đầu búa nên chính xác 100% ở mọi góc cua.
 */
export function buildRiverPendulum(game, wg, cfg, theme = 'canyon', id = 0) {
  const latCenter = cfg.latCenter || 0;
  const archHalfW = cfg.archHalfW || 9.2;
  const pivotY = cfg.pivotY || 9.9;
  const armLen = cfg.armLen || 8.75;
  const isLantern = theme === 'lantern';

  const { pos, sample } = game.getWorldPos(cfg.u, latCenter, 0);

  // Giàn khung cố định (tĩnh — được batch)
  const gantry = new THREE.Group();
  gantry.position.copy(pos);
  gantry.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

  const woodMat = new THREE.MeshStandardMaterial({ color: isLantern ? 0x7f1d1d : 0x5c3a21, roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.55, roughness: 0.4 });
  const hammerMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const capMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  [-archHalfW, archHalfW].forEach((px) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, pivotY + 0.6, 8), woodMat);
    col.position.set(px, pivotY * 0.5, 0);
    gantry.add(col);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 1.3, 8), ropeMat);
    foot.position.set(px, 0.55, 0);
    gantry.add(foot);
  });
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(archHalfW * 2 + 2.2, 0.78, 1.1), woodMat);
  topBeam.position.set(0, pivotY + 0.35, 0);
  gantry.add(topBeam);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.0, 10), trimMat);
  axle.rotation.x = Math.PI / 2;
  axle.position.set(0, pivotY, 0);
  gantry.add(axle);

  // Dải cảnh báo đỏ-vàng ngay dưới đường quét của búa trên mặt nước
  const warnMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
  const warnStrip = new THREE.Mesh(new THREE.PlaneGeometry(archHalfW * 1.72, 2.8), warnMat);
  warnStrip.rotation.x = -Math.PI / 2;
  warnStrip.position.set(0, 0.08, 0);
  gantry.add(warnStrip);
  wg.add(gantry);

  // Tay búa động (không batch để xoay mượt)
  const pivot = new THREE.Group();
  pivot.position.set(pos.x, pos.y + pivotY, pos.z);
  pivot.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, armLen, 8), ropeMat);
  rod.position.set(0, -armLen * 0.5, 0);
  pivot.add(rod);

  const mallet = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 3.6, 12), hammerMat);
  mallet.rotation.x = Math.PI / 2;
  mallet.position.set(0, -armLen, 0);
  pivot.add(mallet);

  [-1.82, 1.82].forEach((cz) => {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.38, 12), capMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, -armLen, cz);
    pivot.add(band);
  });
  wg.add(pivot);

  game.riverPendulums.push({
    id,
    u: cfg.u,
    latCenter,
    archHalfW,
    armLen,
    maxAngle: cfg.maxAngle || 0.78,
    speed: cfg.speed || 2.05,
    phase: cfg.phase || 0,
    malletRadius: 1.55,
    centerPos: pos.clone(),
    rightVec: sample.right.clone(),
    headLat: latCenter,
    headWorld: pos.clone(),
    pivot,
    mallet,
    warnMat,
    warnStrip,
    group: gantry
  });
}

/**
 * Thùng Gỗ / Lồng Đèn Cỡ Lớn Lăn Dọc Theo Thác Dốc (Rolling Waterfall Barrels).
 */
export function buildRollingBarrels(game, wg, cfg, theme = 'canyon', id = 0) {
  const radius = cfg.radius || 1.28;
  const isLantern = theme === 'lantern';
  const bodyMat = new THREE.MeshStandardMaterial({
    color: isLantern ? 0xb91c1c : 0x92400e,
    roughness: 0.65
  });
  const hoopMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.45, roughness: 0.35 });

  const uInit = THREE.MathUtils.lerp(cfg.uStart, cfg.uEnd, cfg.startOffset || 0);
  const { pos } = game.getWorldPos(uInit, cfg.latCenter, radius * 0.82);

  const g = new THREE.Group();
  g.position.copy(pos);

  const barrelMesh = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.9, radius * 0.9, 2.5, 12), bodyMat);
  drum.rotation.z = Math.PI / 2;
  barrelMesh.add(drum);
  [-0.75, 0.75].forEach((hx) => {
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.96, radius * 0.96, 0.24, 12), hoopMat);
    hoop.rotation.z = Math.PI / 2;
    hoop.position.x = hx;
    barrelMesh.add(hoop);
  });
  const midStripe = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.95, radius * 0.95, 0.28, 12), hoopMat);
  midStripe.rotation.z = Math.PI / 2;
  barrelMesh.add(midStripe);
  g.add(barrelMesh);
  wg.add(g);

  game.rollingBarrels.push({
    id,
    uStart: cfg.uStart,
    uEnd: cfg.uEnd,
    u: uInit,
    baseLat: cfg.latCenter,
    lat: cfg.latCenter,
    swayAmp: cfg.swayAmp || 2.5,
    phase: cfg.phase || (id * 1.3),
    speedU: cfg.speedU || 0.022,
    radius,
    group: g,
    barrelMesh
  });
}

/**
 * Rào Gỗ / Tre Húc Vỡ Khi Bật Turbo (Hydro-Thunder Style Destructible Barricade):
 * Đâm ở tốc độ thường sẽ văng nhẹ và giảm tốc; húc ở tốc độ cao / đang Turbo sẽ ĐẬP TAN & thưởng +22% Turbo!
 */
export function buildBreakableBarricade(game, wg, cfg, theme = 'canyon', id = 0) {
  const halfW = cfg.halfW || 3.2;
  const { pos, sample } = game.getWorldPos(cfg.u, cfg.lat, 0);
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);

  const woodMat = new THREE.MeshStandardMaterial({
    color: theme === 'aurora' ? 0x38bdf8 : (theme === 'lantern' ? 0xd97706 : 0xb45309),
    transparent: theme === 'aurora',
    opacity: theme === 'aurora' ? 0.88 : 1.0,
    roughness: theme === 'aurora' ? 0.2 : 0.78
  });
  const stripeMat = new THREE.MeshBasicMaterial({ color: theme === 'aurora' ? 0xe0f2fe : 0xfef08a });
  const glowTagMat = new THREE.MeshBasicMaterial({ color: theme === 'aurora' ? 0x0284c7 : 0xf97316 });

  [-halfW + 0.35, halfW - 0.35].forEach((bx) => {
    const floatDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.55, 8), glowTagMat);
    floatDrum.position.set(bx, 0.45, 0);
    g.add(floatDrum);
  });
  [-0.55, 0.35, 1.15].forEach((py, pi) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.42, 0.45), pi === 1 ? stripeMat : woodMat);
    plank.position.set(0, Math.max(0.28, py + 0.35), 0);
    g.add(plank);
  });
  const bolt = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), stripeMat);
  bolt.position.set(0, 1.95, 0);
  g.add(bolt);

  wg.add(g);
  game.destructibles.push({
    id,
    u: cfg.u,
    lat: cfg.lat,
    halfW,
    group: g,
    pos: pos.clone(),
    smashedBy: new Set()
  });
}

/** Dựng Cột Nước Phun theo nhịp có vòng vàng cảnh báo trước khi phun. */
export function buildWaterSpout(game, wg, cfg) {
  const radius = cfg.radius || 1.85;
  const { pos } = game.getWorldPos(cfg.u, cfg.lat, 0.06);
  const g = new THREE.Group();
  g.position.copy(pos);

  const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.45, radius, 18), ringMat);
  ring.rotation.x = -Math.PI / 2;
  g.add(ring);

  const plumeGeo = new THREE.CylinderGeometry(0.45, radius * 0.72, 4.6, 10);
  plumeGeo.translate(0, 2.3, 0);
  const plume = new THREE.Mesh(plumeGeo, new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72 }));
  plume.visible = false;
  g.add(plume);

  wg.add(g);
  game.waterSpouts.push({
    u: cfg.u,
    lat: cfg.lat,
    radius,
    phase: cfg.phase || 0,
    erupting: false,
    warning: false,
    ring,
    ringMat,
    plume,
    group: g
  });
}

// Helper: Place glowing outer-corner turn chevron signs on sharp bends
export function buildTurnChevronSigns(game, wg, colorHex = 0xfacc15, bgColor = '#0f172a') {
  const halfW = game.riverWidth * 0.5;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#' + colorHex.toString(16).padStart(6, '0');
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 116, 116);
  ctx.beginPath();
  ctx.moveTo(38, 28);
  ctx.lineTo(86, 64);
  ctx.lineTo(38, 100);
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  const signTex = new THREE.CanvasTexture(canvas);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });

  const steps = 110;
  for (let i = 4; i < steps - 4; i++) {
    const u = i / steps;
    const sPrev = game.sampleRiverAtU(Math.max(0, u - 0.018));
    const sCurr = game.sampleRiverAtU(u);
    const sNext = game.sampleRiverAtU(Math.min(1, u + 0.018));
    // Signed horizontal turn rate (cross.y > 0 means turning left; < 0 means turning right)
    const crossY = sPrev.flatTan.z * sNext.flatTan.x - sPrev.flatTan.x * sNext.flatTan.z;
    if (Math.abs(crossY) > 0.14) {
      // Place sign on the OUTSIDE bank of the turn facing incoming racers!
      const outerSide = crossY > 0 ? 1 : -1;
      const { pos } = game.getWorldPos(u, outerSide * (halfW + 1.5), 1.4);
      const sg = new THREE.Group();
      sg.position.copy(pos);
      sg.rotation.y = Math.atan2(sCurr.flatTan.x, sCurr.flatTan.z);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 2.2, 6), postMat);
      p.position.y = 1.1;
      sg.add(p);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), signMat);
      board.position.y = 2.4;
      // Flip arrow horizontally so it points into the turn from racer's -Z view!
      if (crossY < 0) board.scale.x = -1;
      sg.add(board);
      wg.add(sg);
    }
  }
}

// =============================================================================
// MAP 2: 🏮 LỄ HỘI HOA ĐĂNG PHỐ CỔ (REAL 90° CANAL TURNS & FAIR SET PIECES)
// =============================================================================
export function buildLanternMap(game) {
  const wg = game.worldGroup;
  // Bước 2: control points/độ rộng/start-finish nằm trong raft/maps/lantern/LanternTrack.js
  game.applyTrackData(getTrackData('lantern'));

  // 1. Deep Warm Twilight-Indigo Sky Dome + Giant Harvest Moon
  const skyGeo = new THREE.SphereGeometry(540, 36, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x090e2c) },
      uMidColor: { value: new THREE.Color(0x1f2659) },
      uHorizonColor: { value: new THREE.Color(0x522963) },
      uMoonDir: { value: new THREE.Vector3(0.24, 0.30, -0.92).normalize() }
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
      uniform vec3 uMoonDir;
      varying vec3 vWorldDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.25, h));
        col = mix(col, uTopColor, smoothstep(0.22, 0.85, h));
        col += vec3(0.45, 0.18, 0.10) * (1.0 - smoothstep(0.0, 0.24, h));

        vec3 grid = floor(dir * 195.0);
        float star = step(0.992, hash(grid)) * smoothstep(0.08, 0.35, h);
        col += vec3(1.0, 0.96, 0.88) * star * 0.95;

        float moonDot = max(dot(dir, uMoonDir), 0.0);
        col += vec3(0.85, 0.78, 0.98) * pow(moonDot, 8.0) * 0.36;
        col += vec3(1.0, 0.93, 0.72) * smoothstep(0.9945, 0.9978, moonDot) * 1.55;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  game.skyDome = new THREE.Mesh(skyGeo, skyMat);
  wg.add(game.skyDome);

  // 2. Silky Reflective Canal Water Shader (Smooth vertical lantern shimmer & moon reflection!)
  const lengthSegs = 560;
  const widthSegs = 16;
  const halfW = game.riverWidth * 0.5;
  const waterPos = [], waterUvs = [], waterSlope = [], waterIdx = [];

  for (let i = 0; i <= lengthSegs; i++) {
    const u = i / lengthSegs;
    const s = game.sampleRiverAtU(u);
    for (let j = 0; j <= widthSegs; j++) {
      const v = j / widthSegs;
      const lat = (v - 0.5) * (game.riverWidth + 1.6);
      const p = s.point.clone().addScaledVector(s.right, lat);
      waterPos.push(p.x, p.y, p.z);
      waterUvs.push(v, u * 86.0);
      waterSlope.push(s.slope);
    }
    if (i < lengthSegs) {
      for (let j = 0; j < widthSegs; j++) {
        const a = i * (widthSegs + 1) + j;
        waterIdx.push(a, a + 1, a + widthSegs + 1);
        waterIdx.push(a + 1, a + widthSegs + 2, a + widthSegs + 1);
      }
    }
  }
  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(waterPos, 3));
  waterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(waterUvs, 2));
  waterGeo.setAttribute('aSlope', new THREE.Float32BufferAttribute(waterSlope, 1));
  waterGeo.setIndex(waterIdx);
  waterGeo.computeVertexNormals();

  game.waterUniforms = {
    uTime: { value: 0.0 },
    uMoonDir: { value: new THREE.Vector3(0.24, 0.30, -0.92).normalize() }
  };

  const waterMat = new THREE.ShaderMaterial({
    uniforms: game.waterUniforms,
    transparent: true,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      attribute float aSlope;
      varying vec2 vUv;
      varying float vSlope;
      varying float vWave;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vSlope = aSlope;
        vec3 pos = position;
        float chop = 0.035 + aSlope * 0.9;
        float w1 = sin(uv.y * 4.5 - uTime * 4.8 + uv.x * 5.0);
        float w2 = cos(uv.y * 7.8 - uTime * 6.5 - uv.x * 7.2);
        float elev = (w1 * 0.55 + w2 * 0.45) * chop;
        pos.y += elev;
        vWave = elev;
        vWorldNormal = normalize(vec3(cos(uv.y * 4.5 - uTime * 4.8) * 0.12, 1.0, sin(uv.y * 7.8 - uTime * 6.5) * 0.15));
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uMoonDir;
      varying vec2 vUv;
      varying float vSlope;
      varying float vWave;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
      }
      void main() {
        float n1 = noise(vec2(vUv.x * 5.0, vUv.y * 1.4 - uTime * 2.0));
        float n2 = noise(vec2(vUv.x * 10.0, vUv.y * 2.2 - uTime * 3.0));
        float bankDist = min(vUv.x, 1.0 - vUv.x) * 2.0;

        vec3 col = mix(vec3(0.08, 0.28, 0.48), vec3(0.05, 0.16, 0.34), smoothstep(0.05, 0.78, bankDist));

        // Soft silk lantern mirror streaks along river edges
        float shoreGlow = 1.0 - smoothstep(0.04, 0.58, bankDist);
        float streak = smoothstep(0.35, 0.90, sin(vUv.y * 2.2 + n1 * 1.8) * 0.5 + 0.5);
        col += vec3(0.95, 0.42, 0.16) * shoreGlow * streak * 0.36;
        col += vec3(0.98, 0.78, 0.35) * shoreGlow * (0.14 + 0.14 * n2);

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 norm = normalize(vWorldNormal + vec3((n1 - 0.5) * 0.18, 0.0, (n2 - 0.5) * 0.18));
        vec3 halfVec = normalize(uMoonDir + viewDir);
        float spec = pow(max(dot(norm, halfVec), 0.0), 54.0);
        col += vec3(0.92, 0.96, 1.0) * spec * 0.95;

        float edgeFoam = 1.0 - smoothstep(0.02, 0.10 + n1 * 0.05, bankDist);
        float rapid = smoothstep(0.02, 0.09, vSlope);
        float foam = clamp(edgeFoam * 0.78 + smoothstep(0.55, 0.78, n2 + vWave * 2.0) * (0.14 + rapid * 0.45), 0.0, 1.0);
        vec3 finalCol = mix(col, vec3(0.84, 0.94, 1.0), foam * 0.72);

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-pow(dist * 0.0016, 2.0));
        finalCol = mix(finalCol, vec3(0.18, 0.17, 0.36), clamp(fog, 0.0, 0.72));
        gl_FragColor = vec4(finalCol, 0.96);
      }
    `
  });
  wg.add(new THREE.Mesh(waterGeo, waterMat));

  // 3. Stepped Cobblestone Embankments & Misty Hills
  const profile = [
    { dist: 0.0,         yOff: -1.4, type: 'bed' },
    { dist: halfW - 1.0, yOff: -1.0, type: 'bed' },
    { dist: halfW + 0.2, yOff: 1.20, type: 'stone_wall' },
    { dist: halfW + 5.8, yOff: 1.32, type: 'promenade' },
    { dist: halfW + 12.0, yOff: 5.0, type: 'hill_low' },
    { dist: halfW + 25.0, yOff: 13.5, type: 'hill_high' },
    { dist: halfW + 48.0, yOff: 24.5, type: 'peak' }
  ];
  game.terrainProfile = profile;

  const tSegs = 290;
  const cols = profile.length;
  [-1, 1].forEach((side) => {
    const tPos = [], tColors = [], tIdx = [];
    const cBed = new THREE.Color(0x162447);
    const cWall = new THREE.Color(0x94a3b8);
    const cProm = new THREE.Color(0x64748b);
    const cHill = new THREE.Color(0x1f4e3d);
    const cPeak = new THREE.Color(0x24344d);

    for (let i = 0; i <= tSegs; i++) {
      const u = i / tSegs;
      const s = game.sampleRiverAtU(u);
      for (let j = 0; j < cols; j++) {
        const pr = profile[j];
        const base = s.point.clone().addScaledVector(s.right, side * pr.dist);
        const n = game.fbm(base.x * 0.05 + side * 3.1, base.z * 0.05);
        let y = s.point.y + pr.yOff;
        if (pr.type === 'hill_low') y += (n - 0.3) * 3.5;
        else if (pr.type === 'hill_high') y += (n - 0.3) * 8.5;
        else if (pr.type === 'peak') y += (n - 0.2) * 16.0;
        tPos.push(base.x, y, base.z);

        const col = new THREE.Color();
        if (pr.type === 'bed') col.copy(cBed);
        else if (pr.type === 'stone_wall') col.copy(cWall);
        else if (pr.type === 'promenade') col.copy(cProm);
        else if (pr.type === 'peak') col.copy(cPeak);
        else col.copy(cHill).lerp(cPeak, n * 0.45);
        tColors.push(col.r, col.g, col.b);
      }
      if (i < tSegs) {
        for (let j = 0; j < cols - 1; j++) {
          const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
          if (side === 1) { tIdx.push(a, b, c, b, d, c); }
          else { tIdx.push(a, c, b, b, c, d); }
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(tColors, 3));
    geo.setIndex(tIdx);
    geo.computeVertexNormals();
    wg.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true, side: THREE.DoubleSide })));
  });

  // 4. Handcrafted Hoi-An Style Stilt Shophouses, Bridges, Pagodas & Corner Lantern Markers
  const wallCreamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.8 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.52 });
  const roofTileMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
  const redLanternMat = new THREE.MeshBasicMaterial({ color: 0xff5a36 });
  const goldLanternMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const pinkLanternMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const blossomNightMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xbe185d, emissiveIntensity: 0.35, roughness: 0.7, flatShading: true });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.28, roughness: 0.35 });

  // Outer-curve directional chevrons on sharp canal turns!
  buildTurnChevronSigns(game, wg, 0xfef08a, '#991b1b');

  for (let i = 4; i < 236; i += 4) {
    const u = i / 242;
    [-1, 1].forEach((side) => {
      const { pos: edgePos } = game.getWorldPos(u, side * (halfW + 0.7), 1.25);
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.40, 1.5, 0.40), crimsonMat);
      pil.position.set(edgePos.x, edgePos.y + 0.75, edgePos.z);
      wg.add(pil);
      const topLamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), (i % 8 === 0) ? redLanternMat : goldLanternMat);
      topLamp.position.set(edgePos.x, edgePos.y + 1.72, edgePos.z);
      wg.add(topLamp);

      const { pos, sample } = game.getWorldPos(u, side * (halfW + 3.9), 1.32);
      if (i % 8 === 4) {
        // Tiered Hoi-An Shophouse with wooden stilts over the canal bank, shoji lattice & double eaves
        const hg = new THREE.Group();
        hg.position.copy(pos);
        hg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
        // Timber corner stilts standing down to the embankment
        [-1.8, 1.8].forEach((sz) => {
          const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 6), timberMat);
          stilt.position.set(-side * 2.1, 0.6, sz);
          hg.add(stilt);
        });
        const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.6, 5.4), wallCreamMat);
        body.position.y = 1.8;
        hg.add(body);
        // Illuminated Shoji window panes separated by wood frames
        [-1.2, 1.2].forEach((wz) => {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 1.45), goldLanternMat);
          win.position.set(-side * 1.92, 2.3, wz);
          hg.add(win);
        });
        const balcony = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.20, 5.6), crimsonMat);
        balcony.position.set(-side * 2.25, 1.55, 0);
        hg.add(balcony);
        const roof1 = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.5, 4), roofTileMat);
        roof1.rotation.y = Math.PI / 4;
        roof1.position.y = 4.2;
        hg.add(roof1);
        const roof2 = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.35, 4), crimsonMat);
        roof2.rotation.y = Math.PI / 4;
        roof2.position.y = 5.35;
        hg.add(roof2);
        [-1.9, 0, 1.9].forEach((lz) => {
          const eLan = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), redLanternMat);
          eLan.scale.set(1, 1.3, 1);
          eLan.position.set(-side * 2.65, 3.3, lz);
          hg.add(eLan);
        });
        wg.add(hg);
      } else if (i % 8 === 0) {
        // Multi-crown weeping blossom tree + hanging lantern
        const tg = new THREE.Group();
        tg.position.copy(pos);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.34, 3.2, 6), timberMat);
        trunk.position.y = 1.6;
        tg.add(trunk);
        [
          [0, 3.8, 0, 2.0],
          [-side * 1.2, 3.2, 0.8, 1.45],
          [side * 0.9, 3.5, -0.7, 1.35]
        ].forEach(([cx, cy, cz, cr]) => {
          const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), blossomNightMat);
          crown.position.set(cx, cy, cz);
          tg.add(crown);
        });
        const bLan = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), goldLanternMat);
        bLan.position.set(-side * 1.6, 2.5, 0.4);
        tg.add(bLan);
        wg.add(tg);
      }
    });

    if (i % 16 === 10) {
      const { pos, sample } = game.getWorldPos(u, 0, 6.8);
      const gg = new THREE.Group();
      gg.position.copy(pos);
      gg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
      const pts = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        pts.push(new THREE.Vector3((t - 0.5) * (game.riverWidth + 4), -Math.sin(t * Math.PI) * 1.4, 0));
      }
      gg.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.05, 5, false), ropeMat));
      for (let k = 1; k < 10; k++) {
        const t = k / 10;
        const lx = (t - 0.5) * (game.riverWidth + 4);
        const ly = -Math.sin(t * Math.PI) * 1.4 - 0.5;
        const mat = k % 3 === 0 ? pinkLanternMat : (k % 2 === 0 ? redLanternMat : goldLanternMat);
        const lan = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), mat);
        lan.scale.set(1.0, 1.3, 1.0);
        lan.position.set(lx, ly, 0);
        gg.add(lan);
      }
      wg.add(gg);
    }
  }

  // 3 Towering Vermilion Pagoda Canal Gateways
  [0.11, 0.44, 0.82].forEach((gu) => {
    const { pos, sample } = game.getWorldPos(gu, 0, 0);
    const pg = new THREE.Group();
    pg.position.copy(pos);
    pg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
    [-1, 1].forEach((side) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 11.0, 10), crimsonMat);
      col.position.set(side * (halfW + 0.9), 5.5, 0);
      pg.add(col);
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.5, 2.0), roofTileMat);
      base.position.set(side * (halfW + 0.9), 0.75, 0);
      pg.add(base);
    });
    const beam1 = new THREE.Mesh(new THREE.BoxGeometry(game.riverWidth + 6, 1.1, 1.4), crimsonMat);
    beam1.position.y = 8.4;
    pg.add(beam1);
    const eave1 = new THREE.Mesh(new THREE.BoxGeometry(game.riverWidth + 8, 0.65, 2.8), roofTileMat);
    eave1.position.y = 9.2;
    pg.add(eave1);
    const eave2 = new THREE.Mesh(new THREE.BoxGeometry(game.riverWidth * 0.72, 0.9, 2.2), goldTrimMat);
    eave2.position.y = 10.6;
    pg.add(eave2);
    for (let k = -4; k <= 4; k++) {
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.50, 8, 8), (k % 2 === 0) ? goldLanternMat : redLanternMat);
      lan.scale.set(1, 1.35, 1);
      lan.position.set(k * 2.2, 7.2, 0.7);
      pg.add(lan);
    }
    wg.add(pg);
  });

  // 2 Ornate Vermilion Arch Bridges (Cầu Son)
  [0.20, 0.73].forEach((bu) => {
    const { pos, sample } = game.getWorldPos(bu, 0, 0);
    const bg = new THREE.Group();
    bg.position.copy(pos);
    bg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(halfW + 1.5, 1.2, 10, 24, Math.PI), crimsonMat);
    arch.scale.set(1.0, 0.58, 2.2);
    bg.add(arch);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(halfW + 1.5, 0.32, 8, 24, Math.PI), goldTrimMat);
    trim.scale.set(1.0, 0.62, 1.0);
    trim.position.z = 1.1;
    bg.add(trim);
    const apexLan = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 10), goldLanternMat);
    apexLan.position.set(0, (halfW + 1.5) * 0.58 - 1.6, 0);
    bg.add(apexLan);
    wg.add(bg);
  });

  // 60 Rising Sky Wish Lanterns + Fireflies + Firework bursts
  const fireflyGeo = new THREE.SphereGeometry(0.12, 5, 5);
  const skyLanGeo = new THREE.CylinderGeometry(0.42, 0.28, 0.85, 8);
  for (let i = 0; i < 60; i++) {
    const u = 0.04 + Math.random() * 0.90;
    const lat = (Math.random() - 0.5) * 34;
    const { pos } = game.getWorldPos(u, lat, 5.5 + Math.random() * 18.0);
    const lan = new THREE.Mesh(skyLanGeo, i % 3 === 0 ? redLanternMat : goldLanternMat);
    lan.position.copy(pos);
    wg.add(lan);
    game.ambientParticles.push({ mesh: lan, type: 'skyLantern', origin: pos.clone(), phase: Math.random() * 6.28, speed: 0.7 + Math.random() * 0.8 });
  }
  for (let i = 0; i < 65; i++) {
    const u = 0.04 + Math.random() * 0.90;
    const lat = (Math.random() - 0.5) * 20;
    const { pos } = game.getWorldPos(u, lat, 0.9 + Math.random() * 3.8);
    const mote = new THREE.Mesh(fireflyGeo, goldLanternMat);
    mote.position.copy(pos);
    wg.add(mote);
    game.ambientParticles.push({ mesh: mote, type: 'firefly', origin: pos.clone(), phase: Math.random() * 6.28, speed: 1.2 + Math.random() });
  }
  const fwMatGold = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const fwMatPink = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
  [0.20, 0.44, 0.73, 0.88].forEach((fu, fi) => {
    const { pos } = game.getWorldPos(fu, fi % 2 === 0 ? -9 : 9, 24);
    const fwg = new THREE.Group();
    fwg.position.copy(pos);
    for (let s = 0; s < 14; s++) {
      const phi = (s / 14) * Math.PI * 2;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 6, 6), s % 2 === 0 ? fwMatGold : fwMatPink);
      orb.position.set(Math.cos(phi) * 5.2, Math.sin(phi) * 4.5, (s % 3 - 1) * 1.8);
      fwg.add(orb);
    }
    wg.add(fwg);
  });

  // Harbor Docks & Spectators
  const { pos: finPos, sample: finSample } = game.getWorldPos(game.finishU + 0.008, 0, 0);
  const harbor = new THREE.Group();
  harbor.position.copy(finPos);
  harbor.rotation.y = Math.atan2(finSample.flatTan.x, finSample.flatTan.z);
  const dockMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
  const fanSpecies = ['cat', 'dog', 'frog', 'rabbit'];
  const fanColors = ['#ff9f43', '#a0c4ff', '#a8e6cf', '#f9a8d4'];
  [-1, 1].forEach((side) => {
    const dx = side * (halfW + 1.8);
    const dock = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.4, 18.0), dockMat);
    dock.position.set(dx, 0.6, 0);
    harbor.add(dock);
    for (let f = 0; f < 4; f++) {
      const sp = new CozyCharacter({ species: fanSpecies[f], color: fanColors[f], accessory: 'none', scale: 0.78, isSelf: false });
      if (sp.nameTagSprite) sp.nameTagSprite.visible = false;
      if (sp.shadowMesh) sp.shadowMesh.visible = false;
      if (sp.bubbleSprite) sp.bubbleSprite.visible = false;
      if (sp.leftArmPivot) sp.leftArmPivot.rotation.set(-2.4, 0, 0.3);
      if (sp.rightArmPivot) sp.rightArmPivot.rotation.set(-2.4, 0, -0.3);
      sp.modelGroup.position.set(dx + side * 0.2, 0.8, -6 + f * 4);
      sp.modelGroup.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      harbor.add(sp.modelGroup);
      game.spectators.push({ model: sp.modelGroup, baseY: 0.8, phase: f * 0.9 });
    }
  });
  wg.add(harbor);

  // =========================================================================
  // 5. SET-PIECE COURSE LAYOUT (WIDE 34m CANAL + INTERACTIVE HYDRO OBSTACLES!)
  // =========================================================================

  // A. 3 Curved Garden Split Islands (u: 0.29..0.39, 0.55..0.64 & 0.76..0.82 — 12m+ channels each side!)
  [
    { uStart: 0.29, uEnd: 0.39, latCenter: 1.0,  halfWidth: 2.85 },
    { uStart: 0.55, uEnd: 0.64, latCenter: -1.0, halfWidth: 2.85 },
    { uStart: 0.76, uEnd: 0.82, latCenter: 0.8,  halfWidth: 2.65 }
  ].forEach((cfg) => buildSplitIsland(game, wg, cfg, 'lantern'));

  // B. 4 Moving Festival Dragon Boats across wide canal lanes
  [
    { uBase: 0.15, lat: -7.5, speedU: 0.008,  len: 5.8 },
    { uBase: 0.34, lat: -9.2, speedU: -0.007, len: 5.4 },
    { uBase: 0.60, lat: 8.6,  speedU: -0.007, len: 5.4 },
    { uBase: 0.74, lat: -8.2, speedU: 0.008,  len: 5.8 }
  ].forEach((cfg) => {
    const bg = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, cfg.len), crimsonMat);
    hull.position.y = 0.28;
    bg.add(hull);
    const trimHull = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.22, cfg.len * 0.96), goldTrimMat);
    trimHull.position.y = 0.62;
    bg.add(trimHull);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.4, 0.7), crimsonMat);
    neck.position.set(0, 1.15, cfg.len * 0.52);
    neck.rotation.x = 0.28;
    bg.add(neck);
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), goldTrimMat);
    head.position.set(0, 1.85, cfg.len * 0.60);
    bg.add(head);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.15, cfg.len * 0.52), wallCreamMat);
    cabin.position.y = 1.2;
    bg.add(cabin);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.65, 1.0, 4), crimsonMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.25;
    bg.add(roof);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), goldLanternMat);
    lamp.position.set(0, 1.5, -cfg.len * 0.52);
    bg.add(lamp);
    wg.add(bg);
    game.movingBoats.push({
      u: cfg.uBase, uMin: cfg.uBase - 0.03, uMax: cfg.uBase + 0.03,
      lat: cfg.lat, speedU: cfg.speedU, halfW: 1.35, halfLenMeters: cfg.len * 0.55, group: bg
    });
  });

  // C. 10 Cleanly Spaced Boulders spread across full 34m breadth
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, flatShading: true });
  const foamRingMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  [
    { u: 0.06,  lat: -7.5, r: 1.75 },
    { u: 0.08,  lat: 7.5,  r: 1.75 },
    { u: 0.13,  lat: 8.8,  r: 1.80 },
    { u: 0.43,  lat: -8.2, r: 1.85 },
    { u: 0.47,  lat: 8.4,  r: 1.85 },
    { u: 0.54,  lat: -8.6, r: 1.75 },
    { u: 0.66,  lat: -9.0, r: 1.80 },
    { u: 0.72,  lat: 8.5,  r: 1.80 },
    { u: 0.86,  lat: 8.0,  r: 1.80 },
    { u: 0.905, lat: -7.5, r: 1.75 }
  ].forEach((cfg, idx) => {
    const { pos } = game.getWorldPos(cfg.u, cfg.lat, 0);
    const rg = new THREE.Group();
    rg.position.copy(pos);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.r, 1), rockMat);
    rock.scale.set(1.15, 0.95, 1.05);
    rock.position.y = cfg.r * 0.3;
    rg.add(rock);
    const foam = new THREE.Mesh(new THREE.RingGeometry(cfg.r * 0.95, cfg.r * 1.48, 16), foamRingMat.clone());
    foam.rotation.x = -Math.PI / 2;
    foam.position.y = 0.07;
    rg.add(foam);
    wg.add(rg);
    game.obstacles.push({ id: idx, u: cfg.u, lat: cfg.lat, radius: cfg.r * 1.1, pos: pos.clone(), mesh: rg, foam });
  });

  // D. 2 Offset Rotating Lantern Waterwheel Sweepers (leaving ~10m outer express lane!)
  [
    { u: 0.51, lat: -3.4, armLen: 8.4, speed: 1.15, phase: 0.0 },
    { u: 0.79, lat: 3.4,  armLen: 8.4, speed: -1.25, phase: 1.1 }
  ].forEach((cfg, idx) => {
    const { pos } = game.getWorldPos(cfg.u, cfg.lat, 0);
    const sg = new THREE.Group();
    sg.position.copy(pos);
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 2.2, 8), crimsonMat);
    pier.position.y = 0.85;
    sg.add(pier);
    const spinner = new THREE.Group();
    spinner.position.y = 0.68;
    [0, Math.PI / 2].forEach((ry) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(cfg.armLen * 2, 0.42, 0.55), goldTrimMat);
      beam.rotation.y = ry;
      spinner.add(beam);
      [-cfg.armLen * 0.88, cfg.armLen * 0.88].forEach((td) => {
        const lan = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), redLanternMat);
        lan.position.set(Math.cos(ry) * td, 0.35, -Math.sin(ry) * td);
        spinner.add(lan);
      });
    });
    sg.add(spinner);
    wg.add(sg);
    game.rotatingObstacles.push({ id: idx, u: cfg.u, lat: cfg.lat, pierRadius: 1.35, armLen: cfg.armLen, rotSpeed: cfg.speed, angle: cfg.phase, spinner, group: sg });
  });

  // E. 6 Clear Boost Streams across 34m wide canal
  const streamStripMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.32, side: THREE.DoubleSide });
  const streamArrowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  [
    { u: 0.19, lat: 0.0 },
    { u: 0.34, lat: 8.8 },
    { u: 0.51, lat: 9.2 },
    { u: 0.61, lat: -9.0 },
    { u: 0.79, lat: -9.4 },
    { u: 0.92, lat: 2.8 }
  ].forEach((cfg) => {
    const { pos, sample } = game.getWorldPos(cfg.u, cfg.lat, 0.06);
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
    wg.add(sg);
    game.boostStreams.push({ u: cfg.u, lat: cfg.lat, halfLenMeters: 6.5, halfWidth: 1.8, chevrons });
  });

  // F. 3 Clean Wedge Jump Ramps (Clear landing >= 45m!)
  const rampWedgeShape = new THREE.Shape();
  rampWedgeShape.moveTo(-2.2, -0.2);
  rampWedgeShape.lineTo(2.2, -0.2);
  rampWedgeShape.lineTo(2.2, 0.95);
  rampWedgeShape.lineTo(-2.2, 0.0);
  rampWedgeShape.closePath();
  const rampWedgeGeo = new THREE.ExtrudeGeometry(rampWedgeShape, { depth: 3.8, bevelEnabled: false });
  rampWedgeGeo.translate(0, 0, -1.9);
  const rampRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
  const rampGoldMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  [
    { u: 0.24, lat: 0.0 },
    { u: 0.35, lat: 8.6 },
    { u: 0.62, lat: -8.8 },
    { u: 0.84, lat: -2.8 }
  ].forEach((cfg) => {
    const { pos, sample } = game.getWorldPos(cfg.u, cfg.lat, 0);
    const rg = new THREE.Group();
    rg.position.copy(pos);
    rg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
    const deck = new THREE.Mesh(rampWedgeGeo, rampRedMat);
    deck.rotation.y = -Math.PI / 2;
    rg.add(deck);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.14, 0.34), rampGoldMat);
    lip.position.set(0, 0.94, 2.05);
    rg.add(lip);
    wg.add(rg);
    game.jumpRamps.push({ u: cfg.u, lat: cfg.lat, halfW: 2.1, halfLen: 2.2, lipHeight: 0.95, group: rg });
  });

  // G. 28 Glowing Floating Lotus Lantern Collectibles aligned to clean racing lines
  const lotusPadMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.25, roughness: 0.5 });
  [
    { u: 0.05, lat: 0.0 },  { u: 0.07, lat: 1.8 },  { u: 0.11, lat: 0.0 },  { u: 0.14, lat: -1.2 },
    { u: 0.18, lat: 0.0 },  { u: 0.20, lat: 0.0 },  { u: 0.22, lat: 0.0 },  { u: 0.25, lat: 0.0 },
    { u: 0.30, lat: 6.2 },  { u: 0.32, lat: 6.2 },  { u: 0.34, lat: 6.2 },  { u: 0.37, lat: 6.2 },
    { u: 0.44, lat: 2.0 },  { u: 0.47, lat: -1.8 }, { u: 0.51, lat: 4.5 },  { u: 0.54, lat: 2.2 },
    { u: 0.59, lat: 5.8 },  { u: 0.61, lat: 5.8 },  { u: 0.64, lat: 5.8 },  { u: 0.67, lat: 5.8 },
    { u: 0.72, lat: -0.5 }, { u: 0.75, lat: -1.0 }, { u: 0.79, lat: -4.6 }, { u: 0.82, lat: -2.4 },
    { u: 0.85, lat: -2.4 }, { u: 0.89, lat: -2.6 }, { u: 0.92, lat: 1.5 },  { u: 0.94, lat: 0.0 }
  ].forEach((cfg) => {
    const { pos } = game.getWorldPos(cfg.u, cfg.lat, 0.55);
    const sg = new THREE.Group();
    sg.position.copy(pos);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.10, 8), lotusPadMat);
    pad.position.y = -0.35;
    sg.add(pad);
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), goldLanternMat);
    sg.add(lamp);
    wg.add(sg);
    game.collectibles.push({ u: cfg.u, lat: cfg.lat, baseY: pos.y, pos: pos.clone(), group: sg, collected: false, isLotus: true });
  });

  // H. Đập Cửa Xả, Búa Quả Lắc, Thùng Gỗ Lăn Dốc Thác, Rào Tre Húc Turbo & Cột Nước!
  [
    { u: 0.26, numBays: 3, speed: 1.35, basePhase: 0.0 },
    { u: 0.69, numBays: 3, speed: 1.55, basePhase: 1.4 }
  ].forEach((cfg, idx) => buildFloodgate(game, wg, cfg, 'lantern', idx));

  [
    { u: 0.12, latCenter: -1.5, archHalfW: 10.5, armLen: 8.8, maxAngle: 0.78, speed: 1.95, phase: 0.0 },
    { u: 0.45, latCenter: 1.5,  archHalfW: 10.8, armLen: 8.9, maxAngle: 0.80, speed: 2.15, phase: 1.2 },
    { u: 0.89, latCenter: 0.0,  archHalfW: 11.0, armLen: 9.0, maxAngle: 0.82, speed: 2.25, phase: 2.3 }
  ].forEach((cfg, idx) => buildRiverPendulum(game, wg, cfg, 'lantern', idx));

  [
    { uStart: 0.365, uEnd: 0.415, latCenter: -5.5, swayAmp: 3.4, startOffset: 0.1, speedU: 0.020, radius: 1.32 },
    { uStart: 0.365, uEnd: 0.415, latCenter: 5.5,  swayAmp: 3.4, startOffset: 0.6, speedU: 0.022, radius: 1.28 },
    { uStart: 0.560, uEnd: 0.608, latCenter: -6.2, swayAmp: 3.2, startOffset: 0.3, speedU: 0.024, radius: 1.32 },
    { uStart: 0.835, uEnd: 0.882, latCenter: 4.5,  swayAmp: 3.6, startOffset: 0.2, speedU: 0.022, radius: 1.30 }
  ].forEach((cfg, idx) => buildRollingBarrels(game, wg, cfg, 'lantern', idx));

  [
    { u: 0.19, lat: 0.0,  halfW: 3.5 },
    { u: 0.33, lat: 8.8,  halfW: 3.4 },
    { u: 0.52, lat: 9.0,  halfW: 3.4 },
    { u: 0.79, lat: -9.2, halfW: 3.5 }
  ].forEach((cfg, idx) => buildBreakableBarricade(game, wg, cfg, 'lantern', idx));

  [
    { u: 0.10, lat: 4.2,  radius: 2.0, phase: 0.0 },
    { u: 0.48, lat: -5.5, radius: 2.0, phase: 1.4 },
    { u: 0.66, lat: 6.5,  radius: 2.0, phase: 2.6 },
    { u: 0.87, lat: -4.2, radius: 2.0, phase: 0.8 }
  ].forEach((cfg) => buildWaterSpout(game, wg, cfg));

  game.buildStartAndFinishGates('🏁 XUẤT PHÁT • LỄ HỘI HOA ĐĂNG 🏮', '🏆 VỀ ĐÍCH • BẾN ĐÈN LỒNG 🏆', 0xff5a36, '#991b1b', '#b45309');
}

// =============================================================================
// MAP 3: ❄️ VỊNH BĂNG CỰC QUANG (SHARP 90° SWITCHBACKS, HILLS & CLEAN SNOW ART)
// =============================================================================
export function buildAuroraMap(game) {
  const wg = game.worldGroup;
  // Bước 2: control points/độ rộng/start-finish nằm trong raft/maps/aurora/AuroraTrack.js
  game.applyTrackData(getTrackData('aurora'));

  // 1. Harmonious Polar Dawn-Aurora Sky Dome (Indigo Zenith -> Peach/Violet Horizon -> Emerald Aurora)
  const skyGeo = new THREE.SphereGeometry(540, 36, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0.0 }
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorldDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
      }
      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        // Warm golden-rose horizon transitioning cleanly to crisp arctic twilight blue
        vec3 col = mix(vec3(0.42, 0.46, 0.68), vec3(0.11, 0.18, 0.38), smoothstep(0.0, 0.36, h));
        col = mix(col, vec3(0.04, 0.08, 0.20), smoothstep(0.32, 0.88, h));
        col += vec3(0.32, 0.18, 0.22) * (1.0 - smoothstep(0.0, 0.18, h));

        float nA = noise(dir.xz * 4.2 + vec2(uTime * 0.06, -uTime * 0.05));
        float band1 = sin(dir.x * 5.2 + dir.z * 3.2 + uTime * 0.45 + nA * 2.8);
        float band2 = cos(dir.x * 7.5 - dir.z * 3.8 - uTime * 0.35 + nA * 2.2);
        float mask = smoothstep(0.08, 0.28, h) * (1.0 - smoothstep(0.46, 0.82, h));
        float cur1 = smoothstep(0.22, 0.92, band1 * 0.5 + 0.5) * mask;
        float cur2 = smoothstep(0.34, 0.95, band2 * 0.5 + 0.5) * mask;

        col += mix(vec3(0.12, 0.95, 0.72), vec3(0.26, 0.76, 1.0), nA) * cur1 * 0.78;
        col += vec3(0.76, 0.38, 0.98) * cur2 * 0.55;

        float st = step(0.993, hash(floor(dir.xy * 175.0 + dir.z * 95.0))) * smoothstep(0.15, 0.5, h);
        col += vec3(0.96, 0.98, 1.0) * st * 0.88;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  game.auroraSkyUniforms = skyMat.uniforms;
  game.skyDome = new THREE.Mesh(skyGeo, skyMat);
  wg.add(game.skyDome);

  // 2. Silky Clean Groomed Snow Piste Shader (ZERO blocky TV-static noise!)
  const lengthSegs = 700;
  const widthSegs = 18;
  const halfW = game.riverWidth * 0.5;
  const trackPos = [], trackUvs = [], trackSlope = [], trackIdx = [];

  for (let i = 0; i <= lengthSegs; i++) {
    const u = i / lengthSegs;
    const s = game.sampleRiverAtU(u);
    for (let j = 0; j <= widthSegs; j++) {
      const v = j / widthSegs;
      const lat = (v - 0.5) * (game.riverWidth + 1.4);
      const absDist = Math.abs(lat);
      const outerCurl = absDist > halfW ? Math.pow((absDist - halfW) / 0.8, 2.0) * 0.35 : 0;
      const p = s.point.clone().addScaledVector(s.right, lat);
      trackPos.push(p.x, p.y + outerCurl, p.z);
      trackUvs.push(v, u * 115.0);
      trackSlope.push(s.slope);
    }
    if (i < lengthSegs) {
      for (let j = 0; j < widthSegs; j++) {
        const a = i * (widthSegs + 1) + j;
        trackIdx.push(a, a + 1, a + widthSegs + 1);
        trackIdx.push(a + 1, a + widthSegs + 2, a + widthSegs + 1);
      }
    }
  }
  const trackGeo = new THREE.BufferGeometry();
  trackGeo.setAttribute('position', new THREE.Float32BufferAttribute(trackPos, 3));
  trackGeo.setAttribute('uv', new THREE.Float32BufferAttribute(trackUvs, 2));
  trackGeo.setAttribute('aSlope', new THREE.Float32BufferAttribute(trackSlope, 1));
  trackGeo.setIndex(trackIdx);
  trackGeo.computeVertexNormals();

  game.waterUniforms = { uTime: { value: 0.0 } };
  const iceMat = new THREE.ShaderMaterial({
    uniforms: game.waterUniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNorm;
      void main() {
        vUv = uv;
        vNorm = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNorm;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
      }
      void main() {
        float n1 = noise(vec2(vUv.x * 5.0, vUv.y * 1.6));
        float bankDist = min(vUv.x, 1.0 - vUv.x) * 2.0;

        // Clean warm-lit Arctic snow shoulders + crisp sky-blue groomed racing center
        vec3 snowPowder = vec3(0.95, 0.97, 1.0);
        vec3 snowPiste = vec3(0.84, 0.92, 0.99);
        vec3 iceBlue = vec3(0.66, 0.85, 0.97);

        vec3 col = mix(iceBlue, snowPiste, n1 * 0.55 + 0.35);
        col = mix(snowPowder, col, smoothstep(0.05, 0.38, bankDist));

        // Crisp subtle groomed corduroy tracks + painted blue racing shoulder stripe
        float corduroy = sin(vUv.x * 54.0) * 0.015;
        float laneStripe = smoothstep(0.075, 0.085, bankDist) * (1.0 - smoothstep(0.095, 0.105, bankDist)) * 0.14;
        col = mix(col, vec3(0.28, 0.65, 0.92), laneStripe);

        // Smooth directional alpine sunlight + gentle aurora turquoise crystal sheen
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 Nw = normalize(vNorm);
        float lightShade = clamp(dot(Nw, normalize(vec3(0.45, 0.85, 0.25))), 0.74, 1.04);
        vec3 rimWarm = vec3(1.0, 0.97, 0.93);
        col = col * lightShade * rimWarm + vec3(corduroy);

        // Crystalline snow & ice diamond sparkles (diorama polish)
        float sp1 = noise(vec2(vUv.x * 26.0, vUv.y * 9.5 + uTime * 0.25));
        float sp2 = noise(vec2(vUv.x * 42.0 - uTime * 0.18, vUv.y * 14.0));
        float sparkle = smoothstep(0.76, 0.94, sp1 * sp2 * 1.48);
        float fres = pow(1.0 - max(dot(Nw, V), 0.0), 3.0);
        col += vec3(0.32, 0.86, 0.88) * fres * 0.22;
        col += vec3(1.0, 0.99, 0.94) * sparkle * 0.55;

        // Soft edge AO transition
        col = mix(vec3(0.80, 0.86, 0.94), col, smoothstep(0.0, 0.07, bankDist));

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-pow(dist * 0.0013, 2.0));
        col = mix(col, vec3(0.28, 0.36, 0.54), clamp(fog, 0.0, 0.62));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  wg.add(new THREE.Mesh(trackGeo, iceMat));

  // 3. Sculpted Sunlit Alpine Peaks & Soft Snow Banks
  const profile = [
    { dist: 0.0,         yOff: -1.2, type: 'bed' },
    { dist: halfW + 0.6, yOff: 0.35, type: 'snow_shoulder' },
    { dist: halfW + 3.2, yOff: 1.55, type: 'snow_berm' },
    { dist: halfW + 8.5, yOff: 5.5,  type: 'pine_slope' },
    { dist: halfW + 17.5, yOff: 15.0, type: 'granite_cliff' },
    { dist: halfW + 36.0, yOff: 32.0, type: 'alpine_peak' },
    { dist: halfW + 64.0, yOff: 52.0, type: 'distant_crest' }
  ];
  game.terrainProfile = profile;
  const tSegs = 360;
  const cols = profile.length;
  [-1, 1].forEach((side) => {
    const tPos = [], tColors = [], tIdx = [];
    const cSnowPure = new THREE.Color(0xf8fafc);
    const cSnowShade = new THREE.Color(0xdbeafe);
    const cPineSlope = new THREE.Color(0x94a3b8);
    const cGranite = new THREE.Color(0x334155);
    const cGlacierTint = new THREE.Color(0x38bdf8);

    for (let i = 0; i <= tSegs; i++) {
      const u = i / tSegs;
      const s = game.sampleRiverAtU(u);
      for (let j = 0; j < cols; j++) {
        const pr = profile[j];
        const base = s.point.clone().addScaledVector(s.right, side * pr.dist);
        const n = game.fbm(base.x * 0.04 + side * 4.2, base.z * 0.04);
        const nFine = game.fbm(base.x * 0.11, base.z * 0.11);
        let y = s.point.y + pr.yOff;
        if (pr.type === 'snow_berm') y += (nFine - 0.5) * 0.55;
        else if (pr.type === 'pine_slope') y += (n - 0.3) * 4.2;
        else if (pr.type === 'granite_cliff') y += (n - 0.3) * 10.5;
        else if (pr.type === 'alpine_peak') y += (n - 0.25) * 20.0;
        else if (pr.type === 'distant_crest') y += (n - 0.2) * 30.0;
        tPos.push(base.x, y, base.z);

        const col = new THREE.Color();
        if (pr.type === 'snow_shoulder' || pr.type === 'snow_berm') {
          col.copy(cSnowPure).lerp(cSnowShade, nFine * 0.25);
        } else if (pr.type === 'pine_slope') {
          col.copy(cSnowPure).lerp(cPineSlope, 0.25 + n * 0.30);
        } else if (pr.type === 'granite_cliff') {
          col.copy(cGranite).lerp(cSnowPure, n > 0.50 ? (n - 0.50) * 2.0 : 0.18);
        } else {
          col.copy(cGranite).lerp(cGlacierTint, 0.14).lerp(cSnowPure, n > 0.38 ? (n - 0.38) * 1.5 : 0.30);
        }
        tColors.push(col.r, col.g, col.b);
      }
      if (i < tSegs) {
        for (let j = 0; j < cols - 1; j++) {
          const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
          if (side === 1) { tIdx.push(a, b, c, b, d, c); }
          else { tIdx.push(a, c, b, b, c, d); }
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(tColors, 3));
    geo.setIndex(tIdx);
    geo.computeVertexNormals();
    wg.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true, side: THREE.DoubleSide })));
  });

  // 4. Handcrafted Alpine Forests, Outer Turn Chevrons, Nordic Cabins & Warm Lantern Bridges
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.9 });
  const spruceDarkMat = new THREE.MeshStandardMaterial({ color: 0x0f5132, roughness: 0.88, flatShading: true });
  const spruceBlueMat = new THREE.MeshStandardMaterial({ color: 0x164e63, roughness: 0.88, flatShading: true });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, flatShading: true });
  const chaletWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.82 });
  const chaletRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });
  const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const warmLampMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, flatShading: true });
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.18, flatShading: true });
  const poleRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
  const poleBlueMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.25, roughness: 0.35 });

  // Outer-curve directional chevrons (`>>>`) clearly telegraphing every 90° left/right bend!
  buildTurnChevronSigns(game, wg, 0x38bdf8, '#0f172a');

  for (let i = 4; i < 354; i += 3) {
    const u = i / 360;
    [-1, 1].forEach((side) => {
      if (i % 6 === 0) {
        const { pos: ePos } = game.getWorldPos(u, side * (halfW + 1.6), 0.75);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.8, 7), trunkMat);
        post.position.set(ePos.x, ePos.y + 1.4, ePos.z);
        wg.add(post);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), warmLampMat);
        lamp.position.set(ePos.x, ePos.y + 2.9, ePos.z);
        wg.add(lamp);
      } else if (i % 6 === 3) {
        const { pos: ePos } = game.getWorldPos(u, side * (halfW + 1.2), 0.65);
        const pMat = (i % 12 === 3) ? poleRedMat : poleBlueMat;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.0, 6), pMat);
        pole.position.set(ePos.x, ePos.y + 1.0, ePos.z);
        wg.add(pole);
        const flag = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.40, 0.05), pMat);
        flag.position.set(ePos.x - side * 0.28, ePos.y + 1.78, ePos.z);
        wg.add(flag);
      }

      const { pos, sample } = game.getWorldPos(u, side * (halfW + 3.4 + game.hashNoise(i, side) * 1.4), 1.65);
      const slopePitch = Math.atan2(-sample.tangent.y, Math.hypot(sample.tangent.x, sample.tangent.z));
      if ((u < 0.30 || (u > 0.72 && u < 0.90)) && i % 24 === 12) {
        const ch = new THREE.Group();
        ch.position.copy(pos);
        ch.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
        const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.4, 5.2), stoneMat);
        base.position.y = 0.7;
        ch.add(base);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.8, 4.6), chaletWoodMat);
        wall.position.y = 2.8;
        ch.add(wall);
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.2, 2.2), warmWinMat);
        win.position.set(-side * 1.92, 2.8, 0);
        ch.add(win);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(4.3, 2.8, 4), chaletRoofMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 5.4;
        ch.add(roof);
        const snowRoof = new THREE.Mesh(new THREE.ConeGeometry(4.35, 1.2, 4), snowCapMat);
        snowRoof.rotation.y = Math.PI / 4;
        snowRoof.position.y = 6.15;
        ch.add(snowRoof);
        wg.add(ch);
      } else if (u >= 0.30 && u < 0.72 && i % 15 === 6) {
        const { pos: cPos } = game.getWorldPos(u, side * (halfW + 7.2), 4.6);
        const hSpire = 9.0 + (i % 3) * 2.5;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(2.1, hSpire, 6), crystalMat);
        spire.position.set(cPos.x, cPos.y + hSpire * 0.42, cPos.z);
        spire.rotation.z = -side * 0.16;
        spire.rotation.x = slopePitch * 0.3;
        wg.add(spire);
      } else {
        const scale = 0.90 + game.hashNoise(i * 3, side) * 0.55;
        const tg = new THREE.Group();
        tg.position.copy(pos);
        tg.scale.setScalar(scale);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.2, 7), trunkMat);
        trunk.position.y = 1.1;
        tg.add(trunk);
        const foliageMat = (i % 6 === 0) ? spruceBlueMat : spruceDarkMat;
        for (let c = 0; c < 4; c++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(1.75 - c * 0.32, 1.55, 8), foliageMat);
          cone.position.y = 2.0 + c * 0.92;
          tg.add(cone);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(1.38 - c * 0.26, 0.62, 8), snowCapMat);
          cap.position.y = 2.48 + c * 0.92;
          tg.add(cap);
        }
        wg.add(tg);
      }

      if (i % 6 === 0) {
        const { pos: hiPos } = game.getWorldPos(u, side * (halfW + 8.6), 5.3);
        const tg2 = new THREE.Group();
        tg2.position.copy(hiPos);
        tg2.scale.setScalar(1.25);
        const trunk2 = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.30, 2.2, 7), trunkMat);
        trunk2.position.y = 1.1;
        tg2.add(trunk2);
        for (let c = 0; c < 4; c++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(1.75 - c * 0.32, 1.55, 8), spruceDarkMat);
          cone.position.y = 2.0 + c * 0.92;
          tg2.add(cone);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(1.38 - c * 0.26, 0.62, 8), snowCapMat);
          cap.position.y = 2.48 + c * 0.92;
          tg2.add(cap);
        }
        wg.add(tg2);
      }

      if (i % 42 === 18) {
        const { pos: smPos } = game.getWorldPos(u, side * (halfW + 3.0), 1.45);
        const sm = new THREE.Group();
        sm.position.copy(smPos);
        const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 10), snowCapMat);
        b1.position.y = 0.7;
        sm.add(b1);
        const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.52, 10, 10), snowCapMat);
        b2.position.y = 1.65;
        sm.add(b2);
        const scarf = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.2, 10), poleRedMat);
        scarf.position.y = 1.25;
        sm.add(scarf);
        wg.add(sm);
      }
    });
  }

  // Overhead Ski-Lift Gondolas
  [0.12, 0.32, 0.64].forEach((su, si) => {
    const { pos, sample } = game.getWorldPos(su, 0, 0);
    const sg = new THREE.Group();
    sg.position.copy(pos);
    sg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
    [-1, 1].forEach((side) => {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 13.5, 8), poleBlueMat);
      pylon.position.set(side * (halfW + 3.4), 6.7, 0);
      sg.add(pylon);
    });
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, game.riverWidth + 8, 6), stoneMat);
    cable.rotation.z = Math.PI / 2;
    cable.position.y = 12.6;
    sg.add(cable);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 1.8), si % 2 === 0 ? poleRedMat : goldTrimMat);
    cabin.position.set(si % 2 === 0 ? -5.0 : 5.0, 10.6, 0);
    sg.add(cabin);
    wg.add(sg);
  });

  // 4 Nordic Timber & Lantern Overpasses
  [0.24, 0.45, 0.68, 0.85].forEach((au) => {
    const { pos, sample } = game.getWorldPos(au, 0, 0);
    const bg = new THREE.Group();
    bg.position.copy(pos);
    bg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
    [-1, 1].forEach((side) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.8, 9.5, 2.2), stoneMat);
      pier.position.set(side * (halfW + 2.2), 4.7, 0);
      bg.add(pier);
      const pillarCap = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), warmLampMat);
      pillarCap.position.set(side * (halfW + 2.2), 10.0, 0);
      bg.add(pillarCap);
    });
    const spanBeam = new THREE.Mesh(new THREE.BoxGeometry(game.riverWidth + 6.5, 1.1, 2.0), chaletWoodMat);
    spanBeam.position.y = 8.8;
    bg.add(spanBeam);
    const snowTrim = new THREE.Mesh(new THREE.BoxGeometry(game.riverWidth + 6.8, 0.42, 2.3), snowCapMat);
    snowTrim.position.y = 9.5;
    bg.add(snowTrim);
    for (let lx = -8; lx <= 8; lx += 4) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), warmLampMat);
      lamp.position.set(lx, 7.9, 0);
      bg.add(lamp);
    }
    wg.add(bg);
  });

  // Falling Snowflakes
  const flakeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  const flakeGeo = new THREE.SphereGeometry(0.11, 4, 4);
  for (let i = 0; i < 120; i++) {
    const u = Math.random();
    const { pos } = game.getWorldPos(u, (Math.random() - 0.5) * 26, 1.5 + Math.random() * 8.0);
    const f = new THREE.Mesh(flakeGeo, flakeMat);
    f.position.copy(pos);
    wg.add(f);
    game.ambientParticles.push({ mesh: f, type: 'petal', origin: pos.clone(), phase: Math.random() * 6.28, speed: 1.5 + Math.random() * 1.2 });
  }

  // Ice Igloo Finish Harbor
  const { pos: finPos, sample: finSample } = game.getWorldPos(game.finishU + 0.008, 0, 0);
  const harbor = new THREE.Group();
  harbor.position.copy(finPos);
  harbor.rotation.y = Math.atan2(finSample.flatTan.x, finSample.flatTan.z);
  [-1, 1].forEach((side) => {
    const dx = side * (halfW + 2.4);
    const igloo = new THREE.Mesh(new THREE.SphereGeometry(2.8, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), snowCapMat);
    igloo.position.set(dx, 0.4, -4);
    harbor.add(igloo);
    for (let f = 0; f < 4; f++) {
      const peng = new CozyCharacter({ species: 'penguin', color: '#7dd3fc', accessory: 'none', scale: 0.85, isSelf: false });
      if (peng.nameTagSprite) peng.nameTagSprite.visible = false;
      if (peng.shadowMesh) peng.shadowMesh.visible = false;
      if (peng.bubbleSprite) peng.bubbleSprite.visible = false;
      if (peng.leftArmPivot) peng.leftArmPivot.rotation.set(-2.4, 0, 0.3);
      if (peng.rightArmPivot) peng.rightArmPivot.rotation.set(-2.4, 0, -0.3);
      peng.modelGroup.position.set(dx - side * 1.1, 0.65, -2 + f * 3.5);
      peng.modelGroup.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      harbor.add(peng.modelGroup);
      game.spectators.push({ model: peng.modelGroup, baseY: 0.65, phase: f * 0.8 });
    }
  });
  wg.add(harbor);

  // =========================================================================
  // 5. SET-PIECE COURSE LAYOUT (>= 55m CLEAN SPACING BETWEEN EACH CHALLENGE!)
  // =========================================================================

  // A. 7 Spline-Hugging Mirror Ice Boost Strips (fast racing line rewards!)
  const mirrorIceMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
  const mirrorBorderMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.90, side: THREE.DoubleSide });
  [
    { u: 0.095, lat: -2.2 },
    { u: 0.200, lat: 2.6 },
    { u: 0.300, lat: -2.0 },
    { u: 0.490, lat: -2.4 },
    { u: 0.615, lat: 2.2 },
    { u: 0.815, lat: -2.0 },
    { u: 0.930, lat: 0.0 }
  ].forEach((cfg) => {
    const segs = 12;
    const halfLenU = 8.0 / game.riverLength;
    const iPos = [], iIdx = [];
    const bPos = [], bIdx = [];
    for (let k = 0; k <= segs; k++) {
      const uk = cfg.u - halfLenU + (2 * halfLenU) * (k / segs);
      const leftP = game.getWorldPos(uk, cfg.lat - 1.9, 0.045).pos;
      const rightP = game.getWorldPos(uk, cfg.lat + 1.9, 0.045).pos;
      iPos.push(leftP.x, leftP.y, leftP.z, rightP.x, rightP.y, rightP.z);
      const bLeftP = game.getWorldPos(uk, cfg.lat - 2.15, 0.055).pos;
      const bRightP = game.getWorldPos(uk, cfg.lat + 2.15, 0.055).pos;
      bPos.push(bLeftP.x, bLeftP.y, bLeftP.z, bRightP.x, bRightP.y, bRightP.z);
      if (k < segs) {
        const a = k * 2;
        iIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        bIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const iGeo = new THREE.BufferGeometry();
    iGeo.setAttribute('position', new THREE.Float32BufferAttribute(iPos, 3));
    iGeo.setIndex(iIdx);
    wg.add(new THREE.Mesh(iGeo, mirrorIceMat));

    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
    bGeo.setIndex(bIdx);
    wg.add(new THREE.Mesh(bGeo, mirrorBorderMat));

    game.icePatches.push({ u: cfg.u, lat: cfg.lat, halfLenMeters: 8.0, halfWidth: 2.2 });
  });

  // B. 4 Giant Rolling Snowballs (shifted cleanly away from overhead barrier u=0.215, islands & turbines!)
  [
    { u: 0.190, baseLat: 0.0, amp: 5.4, speed: 1.70, radius: 1.45, phase: 0.0 },
    { u: 0.525, baseLat: 0.0, amp: 5.8, speed: 1.90, radius: 1.50, phase: 1.8 },
    { u: 0.735, baseLat: 0.0, amp: 5.6, speed: 2.00, radius: 1.50, phase: 3.2 },
    { u: 0.875, baseLat: 0.0, amp: 5.4, speed: 2.10, radius: 1.45, phase: 0.9 }
  ].forEach((cfg) => {
    const sbg = new THREE.Group();
    const { pos } = game.getWorldPos(cfg.u, cfg.baseLat, cfg.radius * 0.72);
    sbg.position.copy(pos);
    const ball = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.radius, 1), snowCapMat);
    sbg.add(ball);
    wg.add(sbg);
    game.rollingSnowballs.push({
      u: cfg.u, baseLat: cfg.baseLat, lat: cfg.baseLat,
      amp: cfg.amp, speed: cfg.speed, radius: cfg.radius, phase: cfg.phase, ball, group: sbg
    });
  });

  // C. 6 Low Freestyle Grind Rails -> JUMP [W/↑] or Double-[W] 360° Spin cleanly over!
  const railBarMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.45, metalness: 0.65, roughness: 0.25 });
  const railPostMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  [
    { u: 0.135, lat: 0.0, halfLen: 3.6 },
    { u: 0.320, lat: 0.0, halfLen: 3.5 },
    { u: 0.480, lat: 1.8, halfLen: 3.6 },
    { u: 0.640, lat: -1.8, halfLen: 3.6 },
    { u: 0.795, lat: 0.0, halfLen: 3.8 },
    { u: 0.855, lat: 1.5, halfLen: 3.5 }
  ].forEach((cfg, idx) => {
    const { pos, sample } = game.getWorldPos(cfg.u, cfg.lat, 0);
    const hg = new THREE.Group();
    hg.position.copy(pos);
    hg.rotation.order = 'YXZ';
    hg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
    hg.rotation.x = Math.atan2(-sample.tangent.y, Math.hypot(sample.tangent.x, sample.tangent.z));
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, cfg.halfLen * 2, 10), railBarMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.y = 0.52;
    hg.add(rail);
    [-cfg.halfLen * 0.85, cfg.halfLen * 0.85].forEach((px) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.7, 0.45), railPostMat);
      leg.position.set(px, 0.20, 0);
      hg.add(leg);
    });
    wg.add(hg);
    game.lowHurdles.push({ id: idx, u: cfg.u, lat: cfg.lat, halfLen: cfg.halfLen, jumpedByMe: false, group: hg });
  });

  // D. 3 Erupting Cryo Frost Geysers (u = 0.345, 0.505, 0.745 — clean asymmetric lanes!)
  const plumeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.68 });
  const geyserRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  [
    { u: 0.345, lat: 2.8, radius: 1.85, phase: 0.0 },
    { u: 0.505, lat: -2.8, radius: 1.9, phase: 1.6 },
    { u: 0.745, lat: -3.0, radius: 1.9, phase: 3.1 }
  ].forEach((cfg) => {
    const { pos } = game.getWorldPos(cfg.u, cfg.lat, 0.06);
    const gg = new THREE.Group();
    gg.position.copy(pos);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, cfg.radius, 18), geyserRingMat);
    ring.rotation.x = -Math.PI / 2;
    gg.add(ring);
    const plume = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.35, 3.8, 10), plumeMat);
    plume.geometry.translate(0, 1.9, 0);
    gg.add(plume);
    wg.add(gg);
    game.frostGeysers.push({ u: cfg.u, lat: cfg.lat, radius: cfg.radius, phase: cfg.phase, erupting: true, plume, ring, group: gg });
  });

  // E. 4 Overhead Duck Barriers (u = 0.215, 0.390, 0.665, 0.835 -> Hold [S/↓] to duck!)
  const hazardYellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const skiGateMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0369a1, emissiveIntensity: 0.35, roughness: 0.35 });
  [
    { u: 0.215, lat: 0.0, halfW: 7.0, style: 'ski_gate' },
    { u: 0.390, lat: 0.0, halfW: 7.6, style: 'icicle_beam' },
    { u: 0.665, lat: 0.0, halfW: 7.8, style: 'icicle_beam' },
    { u: 0.835, lat: 0.0, halfW: 7.8, style: 'ski_gate' }
  ].forEach((cfg, idx) => {
    const { pos, sample } = game.getWorldPos(cfg.u, cfg.lat, 0);
    const bg = new THREE.Group();
    bg.position.copy(pos);
    bg.rotation.order = 'YXZ';
    bg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
    bg.rotation.x = Math.atan2(-sample.tangent.y, Math.hypot(sample.tangent.x, sample.tangent.z));

    const barMat = cfg.style === 'icicle_beam' ? crystalMat : skiGateMat;
    [-1, 1].forEach((side) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 4.2, 8), barMat);
      post.position.set(side * cfg.halfW, 1.7, 0);
      bg.add(post);
    });

    const bar = new THREE.Mesh(new THREE.BoxGeometry(cfg.halfW * 2 + 0.4, 0.78, 0.62), barMat);
    bar.position.y = 1.92;
    bg.add(bar);

    const warnStrip = new THREE.Mesh(new THREE.BoxGeometry(cfg.halfW * 1.9, 0.22, 0.70), hazardYellowMat);
    warnStrip.position.y = 1.92;
    bg.add(warnStrip);

    for (let ix = -Math.floor(cfg.halfW) + 1; ix <= Math.floor(cfg.halfW) - 1; ix += 2) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 5), crystalMat);
      spike.rotation.x = Math.PI;
      spike.position.set(ix, 1.36, 0);
      bg.add(spike);
    }

    wg.add(bg);
    game.overheadBarriers.push({ id: idx, u: cfg.u, lat: cfg.lat, halfW: cfg.halfW, warnStrip, dodgedByMe: false, group: bg });
  });

  // F. 4 Blizzard Crosswind Gust Zones (sleek track-level wind ribbons + 3D directional arrows below camera eye-line)
  const windMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72, depthWrite: false });
  const windArrowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88, depthWrite: false });
  [
    { u: 0.28, dir: 1, force: 9.5 },
    { u: 0.46, dir: -1, force: 10.5 },
    { u: 0.60, dir: 1, force: 10.5 },
    { u: 0.81, dir: -1, force: 11.0 }
  ].forEach((cfg) => {
    const { pos, sample } = game.getWorldPos(cfg.u, 0, 1.05);
    const wdg = new THREE.Group();
    wdg.position.copy(pos);
    wdg.rotation.order = 'YXZ';
    wdg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
    wdg.rotation.x = Math.atan2(-sample.tangent.y, Math.hypot(sample.tangent.x, sample.tangent.z));
    const streaks = [];
    for (let s = 0; s < 24; s++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.055, 0.07), windMat);
      st.position.set((Math.random() - 0.5) * 14, -0.55 + Math.random() * 1.45, -4 + Math.random() * 14);
      wdg.add(st);
      streaks.push(st);
    }
    // 4 floating 3D directional wind arrow cones showing gust direction clearly along the track
    for (let a = 0; a < 4; a++) {
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.88, 6), windArrowMat);
      arrow.rotation.z = cfg.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      arrow.position.set((a % 2 === 0 ? -4.2 : 4.2) + (Math.random() - 0.5) * 3.0, 0.35 + (a % 2) * 0.45, -2 + a * 3.8);
      wdg.add(arrow);
      streaks.push(arrow);
    }
    wg.add(wdg);
    game.crosswinds.push({ u: cfg.u, halfLenMeters: 12.0, dir: cfg.dir, force: cfg.force, streaks });
  });

  // G. 14 Asymmetric Glacier Crystal Clusters (Slalom carving + Near-Miss Nitro opportunities, never blocking ramp landings!)
  const bergMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0369a1, emissiveIntensity: 0.18, roughness: 0.2, flatShading: true });
  [
    { u: 0.08, lat: 4.0, r: 1.55 },
    { u: 0.115, lat: -2.6, r: 1.50 },
    { u: 0.16, lat: -4.2, r: 1.65 },
    { u: 0.230, lat: 3.6, r: 1.50 },
    { u: 0.345, lat: -3.8, r: 1.65 },
    { u: 0.365, lat: -2.8, r: 1.55 },
    { u: 0.405, lat: 3.4, r: 1.55 },
    { u: 0.505, lat: 4.0, r: 1.65 },
    { u: 0.59, lat: -4.2, r: 1.65 },
    { u: 0.625, lat: -3.2, r: 1.50 },
    { u: 0.680, lat: 3.6, r: 1.55 },
    { u: 0.745, lat: 4.0, r: 1.65 },
    { u: 0.86, lat: -4.4, r: 1.60 },
    { u: 0.90, lat: 4.2, r: 1.60 }
  ].forEach((cfg, idx) => {
    const { pos } = game.getWorldPos(cfg.u, cfg.lat, -0.2);
    const bg = new THREE.Group();
    bg.position.copy(pos);
    const main = new THREE.Mesh(new THREE.ConeGeometry(cfg.r, cfg.r * 2.4, 5), bergMat);
    main.position.y = cfg.r * 1.1;
    bg.add(main);
    [-0.75, 0.75].forEach((sx, si) => {
      const sideSpire = new THREE.Mesh(new THREE.ConeGeometry(cfg.r * 0.58, cfg.r * 1.6, 5), si === 0 ? crystalMat : snowCapMat);
      sideSpire.position.set(sx, cfg.r * 0.75, sx * 0.4);
      sideSpire.rotation.z = -sx * 0.25;
      bg.add(sideSpire);
    });
    wg.add(bg);
    game.obstacles.push({ id: idx, u: cfg.u, lat: cfg.lat, radius: cfg.r * 1.05, pos: pos.clone(), mesh: bg });
  });

  // H. 2 Rotating Cryo-Turbine Spinners (u = 0.535, 0.770 -> wide clean approach & exit)
  [
    { u: 0.535, lat: 0.0, armLen: 7.0, speed: 1.15, phase: 0.4 },
    { u: 0.770, lat: 0.0, armLen: 7.2, speed: -1.25, phase: 1.5 }
  ].forEach((cfg, idx) => {
    const { pos } = game.getWorldPos(cfg.u, cfg.lat, 0);
    const sg = new THREE.Group();
    sg.position.copy(pos);
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.45, 2.4, 8), bergMat);
    pier.position.y = 0.8;
    sg.add(pier);
    const spinner = new THREE.Group();
    spinner.position.y = 0.72;
    [0, Math.PI / 2].forEach((ry) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(cfg.armLen * 2, 0.45, 0.58), crystalMat);
      beam.rotation.y = ry;
      spinner.add(beam);
      [-cfg.armLen * 0.88, cfg.armLen * 0.88].forEach((td) => {
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.50, 0.64), snowCapMat);
        tip.position.set(Math.cos(ry) * td, 0, -Math.sin(ry) * td);
        tip.rotation.y = ry;
        spinner.add(tip);
      });
    });
    sg.add(spinner);
    wg.add(sg);
    game.rotatingObstacles.push({ id: idx, u: cfg.u, lat: cfg.lat, pierRadius: 1.35, armLen: cfg.armLen, rotSpeed: cfg.speed, angle: cfg.phase, spinner, group: sg });
  });

  // I. 5 Clean Glacier Wedge Jump Ramps (u = 0.055, 0.255, 0.435, 0.705, 0.910 -> clear 50m landing!)
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(-2.35, -0.35);
  wedgeShape.lineTo(2.35, -0.35);
  wedgeShape.lineTo(2.35, 1.08);
  wedgeShape.lineTo(-2.35, 0.0);
  wedgeShape.closePath();
  const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, { depth: 4.2, bevelEnabled: false });
  wedgeGeo.translate(0, 0, -2.1);

  const rampSnowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, flatShading: true });
  const rampNeonIceMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const rampMintLipMat = new THREE.MeshBasicMaterial({ color: 0x6ee7b7 });
  const rampSlopeAngle = Math.atan2(1.08, 4.7);

  [
    { u: 0.055, lat: 0.0 },
    { u: 0.255, lat: 4.3 },
    { u: 0.435, lat: -1.0 },
    { u: 0.698, lat: -4.4 },
    { u: 0.910, lat: 0.0 }
  ].forEach((cfg) => {
    const { pos, sample } = game.getWorldPos(cfg.u, cfg.lat, 0);
    const rg = new THREE.Group();
    rg.position.copy(pos);
    rg.rotation.order = 'YXZ';
    rg.rotation.y = Math.atan2(sample.flatTan.x, sample.flatTan.z);
    rg.rotation.x = Math.atan2(-sample.tangent.y, Math.hypot(sample.tangent.x, sample.tangent.z));

    const wedge = new THREE.Mesh(wedgeGeo, rampSnowMat);
    wedge.rotation.y = -Math.PI / 2;
    rg.add(wedge);

    [-2.05, 2.05].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 4.82), rampNeonIceMat);
      rail.position.set(rx, 0.56, 0);
      rail.rotation.x = -rampSlopeAngle;
      rg.add(rail);
    });
    const lip = new THREE.Mesh(new THREE.BoxGeometry(4.26, 0.16, 0.36), rampMintLipMat);
    lip.position.set(0, 1.06, 2.20);
    rg.add(lip);

    wg.add(rg);
    game.jumpRamps.push({
      u: cfg.u, lat: cfg.lat, halfW: 2.35, halfLen: 2.35, lipHeight: 1.08, group: rg, isTrickRamp: true
    });
  });

  // J. 32 Aurora Crystal Collectibles aligned cleanly with the Set Pieces
  const starMat = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.65, metalness: 0.5, roughness: 0.2 });
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xa7f3d0, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
  [
    { u: 0.04, lat: 0.0 },  { u: 0.055, lat: 0.0 }, { u: 0.095, lat: -2.2 }, { u: 0.135, lat: 0.0 },
    { u: 0.175, lat: 2.8 }, { u: 0.215, lat: 0.0 }, { u: 0.255, lat: 4.3 },  { u: 0.300, lat: -2.0 },
    { u: 0.345, lat: 0.0 }, { u: 0.390, lat: 0.0 }, { u: 0.435, lat: -1.0 }, { u: 0.480, lat: 1.8 },
    { u: 0.505, lat: 0.0 }, { u: 0.535, lat: 4.5 }, { u: 0.570, lat: 2.6 },  { u: 0.615, lat: 2.2 },
    { u: 0.640, lat: -1.8 },{ u: 0.665, lat: 0.0 }, { u: 0.698, lat: -4.4 },  { u: 0.745, lat: 0.0 },
    { u: 0.770, lat: 4.2 }, { u: 0.795, lat: 0.0 }, { u: 0.815, lat: -2.0 }, { u: 0.835, lat: 0.0 },
    { u: 0.875, lat: 2.2 }, { u: 0.910, lat: 0.0 }, { u: 0.922, lat: 0.0 },  { u: 0.930, lat: 0.0 },
    { u: 0.936, lat: 0.0 }, { u: 0.942, lat: 0.0 }, { u: 0.947, lat: 0.0 },  { u: 0.951, lat: 0.0 }
  ].forEach((cfg) => {
    const { pos } = game.getWorldPos(cfg.u, cfg.lat, 1.0);
    const sg = new THREE.Group();
    sg.position.copy(pos);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.50, 0), starMat);
    core.scale.set(1, 1.35, 0.75);
    sg.add(core);
    sg.add(new THREE.Mesh(new THREE.RingGeometry(0.60, 0.78, 16), haloMat));
    wg.add(sg);
    game.collectibles.push({ u: cfg.u, lat: cfg.lat, baseY: pos.y, pos: pos.clone(), group: sg, collected: false });
  });

  // K. 2 Split Glacier Divide Spires (placed cleanly outside rails, snowballs & crystals!) + Rào Băng Húc Vỡ!
  [
    { uStart: 0.235, uEnd: 0.285, latCenter: 0.0, halfWidth: 1.85 },
    { uStart: 0.675, uEnd: 0.720, latCenter: 0.0, halfWidth: 1.9 }
  ].forEach((cfg) => buildSplitIsland(game, wg, cfg, 'aurora'));

  [
    { u: 0.30, lat: -2.0, halfW: 3.1 },
    { u: 0.80, lat: -2.0, halfW: 3.2 }
  ].forEach((cfg, idx) => buildBreakableBarricade(game, wg, cfg, 'aurora', idx));

  game.buildStartAndFinishGates('🏂 XUẤT PHÁT • ĐỈNH BĂNG CỰC QUANG ❄️', '🏆 VỀ ĐÍCH • ĐẢO CHIM CÁNH CỤT 🏆', 0x38bdf8, '#0369a1', '#0f766e');
}
