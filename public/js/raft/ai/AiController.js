// =============================================================================
// RAFT RACE — AI CONTROLLER (docs/raft_race_redesign_plan.md, bước 8)
// -----------------------------------------------------------------------------
// Tính racing line cho bot:
//   • Đón góc cua theo độ cong κ phía trước (chọn apex trong cua khi |κ| > 1/42)
//   • Ưu tiên luồng tăng tốc / ramp / vật phẩm gần trên đường đua
//   • Tránh chướng ngại vật (đá, xoáy nước, gỗ, guồng, đảo chia nhánh, thuyền,
//     cầu tuyết, mạch băng) bằng helper thống nhất
//   • Tự động cúi qua xà cao (Map 3) và nhảy qua thanh trượt thấp
// Không đụng DOM / socket / scene.
// =============================================================================
import { CORNER } from '../config.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class AiController {
  /**
   * @param {object} raft
   * @param {object} ctx
   *   trackLength, riverWidth, isSlideMap, animTime,
   *   curvatureAt(u), myProgress,
   *   boostStreams, jumpRamps, collectibles, obstacles, whirlpools,
   *   driftLogs, rotatingObstacles, canalIslands, movingBoats,
   *   crosswinds, overheadBarriers, rollingSnowballs, frostGeysers, lowHurdles
   * @param {number} dt
   */
  update(raft, ctx, dt) {
    const len = ctx.trackLength || 1;
    let targetLat = raft.team.laneOffset * 0.52;

    // 1) Đón cua phía trước ~22 m: ép nhẹ vào apex khi cua gắt
    const lookU = clamp(raft.u + 22 / len, 0, 1);
    const aheadKappa = ctx.curvatureAt ? ctx.curvatureAt(lookU) : 0;
    if (Math.abs(aheadKappa) > 1 / 42) {
      // κ > 0 ⇒ cua phải ⇒ apex nằm bên phải (lat > 0)
      targetLat = Math.sign(aheadKappa) * Math.min(2.6, Math.abs(aheadKappa) * 75);
    }

    // 2) Săn luồng tăng tốc / ramp / cửa xả ĐANG MỞ / ngôi sao gần nhất phía trước
    const nextBoost = this._findAhead(ctx.boostStreams, raft.u, len, 42);
    const nextRamp = this._findAhead(ctx.jumpRamps, raft.u, len, 36);
    const nextDam = this._findAhead(ctx.floodgates, raft.u, len, 48);
    if (nextDam) {
      const openBays = nextDam.bays.filter((b) => b.isOpen);
      const pool = openBays.length > 0 ? openBays : nextDam.bays;
      let bestBay = pool[0];
      let bestD = Infinity;
      for (const bay of pool) {
        const d = Math.abs(bay.lat - raft.lateral);
        if (d < bestD) { bestD = d; bestBay = bay; }
      }
      if (bestBay) targetLat = bestBay.lat;
    } else if (nextBoost) {
      targetLat = nextBoost.lat + raft.team.laneOffset * 0.12;
    } else if (nextRamp) {
      targetLat = nextRamp.lat;
    } else if (ctx.collectibles?.length) {
      const nextStar = ctx.collectibles.find((c) => {
        if (c.collected) return false;
        const duM = (c.u - raft.u) * len;
        return duM > 4 && duM < 28 && Math.abs(c.lat - raft.lateral) < 3.8;
      });
      if (nextStar) targetLat = nextStar.lat;
    }

    // 3) Tránh các hazard cố định & di động bằng helper thống nhất
    targetLat = this._avoidList(ctx.obstacles, raft, len, targetLat, 32, (o) => o.radius + 1.9, () => 3.3);
    targetLat = this._avoidList(ctx.whirlpools, raft, len, targetLat, 30, (w) => w.radius + 1.2, (w) => w.radius + 1.8);
    targetLat = this._avoidList(ctx.driftLogs, raft, len, targetLat, 26, (l) => l.halfLen + 1.1, (l) => l.halfLen + 1.8);
    targetLat = this._avoidList(ctx.rotatingObstacles, raft, len, targetLat, 32, () => 2.8, () => 4.8);
    targetLat = this._avoidList(ctx.movingBoats, raft, len, targetLat, 34, (b) => b.halfW + 1.8, (b) => b.halfW + 2.4, -2);
    targetLat = this._avoidList(ctx.rollingSnowballs, raft, len, targetLat, 28, (s) => s.radius + 2.2, (s) => s.radius + 2.8);
    targetLat = this._avoidList(ctx.rollingBarrels, raft, len, targetLat, 28, (b) => b.radius + 2.0, (b) => b.radius + 2.6);
    targetLat = this._avoidList(ctx.frostGeysers, raft, len, targetLat, 26, (f) => f.radius + 1.8, (f) => f.radius + 2.4);
    targetLat = this._avoidList(ctx.waterSpouts, raft, len, targetLat, 26, (w) => w.radius + 1.6, (w) => w.radius + 2.2);

    // Tránh đầu Búa Quả Lắc (headLat động)
    ctx.riverPendulums?.forEach((pm) => {
      const du = (pm.u - raft.u) * len;
      if (du > 0 && du < 32) {
        const dLat = raft.lateral - pm.headLat;
        if (Math.abs(dLat) < pm.malletRadius + 2.5) {
          targetLat = pm.headLat + (dLat >= 0 ? 4.4 : -4.4);
        }
      }
    });

    // 4) Rẽ nhánh quanh đảo chợ nổi (Map 2)
    ctx.canalIslands?.forEach((isl) => {
      const distM = (isl.uStart - raft.u) * len;
      const inSpan = raft.u >= isl.uStart - 0.01 && raft.u <= isl.uEnd + 0.005;
      if ((distM > 0 && distM < 44) || inSpan) {
        const dLat = raft.lateral - isl.latCenter;
        if (Math.abs(dLat) < isl.halfWidth + 1.8) {
          const preferSide = raft.team.laneOffset >= 0 ? 1 : -1;
          const side = Math.abs(dLat) > 0.6 ? Math.sign(dLat) : preferSide;
          targetLat = isl.latCenter + side * (isl.halfWidth + 2.4);
        }
      }
    });

    // 5) Đón gió ngang, cúi né xà cao, nhảy vượt thanh trượt (Map 3)
    ctx.crosswinds?.forEach((cw) => {
      const duM = Math.abs(raft.u - cw.u) * len;
      if (duM < cw.halfLenMeters + 12) targetLat -= cw.dir * 2.1;
    });

    raft.aiCrouching = false;
    ctx.overheadBarriers?.forEach((ob) => {
      const duM = (ob.u - raft.u) * len;
      if (duM > -1.5 && duM < 22 && Math.abs(raft.lateral - ob.lat) < ob.halfW + 0.5) {
        raft.aiCrouching = true;
      }
    });

    ctx.lowHurdles?.forEach((hr) => {
      const duM = (hr.u - raft.u) * len;
      if (duM > 0 && duM < 18 && Math.abs(raft.lateral - hr.lat) < hr.halfLen + 1.2) {
        if (raft.airY <= 0.08 && Math.random() < 0.22) raft.airVelY = 8.4;
      }
    });

    // 6) Lái ngang bám targetLat
    const maxLat = ctx.riverWidth * 0.39;
    targetLat = clamp(targetLat, -maxLat, maxLat);
    const latErr = targetLat - raft.lateral;
    raft.latVel += clamp(latErr * 2.9, -6.8, 6.8) * dt;

    // 7) Nhịp tốc độ + rubber-band nhẹ + bật turbo ở đoạn thẳng
    let rubberBand = 1.0;
    if (ctx.myProgress !== undefined) {
      const gap = ctx.myProgress - raft.progress;
      if (gap > 0.04) rubberBand = 1.12;
      else if (gap < -0.05) rubberBand = 0.90;
    }

    const curKappa = ctx.curvatureAt ? Math.abs(ctx.curvatureAt(raft.u)) : 0;
    const isStraight = curKappa < CORNER.CHEVRON_CURVATURE * 0.6;

    if (ctx.isSlideMap) {
      const targetAuto = 15.6 * raft.aiSkill * rubberBand;
      if (raft.speed < targetAuto) raft.speed += 5.2 * dt;
      raft.turboCharge = Math.min(100, raft.turboCharge + Math.abs(raft.latVel) * dt * 2.5);
      if (raft.turboCharge >= 95 && raft.turboActiveTimer <= 0 && isStraight) {
        raft.turboCharge = 0;
        raft.turboActiveTimer = 2.6;
        raft.speed = Math.max(raft.speed, Math.min(25.0, raft.speed + 5.0));
      }
    } else {
      raft.aiStrokeTimer -= dt;
      if (raft.aiStrokeTimer <= 0) {
        raft.aiStrokeTimer = (0.42 + Math.random() * 0.22) / (raft.aiSkill * rubberBand);
        raft.paddleDir = -raft.paddleDir;
        raft.paddlePhase = 1.0;
        raft.speed = Math.max(raft.speed, Math.min(21.5, raft.speed + 2.35 * raft.aiSkill * rubberBand));
      }
      raft.turboCharge = 0;
      raft.turboActiveTimer = 0;
    }
  }

  _findAhead(list, u, len, maxM) {
    if (!list?.length) return null;
    for (let i = 0; i < list.length; i++) {
      const du = (list[i].u - u) * len;
      if (du > 0 && du < maxM) return list[i];
    }
    return null;
  }

  _avoidList(list, raft, len, targetLat, aheadM, triggerFn, offsetFn, minM = 0) {
    if (!list?.length) return targetLat;
    let nextLat = targetLat;
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const du = (item.u - raft.u) * len;
      if (du > minM && du < aheadM) {
        const dLat = raft.lateral - item.lat;
        if (Math.abs(dLat) < triggerFn(item)) {
          const off = offsetFn(item);
          nextLat = item.lat + (dLat >= 0 ? off : -off);
        }
      }
    }
    return nextLat;
  }
}
