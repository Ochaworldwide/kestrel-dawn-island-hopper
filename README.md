# Kestrel Dawn: Island Hopper

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Ochaworldwide/kestrel-dawn-island-hopper/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Ochaworldwide/kestrel-dawn-island-hopper/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

An entry to make.fun's [Make the best flight game](https://make.fun/bounty/best-flight-game-20261126-0057) bounty.

An original arcade flight game for a desktop browser. You fly the dawn mail
run in a small red-and-cream prop plane, the *Kestrel*: take off from the home
runway at first light, thread six glowing sky-rings over the island in order,
then come back and put her down gently on the runway to deliver the mail.

Everything is drawn with plain Canvas 2D — the sea, the patchwork fields, the
village, the lighthouse, the mountain ridge — and every sound is synthesized
with WebAudio. No libraries, no images, no network requests: it plays fully
offline from its own static files.

## How to run

```
node serve.ts            # serves game/ on http://localhost:8080
```

then open <http://localhost:8080> in a desktop browser such as Chrome.
(Opening `game/index.html` through any static file server works too.)
`node main.ts` is the hand-in program: it copies `game/` and `screenshots/`
to the output directory and writes the `dossier.json` summary there.

## The run

1. **Take off.** Throttle up on the runway and pull back once you are fast
   enough — lift off too slowly and she will stall; charge across rough grass
   at speed and she will not forgive you.
2. **Thread the rings.** Six gold rings hang over the island: Harbour Gate,
   Village Climb, Lighthouse Run, Orchard Turn, South Fields and Quarry
   Ridge. The HUD arrow, the compass and the "NEXT" readout point the way;
   each gate pays 500 points plus a speed bonus and chimes as you pass.
3. **Land.** With all six rings flown, line up on the runway (either
   direction), slow below 34 m/s, sink gently, and touch down for the landing
   bonus and a time bonus. Too fast, too steep, off the strip or into the
   hills — or the sea — and the run ends there. Landing early is safe but
   scores as an unfinished run.

## Controls

| Input | Effect |
| --- | --- |
| W / S | Throttle up / down (mouse wheel trims too) |
| Arrow Down / Arrow Up | Climb / dive (pull back, push forward) |
| Arrow Left / Arrow Right, or A / D | Bank and turn |
| Mouse (hold and move) | Steer toward the pointer |
| C | Toggle chase view / cockpit view |
| P or Esc | Pause |
| R | Restart the run |
| M | Mute the synthesized sound |
| Enter or click | Take off / fly again |

## Features

- Chase view with a cockpit-view toggle, over a seeded, recognisable island:
  sea and dawn sun, sandy coast, patchwork crop fields, pine forest, a
  village of lit houses, a striped lighthouse, roads and a snow-tipped
  mountain ridge.
- A lit instrument panel — airspeed dial, artificial horizon that rolls and
  pitches with the plane, altimeter, throttle quadrant, gear lights and a
  mission readout — plus a HUD with ALT / SPD / HDG, a heading compass strip,
  score, timer and a guidance arrow to the next ring.
- A real little flight model: throttle-driven speed, banked turns, lift and
  stall sink, ground effect-free take-off rolls, terrain collision, sea
  ditching, and judged landings (speed, sink rate, alignment, strip).
- Synthesized WebAudio sound: an engine hum that follows the throttle, ring
  chimes, touchdown and crash thuds, and a small completion fanfare.
- Title, pause, crash, landed-too-soon and mission-complete screens, with a
  score breakdown, a star rating and a best score kept in `localStorage`.
- Deterministic screenshot scenes for the entry pictures:
  `game/index.html?shot=start|play|rings|landing&seed=7` stages a real flight
  situation and sets `window.__shotReady` when the frame is rendered
  (see `shots.json`).

## Layout

- `main.ts` — the hand-in program (Node 22, standard library only)
- `serve.ts` — a tiny local static server for `game/`
- `game/index.html` — the page; `game/src/` — the game as ES modules:
  `config.js` (world constants), `random.js` (seeded PRNG and helpers),
  `world.js` (the island and the flight model), `render.js` (all drawing),
  `input.js`, `audio.js`, `shots.js` (screenshot scenes), `main.js` (the loop)
- `screenshots/` — four real renders of the game running
- `vendor/makefun-game.ts` — the vendored make.fun dossier library, unchanged
