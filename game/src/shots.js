// Kestrel Dawn: Island Hopper — deterministic screenshot scenes.
// Each ?shot= scene places the plane in a real flight situation over the
// island, steps the flight model a little so the prop and attitude settle,
// and reports which screen the frame belongs to. Same seed, same frame.

import { RINGS, RUNWAY } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stepWorld } from './world.js';

function place(world, opts) {
  const p = world.plane;
  Object.assign(p, {
    x: 0, z: 0, alt: 100, speed: 50, throttle: 0.6, pitch: 0.03, roll: 0,
    heading: 0, vy: 0, airborne: true, gear: true, crashed: false,
    splashed: false, landed: false,
  }, opts);
}

function settle(world, seconds, input = { throttle: 0, pitch: 0, roll: 0 }) {
  const steps = Math.round(seconds / (1 / 120));
  for (let i = 0; i < steps; i += 1) stepWorld(world, input, 1 / 120);
  world.events = [];
}

/**
 * Stage the named scene in `world`.
 * Returns the screen to show over it.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    // Over the home runway, flying north along it, ring 1 dead ahead and lit
    // and the rest of the strip running away beneath the plane.
    place(world, { x: RUNWAY.x, z: 190, alt: 58, speed: 54, throttle: 0.68, heading: 0, pitch: -0.03 });
    settle(world, 0.4);
    world.score = 0;
    return SCREEN_PLAY;
  }
  if (name === 'rings') {
    // Rings 1 and 2 already flown; a low, banking pass over the village and
    // the coast road toward ring 3 at the lighthouse point.
    world.ringsDone[0] = true;
    world.ringsDone[1] = true;
    world.ringIndex = 2;
    world.score = 500 + 54 + 500 + 61;
    const ring = RINGS[2];
    // Start west of the village, so the pass crosses the village green and
    // the coast road before reaching the ring at the lighthouse point.
    place(world, {
      x: 120, z: -600, alt: 64, speed: 58, throttle: 0.74,
      heading: Math.atan2(ring.x - 120, -(ring.z + 600)), pitch: 0.05, roll: -0.42,
    });
    settle(world, 0.3, { throttle: 0, pitch: 0.1, roll: -0.4 });
    return SCREEN_PLAY;
  }
  if (name === 'landing') {
    // Every ring flown: final approach, lined up on the runway centreline,
    // low and slow with the gear down.
    for (let i = 0; i < RINGS.length; i += 1) world.ringsDone[i] = true;
    world.ringIndex = RINGS.length;
    world.score = 3562;
    place(world, {
      x: RUNWAY.x, z: RUNWAY.zSouth + 210, alt: 48, speed: 25.5, throttle: 0.3,
      heading: 0, pitch: -0.06, roll: 0,
    });
    settle(world, 0.25, { throttle: 0, pitch: -0.12, roll: 0 });
    return SCREEN_PLAY;
  }
  // 'start' (and anything else): the title vista — dawn over the island,
  // the runway and first ring ahead, panel lit.
  place(world, { x: 430, z: 980, alt: 150, speed: 52, throttle: 0.66, heading: -0.32, pitch: 0.01, roll: 0.12 });
  settle(world, 0.4);
  return SCREEN_TITLE;
}
