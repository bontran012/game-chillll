// =============================================================================
// RAFT RACE — REMOTE BOAT & HOST-AI NETSYNC (Real-time dead-reckoning & full state)
// =============================================================================
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class NetSync {
  /**
   * Lưu trạng thái mới nhất từ mạng để nội suy mượt ở các frame kế tiếp.
   */
  record(raft, data, nowSec) {
    if (!raft || !data) return;
    const prevSpeed = raft._netTarget?.speed ?? raft.speed ?? 0;
    if (typeof data.speed === 'number' && prevSpeed - data.speed > 5.5 && !data.finished) {
      raft.rollJolt = (Math.random() > 0.5 ? 1 : -1) * 0.4;
    }
    raft._netTarget = {
      u: typeof data.u === 'number' ? data.u : raft.u,
      lateral: typeof data.lateral === 'number' ? data.lateral : raft.lateral,
      speed: typeof data.speed === 'number' ? data.speed : raft.speed,
      latVel: typeof data.latVel === 'number' ? data.latVel : 0,
      airY: typeof data.airY === 'number' ? data.airY : 0,
      airVelY: typeof data.airVelY === 'number' ? data.airVelY : 0,
      isCrouching: Boolean(data.isCrouching),
      turboActive: Boolean(data.turboActive),
      wipeout: Boolean(data.wipeout),
      stars: typeof data.stars === 'number' ? data.stars : raft.starsCollected,
      time: nowSec
    };
  }

  /**
   * Nội suy mượt cho đối thủ người thật hoặc thuyền AI được Host đồng bộ.
   * Không chạy vật lý cục bộ đè lên để tránh giật/lệch vị trí giữa các máy!
   */
  apply(raft, dt, nowSec, trackLength, maxLat) {
    const tgt = raft?._netTarget;
    if (!tgt) return false;
    const age = nowSec - tgt.time;
    if (age < -0.5 || age > 2.5) return false;

    const safeAge = Math.max(0, Math.min(age, 0.45));
    const len = trackLength || 1;
    const k = 1 - Math.exp(-12 * clamp(dt, 0, 0.05));
    if (raft.finished) {
      // Smooth coast to stop without pulling finished boat backward or leaving wake running forever
      raft.speed = Math.max(0, raft.speed - clamp(dt, 0, 0.05) * 6.0);
      raft.u = Math.min(0.985, Math.max(raft.u, clamp(tgt.u, 0, 0.985)) + (raft.speed * clamp(dt, 0, 0.05)) / len);
      raft.latVel *= Math.pow(0.2, clamp(dt, 0, 0.05));
      raft.airY = Math.max(0, (raft.airY || 0) - clamp(dt, 0, 0.05) * 8.0);
      raft.turboActiveTimer = 0;
      if (typeof tgt.stars === 'number') raft.starsCollected = tgt.stars;
      return true;
    }
    const predictedU = clamp(tgt.u + (tgt.speed * safeAge) / len, 0, 0.99);
    const predictedLat = clamp(tgt.lateral + tgt.latVel * Math.min(safeAge, 0.18), -maxLat, maxLat);

    if (Math.abs(predictedU - raft.u) * len > 20) {
      raft.u = predictedU;
    } else {
      raft.u += (predictedU - raft.u) * k;
    }
    raft.lateral += (predictedLat - raft.lateral) * k;
    raft.speed += (tgt.speed - raft.speed) * k;
    raft.latVel = tgt.latVel;
    raft.airY = (raft.airY || 0) + (tgt.airY - (raft.airY || 0)) * k;
    raft.airVelY = tgt.airVelY;
    raft.isCrouching = tgt.isCrouching;
    raft.turboActiveTimer = tgt.turboActive ? Math.max(raft.turboActiveTimer || 0, 0.22) : 0;
    if (typeof tgt.stars === 'number') raft.starsCollected = tgt.stars;
    return true;
  }
}
