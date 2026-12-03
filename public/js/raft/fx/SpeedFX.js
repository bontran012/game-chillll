// =============================================================================
// RAFT RACE — SPEED FX (docs/raft_race_redesign_plan.md, bước 6)
// -----------------------------------------------------------------------------
// Hiệu ứng tốc độ nhẹ GPU (KHÔNG dùng CSS filter:blur hay mix-blend-mode
// phủ toàn màn hình để tránh tụt FPS trên canvas WebGL).
// =============================================================================
import { SPEED_FX } from '../config.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class SpeedFX {
  constructor({ accent = '#7dd3fc' } = {}) {
    this.accent = accent;
    this.root = null;
    this.rays = null;
    this.vignette = null;
    this._visible = false;
    this._opacity = 0;
    this._turboGlow = 0;
    this._t = 0;
    this._lastRootOp = -1;
    this._lastRayOp = -1;
    this._lastVigOp = -1;
    this._lastTurbo = null;
  }

  _ensureDom() {
    if (this.root || typeof document === 'undefined') return;
    const root = document.createElement('div');
    root.id = 'raft-speed-fx';
    root.setAttribute('aria-hidden', 'true');
    Object.assign(root.style, {
      position: 'fixed',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '5',
      opacity: '0',
      display: 'none'
    });

    const rays = document.createElement('div');
    Object.assign(rays.style, {
      position: 'absolute',
      inset: '-6%',
      background: [
        `linear-gradient(to right, ${this.accent}44 0%, ${this.accent}00 28%)`,
        `linear-gradient(to left, ${this.accent}44 0%, ${this.accent}00 28%)`
      ].join(','),
      transform: 'scale(1.0)',
      opacity: '0'
    });

    const vignette = document.createElement('div');
    Object.assign(vignette.style, {
      position: 'absolute',
      inset: '0',
      background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(0,0,0,0.34) 100%)',
      opacity: '0'
    });

    root.appendChild(rays);
    root.appendChild(vignette);
    document.body.appendChild(root);
    this.root = root;
    this.rays = rays;
    this.vignette = vignette;
  }

  setVisible(visible) {
    this._visible = Boolean(visible);
    if (!this._visible && !this.root) return;
    this._ensureDom();
    if (!this.root) return;
    if (!this._visible) {
      this._opacity = 0;
      this._turboGlow = 0;
      this.root.style.display = 'none';
      this._lastRootOp = -1;
    }
  }

  update(dt, speed, turbo = false) {
    if (!this._visible) return;
    this._ensureDom();
    if (!this.root) return;

    this._t += dt;
    const k = clamp((speed - SPEED_FX.K_MIN) / SPEED_FX.K_RANGE, 0, 1);
    const showLines = k > SPEED_FX.LINES_MIN_K;

    const lineTarget = showLines ? Math.pow(k, 2) * 0.45 : 0;
    this._opacity += (lineTarget - this._opacity) * Math.min(1, dt * 8);
    this._turboGlow = turbo ? Math.min(1, this._turboGlow + dt * 6) : Math.max(0, this._turboGlow - dt * 3);

    const rootOp = clamp(this._opacity + this._turboGlow * 0.25, 0, 1);
    if (rootOp < 0.01) {
      if (this.root.style.display !== 'none') this.root.style.display = 'none';
      return;
    }
    if (this.root.style.display !== 'block') this.root.style.display = 'block';

    const rOp = Math.round(rootOp * 50) / 50;
    if (rOp !== this._lastRootOp) {
      this._lastRootOp = rOp;
      this.root.style.opacity = String(rOp);
    }

    if (this.rays) {
      const rayOp = Math.round(clamp(this._opacity / 0.45, 0, 1) * 50) / 50;
      if (rayOp !== this._lastRayOp) {
        this._lastRayOp = rayOp;
        this.rays.style.opacity = String(rayOp);
      }
      if (turbo !== this._lastTurbo) {
        this._lastTurbo = turbo;
        this.rays.style.transform = turbo ? 'scale(1.04)' : 'scale(1)';
      }
    }
    if (this.vignette) {
      const vigOp = Math.round(clamp(k * 0.8, 0, 0.8) * 50) / 50;
      if (vigOp !== this._lastVigOp) {
        this._lastVigOp = vigOp;
        this.vignette.style.opacity = String(vigOp);
      }
    }
  }

  setAccent(color) {
    this.accent = color;
    if (!this.rays) return;
    this.rays.style.background = [
      `linear-gradient(to right, ${color}44 0%, ${color}00 28%)`,
      `linear-gradient(to left, ${color}44 0%, ${color}00 28%)`
    ].join(',');
  }

  dispose() {
    if (this.root && this.root.parentNode) {
      this.root.parentNode.removeChild(this.root);
    }
    this.root = null;
    this.rays = null;
    this.vignette = null;
  }
}
