[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/filthymal/flipvoid/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/filthymal/flipvoid/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# FLIPVOID

A gravity-flip endless arcade runner for the make.fun "Make the best arcade
game" bounty. You are an energy runner tearing through a neon void. You never
stop running — the only verb is **flip**: one tap swaps gravity between the
floor and the ceiling. Thread the obstacles, harvest the orbs, and survive
while the speed never stops climbing.

**Simple to understand, difficult to master:** orbs and near misses build a
combo multiplier up to **x8** — let its timer lapse and it resets. Orb arcs
pay you to flip mid-flight, gates pay you to commit to a line, and every
ninth pattern is a **bonus zone** of free orbs. Past cruising speed the void
itself starts to glitch. One hit ends the run; R restarts it instantly.

## Play

Serve the folder and open it in a browser (no build step, no network — the
game is plain static files under `game/`, and every sound is synthesized):

```
node serve.ts        # http://localhost:8080
```

- **Flip gravity** — SPACE, ↑, mouse click, or tap (mobile fully supported)
- **Pause** — P · **Sound** — M or the menu toggle · **Instant retry** — R
- High score persists between sessions

Animated menu with PLAY and HOW TO PLAY, a minimal HUD (score, best,
energy, distance, combo meter), and a game-over screen with final score,
best, distance survived, energy collected and a NEW RECORD celebration.

## Layout

- `game/index.html` — the page
- `game/src/game.js` — state machine, scoring, screens, HUD, render loop
- `game/src/player.js` — the runner and its gravity-flip physics
- `game/src/obstacles.js` — obstacle/orb entities and the procedural pattern deck
- `game/src/particles.js` — trails, bursts, speed streaks, floating score text
- `game/src/input.js` — keyboard / mouse / touch state
- `game/src/audio.js` — synthesized music loop and sound effects (WebAudio)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes the dossier with the vendored make.fun library

Original code, art and sounds. MIT licensed.
