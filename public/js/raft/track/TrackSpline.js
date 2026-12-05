// =============================================================================
// RAFT RACE — TRACK SPLINE (docs/raft_race_redesign_plan.md, mục 1 + bước 2)
// -----------------------------------------------------------------------------
// - Catmull-Rom centreline, arc-length parametrised (u ∈ 0..1 ⇔ s = u·length m)
// - Precomputed frame table: point, tangent (3D), flatTan, right, up/normal
//   (with optional bank), signed horizontal curvature κ (1/m), slope, grade
// - sampleAt(u, out) / sampleAtMeters(s, out): zero-allocation when `out` given
// - toWorld(s, lat, h, out) / toLocal(worldPos, hintS)
// - legacySample(u): exact replica of the old RaftRaceGame.sampleRiverAtU()
//
// Conventions
//   right = horizontal, perpendicular to flatTan (lateral > 0 ⇒ right side)
//   κ > 0 ⇒ the track bends towards `right`
//   slope = max(0, -tangent.y)   (legacy: downhill steepness only)
//   grade = tangent.y            (signed; < 0 downhill)
// =============================================================================
import * as THREE from '/three/build/three.module.js';
import { TRACK, WORLD } from '../config.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Allocate a reusable sample object (pass it as `out` to avoid GC churn). */
export function createTrackSample() {
  return {
    u: 0,
    s: 0,
    point: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    flatTan: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    bankRight: new THREE.Vector3(),
    slope: 0,
    grade: 0,
    curvature: 0,
    bank: 0
  };
}

export class TrackSpline {
  /**
   * @param {object} opts
   * @param {Array<THREE.Vector3|number[]>} opts.points control points
   * @param {number} [opts.tension=0.5]
   * @param {string} [opts.curveType='catmullrom']
   * @param {number} [opts.sampleCount] number of segments in the LUT (legacy: 960/1200/1400)
   * @param {number} [opts.bankDesignSpeed=0] m/s; 0 disables banking
   * @param {number} [opts.bankMax=TRACK.BANK_MAX]
   */
  constructor({
    points,
    tension = 0.5,
    curveType = 'catmullrom',
    sampleCount,
    bankDesignSpeed = 0,
    bankMax = TRACK.BANK_MAX
  }) {
    if (!points || points.length < 2) throw new Error('TrackSpline needs ≥ 2 control points');
    this.controlPoints = points.map((p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2])));
    this.curve = new THREE.CatmullRomCurve3(this.controlPoints, false, curveType, tension);
    this.length = this.curve.getLength();
    this.bankDesignSpeed = bankDesignSpeed;
    this.bankMax = bankMax;

    const n = Math.max(
      TRACK.MIN_SAMPLES,
      Math.round(sampleCount ?? this.length * TRACK.DEFAULT_SAMPLES_PER_METER)
    );
    this.segmentCount = n;
    this.segmentLength = this.length / n;
    this._buildTables(n);

    this._tmpA = createTrackSample();
    this._tmpV = new THREE.Vector3();
  }

  // ---------------------------------------------------------------------------
  // Table construction
  // ---------------------------------------------------------------------------
  _buildTables(n) {
    const count = n + 1;
    this.px = new Float64Array(count * 3);
    this.tan = new Float64Array(count * 3);
    this.flat = new Float64Array(count * 3);
    this.rgt = new Float64Array(count * 3);
    this.slopeArr = new Float64Array(count);
    this.gradeArr = new Float64Array(count);
    this.kappa = new Float64Array(count);
    this.bankArr = new Float64Array(count);

    const p = new THREE.Vector3();
    const t = new THREE.Vector3();
    const f = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const u = i / n;
      this.curve.getPointAt(u, p);
      this.curve.getTangentAt(u, t).normalize();
      f.set(t.x, 0, t.z);
      if (f.lengthSq() < 1e-10) f.set(0, 0, -1);
      f.normalize();
      const o = i * 3;
      this.px[o] = p.x; this.px[o + 1] = p.y; this.px[o + 2] = p.z;
      this.tan[o] = t.x; this.tan[o + 1] = t.y; this.tan[o + 2] = t.z;
      this.flat[o] = f.x; this.flat[o + 1] = 0; this.flat[o + 2] = f.z;
      // right = (-flatTan.z, 0, flatTan.x)  (same as legacy)
      this.rgt[o] = -f.z; this.rgt[o + 1] = 0; this.rgt[o + 2] = f.x;
      this.slopeArr[i] = Math.max(0, -t.y);
      this.gradeArr[i] = t.y;
    }

    // Signed horizontal curvature from heading change (central difference)
    const raw = new Float64Array(count);
    const ds = this.segmentLength;
    for (let i = 0; i < count; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(n, i + 1);
      const ax = this.flat[a * 3], az = this.flat[a * 3 + 2];
      const bx = this.flat[b * 3], bz = this.flat[b * 3 + 2];
      // angle from a→b, positive when turning towards right = (-z, x)
      const cross = ax * bz - az * bx; // y-component of (a × b) is -(this); sign handled below
      const dot = ax * bx + az * bz;
      const dTheta = Math.atan2(-cross, dot) * -1; // see note below
      raw[i] = dTheta / ((b - a) * ds || 1);
    }
    // Note: turning towards right=(-fz, fx) means b ≈ a + ε·right ⇒
    //   a×b (y) = az·bx - ax·bz = -ε(ax²+az²) ⇒ (ax·bz - az·bx) = +ε  → κ > 0. ✓

    const r = TRACK.CURVATURE_SMOOTH_RADIUS;
    for (let i = 0; i < count; i++) {
      let sum = 0;
      let w = 0;
      for (let j = -r; j <= r; j++) {
        const k = i + j;
        if (k < 0 || k > n) continue;
        const wt = r + 1 - Math.abs(j);
        sum += raw[k] * wt;
        w += wt;
      }
      this.kappa[i] = sum / w;
    }

    // Bank: lean into the curve at the design speed (0 ⇒ flat, legacy behaviour)
    const v2 = this.bankDesignSpeed * this.bankDesignSpeed;
    for (let i = 0; i < count; i++) {
      this.bankArr[i] = v2 > 0 ? clamp((this.kappa[i] * v2) / WORLD.G_REAL, -this.bankMax, this.bankMax) : 0;
    }
  }

  // ---------------------------------------------------------------------------
  // Parameter conversion
  // ---------------------------------------------------------------------------
  uToMeters(u) { return u * this.length; }
  metersToU(s) { return s / this.length; }

  // ---------------------------------------------------------------------------
  // Sampling
  // ---------------------------------------------------------------------------
  /** Full frame at normalised u. Zero-allocation when `out` is provided. */
  sampleAt(u, out = createTrackSample()) {
    const cu = clamp(u, 0, 1);
    const fi = cu * this.segmentCount;
    const i0 = Math.min(this.segmentCount, Math.floor(fi));
    const i1 = Math.min(this.segmentCount, i0 + 1);
    const t = fi - i0;
    const a = i0 * 3;
    const b = i1 * 3;
    const L = (arr, k) => arr[a + k] + (arr[b + k] - arr[a + k]) * t;

    out.u = cu;
    out.s = cu * this.length;
    out.point.set(L(this.px, 0), L(this.px, 1), L(this.px, 2));
    out.tangent.set(L(this.tan, 0), L(this.tan, 1), L(this.tan, 2)).normalize();
    out.flatTan.set(L(this.flat, 0), 0, L(this.flat, 2)).normalize();
    out.right.set(L(this.rgt, 0), 0, L(this.rgt, 2)).normalize();
    out.slope = this.slopeArr[i0] + (this.slopeArr[i1] - this.slopeArr[i0]) * t;
    out.grade = this.gradeArr[i0] + (this.gradeArr[i1] - this.gradeArr[i0]) * t;
    out.curvature = this.kappa[i0] + (this.kappa[i1] - this.kappa[i0]) * t;
    out.bank = this.bankArr[i0] + (this.bankArr[i1] - this.bankArr[i0]) * t;

    // Surface frame: rotate the horizontal right vector about the 3D tangent by
    // the bank angle (outer edge rises when κ·bank > 0), then up = right × tangent.
    const cb = Math.cos(out.bank);
    const sb = Math.sin(out.bank);
    // up0 = right × tangent (unbanked surface normal)
    const tx = out.tangent.x, ty = out.tangent.y, tz = out.tangent.z;
    const rx = out.right.x, rz = out.right.z;
    let ux = 0 * tz - rz * ty;
    let uy = rz * tx - rx * tz;
    let uz = rx * ty - 0 * tx;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    // bankRight = right·cos − up0·sin  (bank > 0 ⇒ right edge lowered, inside of a right bend)
    out.bankRight.set(rx * cb - ux * sb, 0 * cb - uy * sb, rz * cb - uz * sb).normalize();
    out.up.set(ux * cb + rx * sb, uy * cb, uz * cb + rz * sb).normalize();
    return out;
  }

  sampleAtMeters(s, out) {
    return this.sampleAt(s / this.length, out);
  }

  /** Signed curvature (1/m) at u, no allocation. */
  curvatureAt(u) {
    const fi = clamp(u, 0, 1) * this.segmentCount;
    const i0 = Math.min(this.segmentCount, Math.floor(fi));
    const i1 = Math.min(this.segmentCount, i0 + 1);
    const t = fi - i0;
    return this.kappa[i0] + (this.kappa[i1] - this.kappa[i0]) * t;
  }

  /** Centreline height (m) at u, no allocation. */
  heightAt(u) {
    const fi = clamp(u, 0, 1) * this.segmentCount;
    const i0 = Math.min(this.segmentCount, Math.floor(fi));
    const i1 = Math.min(this.segmentCount, i0 + 1);
    const t = fi - i0;
    return this.px[i0 * 3 + 1] + (this.px[i1 * 3 + 1] - this.px[i0 * 3 + 1]) * t;
  }

  /**
   * World position of track-local coordinates.
   * @param {number} s metres along track
   * @param {number} lat metres to the right of centreline
   * @param {number} h metres above surface (along banked up)
   * @param {THREE.Vector3} [out]
   * @param {boolean} [banked=true] false ⇒ legacy flat offset (right horizontal, h world-Y)
   */
  toWorld(s, lat = 0, h = 0, out = new THREE.Vector3(), banked = true) {
    const smp = this.sampleAt(s / this.length, this._tmpA);
    out.copy(smp.point);
    if (banked) {
      out.addScaledVector(smp.bankRight, lat).addScaledVector(smp.up, h);
    } else {
      out.addScaledVector(smp.right, lat);
      out.y += h;
    }
    return out;
  }

  /**
   * Project a world position to track coordinates {s, u, lat, h}.
   * Pass `hintS` (previous s) for an O(window) local search instead of O(n).
   */
  toLocal(worldPos, hintS = null, windowMeters = 40, out = { s: 0, u: 0, lat: 0, h: 0 }) {
    const n = this.segmentCount;
    let lo = 0;
    let hi = n;
    if (hintS !== null && Number.isFinite(hintS)) {
      const w = Math.ceil(windowMeters / this.segmentLength);
      const c = clamp(Math.round((hintS / this.length) * n), 0, n);
      lo = Math.max(0, c - w);
      hi = Math.min(n, c + w);
    }
    let best = lo;
    let bestD = Infinity;
    for (let i = lo; i <= hi; i++) {
      const o = i * 3;
      const dx = worldPos.x - this.px[o];
      const dy = worldPos.y - this.px[o + 1];
      const dz = worldPos.z - this.px[o + 2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bestD) { bestD = d; best = i; }
    }
    // Refine along the local tangent
    const o = best * 3;
    const dx = worldPos.x - this.px[o];
    const dy = worldPos.y - this.px[o + 1];
    const dz = worldPos.z - this.px[o + 2];
    const along = dx * this.tan[o] + dy * this.tan[o + 1] + dz * this.tan[o + 2];
    const s = clamp(best * this.segmentLength + along, 0, this.length);
    const smp = this.sampleAt(s / this.length, this._tmpA);
    this._tmpV.subVectors(worldPos, smp.point);
    out.s = s;
    out.u = s / this.length;
    out.lat = this._tmpV.dot(smp.bankRight);
    out.h = this._tmpV.dot(smp.up);
    return out;
  }

  // ---------------------------------------------------------------------------
  // Legacy compatibility (RaftRaceGame.sampleRiverAtU / riverSamples)
  // ---------------------------------------------------------------------------
  /**
   * Exact replica of the old sampleRiverAtU(): lerps the stored vectors and
   * returns freshly allocated {u, point, tangent, flatTan, right, slope}
   * (callers may mutate the vectors, as legacy code does).
   */
  legacySample(u) {
    const cu = clamp(u, 0, 1);
    const fi = cu * this.segmentCount;
    const i0 = Math.floor(fi);
    const i1 = Math.min(this.segmentCount, i0 + 1);
    const t = fi - i0;
    const a = i0 * 3;
    const b = i1 * 3;
    const L = (arr, k) => arr[a + k] + (arr[b + k] - arr[a + k]) * t;
    return {
      u: cu,
      point: new THREE.Vector3(L(this.px, 0), L(this.px, 1), L(this.px, 2)),
      tangent: new THREE.Vector3(L(this.tan, 0), L(this.tan, 1), L(this.tan, 2)).normalize(),
      flatTan: new THREE.Vector3(L(this.flat, 0), 0, L(this.flat, 2)).normalize(),
      right: new THREE.Vector3(L(this.rgt, 0), 0, L(this.rgt, 2)).normalize(),
      slope: this.slopeArr[i0] + (this.slopeArr[i1] - this.slopeArr[i0]) * t
    };
  }

  /** Array in the old `riverSamples` shape, for any legacy code that iterates it. */
  buildLegacySampleArray() {
    const arr = [];
    for (let i = 0; i <= this.segmentCount; i++) arr.push(this.legacySample(i / this.segmentCount));
    return arr;
  }
}
