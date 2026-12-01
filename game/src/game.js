// game.js — FLIPVOID: state machine, world scrolling, collisions, scoring
// (distance + orbs + near misses, all scaled by the combo multiplier),
// the menu / how-to / pause / game-over screens, and the render loop.
//
// One verb: FLIP. The runner never stops; gravity is the only steering.
'use strict';

const W = 1280, H = 720;

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = new Particles();
    this.runner = new Runner();
    this.deck = new PatternDeck();
    this.best = Number(localStorage.getItem('flipvoid_best') || 0);
    this.state = 'menu';
    this.time = 0;
    this.buttons = {};
    this.bgScroll = 0;
    this.glitch = 0;
    this.glitchIn = 6;
    this.resetRun();
    this.setupScenes();
  }

  resetRun() {
    this.score = 0;
    this.energy = 0;
    this.distPx = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.speed = 385;
    this.elapsed = 0;
    this.obstacles = [];
    this.orbs = [];
    this.deck = new PatternDeck();
    this.spawnIn = 700; // first chunk arrives after a short runway
    this.runner.reset();
    this.particles = new Particles();
    this.newRecord = false;
    this.banner = '';
    this.bannerUntil = 0;
    this.glitch = 0;
    this.glitchIn = 6;
  }

  get multiplier() { return Math.min(8, 1 + Math.floor(this.combo / 6)); }
  get meters() { return Math.floor(this.distPx / 48); }
  get difficulty() { return Math.min(1, (this.speed - 385) / 445); }

  startRun() {
    this.resetRun();
    this.state = 'playing';
    SoundFX.unlock();
  }

  gameOver() {
    this.state = 'over';
    this.runner.dead = true;
    this.particles.burst(PLAYER_X, this.runner.y, '#00e5ff', 42, 380);
    this.particles.burst(PLAYER_X, this.runner.y, '#ff2e88', 26, 300);
    this.particles.addShake(13);
    SoundFX.crash();
    if (this.score > this.best) {
      this.best = Math.floor(this.score);
      this.newRecord = true;
      localStorage.setItem('flipvoid_best', String(this.best));
      SoundFX.record();
    }
  }

  gainCombo(x, y, label, base) {
    this.combo += 1;
    this.comboTimer = 3;
    const gained = base * this.multiplier;
    this.score += gained;
    this.particles.text(x, y, `${label} +${gained}`, '#ffe600', 21);
  }

  // ----- ?shot= scenes for screenshots -----
  setupScenes() {
    const shot = new URLSearchParams(location.search).get('shot');
    if (shot === 'play') {
      this.state = 'playing';
      this.frozen = true;
      this.score = 12840; this.energy = 23; this.combo = 22;
      this.best = 19900;
      this.distPx = 640 * 48;
      this.runner.surface = 'ceil';
      this.runner.flipping = true;
      this.runner.flipT = 0.3;
      this.runner.flipFrom = FLOOR_Y - PLAYER_R;
      this.runner.flipTo = CEIL_Y + PLAYER_R;
      this.runner.flipDir = 1;
      this.runner.y = MID_Y - 30;
      this.obstacles = [
        new Obstacle('spike', 'floor', 640, 68, 52, 0),
        new Obstacle('block', 'ceil', 850, 46, 74, 0),
        new Obstacle('floater', 'mid', 1060, 46, 210, CEIL_Y + 128),
        new Obstacle('block', 'floor', 445, 44, 44, 0),
        new Obstacle('spike', 'ceil', 130, 34, 56, 0),
      ];
      this.orbs = [];
      for (let i = 0; i < 5; i++) this.orbs.push(new Orb(430 + i * 46, CEIL_Y + 36));
      for (let i = 0; i < 3; i++) this.orbs.push(new Orb(700 + i * 46, MID_Y - 60 + i * 26));
      this.particles.text(PLAYER_X + 30, this.runner.y - 64, 'NEAR MISS +200', '#ffe600', 23);
      this.particles.texts[0].age = 0.2;
      for (let i = 0; i < 14; i++) this.particles.trail(PLAYER_X - 16 - i * 9, this.runner.y + Math.sin(i * 0.7) * 10, '#00e5ff');
      this.particles.update(0.05, 0);
    } else if (shot === 'end') {
      this.state = 'over';
      this.score = 27480; this.best = 27480; this.newRecord = true;
      this.energy = 67; this.distPx = 1842 * 48; this.combo = 0;
      this.runner.dead = true;
      this.obstacles = [new Obstacle('spike', 'floor', 700, 68, 52, 0), new Obstacle('block', 'ceil', 950, 46, 90, 0)];
    }
  }

  // ----- update -----
  update(dt) {
    this.time += dt;
    if (Input.take('KeyM')) SoundFX.toggleMute();
    this.bgScroll += (this.state === 'playing' ? this.speed : 130) * dt;
    if (this.frozen) return; // screenshot tableau: hold everything still

    if (this.state === 'menu') {
      SoundFX.musicTick(0.5);
      if (Input.take('Enter') || Input.take('Space')) { this.startRun(); return; }
      if (Input.takeTap()) this.clickMenu();
      this.runner.update(dt);
      this.particles.update(dt, 130);
      return;
    }
    if (this.state === 'howto') {
      if (Input.takeTap()) this.clickHowto();
      if (Input.take('Escape') || Input.take('Enter')) this.state = 'menu';
      return;
    }
    if (this.state === 'over') {
      if (Input.take('KeyR') || Input.take('Enter')) { this.startRun(); return; }
      if (Input.takeTap()) this.clickOver();
      this.particles.update(dt, 0);
      return;
    }
    if (Input.take('KeyP') || Input.take('Escape')) {
      this.state = this.state === 'paused' ? 'playing' : 'paused';
      return;
    }
    if (this.state === 'paused') {
      if (Input.takeTap() && this.hit(this.buttons.resume)) this.state = 'playing';
      return;
    }

    // --- playing ---
    SoundFX.musicTick(0.75 + this.difficulty * 0.45);
    this.elapsed += dt;
    this.speed = Math.min(830, 385 + this.elapsed * 6.5);
    const move = this.speed * dt;
    this.distPx += move;
    this.score += move * 0.05;

    if (Input.takeTap()) {
      if (!(Input.pointerSeen && this.hit(this.buttons.pause))) {
        if (this.runner.flip()) SoundFX.flip(this.runner.surface === 'ceil');
      } else {
        this.state = 'paused';
        return;
      }
    }
    this.runner.update(dt);
    this.particles.trail(PLAYER_X - 16, this.runner.y + (this.runner.surface === 'floor' ? 6 : -6), '#00e5ff');

    // spawn chunks
    this.spawnIn -= move;
    if (this.spawnIn <= 0) {
      const chunk = this.deck.next(this.difficulty);
      const baseX = W + 60;
      for (const o of chunk.obstacles) { o.x += baseX; this.obstacles.push(o); }
      for (const o of chunk.orbs) { o.x += baseX; this.orbs.push(o); }
      const gap = Math.max(300, 570 - this.difficulty * 180) + Math.random() * 150;
      this.spawnIn = chunk.length + gap;
      if (chunk.bonus) {
        this.banner = 'BONUS ZONE';
        this.bannerUntil = this.time + 1.5;
        SoundFX.bonus();
      }
    }

    // scroll the world
    for (const o of this.obstacles) o.x -= move;
    for (const o of this.orbs) o.x -= move;
    this.obstacles = this.obstacles.filter(o => o.x + o.w > -80);
    this.orbs = this.orbs.filter(o => !o.taken && o.x > -40);

    // combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    this.collide();
    if (this.state !== 'playing') return;

    // difficulty distortion: brief RGB-split glitches at high speed
    if (this.difficulty > 0.35) {
      this.glitchIn -= dt;
      if (this.glitchIn <= 0) { this.glitch = 0.13; this.glitchIn = 5 + Math.random() * 4; }
    }
    if (this.glitch > 0) this.glitch -= dt;

    this.particles.update(dt, this.speed);
  }

  collide() {
    const px = PLAYER_X, py = this.runner.y, r = this.runner.hitR;
    // orbs
    for (const orb of this.orbs) {
      if (Math.hypot(orb.x - px, orb.y - py) < r + orb.r + 12) {
        orb.taken = true;
        this.energy += 1;
        this.gainCombo(orb.x, orb.y - 18, 'ORB', 25);
        this.particles.burst(orb.x, orb.y, '#ffe600', 8, 170);
        SoundFX.orb(this.combo);
      }
    }
    // obstacles
    for (const o of this.obstacles) {
      const inset = 5;
      const nx = Math.max(o.x + inset, Math.min(px, o.x + o.w - inset));
      const ny = Math.max(o.y0 + inset, Math.min(py, o.y1 - inset));
      const d = Math.hypot(px - nx, py - ny);
      if (d < r) { this.gameOver(); return; }
      if (!o.passed && o.x + o.w < px - PLAYER_R) {
        o.passed = true;
        if (d < 40) { // threaded it close: near miss pays
          this.gainCombo(px + 10, py - 44, 'NEAR MISS', 50);
          this.particles.ring(px, py, '#7df9ff');
          SoundFX.nearMiss();
        }
      }
    }
  }

  // ----- buttons / clicks -----
  hit(rect) {
    if (!rect || !Input.pointerSeen) return false;
    return Input.pointerX >= rect.x && Input.pointerX <= rect.x + rect.w &&
           Input.pointerY >= rect.y && Input.pointerY <= rect.y + rect.h;
  }
  clickMenu() {
    SoundFX.unlock();
    if (this.hit(this.buttons.play)) { SoundFX.click(); this.startRun(); }
    else if (this.hit(this.buttons.howto)) { SoundFX.click(); this.state = 'howto'; }
    else if (this.hit(this.buttons.sound)) { SoundFX.toggleMute(); }
  }
  clickHowto() {
    if (this.hit(this.buttons.back)) { SoundFX.click(); this.state = 'menu'; }
  }
  clickOver() {
    if (this.hit(this.buttons.retry)) { SoundFX.click(); this.startRun(); }
    else if (this.hit(this.buttons.menu)) { SoundFX.click(); this.state = 'menu'; this.resetRun(); }
  }

  // ----- render -----
  draw() {
    const ctx = this.ctx;
    this.drawWorld(ctx);
    if (this.glitch > 0) this.drawGlitch(ctx);
    this.drawHUD(ctx);
    if (this.state === 'menu') this.drawMenu(ctx);
    else if (this.state === 'howto') this.drawHowto(ctx);
    else if (this.state === 'over') this.drawGameOver(ctx);
    else if (this.state === 'paused') this.drawPaused(ctx);
    if (this.state === 'playing' && this.time < this.bannerUntil) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (this.bannerUntil - this.time) / 0.4);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe600';
      ctx.font = 'bold 44px "Segoe UI", sans-serif';
      ctx.fillText(this.banner, W / 2, 200);
      ctx.restore();
    }
  }

  drawWorld(ctx) {
    // void gradient
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#070716');
    grad.addColorStop(0.5, '#0a0a24');
    grad.addColorStop(1, '#070716');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // parallax star dots, two layers
    for (const [layer, speedK, alpha] of [[90, 0.25, 0.35], [150, 0.5, 0.6]]) {
      ctx.fillStyle = `rgba(160, 200, 255, ${alpha})`;
      for (let i = 0; i < 26; i++) {
        const x = ((i * 173 + layer) - this.bgScroll * speedK) % (W + 40);
        const y = (i * 271 + layer * 3) % H;
        ctx.fillRect(x < 0 ? x + W + 40 : x, y, 2.2, 2.2);
      }
    }
    // ceiling & floor bands
    this.drawBand(ctx, 0, CEIL_Y, true);
    this.drawBand(ctx, FLOOR_Y, H - FLOOR_Y, false);
    // entities
    const sh = this.particles.shakeOffset();
    ctx.save();
    ctx.translate(sh.x, sh.y);
    for (const o of this.obstacles) o.draw(ctx, this.time);
    for (const o of this.orbs) o.draw(ctx, this.time);
    if (!this.runner.dead) this.runner.draw(ctx, this.time);
    this.particles.draw(ctx);
    ctx.restore();
  }

  drawBand(ctx, y, h, isCeil) {
    ctx.fillStyle = '#0b0b20';
    ctx.fillRect(0, y, W, h);
    ctx.fillStyle = isCeil ? '#b967ff' : '#00e5ff';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12;
    ctx.fillRect(0, isCeil ? y + h - 4 : y, W, 4);
    ctx.shadowBlur = 0;
    // moving segment ticks along the band
    ctx.fillStyle = 'rgba(140, 160, 255, 0.20)';
    const spacing = 90;
    const off = -(this.bgScroll % spacing);
    for (let x = off; x < W; x += spacing) {
      ctx.fillRect(x, isCeil ? y + 14 : y + h - 22, 44, 7);
    }
    // hazard chevrons in the void side of each band
    ctx.fillStyle = 'rgba(255, 46, 136, 0.25)';
    for (let x = off + 45; x < W; x += spacing) {
      ctx.beginPath();
      const cy = isCeil ? y + h - 16 : y + 16;
      ctx.moveTo(x, cy - 6); ctx.lineTo(x + 9, cy); ctx.lineTo(x, cy + 6);
      ctx.fill();
    }
  }

  drawGlitch(ctx) {
    // RGB split: redraw obstacles twice, offset, in accent colours
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.globalCompositeOperation = 'lighter';
    for (const [dx, color] of [[-4, '#ff2e88'], [4, '#00e5ff']]) {
      ctx.save();
      ctx.translate(dx, 0);
      ctx.shadowColor = color;
      for (const o of this.obstacles) o.draw(ctx, this.time);
      ctx.restore();
    }
    ctx.restore();
  }

  drawHUD(ctx) {
    if (this.state === 'menu' || this.state === 'howto') return;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fa3d9';
    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.fillText('SCORE', 24, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px "Segoe UI", sans-serif';
    ctx.fillText(String(Math.floor(this.score)).padStart(6, '0'), 24, 66);
    ctx.fillStyle = '#8fa3d9';
    ctx.font = '15px "Segoe UI", sans-serif';
    ctx.fillText(`BEST ${this.best}`, 24, 92);
    // energy + distance, top right
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe600';
    ctx.font = 'bold 26px "Segoe UI", sans-serif';
    ctx.fillText(`◉ ${this.energy}`, W - 76, 44);
    ctx.fillStyle = '#8fa3d9';
    ctx.font = '16px "Segoe UI", sans-serif';
    ctx.fillText(`${this.meters} m`, W - 76, 70);
    // pause button
    const pr = { x: W - 56, y: 16, w: 40, h: 40 };
    this.buttons.pause = pr;
    ctx.strokeStyle = 'rgba(143, 163, 217, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(pr.x, pr.y, pr.w, pr.h);
    ctx.fillStyle = '#cfe0ff';
    ctx.fillRect(pr.x + 12, pr.y + 11, 6, 18);
    ctx.fillRect(pr.x + 23, pr.y + 11, 6, 18);
    // combo, top center
    if (this.combo > 0 && this.state === 'playing') {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe600';
      ctx.font = 'bold 34px "Segoe UI", sans-serif';
      ctx.fillText(`COMBO x${this.multiplier}`, W / 2, 52);
      ctx.fillStyle = 'rgba(255, 230, 0, 0.35)';
      ctx.fillRect(W / 2 - 70, 62, 140, 5);
      ctx.fillStyle = '#ffe600';
      ctx.fillRect(W / 2 - 70, 62, 140 * Math.max(0, this.comboTimer / 3), 5);
    }
  }

  drawButton(ctx, key, x, y, w, h, label, primary) {
    const rect = { x, y, w, h };
    this.buttons[key] = rect;
    const hover = this.hit(rect);
    ctx.save();
    ctx.fillStyle = primary ? (hover ? '#00c4dd' : '#00e5ff') : 'rgba(16, 20, 48, 0.9)';
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = primary ? 18 : 6;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    if (!primary) ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = primary ? '#03222b' : '#cfe0ff';
    ctx.font = `bold ${primary ? 30 : 22}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
  }

  drawMenu(ctx) {
    // dim the world a touch so the logo owns the frame
    ctx.fillStyle = 'rgba(3, 3, 12, 0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    const pulse = 1 + Math.sin(this.time * 2.2) * 0.02;
    ctx.save();
    ctx.translate(W / 2, 218);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 34;
    ctx.fillStyle = '#00e5ff';
    ctx.font = 'bold 118px "Segoe UI", sans-serif';
    ctx.fillText('FLIP', -128, 0);
    ctx.fillStyle = '#b967ff';
    ctx.shadowColor = '#b967ff';
    ctx.fillText('VOID', 138, 0);
    ctx.restore();
    ctx.fillStyle = '#cfe0ff';
    ctx.font = '23px "Segoe UI", sans-serif';
    ctx.fillText('Gravity is a suggestion. Timing is everything.', W / 2, 268);
    this.drawButton(ctx, 'play', W / 2 - 130, 330, 260, 66, '▶  PLAY', true);
    this.drawButton(ctx, 'howto', W / 2 - 130, 416, 260, 52, 'HOW TO PLAY', false);
    // sound toggle
    const sr = { x: W - 196, y: 18, w: 172, h: 40 };
    this.buttons.sound = sr;
    ctx.strokeStyle = 'rgba(143, 163, 217, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(sr.x, sr.y, sr.w, sr.h);
    ctx.fillStyle = '#cfe0ff';
    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.fillText(SoundFX.muted ? 'SOUND: OFF' : 'SOUND: ON', sr.x + sr.w / 2, sr.y + 26);
    if (this.best > 0) {
      ctx.fillStyle = '#8fa3d9';
      ctx.font = '20px "Segoe UI", sans-serif';
      ctx.fillText(`BEST  ${this.best}`, W / 2, 540);
    }
    ctx.fillStyle = '#5a6a9a';
    ctx.font = '16px "Segoe UI", sans-serif';
    ctx.fillText('SPACE / CLICK / TAP to flip — survive the void', W / 2, 668);
  }

  drawHowto(ctx) {
    ctx.fillStyle = 'rgba(3, 3, 12, 0.82)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#00e5ff';
    ctx.font = 'bold 46px "Segoe UI", sans-serif';
    ctx.fillText('HOW TO PLAY', W / 2, 150);
    ctx.fillStyle = '#e8eeff';
    ctx.font = '23px "Segoe UI", sans-serif';
    const lines = [
      'You run on your own. You only choose WHEN to flip.',
      'SPACE, CLICK or TAP — flip gravity between floor and ceiling.',
      'Hit anything glowing violet, orange or magenta and the run ends.',
      'Collect ◉ energy orbs and thread obstacles closely:',
      'near misses and orbs build your COMBO multiplier, up to x8.',
      'Let the combo timer run out and the multiplier resets.',
      'Speed climbs the longer you survive. Bonus zones pay out free orbs.',
      'P pauses. M toggles sound. R restarts instantly after a crash.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, W / 2, 226 + i * 42));
    this.drawButton(ctx, 'back', W / 2 - 100, 592, 200, 52, 'BACK', false);
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(3, 3, 12, 0.7)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px "Segoe UI", sans-serif';
    ctx.fillText('PAUSED', W / 2, 320);
    this.drawButton(ctx, 'resume', W / 2 - 110, 360, 220, 56, 'RESUME', true);
  }

  drawGameOver(ctx) {
    ctx.fillStyle = 'rgba(3, 3, 12, 0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff2e88';
    ctx.font = 'bold 72px "Segoe UI", sans-serif';
    ctx.fillText('GAME OVER', W / 2, 168);
    if (this.newRecord) {
      const s = 1 + Math.sin(this.time * 6) * 0.07;
      ctx.save();
      ctx.translate(W / 2, 226);
      ctx.scale(s, s);
      ctx.fillStyle = '#ffe600';
      ctx.font = 'bold 32px "Segoe UI", sans-serif';
      ctx.fillText('★ NEW RECORD! ★', 0, 0);
      ctx.restore();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px "Segoe UI", sans-serif';
    const rows = [
      ['FINAL SCORE', Math.floor(this.score)],
      ['BEST', this.best],
      ['DISTANCE', `${this.meters} m`],
      ['ENERGY COLLECTED', this.energy],
    ];
    rows.forEach(([label, value], i) => {
      ctx.fillStyle = '#8fa3d9';
      ctx.font = '20px "Segoe UI", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(label, W / 2 - 24, 292 + i * 46);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(value), W / 2 + 24, 292 + i * 46);
    });
    ctx.textAlign = 'center';
    this.drawButton(ctx, 'retry', W / 2 - 240, 512, 220, 60, 'RETRY', true);
    this.drawButton(ctx, 'menu', W / 2 + 20, 512, 220, 60, 'MAIN MENU', false);
    ctx.fillStyle = '#5a6a9a';
    ctx.font = '16px "Segoe UI", sans-serif';
    ctx.fillText('or press R for an instant retry', W / 2, 622);
  }
}

// ----- boot -----
const canvas = document.getElementById('game');
Input.attach(canvas);
const game = new Game(canvas);
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  game.update(dt);
  game.draw();
  Input.clearFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
