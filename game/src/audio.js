// audio.js — all sound is synthesized with WebAudio: a driving bass/arp
// music loop plus one-shot effects. No audio files, nothing to load.
'use strict';

const SoundFX = (() => {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let step = 0;
  let nextStepAt = 0;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.5;
      musicGain.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freqA, freqB, seconds, type, volume, dest, delay) {
    if (!ensure()) return;
    const t = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, freqB), t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(dest || master);
    osc.start(t);
    osc.stop(t + seconds);
  }

  function noise(seconds, volume, lowpass) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter).connect(gain).connect(master);
    src.start(t);
  }

  // A minor-key driving loop: bass on every 8th, sparkle arp on top.
  const BASS = [55, 0, 55, 55, 0, 55, 0, 65.4, 55, 0, 55, 55, 0, 82.4, 0, 73.4];
  const ARP = [220, 261.6, 329.6, 440, 329.6, 261.6, 220, 261.6, 246.9, 293.7, 392, 493.9, 392, 293.7, 246.9, 293.7];

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },
    // Called every frame while a run (or the menu) is alive.
    musicTick(intensity) {
      if (!ensure() || muted) return;
      const stepDur = 60 / 116 / 2; // 8th notes at 116 BPM
      if (!nextStepAt) nextStepAt = ctx.currentTime + 0.05;
      while (nextStepAt < ctx.currentTime + 0.14) {
        const at = nextStepAt;
        const bass = BASS[step % 16];
        if (bass) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.value = bass;
          gain.gain.setValueAtTime(0.16 * intensity, at);
          gain.gain.exponentialRampToValueAtTime(0.001, at + stepDur * 0.95);
          osc.connect(gain).connect(musicGain);
          osc.start(at); osc.stop(at + stepDur);
        }
        if (step % 2 === 0) {
          const arp = ARP[(step / 2) % 16];
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.value = arp * 2;
          gain.gain.setValueAtTime(0.045 * intensity, at);
          gain.gain.exponentialRampToValueAtTime(0.001, at + stepDur * 0.9);
          osc.connect(gain).connect(musicGain);
          osc.start(at); osc.stop(at + stepDur);
        }
        step += 1;
        nextStepAt += stepDur;
      }
    },
    flip(toCeiling) { tone(toCeiling ? 300 : 720, toCeiling ? 760 : 260, 0.16, 'sine', 0.20); },
    orb(combo) { const base = 660 * Math.pow(1.059, Math.min(12, combo)); tone(base, base * 1.5, 0.11, 'sine', 0.16); },
    nearMiss() { tone(1560, 1560, 0.05, 'square', 0.08); tone(2093, 2093, 0.07, 'square', 0.07); },
    crash() { noise(0.4, 0.5, 900); tone(160, 34, 0.5, 'sawtooth', 0.3); },
    click() { tone(880, 660, 0.06, 'square', 0.10); },
    record() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'square', 0.12, null, i * 0.085)); },
    bonus() { tone(523, 1047, 0.24, 'triangle', 0.16); },
  };
})();
