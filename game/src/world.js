// Kestrel Dawn: Island Hopper — the island world and the flight model.
//
// The island of Kestrel Dawn is one ellipse of land in a big sea: patchwork
// fields, a village, a lighthouse point, pine forest and a mountain ridge in
// the north-west, with a single grass-and-asphalt runway running north-south.
// Everything is generated from a seed, so the island is the same on every
// visit and in every screenshot.

import { PLANE, RING_PASS_DIST, RINGS, RUNWAY, WORLD } from './config.js';
import { clamp, hash2d, mulberry32, wrapAngle } from './random.js';

const MOUNTAINS = [
  { x: -850, z: -1050, r: 470, h: 150 },
  { x: -1280, z: -480, r: 390, h: 105 },
  { x: -480, z: -1380, r: 520, h: 175 },
  { x: -1080, z: -1250, r: 430, h: 120 },
];

export const VILLAGE = { x: 300, z: -650 };
export const LIGHTHOUSE = { x: 1150, z: -330 };

function islandD(x, z) {
  const dx = (x - WORLD.islandX) / WORLD.islandRX;
  const dz = (z - WORLD.islandZ) / WORLD.islandRZ;
  return dx * dx + dz * dz;
}

function mountainHeight(x, z) {
  let h = 0;
  for (const m of MOUNTAINS) {
    const dx = x - m.x;
    const dz = z - m.z;
    const d2 = (dx * dx + dz * dz) / (m.r * m.r);
    if (d2 < 1) h += m.h * Math.pow(1 - d2, 1.6);
  }
  return h;
}

/** Height of the ground (or sea surface) at a world position. */
export function groundHeight(x, z) {
  if (islandD(x, z) >= 1) return WORLD.seaLevel;
  let h = WORLD.landHeight + mountainHeight(x, z);
  // The runway strip and the village green are graded flat.
  if (Math.abs(x - RUNWAY.x) < 46 && z > RUNWAY.zNorth - 40 && z < RUNWAY.zSouth + 40) h = WORLD.landHeight;
  const dvx = x - VILLAGE.x;
  const dvz = z - VILLAGE.z;
  if (dvx * dvx + dvz * dvz < 210 * 210) h = WORLD.landHeight;
  return h;
}

/**
 * What the ground looks like at a point: 'sea' | 'sand' | 'grass' | 'field' |
 * 'forest' | 'rock' | 'snow'. The renderer turns kinds (plus a per-cell hash)
 * into colours, which is what makes the fields read as patchwork.
 */
export function terrainKind(x, z) {
  const d = islandD(x, z);
  if (d >= 1) return 'sea';
  if (d > 0.9) return 'sand';
  const h = groundHeight(x, z);
  if (h > 105) return 'snow';
  if (h > 45) return 'rock';
  // Roads: the coast road running north-south and the east-west lane.
  if (Math.abs(x - 190) < 13 && z > -1250 && z < 700) return 'road';
  if (Math.abs(z + 610) < 13 && x > -900 && x < 1150) return 'road';
  const cell = hash2d(Math.floor(x / 170), Math.floor(z / 170), 7);
  if (cell < 0.16) return 'forest';
  if (cell < 0.52) return 'field';
  return 'grass';
}

function buildScenery(seed) {
  const rnd = mulberry32(seed * 7919 + 13);
  const houses = [];
  for (let i = 0; i < 42; i += 1) {
    const a = rnd() * Math.PI * 2;
    const r = 30 + rnd() * 165;
    houses.push({
      x: VILLAGE.x + Math.cos(a) * r,
      z: VILLAGE.z + Math.sin(a) * r * 0.8,
      w: 14 + rnd() * 10,
      h: 8 + rnd() * 6,
      hue: rnd(),
    });
  }
  const trees = [];
  for (let i = 0; i < 260; i += 1) {
    const x = (rnd() * 2 - 1) * 1350;
    const z = WORLD.islandZ + (rnd() * 2 - 1) * 1450;
    if (islandD(x, z) > 0.88) continue;
    if (Math.abs(x - RUNWAY.x) < 60 && z > RUNWAY.zNorth - 60 && z < RUNWAY.zSouth + 60) continue;
    if (terrainKind(x, z) !== 'forest' && rnd() > 0.25) continue;
    trees.push({ x, z, s: 0.7 + rnd() * 0.8 });
  }
  const clouds = [];
  for (let i = 0; i < 42; i += 1) {
    clouds.push({
      x: (rnd() * 2 - 1) * 2600,
      z: WORLD.islandZ + (rnd() * 2 - 1) * 2600,
      y: 250 + rnd() * 190,
      s: 60 + rnd() * 130,
    });
  }
  return { houses, trees, clouds };
}

export function createWorld(seed = 1) {
  const scenery = buildScenery(seed);
  return {
    seed,
    time: 0,
    flightTime: 0,
    started: false,
    score: 0,
    ringIndex: 0,
    ringsDone: RINGS.map(() => false),
    events: [],
    houses: scenery.houses,
    trees: scenery.trees,
    clouds: scenery.clouds,
    plane: {
      x: RUNWAY.x,
      z: RUNWAY.zSouth - 55,
      alt: WORLD.landHeight,
      speed: 0,
      throttle: 0,
      pitch: 0,
      roll: 0,
      heading: 0,
      vy: 0,
      airborne: false,
      gear: true,
      propAngle: 0,
      crashed: false,
      splashed: false,
      landed: false,
    },
  };
}

export function resetFlight(world) {
  const fresh = createWorld(world.seed);
  world.plane = fresh.plane;
  world.time = 0;
  world.flightTime = 0;
  world.started = false;
  world.score = 0;
  world.ringIndex = 0;
  world.ringsDone = fresh.ringsDone;
  world.events = [];
}

/** Is the plane lined up for a safe touchdown right now? */
export function landingCheck(world) {
  const p = world.plane;
  const onRunway =
    Math.abs(p.x - RUNWAY.x) <= RUNWAY.halfWidth && p.z >= RUNWAY.zNorth && p.z <= RUNWAY.zSouth;
  const aligned =
    Math.abs(wrapAngle(p.heading - RUNWAY.heading)) < 0.38 ||
    Math.abs(wrapAngle(p.heading - RUNWAY.heading - Math.PI)) < 0.38;
  const gentle = p.vy > -PLANE.maxLandingSink && p.speed < PLANE.maxLandingSpeed;
  return { onRunway, aligned, gentle, safe: onRunway && aligned && gentle };
}

/**
 * Advance the flight model by dt seconds.
 * input: { throttle: -1..1 (rate), pitch: -1..1 (1 = nose up), roll: -1..1 (1 = bank right) }
 * Pushes event strings ('ring', 'takeoff', 'touchdown', 'crash', 'splash')
 * into world.events for the caller (sound, screens) to consume.
 */
export function stepWorld(world, input, dt) {
  const p = world.plane;
  if (p.crashed || p.landed) return;
  world.time += dt;
  if (p.throttle > 0.02 || p.airborne) {
    world.started = true;
    world.flightTime += dt;
  }

  p.throttle = clamp(p.throttle + input.throttle * PLANE.throttleRate * dt, 0, 1);
  const targetPitch = input.pitch * PLANE.pitchMax;
  const targetRoll = input.roll * PLANE.rollMax;
  p.pitch += clamp(targetPitch - p.pitch, -1.6 * dt, 1.6 * dt);
  p.roll += clamp(targetRoll - p.roll, -2.4 * dt, 2.4 * dt);

  // Speed: the engine pulls toward the throttle's speed, the nose angle
  // trades speed for height, and drag caps the dive.
  const engineSpeed = 14 + p.throttle * (PLANE.maxSpeed - 14);
  const accel = (engineSpeed - p.speed) * 0.55 - Math.sin(p.pitch) * 7.5;
  p.speed = clamp(p.speed + accel * dt, PLANE.minSpeed, PLANE.maxSpeed + 12);
  p.propAngle += dt * (2 + p.throttle * 55);

  // Turning: banked wings turn the plane, faster flight turns wider.
  const turnAuthority = clamp(p.speed / 45, 0.25, 1.25);
  p.heading = wrapAngle(p.heading + Math.sin(p.roll) * 0.62 * turnAuthority * dt);

  const fx = Math.sin(p.heading);
  const fz = -Math.cos(p.heading);
  const gh = groundHeight(p.x, p.z);

  if (!p.airborne) {
    // Ground roll: steer gently with roll input, lift off when fast and pulled up.
    p.x += fx * p.speed * dt;
    p.z += fz * p.speed * dt;
    p.alt = groundHeight(p.x, p.z);
    p.vy = 0;
    if (p.speed > PLANE.takeOffSpeed && input.pitch > 0.25) {
      p.airborne = true;
      world.events.push('takeoff');
    } else if (p.speed > 38 && terrainKind(p.x, p.z) !== 'road' &&
      !(Math.abs(p.x - RUNWAY.x) <= RUNWAY.halfWidth + 6 && p.z >= RUNWAY.zNorth - 20 && p.z <= RUNWAY.zSouth + 20)) {
      // Flat out across rough grass in a light plane ends badly.
      p.crashed = true;
      world.events.push('crash');
    }
    return;
  }

  // In the air: climb from the nose angle, minus the stall sink when slow.
  const stallSink = Math.max(0, PLANE.stallSpeed - p.speed) * 0.55;
  p.vy = Math.sin(p.pitch) * p.speed - stallSink;
  p.x += fx * p.speed * Math.cos(p.pitch) * dt;
  p.z += fz * p.speed * Math.cos(p.pitch) * dt;
  p.alt += p.vy * dt;

  // Ring gate?
  if (world.ringIndex < RINGS.length) {
    const ring = RINGS[world.ringIndex];
    const dx = p.x - ring.x;
    const dz = p.z - ring.z;
    const dy = p.alt - ring.y;
    if (dx * dx + dz * dz + dy * dy < RING_PASS_DIST * RING_PASS_DIST) {
      world.ringsDone[world.ringIndex] = true;
      world.ringIndex += 1;
      world.score += 500 + Math.round(p.speed);
      world.events.push('ring');
    }
  }

  const newGh = groundHeight(p.x, p.z);
  if (p.alt <= newGh + 0.4 && p.vy > 0.5) {
    // Climbing away from the ground (the first moments after lift-off):
    // skim the surface, do not judge a landing that is not happening.
    p.alt = newGh + 0.4;
  } else if (p.alt <= newGh + 0.4) {
    p.alt = newGh;
    const check = landingCheck(world);
    if (check.safe && p.vy > -PLANE.maxLandingSink - 1.5) {
      p.landed = true;
      p.airborne = false;
      p.speed = Math.min(p.speed, 12);
      world.events.push('touchdown');
    } else {
      p.crashed = true;
      p.splashed = newGh <= WORLD.seaLevel + 0.01;
      world.events.push(p.splashed ? 'splash' : 'crash');
    }
  }
}
