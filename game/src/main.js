// Kestrel Dawn: Island Hopper — the game loop and screen flow.
//
// Title -> take off -> thread six rings -> land on the runway -> mission
// complete (or crash / splash / landed-too-soon on the way). Owns the canvas,
// the clock, the sound triggers and the localStorage best score, and stages
// the deterministic ?shot= scenes used for the entry screenshots.

import { SCORE } from './config.js';
import { createAudio } from './audio.js';
import { consumeClick, initInput, pressed, readAxes } from './input.js';
import { createWorld, resetFlight, stepWorld } from './world.js';
import {
  SCREEN_LANDED, SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_SUCCESS,
  SCREEN_TITLE, render,
} from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'kestrel-dawn-best';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

const world = createWorld(seed);
const audio = createAudio();
// A small handle for automated play-tests and curious players in devtools.
window.__kestrel = world;
const ui = {
  screen: SCREEN_TITLE,
  view: 'chase',
  best: Number(localStorage.getItem(BEST_KEY) ?? 0) || 0,
  muted: false,
  rating: '',
  timeText: '',
  breakdown: null,
};

if (shotName) {
  ui.screen = stageShot(shotName, world);
} else {
  // Parked at the south end of the runway, ready to roll.
  ui.screen = SCREEN_TITLE;
}

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();
initInput(canvas);

function ratingFor(total, seconds) {
  if (total >= 6200 && seconds < 300) return 'Island Legend ★★★';
  if (total >= 5200) return 'Mail Ace ★★';
  if (total >= 4200) return 'Steady Wings ★';
  return 'Mail Delivered';
}

function finishFlight() {
  const p = world.plane;
  if (p.crashed) {
    ui.screen = SCREEN_OVER;
    audio.crash();
  } else if (p.landed) {
    if (world.ringIndex >= 6) {
      const timeBonus = Math.max(0, Math.round(SCORE.timeBonusMax - world.flightTime * SCORE.timeBonusPerSecond));
      const total = world.score + timeBonus + SCORE.landingBonus;
      ui.breakdown = { rings: world.score, timeBonus, landing: SCORE.landingBonus, total };
      ui.rating = ratingFor(total, world.flightTime);
      const t = world.flightTime;
      ui.timeText = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
      world.score = total;
      ui.screen = SCREEN_SUCCESS;
      audio.touchdown();
      audio.fanfare();
    } else {
      ui.screen = SCREEN_LANDED;
      audio.touchdown();
    }
  }
  if (world.score > ui.best) {
    ui.best = world.score;
    localStorage.setItem(BEST_KEY, String(ui.best));
  }
  status.textContent = ui.screen === SCREEN_SUCCESS ? 'Mission complete' : 'Flight over';
}

function startFlight() {
  resetFlight(world);
  ui.screen = SCREEN_PLAY;
  ui.breakdown = null;
  audio.unlock();
  status.textContent = 'Taking off from Kestrel Island runway';
}

let last = performance.now();
let shotFrames = 0;

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;

  // Screen-flow keys.
  if (pressed('KeyM')) ui.muted = audio.toggleMute();
  if (pressed('KeyC')) ui.view = ui.view === 'chase' ? 'cockpit' : 'chase';
  if (ui.screen === SCREEN_TITLE && !shotName) {
    if (pressed('Enter') || consumeClick()) startFlight();
  } else if (ui.screen === SCREEN_PLAY) {
    if (pressed('KeyP') || pressed('Escape')) ui.screen = SCREEN_PAUSE;
  } else if (ui.screen === SCREEN_PAUSE) {
    if (pressed('KeyP') || pressed('Escape')) ui.screen = SCREEN_PLAY;
    if (pressed('KeyR')) startFlight();
  } else if ((ui.screen === SCREEN_OVER || ui.screen === SCREEN_SUCCESS || ui.screen === SCREEN_LANDED) && !shotName) {
    if (pressed('KeyR') || pressed('Enter') || consumeClick()) startFlight();
  }

  if (ui.screen === SCREEN_PLAY && !shotName) {
    const axes = readAxes();
    // Fixed-substep physics so the flight feels the same at any frame rate.
    const sub = Math.max(1, Math.round(dt / (1 / 120)));
    const sdt = dt / sub;
    for (let i = 0; i < sub; i += 1) stepWorld(world, axes, sdt);
    for (const event of world.events) {
      if (event === 'ring') audio.chime();
      if (event === 'takeoff') status.textContent = 'Airborne — follow the gold ring';
    }
    world.events = [];
    audio.engine(world.plane.throttle, world.plane.speed, true);
    if (world.plane.crashed || world.plane.landed) finishFlight();
  } else if (ui.screen === SCREEN_TITLE && !shotName) {
    // Gentle idle: the parked plane's prop ticks over.
    world.plane.propAngle += dt * 3;
    world.time += dt;
  } else {
    world.time += dt;
  }

  render(ctx, world, ui, window.innerWidth, window.innerHeight);

  if (shotName) {
    shotFrames += 1;
    if (shotFrames >= 3) window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
