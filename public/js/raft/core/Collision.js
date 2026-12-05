// =============================================================================
// RAFT RACE — COLLISION (docs/raft_race_redesign_plan.md, bước 4)
// -----------------------------------------------------------------------------
// • Surface stack: groundY = max(mặt track = 0, mọi ramp/bục chứa (s, lat))
//   → ramp là HÀM CHIỀU CAO h(ds, dlat) có vát mép, không phải box.
// • Swept test theo s: kiểm tra cả đoạn [sPrev, sNow] (+ half-length của xe)
//   nên không thể xuyên ramp dù tốc độ cao hay FPS tụt.
// • Vào ramp từ CẠNH bên (airY < h - STEP_HEIGHT) ⇒ va chạm bên, đẩy ngang,
//   KHÔNG nhấc xe lên đỉnh.
// • Launch đúng 1 lần mỗi ramp (reset khi đã qua hẳn).
// • Hazard "cứng" mô tả bằng dữ liệu {kind, s, lat, halfLen, halfW, yMin, yMax}
//   → mọi hazard đi qua cùng một phép kiểm tra, nhờ vậy HitState áp dụng đồng
//   nhất cho cả 3 map.
// Không đọc DOM / socket / scene.
// =============================================================================
import { COLLISION } from '../config.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const HAZARD_KIND = Object.freeze({
  BOULDER: 'boulder', // đá / tinh thể
  LOG: 'log', // khúc gỗ trôi
  DRAGON_BOAT: 'dragonBoat', // thuyền buôn chạy ngang
  SNOWBALL: 'snowball', // cầu tuyết lăn
  GEYSER: 'geyser', // mạch băng phun
  LOW_BARRIER: 'lowBarrier', // thanh trượt thấp (nhảy qua)
  HIGH_BARRIER: 'highBarrier', // xà băng cao (cúi qua)
  SWEEPER: 'sweeper', // guồng quay
  CANAL_ISLAND: 'canalIsland' // đảo chợ nổi
});

export class CollisionWorld {
  constructor() {
    this.ramps = [];
    this.hazards = [];
    this._nextRampId = 1;
    this._nextHazardId = 1;
  }

  clear() {
    this.ramps.length = 0;
    this.hazards.length = 0;
    this._nextRampId = 1;
    this._nextHazardId = 1;
  }

  // ---------------------------------------------------------------------------
  // Đăng ký
  // ---------------------------------------------------------------------------
  /**
   * @param {object} desc {s, lat, halfLen, halfW, lipHeight, angle, isTrickRamp, bevel}
   * @returns {object} ramp descriptor (đã chuẩn hoá, có `id`)
   */
  addRamp(desc = {}) {
    const halfLen = Math.max(0.6, desc.halfLen ?? 2.2);
    const halfW = Math.max(0.6, desc.halfW ?? 2.1);
    const ramp = {
      id: this._nextRampId++,
      s: desc.s ?? 0,
      lat: desc.lat ?? 0,
      halfLen,
      halfW,
      bevel: clamp(desc.bevel ?? Math.min(0.7, halfW * 0.35), 0.05, halfW * 0.8),
      lipHeight: Math.max(0.05, desc.lipHeight ?? 1.0),
      angle: desc.angle ?? Math.atan2(desc.lipHeight ?? 1.0, halfLen * 2),
      isTrickRamp: Boolean(desc.isTrickRamp),
      _launched: new Set()
    };
    this.ramps.push(ramp);
    return ramp;
  }

  /**
   * @param {object} desc {kind, s, lat, halfLen, halfW, yMin, yMax}
   */
  addHazard(desc = {}) {
    const h = {
      id: this._nextHazardId++,
      kind: desc.kind || HAZARD_KIND.BOULDER,
      s: desc.s ?? 0,
      lat: desc.lat ?? 0,
      halfLen: desc.halfLen ?? 0.9,
      halfW: desc.halfW ?? 0.9,
      yMin: desc.yMin ?? 0,
      yMax: desc.yMax ?? 1.6,
      data: desc.data || null
    };
    this.hazards.push(h);
    return h;
  }

  // ---------------------------------------------------------------------------
  // Truy vấn surface stack (gọi mỗi bước vật lý)
  // ---------------------------------------------------------------------------
  /**
   * @param {number} s      vị trí hiện tại (mét)
   * @param {number} lat    lệch ngang (mét)
   * @param {number} airY   độ cao hiện tại so với mặt track
   * @param {number} sPrev  vị trí bước trước (swept test)
   * @returns {{height:number, launch:object|null, sideHit:object|null}}
   */
  query(s, lat, airY, sPrev = s, racerId = 'default') {
    let height = 0;
    let launch = null;
    let sideHit = null;
    const launchKey = `${racerId}`;

    for (let i = 0; i < this.ramps.length; i++) {
      const ramp = this.ramps[i];
      const dSide = Math.abs(lat - ramp.lat);

      // Bỏ qua ramp ở quá xa theo chiều ngang (kể cả vùng vát)
      if (dSide > ramp.halfW + 1.0) continue;

      const lo = ramp.s - ramp.halfLen;
      const hi = ramp.s + ramp.halfLen;
      const maxS = Math.max(s, sPrev);
      const minS = Math.min(s, sPrev);
      // Swept: bỏ qua nếu cả đoạn nằm ngoài khoảng của ramp
      if (maxS < lo - COLLISION.RACER_HALF_LENGTH || minS > hi + COLLISION.RACER_HALF_LENGTH) {
        if (minS > hi + 2.5 && ramp._launched.has(launchKey)) ramp._launched.delete(launchKey);
        continue;
      }

      const h = this._rampHeight(ramp, s, lat);

      // --- Vào từ cạnh bên: chỉ đẩy khi chạm mép NGOÀI ramp (dSide >= halfW) lúc chưa đủ cao ---
      // Không dùng lipNear ở tim cho vùng vát bên trong (dSide < halfW) vì đi thẳng từ đầu ramp vào vùng vát vẫn lên dốc bình thường!
      if (dSide >= ramp.halfW && dSide <= ramp.halfW + 0.55) {
        const lipNear = this._rampHeight(ramp, s, ramp.lat); // chiều cao ở tim
        if (lipNear > 0.05 && airY < lipNear - COLLISION.STEP_HEIGHT) {
          const pushDir = (lat - ramp.lat) >= 0 ? 1 : -1;
          sideHit = {
            ramp,
            pushDir,
            pushLat: ramp.lat + pushDir * (ramp.halfW + 0.55)
          };
          continue; // không nâng xe lên theo ramp này trong bước này
        }
      }

      if (h > height) height = h;

      // --- Launch đúng 1 lần cho TỪNG tay đua khi vượt qua mép cuối (lip) ---
      const pastLip = s > hi - 0.05;
      const wasInside = sPrev > lo && sPrev <= hi;
      if (pastLip && wasInside && !ramp._launched.has(launchKey)) {
        const deckY = this._rampHeight(ramp, hi - 0.02, lat);
        if (deckY > 0.15 && airY >= deckY - COLLISION.STEP_HEIGHT - 0.05) {
          ramp._launched.add(launchKey);
          launch = { ramp, deckY, angle: ramp.angle, isTrickRamp: ramp.isTrickRamp };
        }
      }
      if (!wasInside && sPrev > hi + 1.0 && ramp._launched.has(launchKey)) {
        ramp._launched.delete(launchKey);
      }
    }

    return { height, launch, sideHit };
  }

  /** Chiều cao mặt ramp tại (s, lat) — 0 nếu ngoài ramp. */
  _rampHeight(ramp, s, lat) {
    const ds = s - ramp.s;
    if (Math.abs(ds) > ramp.halfLen) return 0;
    const along = clamp((ds + ramp.halfLen) / (ramp.halfLen * 2), 0, 1); // 0 đầu → 1 đỉnh

    const dLat = Math.abs(lat - ramp.lat);
    if (dLat >= ramp.halfW) return 0;
    const bevel = ramp.bevel;
    const latFactor = dLat <= ramp.halfW - bevel
      ? 1
      : 1 - (dLat - (ramp.halfW - bevel)) / bevel;

    // Biên dạng: dốc lên tuyến tính tới lip, giữ phẳng 8% cuối để "mặt đỉnh"
    const profile = along < 0.92 ? along / 0.92 : 1;
    return Math.max(0, profile * ramp.lipHeight * clamp(latFactor, 0, 1));
  }

  // ---------------------------------------------------------------------------
  // Hazard "cứng": mọi loại dùng chung một phép kiểm tra khoảng
  // ---------------------------------------------------------------------------
  /**
   * Trả về hazard đầu tiên chồng lấn với xe trong bước này.
   * @returns {object|null} descriptor
   */
  firstSolidHit(s, lat, airY, sPrev = s, radiusX = 0.85, radiusY = 0.85) {
    for (let i = 0; i < this.hazards.length; i++) {
      const hz = this.hazards[i];
      if (airY < hz.yMin || airY > hz.yMax) continue;

      const lo = hz.s - hz.halfLen;
      const hi = hz.s + hz.halfLen;
      const near = Math.max(s, sPrev) >= lo - radiusX && Math.min(s, sPrev) <= hi + radiusX;
      if (!near) continue;

      const ds = s - hz.s;
      const dLat = lat - hz.lat;
      const norm = hz.kind === HAZARD_KIND.GEYSER || hz.kind === HAZARD_KIND.SNOWBALL
        ? Math.hypot(ds, dLat) / (hz.halfW + radiusY)
        : Math.hypot(ds / (hz.halfLen + radiusX), dLat / (hz.halfW + radiusY));
      if (norm < 1) return hz;
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // Racer vs racer: đẩy tách nhẹ, không gây choáng
  // ---------------------------------------------------------------------------
  /**
   * @param {object} a {s, lat, speed, latVel}
   * @param {object} b {s, lat}
   * @returns {{pushA:number, pushB:number}|null} độ lệch ngang cho mỗi xe
   */
  static separate(a, b, radius = COLLISION.RACER_RADIUS) {
    const ds = b.s - a.s;
    const dl = b.lat - a.lat;
    const d = Math.hypot(ds, dl * 1.0);
    const minD = radius * 2;
    if (d >= minD || d < 1e-6) return null;
    const push = (minD - d) * 0.5;
    const dir = dl >= 0 ? 1 : -1;
    return { pushA: -dir * push, pushB: dir * push };
  }
}
