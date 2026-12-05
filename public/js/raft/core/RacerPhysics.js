// =============================================================================
// RAFT RACE — RACER PHYSICS (docs/raft_race_redesign_plan.md, bước 3)
// -----------------------------------------------------------------------------
// Tích phân chuyển động của MỘT tay đua (thuyền hoặc ván tuyết) theo bước cố
// định, độc lập framerate:
//   • Tốc độ dọc: nội suy về tốc độ mục tiêu theo dốc (giữ cảm giác cũ) + drag
//   • Bo cua: lực ly tâm theo độ cong κ(s) + lực lái phụ thuộc tốc độ + grip
//   • Bờ: va chạm mềm (đẩy vào, giảm tốc, KHÔNG tính là hit)
//   • Airtime: trọng lực, mặt đỡ lấy từ Collision (ramp/bục) qua ctx.groundHeight
// Không tự đọc DOM / socket / scene: mọi thứ đi qua `ctx` do façade truyền vào.
//
// Đơn vị: mét dọc track (s), mét ngang (lat), m/s. `u` chỉ để tương thích.
// =============================================================================
import { LOOP, WORLD, SURFACE_GRIP, CORNER, SPEED_FX } from '../config.js';
import { createTrackSample } from '../track/TrackSpline.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * Thông số hiệu chỉnh cảm giác lái nhanh, mượt và bốc cho cả 3 map.
 * Map có thể override qua `tuning` khi dựng RacerPhysics.
 */
export const DEFAULT_TUNING = {
  boat: {
    baseSpeed: 14.0, // m/s dòng chảy tự nhiên nhanh & bốc
    slopeSpeedGain: 80.0, // lao thác mạnh mẽ
    climbResist: 0.0,
    crouchBonus: 0.0,
    speedApproach: 2.6, // hồi tốc tự nhiên để va chạm có cảm giác mất đà rõ rệt
    drag: 0.30, // giữ trớn lâu hơn sau khi qua vòng tăng tốc / ramp
    dragTurbo: 0.55,
    minSpeedFactor: 0.78,
    turboSpeed: 30.0,
    steerBase: 16.5, // m/s² lái nhạy theo cua gắt
    turboSpeedCap: 33.0,
    grip: 3.1,
    gripIce: 1.05,
    centrifugal: 0.58,
    maxLatVel: 12.0,
    bankSpeedLoss: 0.22,
    bankRestitution: CORNER.BANK_RESTITUTION
  },
  snowboard: {
    baseSpeed: 19.2,
    slopeSpeedGain: 78.0,
    climbResist: 11.0,
    crouchBonus: 3.4,
    minBaseSpeed: 15.2,
    speedApproach: 2.7,
    drag: 0.28,
    dragTurbo: 0.65,
    minSpeedFactor: 0.74,
    turboSpeed: 31.0,
    steerBase: 18.0,
    turboSpeedCap: 33.5,
    grip: 2.1,
    gripIce: 1.05,
    centrifugal: 0.70,
    maxLatVel: 12.0,
    bankSpeedLoss: 0.22,
    bankRestitution: CORNER.BANK_RESTITUTION
  }
};

/** k = cảm giác tốc độ 0..1 (plan mục 2.2) */
export function speedK(speed) {
  return clamp((speed - SPEED_FX.K_MIN) / SPEED_FX.K_RANGE, 0, 1);
}

export class RacerPhysics {
  /**
   * @param {object} opts
   * @param {'boat'|'snowboard'} [opts.vehicle='boat']
   * @param {string} [opts.surface='water']
   * @param {object} [opts.tuning] ghi đè lên DEFAULT_TUNING[vehicle]
   */
  constructor({ vehicle = 'boat', surface = 'water', tuning = {} } = {}) {
    this.vehicle = vehicle;
    this.surface = surface;
    this.tuning = { ...DEFAULT_TUNING[vehicle], ...tuning };
    this._acc = 0;
    this._sPrev = 0;
    this._tmpSample = createTrackSample();
  }

  get friction() {
    return SURFACE_GRIP[this.surface] ?? SURFACE_GRIP.water;
  }

  /** Đặt lại bộ tích luỹ bước cố định (gọi khi reset/tua lại). */
  reset(raft, ctx) {
    this._acc = 0;
    this._sPrev = raft ? raft.u * (ctx?.trackLength || 1) : 0;
  }

  /**
   * Chạy tích phân với `frameDt` (giây) nhưng theo các bước FIXED_DT.
   * @param {object} raft  trạng thái tay đua (u, lateral, latVel, speed, airY…)
   * @param {object} ctx   môi trường do façade cung cấp (xem cuối file)
   * @param {number} frameDt
   * @returns {{events: Array<object>, alpha: number}}
   */
  update(raft, ctx, frameDt) {
    const events = [];
    this._acc += Math.min(frameDt, 0.1);
    let steps = 0;
    while (this._acc >= LOOP.FIXED_DT && steps < LOOP.MAX_SUBSTEPS) {
      this._step(raft, ctx, LOOP.FIXED_DT, events);
      this._acc -= LOOP.FIXED_DT;
      steps++;
    }
    // Nếu vẫn còn tồn (FPS quá thấp) thì bỏ phần dư để không "spiral of death"
    if (steps >= LOOP.MAX_SUBSTEPS) this._acc = 0;
    return { events, alpha: this._acc / LOOP.FIXED_DT };
  }

  // ---------------------------------------------------------------------------
  // Một bước cố định
  // ---------------------------------------------------------------------------
  _step(raft, ctx, dt, events) {
    const t = this.tuning;
    const len = ctx.trackLength || 1;
    const sample = ctx.fastSampleAt ? ctx.fastSampleAt(raft.u, this._tmpSample) : ctx.sampleAt(raft.u);

    const frozen = Boolean(ctx.frozen); // wipeout/stun lock do HitState quyết định
    const controlMul = frozen ? 0 : (raft.stunTimer > 0 ? ctx.stunSteerMult ?? 1 : 1);

    // --- Lái ngang ---------------------------------------------------------
    if (!frozen && ctx.input) {
      const k = speedK(raft.speed);
      const steerAccel = t.steerBase * (0.6 + 0.4 * (1 - k));
      if (ctx.input.left && !ctx.input.right && ctx.canSteer('left')) {
        raft.latVel -= steerAccel * controlMul * dt;
      } else if (ctx.input.right && !ctx.input.left && ctx.canSteer('right')) {
        raft.latVel += steerAccel * controlMul * dt;
      }
    }

    // --- Lực ly tâm theo độ cong track (bo cua có cảm giác) ------------------
    // κ > 0 ⇒ track bẻ sang phải ⇒ lực quán tính đẩy sang trái.
    const kappa = ctx.curvatureAt ? ctx.curvatureAt(raft.u) : 0;
    if (kappa && !frozen) {
      const aLat = -(raft.speed * raft.speed) * kappa * t.centrifugal;
      raft.latVel += aLat * dt;
    }

    // --- Grip theo bề mặt --------------------------------------------------
    const onIce = Boolean(ctx.onIce);
    const grip = onIce ? t.gripIce : t.grip;
    raft.latVel *= Math.exp(-grip * dt);
    raft.latVel = clamp(raft.latVel, -t.maxLatVel, t.maxLatVel);

    // --- Tốc độ dọc --------------------------------------------------------
    const climb = Math.max(0, sample.tangent.y);
    let target;
    if (this.vehicle === 'snowboard') {
      const crouch = raft.isCrouching && raft.airY <= 0.1 ? t.crouchBonus : 0;
      target = Math.max(
        t.minBaseSpeed ?? 12.2,
        t.baseSpeed + sample.slope * t.slopeSpeedGain - climb * t.climbResist + crouch
      );
    } else {
      target = t.baseSpeed + sample.slope * t.slopeSpeedGain;
    }
    if (ctx.speedFloor) target = Math.max(target, ctx.speedFloor);
    if (ctx.speedBonus) target += ctx.speedBonus;

    // Khi đang choáng sau va chạm vật cản: giữ tốc độ bị ghìm rõ rệt trước khi hồi đà mượt mà
    const isStunned = (raft.stunTimer || 0) > 0;
    const effectiveTarget = isStunned ? target * 0.68 : target;
    const cruise = raft.turboActiveTimer > 0 && !isStunned ? Math.max(effectiveTarget, t.turboSpeed) : effectiveTarget;
    const approachRate = isStunned ? t.speedApproach * 0.52 : t.speedApproach;
    if (raft.speed < cruise) {
      raft.speed += (cruise - raft.speed) * Math.min(1, dt * approachRate);
    } else if (raft.speed > effectiveTarget) {
      const drag = isStunned ? 2.4 : (raft.turboActiveTimer > 0 ? t.dragTurbo : t.drag);
      raft.speed = Math.max(effectiveTarget, raft.speed - (raft.speed - effectiveTarget) * drag * dt);
    }
    raft.speed = Math.min(raft.speed, raft.turboActiveTimer > 0 ? t.turboSpeedCap + 1.5 : t.turboSpeedCap);

    // --- Tiến dọc track + ngang -------------------------------------------
    const sPrev = raft.u * len;
    const sNow = sPrev + raft.speed * dt;
    raft.u = clamp(sNow / len, 0, 1.0);
    raft.lateral += raft.latVel * dt;

    // --- Mặt đỡ (surface stack: ramp/bục cao hơn mặt track) ----------------
    const ground = ctx.groundHeight
      ? ctx.groundHeight(sNow, raft.lateral, raft.airY, sPrev)
      : { height: 0 };

    if (ground && ground.sideHit && !frozen) {
      // Vào ramp từ CẠNH bên ⇒ đẩy ngang, không dịch lên đỉnh
      raft.lateral = ground.sideHit.pushLat;
      raft.latVel = ground.sideHit.pushDir * Math.max(2.4, Math.abs(raft.latVel) * 0.6);
      raft.speed *= 1 - t.bankSpeedLoss;
      events.push({ type: 'ramp-side', ...ground.sideHit });
    }

    const deckY = Math.max(0, ground?.height || 0);

    // --- Airtime -----------------------------------------------------------
    if (raft.airY > deckY || raft.airVelY > 0) {
      raft.airY += raft.airVelY * dt;
      raft.airVelY -= WORLD.GRAVITY * dt;
      if (raft.airVelY < -WORLD.MAX_FALL_SPEED) raft.airVelY = -WORLD.MAX_FALL_SPEED;
      if (raft.airY <= deckY) {
        const wasAirborne = deckY <= 0.01;
        const impactVel = Math.abs(raft.airVelY || 0);
        raft.airY = deckY;
        raft.airVelY = 0;
        if (wasAirborne) events.push({ type: 'land', speed: raft.speed, impactVel });
      }
    } else {
      raft.airY = deckY;
      raft.airVelY = 0;
    }

    // --- Chạm đỉnh ramp ⇒ launch ------------------------------------------
    if (ground?.launch && !frozen) {
      raft.airVelY = (this.vehicle === 'snowboard' ? 8.8 : 7.2) + raft.speed * 0.16;
      raft.airY = Math.max(raft.airY, ground.launch.deckY);
      raft.speed = Math.min(t.turboSpeedCap, raft.speed + 3.8);
      events.push({ type: 'launch', ramp: ground.launch.ramp, speed: raft.speed });
    }

    // --- Bờ mềm ------------------------------------------------------------
    const maxLat = ctx.maxLat ?? 8;
    if (Math.abs(raft.lateral) > maxLat) {
      const sign = Math.sign(raft.lateral);
      raft.lateral = sign * maxLat;
      raft.latVel = -sign * Math.max(2.6, Math.abs(raft.latVel) * 0.65);
      raft.speed *= 1 - t.bankSpeedLoss;
      events.push({ type: 'bank', speed: raft.speed });
    }

    this._sPrev = raft.u * len;
  }

  // ---------------------------------------------------------------------------
  // Hướng / nghiêng thân (render-only, gọi 1 lần mỗi frame)
  // ---------------------------------------------------------------------------
  /**
   * @param {object} raft
   * @param {object} ctx { sampleAt, dt }
   */
  applyTransform(raft, ctx) {
    const sample = ctx.fastSampleAt ? ctx.fastSampleAt(raft.u, this._tmpSample) : ctx.sampleAt(raft.u);
    const dt = ctx.dt || 1 / 60;
    const flatTan = sample.flatTan;

    const yaw = Math.atan2(flatTan.x, flatTan.z);
    // heading theo vận tốc ngang thay vì hằng số 0.075
    const heading = clamp(Math.atan2(-raft.latVel, Math.max(4, raft.speed)) * 1.15, -0.5, 0.5);
    raft.headingOffset = raft._headingOffset === undefined
      ? heading
      : raft._headingOffset + (heading - raft._headingOffset) * Math.min(1, dt * 8);
    raft._headingOffset = raft.headingOffset;

    const slopePitch = Math.atan2(-sample.tangent.y, Math.hypot(sample.tangent.x, sample.tangent.z));
    const airPitch = raft.airY > 0
      ? -clamp(raft.airVelY * 0.055, -0.35, 0.35)
      : slopePitch;
    const bankRoll = clamp(
      -raft.latVel * 0.055 + (sample.bank || 0) + raft.rollJolt,
      -CORNER.ROLL_MAX - 0.05,
      CORNER.ROLL_MAX + 0.05
    );

    raft.group.rotation.order = 'YXZ';
    raft.group.rotation.y = yaw + raft.headingOffset + raft.spinOffset;
    raft.group.rotation.x = raft.group.rotation.x + (airPitch - raft.group.rotation.x) * Math.min(1, dt * 10);
    raft.group.rotation.z = raft.group.rotation.z + (bankRoll - raft.group.rotation.z) * Math.min(1, dt * 10);
  }
}

// -----------------------------------------------------------------------------
// Hợp đồng `ctx` mà façade phải cung cấp khi gọi update()/applyTransform():
//   trackLength   number                  — độ dài track (mét)
//   sampleAt(u)   → sample                — TrackSpline/sampleRiverAtU rút gọn
//   curvatureAt(u)→ number (1/m, có dấu)  — TrackSpline.curvatureAt
//   input         {left,right,crouch}     — trạng thái phím
//   canSteer(side)→ bool                  — khóa vai (duo mode)
//   maxLat        number                  — nửa chiều rộng làn chạy
//   groundHeight(s, lat, airY, sPrev)     — CollisionWorld.query() (surface stack)
//   speedFloor / speedBonus (tuỳ chọn)    — hiệu ứng băng/gió/núp gió
//   onIce         bool                    — bề mặt băng (grip thấp)
//   frozen        bool                    — đang wipeout, mất lái
//   stunSteerMult number (tuỳ chọn)       — lái còn 60% khi choáng
// -----------------------------------------------------------------------------
