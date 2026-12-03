// =============================================================================
// RAFT RACE — SHARED TUNING CONSTANTS (docs/raft_race_redesign_plan.md, mục 2)
// -----------------------------------------------------------------------------
// Bước 1–2: chỉ TrackSpline dùng TRACK.*. Các nhóm còn lại là giá trị khởi điểm
// cho các bước 3–6 (RacerPhysics, Collision, HitState, ChaseCamera, SpeedFX);
// code legacy hiện tại CHƯA đọc chúng nên hành vi game không đổi.
// Mỗi map có thể override qua `map.tuning` nhưng dùng cùng công thức.
// =============================================================================

const deepFreeze = (obj) => {
  Object.values(obj).forEach((v) => {
    if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
  });
  return Object.freeze(obj);
};

/** 2.1 Vòng lặp vật lý */
export const LOOP = deepFreeze({
  FIXED_DT: 1 / 120,
  MAX_SUBSTEPS: 8,
  NET_SYNC_INTERVAL: 0.12 // giữ chu kỳ raft-boat-sync cũ
});

/** Hằng số vật lý chung */
export const WORLD = deepFreeze({
  GRAVITY: 18.5, // m/s² cho airtime (giữ nhịp cũ)
  G_REAL: 9.81, // dùng cho công thức dốc/bank
  MAX_FALL_SPEED: 30
});

/** 2.2 + 2.3 Thông số theo loại phương tiện */
export const VEHICLE = deepFreeze({
  boat: {
    BASE_SPEED: 6,
    SLOPE_GAIN: 0.55, // a = g·sinθ·SLOPE_GAIN
    DRAG_LINEAR: 0.25,
    DRAG_QUAD: 0.012,
    PADDLE_IMPULSE: 1.9,
    PADDLE_RHYTHM_WINDOW: 0.85,
    COMBO_MIN: 1.0,
    COMBO_MAX: 1.35,
    MAX_SPEED: 21,
    MAX_SPEED_TURBO: 26,
    TURBO_DURATION: 2.6,
    TURBO_IMPULSE: 4,
    CENTRIFUGAL: 0.55,
    STEER_BASE: 14,
    GRIP: 3.2
  },
  snowboard: {
    BASE_SPEED: 13,
    SLOPE_GAIN: 0.75,
    DRAG_LINEAR: 0.18,
    DRAG_QUAD: 0.010,
    MAX_SPEED: 25,
    MAX_SPEED_TURBO: 29,
    TURBO_DURATION: 2.6,
    TURBO_IMPULSE: 4,
    CENTRIFUGAL: 0.70,
    STEER_BASE: 18,
    GRIP: 4.5,
    CARVE_LAT_ACCEL: 6, // |a_lat| > 6 ⇒ CARVE
    CARVE_NITRO_RATE: 0.25, // %/s mỗi m/s² ly tâm
    CARVE_ROLL: 0.35
  }
});

/** Grip theo bề mặt (ghi đè VEHICLE.*.GRIP) */
export const SURFACE_GRIP = deepFreeze({
  water: 3.2,
  snow: 4.5,
  ice: 0.8
});

/** 2.3 Bo cua & bờ */
export const CORNER = deepFreeze({
  STEER_HIGH_SPEED_FACTOR: 0.4, // steer = STEER_BASE·(0.6 + 0.4·(1-k))
  HEADING_FROM_VELOCITY: true, // heading = atan2(latVel, v)
  ROLL_FROM_LAT_ACCEL: 0.03,
  ROLL_MAX: 0.4,
  BANK_HIT_SPEED_LOSS: 0.12,
  BANK_RESTITUTION: 0.35,
  CHEVRON_CURVATURE: 1 / 35 // |κ| > 1/35 m⁻¹ ⇒ đặt biển báo cua
});

/** 2.2 Cảm giác tốc độ — k = clamp((v - K_MIN)/K_RANGE, 0, 1) */
export const SPEED_FX = deepFreeze({
  K_MIN: 8,
  K_RANGE: 20,
  FOV_BASE: 54,
  FOV_GAIN: 8,
  FOV_TURBO_BONUS: 5,
  FOV_TIME_CONSTANT: 0.22,
  LINES_MIN_K: 0.35,
  SPEED_SHAKE_AMP: 0
});

/** 2.4 Camera bám sát (gần, gọn, không rung khi rơi) */
export const CAMERA = deepFreeze({
  DIST_BASE: 6.3,
  DIST_SPEED_GAIN: 0.6,
  HEIGHT_BASE: 2.95,
  HEIGHT_SPEED_DROP: 0,
  MIN_ABOVE_TRACK: 2.2,
  MIN_ABOVE_RACER: 2.2,
  OMEGA_POS: 12,
  OMEGA_Y_DOWN: 14,
  OMEGA_Y_UP: 10,
  AIR_Y_FOLLOW: 0.45,
  LANDING_DAMP_TIME: 0,
  LOOK_AHEAD_BASE: 11,
  LOOK_AHEAD_SPEED_GAIN: 3,
  LOOK_Y_OFFSET: 0.55,
  IMPACT_SHAKE_DECAY: 2.5,
  RESPAWN_BLEND_TIME: 0.35
});

/** 2.5 Va chạm */
export const COLLISION = deepFreeze({
  RACER_HALF_LENGTH: 1.1,
  RACER_RADIUS: 0.9,
  RACER_PUSH_SPEED_LOSS: 0.05,
  STEP_HEIGHT: 0.25,
  SIDE_HIT_SPEED_LOSS: 0.10,
  LAUNCH_BONUS: 2.0
});

/** 2.6 Choáng → ngã → reset chớp nháy */
export const HIT = deepFreeze({
  COOLDOWN: 0.6,
  STUN_DURATION: 2.5,
  STUN_SPEED_MULT: 0.5,
  STUN_SPEED_MULT_TURBO: 0.7,
  STUN_PUSHBACK: 0.8,
  STUN_LATERAL_KICK: 6,
  STUN_STEER_MULT: 0.6,
  WIPEOUT_DURATION: 0.5,
  WIPEOUT_SPIN: 12,
  WIPEOUT_SHAKE: 0.5,
  RESPAWN_BLINK_DURATION: 2.0,
  BLINK_PERIOD: 0.12,
  CHECKPOINT_SPACING: 25,
  RESPAWN_SPEED_FACTOR: 0.6 * 1.8 // × BASE_SPEED
});

/** TrackSpline (bước 2) */
export const TRACK = deepFreeze({
  DEFAULT_SAMPLES_PER_METER: 1.0,
  MIN_SAMPLES: 64,
  CURVATURE_SMOOTH_RADIUS: 3, // số mẫu mỗi bên khi làm mượt κ
  BANK_MAX: 0.35 // rad
});
