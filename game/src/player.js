// player.js — the energy runner. It auto-runs; the only verb is FLIP.
// A flip is a fast eased transit between the floor and ceiling surfaces,
// rotating half a turn so the runner always lands feet-first on its new
// surface. The hitbox is a touch smaller than the sprite: fair, not cheap.
'use strict';

const PLAYER_X = 300;
const PLAYER_R = 16;

class Runner {
  constructor() { this.reset(); }

  reset() {
    this.surface = 'floor';
    this.y = FLOOR_Y - PLAYER_R;
    this.flipping = false;
    this.flipT = 0;
    this.flipFrom = this.y;
    this.flipTo = this.y;
    this.flipDir = 1;
    this.runPhase = 0;
    this.dead = false;
  }

  get hitR() { return 12.5; }
  get grounded() { return !this.flipping; }

  surfaceY(surface) {
    return surface === 'floor' ? FLOOR_Y - PLAYER_R : CEIL_Y + PLAYER_R;
  }

  flip() {
    if (this.flipping || this.dead) return false;
    this.flipping = true;
    this.flipT = 0;
    this.flipFrom = this.y;
    this.surface = this.surface === 'floor' ? 'ceil' : 'floor';
    this.flipTo = this.surfaceY(this.surface);
    this.flipDir = this.surface === 'ceil' ? 1 : -1;
    return true;
  }

  update(dt) {
    this.runPhase += dt * 16;
    if (this.flipping) {
      this.flipT += dt / 0.19;
      if (this.flipT >= 1) {
        this.flipT = 1;
        this.flipping = false;
        this.y = this.flipTo;
      } else {
        const t = this.flipT;
        const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        this.y = this.flipFrom + (this.flipTo - this.flipFrom) * ease;
      }
    } else {
      const bob = Math.abs(Math.sin(this.runPhase)) * 3;
      this.y = this.surfaceY(this.surface) + (this.surface === 'floor' ? -bob : bob);
    }
  }

  draw(ctx, time) {
    const x = PLAYER_X;
    const y = this.y;
    // The flip reads as a somersault in-plane: vertical scale sweeps
    // 1 -> -1 (or back) through zero while the nose keeps pointing +x, so
    // the runner lands feet-first on the new surface, still facing forward.
    let sy = this.surface === 'floor' ? 1 : -1;
    if (this.flipping) sy = Math.cos(Math.PI * this.flipT) * (this.flipDir > 0 ? 1 : -1);
    const sx = 1 + (1 - Math.abs(sy)) * 0.35;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    // glow halo
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 22;
    // legs: two streaks cycling while grounded, tucked while flipping
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    const legSwing = this.flipping ? 2 : Math.sin(this.runPhase) * 7;
    ctx.beginPath();
    ctx.moveTo(-4, 8); ctx.lineTo(-4 - legSwing * 0.6, 17);
    ctx.moveTo(5, 8); ctx.lineTo(5 + legSwing * 0.6, 17);
    ctx.stroke();
    // body: a sleek chevron capsule, nose pointing forward (+x)
    ctx.fillStyle = '#00e5ff';
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.lineTo(-6, -11); ctx.lineTo(-13, -4); ctx.lineTo(-13, 4); ctx.lineTo(-6, 11);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(3, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#bffcff';
    ctx.beginPath(); ctx.arc(10, -2, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
