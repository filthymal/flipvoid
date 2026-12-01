// particles.js — trails, bursts, speed streaks and floating score text.
// All of the game's juice lives here so gameplay files stay readable.
'use strict';

class Particles {
  constructor() {
    this.sparks = [];
    this.streaks = [];
    this.texts = [];
    this.shake = 0;
  }

  spark(x, y, vx, vy, life, color, size) {
    this.sparks.push({ x, y, vx, vy, life, age: 0, color, size });
  }

  trail(x, y, color) {
    this.spark(x, y, -60 - Math.random() * 60, (Math.random() - 0.5) * 30,
      0.32 + Math.random() * 0.2, color, 2.5 + Math.random() * 3);
  }

  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.25 + Math.random() * 0.75) * speed;
      this.spark(x, y, Math.cos(a) * v, Math.sin(a) * v,
        0.4 + Math.random() * 0.45, color, 2 + Math.random() * 3.5);
    }
  }

  ring(x, y, color) {
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      this.spark(x, y, Math.cos(a) * 260, Math.sin(a) * 260, 0.34, color, 3);
    }
  }

  text(x, y, str, color, size) {
    this.texts.push({ x, y, str, color, size: size || 22, age: 0, life: 0.85 });
  }

  addShake(amount) { this.shake = Math.min(13, this.shake + amount); }

  update(dt, speed) {
    // ambient speed streaks in the void
    if (Math.random() < 0.5) {
      this.streaks.push({
        x: 1320, y: 130 + Math.random() * 460,
        len: 40 + Math.random() * 90, age: 0, life: 1.4,
      });
    }
    for (const s of this.streaks) { s.age += dt; s.x -= speed * 1.7 * dt; }
    this.streaks = this.streaks.filter(s => s.age < s.life && s.x > -160);
    for (const p of this.sparks) {
      p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.98; p.vy *= 0.98;
    }
    this.sparks = this.sparks.filter(p => p.age < p.life);
    for (const t of this.texts) { t.age += dt; t.y -= 42 * dt; }
    this.texts = this.texts.filter(t => t.age < t.life);
    this.shake *= Math.pow(0.001, dt);
    if (this.shake < 0.05) this.shake = 0;
  }

  draw(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.16)';
    ctx.lineWidth = 2;
    for (const s of this.streaks) {
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + s.len, s.y);
      ctx.stroke();
    }
    for (const p of this.sparks) {
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      ctx.globalAlpha = 1 - t.age / t.life;
      ctx.font = `bold ${t.size}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.restore();
  }

  shakeOffset() {
    if (!this.shake) return { x: 0, y: 0 };
    return { x: (Math.random() * 2 - 1) * this.shake, y: (Math.random() * 2 - 1) * this.shake };
  }
}
