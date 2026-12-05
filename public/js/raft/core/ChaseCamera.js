// =============================================================================
// RAFT RACE — CHASE CAMERA (docs/raft_race_redesign_plan.md, bước 6)
// -----------------------------------------------------------------------------
// Bám sát gần kiểu cũ (gọn, FOV vừa mắt), nhưng giải quyết 3 điểm yếu cũ:
//   1. Tự snap khi xe dịch chuyển xa/teleport (>14m).
//   2. Cua gắt 90° vẫn giữ xe trong vùng trung tâm, không tụt sau HUD dưới.
//   3. Rơi từ trên cao xuống MƯỢT 100%: không rung, không giật, không đập spring.
// Không đọc DOM / socket.
// =============================================================================
import * as THREE from '/three/build/three.module.js';
import { CAMERA, SPEED_FX } from '../config.js';
import { createTrackSample } from '../track/TrackSpline.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class ChaseCamera {
  constructor(camera, controls = null) {
    this.camera = camera;
    this.controls = controls;
    this._look = new THREE.Vector3();
    this._lastRacerPos = new THREE.Vector3();
    this._target = new THREE.Vector3();
    this._desiredLook = new THREE.Vector3();
    this._smpA = createTrackSample();
    this._smpB = createTrackSample();
    this._initialised = false;
    this._shakeTimer = 0;
    this._shakeDur = 0.25;
    this._shakeAmp = 0;
  }

  /** Rung camera nhẹ, mượt khi va chạm hoặc đáp thác mạnh. */
  shake(amp = 0.22, dur = 0.22) {
    this._shakeAmp = Math.max(this._shakeAmp, Math.min(0.45, Number(amp) || 0.2));
    this._shakeDur = Math.max(0.08, Number(dur) || 0.22);
    this._shakeTimer = Math.max(this._shakeTimer, this._shakeDur);
  }

  /** Đặt lại hoàn toàn (đổi map / vào phòng). */
  reset() {
    this._lastRacerPos.set(0, 0, 0);
    this._initialised = false;
    this._shakeTimer = 0;
    this._shakeAmp = 0;
  }

  /** Chạm nước sau khi bay khỏi dốc/thác -> nhún nhẹ tạo cảm giác có lực! */
  notifyLanding(impactVel = 7.5) {
    if (impactVel > 6.5) {
      this.shake(Math.min(0.26, (impactVel - 5.5) * 0.028), 0.16);
    }
  }

  update(ctx, dt, snap = false) {
    if (!this.camera) return;
    const cam = this.camera;
    const frameDt = clamp(dt, 1 / 240, 0.05);

    const k = clamp((ctx.speed - SPEED_FX.K_MIN) / SPEED_FX.K_RANGE, 0, 1);
    const sample = ctx.fastSampleAt ? ctx.fastSampleAt(ctx.u, this._smpA) : ctx.sampleAt(ctx.u);
    const flatTan = sample.flatTan || sample.tangent;
    const tanY = sample.tangent.y ?? 0;

    // Cự ly gần, gọn giống góc nhìn gốc + giãn nhẹ khi turbo
    const dist = CAMERA.DIST_BASE + CAMERA.DIST_SPEED_GAIN * k + (ctx.turbo ? 0.55 : 0);
    const camU = clamp(ctx.u - dist / Math.max(100, ctx.trackLength || 1200), 0, 1);
    const trackY = ctx.trackYAt ? ctx.trackYAt(camU) : sample.point.y;
    const racerGroundY = ctx.pos.y - (ctx.airY || 0);
    const followAirY = (ctx.airY || 0) * (CAMERA.AIR_Y_FOLLOW ?? 0.45);

    // Độ cao mục tiêu bám theo mặt nước ngay dưới camera -> không bao giờ chui xuống thác khi lao dốc!
    const slopeLift = clamp(-tanY * 2.4, -0.25, 1.35);
    const baseTargetY = racerGroundY + followAirY + CAMERA.HEIGHT_BASE + slopeLift;
    const minSafeY = Math.max(trackY + CAMERA.MIN_ABOVE_TRACK, ctx.pos.y + CAMERA.MIN_ABOVE_RACER);
    let targetY = Math.max(baseTargetY, minSafeY);

    const ceilingY = ctx.ceilingAt ? ctx.ceilingAt(camU) : Infinity;
    if (Number.isFinite(ceilingY)) {
      targetY = Math.min(targetY, ceilingY - 1.3);
    }

    const target = this._target.set(
      ctx.pos.x - flatTan.x * dist,
      targetY,
      ctx.pos.z - flatTan.z * dist
    );

    const teleported = this._initialised && this._lastRacerPos.distanceTo(ctx.pos) > 14;
    const doSnap = snap || !this._initialised || teleported || cam.position.distanceTo(target) > 24;
    this._lastRacerPos.copy(ctx.pos);

    if (doSnap) {
      cam.position.copy(target);
    } else {
      const lerpXZ = 1 - Math.exp(-frameDt * 12.5);
      const lerpY = 1 - Math.exp(-frameDt * 10.5);
      cam.position.x += (target.x - cam.position.x) * lerpXZ;
      cam.position.z += (target.z - cam.position.z) * lerpXZ;
      cam.position.y += (target.y - cam.position.y) * lerpY;
    }

    // Apply subtle impact camera shake
    if (this._shakeTimer > 0) {
      this._shakeTimer = Math.max(0, this._shakeTimer - frameDt);
      const frac = this._shakeTimer / Math.max(0.01, this._shakeDur);
      const mag = this._shakeAmp * frac;
      cam.position.x += (Math.random() - 0.5) * mag;
      cam.position.y += (Math.random() - 0.5) * mag * 0.7;
      if (this._shakeTimer <= 0) this._shakeAmp = 0;
    }

    // FOV gần gũi kiểu cũ (54° -> tối đa 67° khi turbo)
    const fovTarget = SPEED_FX.FOV_BASE + SPEED_FX.FOV_GAIN * k + (ctx.turbo ? SPEED_FX.FOV_TURBO_BONUS : 0);
    const fovLerp = 1 - Math.exp(-frameDt / Math.max(0.02, SPEED_FX.FOV_TIME_CONSTANT));
    const nextFov = cam.fov + (fovTarget - cam.fov) * fovLerp;
    if (Math.abs(nextFov - cam.fov) > 0.01) {
      cam.fov = nextFov;
      cam.updateProjectionMatrix();
    }

    // Look target: pha hướng tiến xe + điểm phía trước 11–14m để bo cua 90° xe vẫn nằm gọn giữa màn hình
    const lookAhead = CAMERA.LOOK_AHEAD_BASE + CAMERA.LOOK_AHEAD_SPEED_GAIN * k;
    const safeLen = Math.max(100, ctx.trackLength || 1200);
    const safeAirY = ctx.airY || 0;
    const aheadU = clamp((ctx.u * safeLen + lookAhead) / safeLen, 0, 1);
    const aheadSample = ctx.fastSampleAt ? ctx.fastSampleAt(aheadU, this._smpB) : ctx.sampleAt(aheadU);
    const tangentAheadX = ctx.pos.x + flatTan.x * lookAhead * 0.72;
    const tangentAheadZ = ctx.pos.z + flatTan.z * lookAhead * 0.72;
    const slopeDeltaY = clamp((aheadSample.point.y - (ctx.pos.y - safeAirY)) * 0.4, -1.1, 0.7);
    const desiredLook = this._desiredLook.set(
      tangentAheadX * 0.55 + aheadSample.point.x * 0.45,
      ctx.pos.y + CAMERA.LOOK_Y_OFFSET + slopeDeltaY - safeAirY * 0.25,
      tangentAheadZ * 0.55 + aheadSample.point.z * 0.45
    );

    if (doSnap) {
      this._look.copy(desiredLook);
      this._initialised = true;
    } else {
      this._look.lerp(desiredLook, 1 - Math.exp(-frameDt * 14));
    }

    cam.lookAt(this._look);
    if (this.controls) this.controls.target.copy(this._look);
  }
}
