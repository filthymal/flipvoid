// input.js — unified keyboard / mouse / touch state. The game reads plain
// fields; pointer positions are stored in canvas coordinates so UI hit
// tests and gameplay never deal with DOM geometry.
'use strict';

const Input = {
  pressed: {},      // one-frame key presses by code
  tapped: false,    // one-frame pointer press (flip / click)
  pointerX: 0,
  pointerY: 0,
  pointerSeen: false,

  attach(canvas) {
    addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.pressed[e.code] = true;
        if (e.code === 'Space' || e.code === 'ArrowUp') this.tapped = true;
      }
    });
    const setPointer = (clientX, clientY) => {
      const r = canvas.getBoundingClientRect();
      this.pointerX = (clientX - r.left) * (canvas.width / r.width);
      this.pointerY = (clientY - r.top) * (canvas.height / r.height);
      this.pointerSeen = true;
    };
    canvas.addEventListener('mousemove', (e) => setPointer(e.clientX, e.clientY));
    canvas.addEventListener('mousedown', (e) => { setPointer(e.clientX, e.clientY); this.tapped = true; e.preventDefault(); });
    canvas.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      setPointer(t.clientX, t.clientY);
      this.tapped = true;
      e.preventDefault(); // no scroll, no double-tap zoom
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  },

  take(code) {
    const was = !!this.pressed[code];
    this.pressed[code] = false;
    return was;
  },
  takeTap() {
    const was = this.tapped;
    this.tapped = false;
    return was;
  },
  clearFrame() {
    this.pressed = {};
    this.tapped = false;
  },
};
