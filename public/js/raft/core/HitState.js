// =============================================================================
// RAFT RACE — HIT STATE (docs/raft_race_redesign_plan.md, bước 5)
// -----------------------------------------------------------------------------
// Máy trạng thái áp dụng ĐỒNG NHẤT cho mọi hazard "cứng" ở cả 3 map:
//
//   NORMAL ──hit──► STUNNED (choáng, vòng sao xoay trên đầu)
//      ▲               │
//      │            hit lần 2 trong khi choáng
//      │               ▼
//      │           WIPEOUT (ngã, xoay lật, mất lái)
//      │               ▼
//      └── RESPAWN_BLINK (reset TẠI CHỖ, chớp nháy, miễn nhiễm hazard)
//
// Khác bản cũ: lần 2 trước đây chỉ "recoil mạnh" (applySlideHazardHit) — giờ
// là WIPEOUT thật sự, và sau ngã là reset tại chỗ + 2.0s chớp miễn nhiễm nên
// không thể bị đánh liên tục.
// Không đọc DOM (trừ callback do façade truyền vào) / socket / scene.
// =============================================================================
import { HIT, WORLD } from '../config.js';

export const HIT_PHASE = Object.freeze({
  NORMAL: 'NORMAL',
  STUNNED: 'STUNNED',
  WIPEOUT: 'WIPEOUT',
  RESPAWN_BLINK: 'RESPAWN_BLINK'
});

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class HitState {
  /**
   * @param {object} [opts]
   * @param {object} [opts.tuning] ghi đè HIT (dùng cho map riêng nếu cần)
   */
  constructor({ tuning = {} } = {}) {
    this.t = { ...HIT, ...tuning };
    // Trạng thái nằm trên chính raft (giữ tên field cũ để HUD/AI đọc tiếp):
    //   raft.stunTimer, raft.wipeoutTimer, raft.respawnBlinkTimer, raft.hitCooldown
  }

  /** Phase hiện tại của raft. */
  phase(raft) {
    if (raft.wipeoutTimer > 0) return HIT_PHASE.WIPEOUT;
    if (raft.respawnBlinkTimer > 0) return HIT_PHASE.RESPAWN_BLINK;
    if (raft.stunTimer > 0) return HIT_PHASE.STUNNED;
    return HIT_PHASE.NORMAL;
  }

  isInvulnerable(raft) {
    return raft.respawnBlinkTimer > 0 || raft.wipeoutTimer > 0;
  }

  /** Được phép nhận hit không (kể cả hit cooldown). */
  canReceiveHit(raft) {
    if (raft.hitCooldown > 0) return false;
    return !this.isInvulnerable(raft);
  }

  /** Số sao choáng đang hiển thị trên đầu (0..1 cường độ). */
  stunStarIntensity(raft) {
    if (raft.stunTimer <= 0) return 0;
    return clamp(raft.stunTimer / this.t.STUN_DURATION, 0.15, 1);
  }

  /**
   * Xử lý một lần va chạm hazard.
   * @param {object} raft
   * @param {object} opts { pushDir, strength(0..1), worldPos, isMyBoat }
   * @param {object} hooks callbacks của façade: onStun, onWipeout, onRespawn, onFX
   * @returns {'none'|'stun'|'wipeout'}
   */
  hit(raft, opts = {}, hooks = {}) {
    if (!this.canReceiveHit(raft)) return 'none';
    const t = this.t;
    const pushDir = opts.pushDir || 1;
    const strength = clamp(opts.strength ?? 0.6, 0.3, 1);
    const isMyBoat = Boolean(opts.isMyBoat);

    // ---- Lần 2 khi đang choáng ⇒ NGÃ --------------------------------------
    if (raft.stunTimer > 0) {
      raft.stunTimer = 0;
      raft.hitCooldown = t.WIPEOUT_DURATION + 0.15;
      raft.wipeoutTimer = t.WIPEOUT_DURATION;
      raft.turboActiveTimer = 0;
      raft.speed = Math.max(0, raft.speed * 0.25);
      raft.latVel = 0;
      raft.spinVel = pushDir * t.WIPEOUT_SPIN;
      raft.spinOffset = raft.spinOffset || 0;
      raft.rollJolt = pushDir * 1.35;
      raft.rhythmCombo = 0;
      hooks.onWipeout?.({ raft, isMyBoat, pushDir, worldPos: opts.worldPos });
      return 'wipeout';
    }

    // ---- Lần 1 ⇒ CHOÁNG + vòng sao xoay ------------------------------------
    raft.hitCooldown = t.COOLDOWN;
    raft.stunTimer = t.STUN_DURATION;
    const baseMult = opts.speedMult !== undefined
      ? clamp(opts.speedMult, 0.25, 0.85)
      : (raft.turboActiveTimer > 0 ? t.STUN_SPEED_MULT_TURBO : t.STUN_SPEED_MULT);
    const hitMult = raft.turboActiveTimer > 0 ? Math.min(0.75, baseMult * 1.15) : baseMult;
    raft.speed = Math.max(WORLD.GRAVITY * 0.2, raft.speed * hitMult);
    raft.latVel = pushDir * t.STUN_LATERAL_KICK * (0.55 + strength * 0.6);
    raft.spinVel += pushDir * 4.5 * strength;
    raft.rollJolt += pushDir * 0.45 * strength;
    if (raft.turboActiveTimer <= 0) raft.rhythmCombo = 0;
    hooks.onStun?.({ raft, isMyBoat, pushDir, worldPos: opts.worldPos });
    return 'stun';
  }

  /**
   * Kết thúc WIPEOUT ⇒ reset TẠI CHỖ + RESPAWN_BLINK (miễn nhiễm, chớp nháy).
   * Gọi khi wipeoutTimer vừa về 0.
   */
  respawn(raft, opts = {}, hooks = {}) {
    const t = this.t;
    raft.stunTimer = 0;
    raft.wipeoutTimer = 0;
    raft.hitCooldown = 0;
    raft.respawnBlinkTimer = t.RESPAWN_BLINK_DURATION;
    // Reset tại chỗ: giữ nguyên u, đưa về làn an toàn (tránh kẹt vào Đảo chia nhánh giữa sông!)
    let safeLat = clamp(raft.lateral, -2.2, 2.2);
    const islands = opts.splitIslands;
    if (Array.isArray(islands)) {
      for (const isl of islands) {
        if (raft.u >= isl.uStart - 0.004 && raft.u <= isl.uEnd + 0.004) {
          const minClear = (isl.halfWidth || 2.0) + 1.8;
          if (Math.abs(safeLat - (isl.latCenter || 0)) < minClear) {
            const side = (raft.lateral - (isl.latCenter || 0)) >= 0 ? 1 : -1;
            safeLat = (isl.latCenter || 0) + side * minClear;
          }
          break;
        }
      }
    }
    raft.lateral = safeLat;
    raft.latVel = 0;
    raft.speed = opts.speed ?? 11.5;
    raft.airY = 0;
    raft.airVelY = 0;
    raft.airJumpsUsed = 0;
    raft.didSpinTrick = false;
    raft.airSpinAngle = 0;
    raft.airSpinRemaining = 0;
    raft.spinOffset = 0;
    raft.spinVel = 0;
    raft.rollJolt = 0;
    raft.isCrouching = false;
    raft.crouchAmt = 0;
    hooks.onRespawn?.({ raft, isMyBoat: Boolean(opts.isMyBoat), worldPos: opts.worldPos });
  }

  /**
   * Đếm ngược mọi timer (gọi mỗi bước vật lý). Trả về 'respawn' khi vừa chuyển
   * WIPEOUT → RESPAWN_BLINK để façade gọi respawn().
   */
  tick(raft, dt) {
    if (raft.hitCooldown > 0) raft.hitCooldown = Math.max(0, raft.hitCooldown - dt);
    if (raft.stunTimer > 0) raft.stunTimer = Math.max(0, raft.stunTimer - dt);
    if (raft.respawnBlinkTimer > 0) raft.respawnBlinkTimer = Math.max(0, raft.respawnBlinkTimer - dt);
    if (raft.wipeoutTimer > 0) {
      raft.wipeoutTimer = Math.max(0, raft.wipeoutTimer - dt);
      if (raft.wipeoutTimer <= 0) return 'respawn';
    }
    return null;
  }

  /**
   * Chớp nháy mesh khi RESPAWN_BLINK (nhanh dần ở cuối).
   * @returns {boolean|null} true/false để đặt group.visible, hoặc null (không chớp)
   */
  blinkVisibility(raft, worldTime) {
    if (raft.respawnBlinkTimer <= 0) return null;
    const remain = raft.respawnBlinkTimer;
    // Chu kỳ chớp: 0.12s đầu → nhanh dần còn 0.06s ở 0.3s cuối
    const period = remain < 0.3 ? this.t.BLINK_PERIOD * 0.5 : this.t.BLINK_PERIOD;
    return Math.floor(worldTime / period) % 2 === 0;
  }

  /** Hệ số điều khiển khi choáng (lái còn ~60%). */
  steerMultiplier(raft) {
    return raft.stunTimer > 0 ? this.t.STUN_STEER_MULT : 1;
  }

  /** Đang trong WIPEOUT: mất hoàn toàn điều khiển. */
  isFrozen(raft) {
    return raft.wipeoutTimer > 0;
  }

  /**
   * Cập nhật vật lý WIPEOUT (spin 12 rad/s, giảm tốc, vẫn trôi). Gọi mỗi bước
   * khi isFrozen(raft). Trả về true nếu façade nên bỏ qua tích phân thường.
   */
  applyWipeoutMotion(raft, dt, trackLength) {
    raft.speed = Math.max(0, raft.speed - dt * 22.0);
    raft.u = clamp(raft.u + (raft.speed * dt) / (trackLength || 1), 0, 1);
    raft.spinOffset += raft.spinVel * dt;
    raft.spinVel *= Math.pow(0.15, dt);
    raft.rollJolt *= Math.pow(0.15, dt);
    return true;
  }
}

// -----------------------------------------------------------------------------
// Façade hook gợi ý (giữ API/DOM cũ):
//   onStun    → showPopup('💫 CHOÁNG!', …), vòng sao xoay trên đầu (RacerAnimator),
//               cameraShake ~ 0.36, spawnSplash tại worldPos
//   onWipeout → showPopup('💀 NGÃ!', …), cameraShake 0.5, splash lớn,
//               window.cozyAudio.playHeavySplash()
//   onRespawn → spawnSplash 16 hạt 0x7dd3fc, cozyAudio.playWhoosh()
//   onFX      → hiệu ứng va chạm chung (splash màu theo hazard)
// -----------------------------------------------------------------------------
