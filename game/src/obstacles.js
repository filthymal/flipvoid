// obstacles.js — obstacle and orb entities plus the procedural pattern
// deck. The deck deals chunks (a spike run, a gate, an orb arc, a bonus
// zone...) so every run is arranged differently, and the mix gets meaner
// as the speed climbs. Every chunk is verified passable by construction:
// there is always a surface or a gap the runner fits through.
'use strict';

const FLOOR_Y = 610;  // inner surface of the floor band
const CEIL_Y = 110;   // inner surface of the ceiling band
const MID_Y = (FLOOR_Y + CEIL_Y) / 2;

class Obstacle {
  // kind: 'spike' | 'block' | 'floater'; surface: 'floor' | 'ceil' | 'mid'
  constructor(kind, surface, x, w, h, cy) {
    this.kind = kind;
    this.surface = surface;
    this.x = x;
    this.w = w;
    this.h = h;
    if (kind === 'floater') { this.y0 = cy - h / 2; this.y1 = cy + h / 2; }
    else if (surface === 'floor') { this.y0 = FLOOR_Y - h; this.y1 = FLOOR_Y; }
    else { this.y0 = CEIL_Y; this.y1 = CEIL_Y + h; }
    this.passed = false;   // x-crossing handled (near-miss check)
    this.dead = false;
  }

  draw(ctx, time) {
    const pulse = 0.75 + Math.sin(time * 5 + this.x * 0.02) * 0.25;
    ctx.save();
    if (this.kind === 'spike') {
      ctx.shadowColor = '#b967ff';
      ctx.shadowBlur = 13;
      ctx.fillStyle = '#8b3dff';
      ctx.strokeStyle = '#e3b8ff';
      ctx.lineWidth = 1.6;
      const n = Math.max(1, Math.round(this.w / 34));
      const sw = this.w / n;
      for (let i = 0; i < n; i++) {
        const x0 = this.x + i * sw;
        ctx.beginPath();
        if (this.surface === 'floor') {
          ctx.moveTo(x0, FLOOR_Y); ctx.lineTo(x0 + sw / 2, FLOOR_Y - this.h); ctx.lineTo(x0 + sw, FLOOR_Y);
        } else {
          ctx.moveTo(x0, CEIL_Y); ctx.lineTo(x0 + sw / 2, CEIL_Y + this.h); ctx.lineTo(x0 + sw, CEIL_Y);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else {
      const color = this.kind === 'floater' ? '#ff2e88' : '#ff7847';
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = 'rgba(10, 8, 30, 0.92)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.fillRect(this.x, this.y0, this.w, this.h);
      ctx.strokeRect(this.x, this.y0, this.w, this.h);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = color;
      const inset = 7;
      ctx.fillRect(this.x + inset, this.surface === 'ceil' ? this.y1 - 12 : this.y0 + 5,
        this.w - inset * 2, 6);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

class Orb {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.r = 10;
    this.taken = false;
    this.phase = Math.random() * Math.PI * 2;
  }
  draw(ctx, time) {
    const p = 1 + Math.sin(time * 4 + this.phase) * 0.15;
    ctx.save();
    ctx.shadowColor = '#ffe600';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffe600';
    ctx.beginPath(); ctx.arc(this.x, this.y, this.r * p, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffbe0';
    ctx.beginPath(); ctx.arc(this.x, this.y, this.r * 0.45 * p, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

const surfY = (surface, lift) => surface === 'floor' ? FLOOR_Y - lift : CEIL_Y + lift;
const other = (s) => s === 'floor' ? 'ceil' : 'floor';
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Each pattern returns { obstacles, orbs, length, bonus? } in chunk-local x.
const PATTERNS = [
  function spikes() {
    const s = pick(['floor', 'ceil']);
    const n = 1 + Math.floor(Math.random() * 3);
    return { obstacles: [new Obstacle('spike', s, 0, n * 34, 52, 0)], orbs: [], length: n * 34 };
  },
  function blockSteps() {
    const s = pick(['floor', 'ceil']);
    const obs = [];
    let x = 0;
    for (let i = 0; i < 3; i++) {
      obs.push(new Obstacle('block', s, x, 44, 44 + i * 30, 0));
      x += 52;
    }
    const orbs = [];
    for (let i = 0; i < 4; i++) orbs.push(new Orb(20 + i * 40, surfY(other(s), 34)));
    return { obstacles: obs, orbs, length: x };
  },
  function gate() {
    const gapLow = Math.random() < 0.5; // wider gap near the floor, or near the ceiling
    const cy = gapLow ? CEIL_Y + 128 : FLOOR_Y - 128;
    const obs = [new Obstacle('floater', 'mid', 60, 46, 210, cy)];
    const orbs = [];
    const lineY = gapLow ? FLOOR_Y - 120 : CEIL_Y + 120;
    for (let i = 0; i < 5; i++) orbs.push(new Orb(i * 42, lineY));
    return { obstacles: obs, orbs, length: 190 };
  },
  function crossfire() {
    const first = pick(['floor', 'ceil']);
    const obs = [
      new Obstacle('spike', first, 0, 34, 56, 0),
      new Obstacle('spike', other(first), 175, 34, 56, 0),
      new Obstacle('spike', first, 350, 34, 56, 0),
    ];
    const orbs = [new Orb(175, surfY(other(first), 30)), new Orb(350, surfY(first, 30))];
    return { obstacles: obs, orbs, length: 400 };
  },
  function orbArc() {
    const orbs = [];
    const up = Math.random() < 0.5;
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const y = up
        ? FLOOR_Y - 40 - Math.sin(t * Math.PI) * 200 - t * 190
        : CEIL_Y + 40 + Math.sin(t * Math.PI) * 200 + t * 190;
      orbs.push(new Orb(i * 52, y));
    }
    return { obstacles: [], orbs, length: 330 };
  },
  function tower() {
    const s = pick(['floor', 'ceil']);
    const h = 150 + Math.random() * 40;
    const obs = [new Obstacle('block', s, 0, 52, h, 0)];
    const orbs = [];
    for (let i = 0; i < 5; i++) orbs.push(new Orb(-30 + i * 42, surfY(other(s), 34)));
    return { obstacles: obs, orbs, length: 120 };
  },
  function doubleGate() {
    const obs = [
      new Obstacle('floater', 'mid', 0, 44, 170, CEIL_Y + 105),
      new Obstacle('floater', 'mid', 235, 44, 170, FLOOR_Y - 105),
    ];
    const orbs = [new Orb(118, MID_Y), new Orb(352, MID_Y)];
    return { obstacles: obs, orbs, length: 330 };
  },
  function bonusZone() {
    const orbs = [];
    for (let i = 0; i < 9; i++) {
      orbs.push(new Orb(i * 46, FLOOR_Y - 34));
      orbs.push(new Orb(i * 46 + 23, CEIL_Y + 34));
    }
    return { obstacles: [], orbs, length: 430, bonus: true };
  },
];

class PatternDeck {
  constructor() {
    this.chunksSpawned = 0;
  }

  // difficulty 0..1 — later chunks lean on the harder patterns.
  next(difficulty) {
    this.chunksSpawned += 1;
    if (this.chunksSpawned === 1) return PATTERNS[0](); // gentle opener
    if (this.chunksSpawned % 9 === 0) return PATTERNS[7](); // bonus zone on a beat
    const pool = difficulty < 0.35
      ? [0, 0, 1, 2, 4, 5]
      : [0, 1, 2, 3, 3, 4, 5, 6, 6];
    return PATTERNS[pick(pool)]();
  }
}
