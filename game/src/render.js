// Kestrel Dawn: Island Hopper — all drawing. Plain Canvas 2D, no images.
//
// The view is a chase camera behind the plane. The world is drawn with a
// simple perspective projection: a ground mesh of 160 m cells coloured by
// terrain kind (so the island reads as sea, sand, patchwork fields, forest,
// roads and rock), then the runway, houses, trees and lighthouse as projected
// shapes, then the glowing ring gates, then the plane itself, and finally the
// lit instrument panel and HUD. Banking rolls the whole world view.

import { RINGS, RUNWAY } from './config.js';
import { LIGHTHOUSE, VILLAGE, groundHeight, terrainKind } from './world.js';
import { clamp, hash2d, wrapAngle } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';
export const SCREEN_SUCCESS = 'success';
export const SCREEN_LANDED = 'landed';

let cam = null;

function makeCamera(world, W, H) {
  const p = world.plane;
  const fx = Math.sin(p.heading);
  const fz = -Math.cos(p.heading);
  cam = {
    x: p.x - fx * 34,
    z: p.z - fz * 34,
    y: p.alt + 11,
    fx,
    fz,
    rx: Math.cos(p.heading),
    rz: Math.sin(p.heading),
    focal: H * 0.95,
    cx: W / 2,
    horizon: H * 0.47 + p.pitch * H * 0.5,
    W,
    H,
  };
  return cam;
}

/** Project a world point to screen space, or null when behind the camera. */
function project(x, y, z) {
  const dx = x - cam.x;
  const dz = z - cam.z;
  const depth = dx * cam.fx + dz * cam.fz;
  if (depth < 4) return null;
  const right = dx * cam.rx + dz * cam.rz;
  return {
    x: cam.cx + (right / depth) * cam.focal,
    y: cam.horizon - ((y - cam.y) / depth) * cam.focal,
    depth,
    scale: cam.focal / depth,
  };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

const FIELD_COLOURS = ['#b7a24a', '#8fae4c', '#c9bc62', '#7d9b3f', '#a8894a', '#96b95e'];

function cellColour(kind, h, x, z) {
  switch (kind) {
    case 'sea': return h < 0.5 ? '#2e6da8' : '#3578b4';
    case 'sand': return '#dcc78d';
    case 'grass': return h < 0.5 ? '#69a24b' : '#74ab52';
    case 'field': return FIELD_COLOURS[Math.floor(h * FIELD_COLOURS.length) % FIELD_COLOURS.length];
    case 'forest': return h < 0.5 ? '#3d7038' : '#356b31';
    case 'rock': return h < 0.5 ? '#8d8578' : '#7e7668';
    case 'snow': return '#eef2f2';
    case 'road': return '#55555c';
    default: return '#69a24b';
  }
}

function drawSky(ctx, world, W, H) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.7);
  grad.addColorStop(0, '#7ec3ee');
  grad.addColorStop(0.55, '#a8d4f2');
  grad.addColorStop(0.8, '#f6d9a0');
  grad.addColorStop(1, '#f9e3b3');
  ctx.fillStyle = grad;
  ctx.fillRect(-W * 0.3, -H * 0.3, W * 1.6, H * 1.3);
  // Dawn sun, low over the sea to the east.
  const sun = project(cam.x + cam.fx * 2000 + cam.rx * 900, cam.y + 190, cam.z + cam.fz * 2000 + cam.rz * 900);
  if (sun) {
    const g = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 90);
    g.addColorStop(0, 'rgba(255,244,200,0.95)');
    g.addColorStop(0.25, 'rgba(255,220,140,0.55)');
    g.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sun.x - 90, sun.y - 90, 180, 180);
  }
}

function drawGround(ctx, world) {
  const CELL = 160;
  const RANGE = 2700;
  const x0 = Math.floor((cam.x - RANGE) / CELL);
  const x1 = Math.floor((cam.x + RANGE) / CELL);
  const z0 = Math.floor((cam.z - RANGE) / CELL);
  const z1 = Math.floor((cam.z + RANGE) / CELL);
  const quads = [];
  for (let ix = x0; ix <= x1; ix += 1) {
    for (let iz = z0; iz <= z1; iz += 1) {
      const cxm = (ix + 0.5) * CELL;
      const czm = (iz + 0.5) * CELL;
      const dx = cxm - cam.x;
      const dz = czm - cam.z;
      const depth = dx * cam.fx + dz * cam.fz;
      if (depth < -240 || depth > RANGE) continue;
      const right = dx * cam.rx + dz * cam.rz;
      if (Math.abs(right) > RANGE) continue;
      quads.push({ ix, iz, depth });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    const xa = q.ix * CELL;
    const za = q.iz * CELL;
    const xb = xa + CELL;
    const zb = za + CELL;
    const kind = terrainKind(xa + CELL / 2, za + CELL / 2);
    const corners = [
      project(xa, groundHeight(xa, za), za),
      project(xb, groundHeight(xb, za), za),
      project(xb, groundHeight(xb, zb), zb),
      project(xa, groundHeight(xa, zb), zb),
    ];
    if (corners.some((c) => c === null)) continue;
    // Skip cells far off-screen.
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    if (Math.max(...xs) < -80 || Math.min(...xs) > cam.W + 80) continue;
    if (Math.max(...ys) < -80 || Math.min(...ys) > cam.H + 80) continue;
    const h = hash2d(q.ix, q.iz, kind === 'field' ? 21 : 3);
    poly(ctx, corners, cellColour(kind, h, xa, za));
  }
}

function drawRunway(ctx) {
  const y = 2.4;
  // The slab is drawn in 40 m segments so the part of the strip behind the
  // camera (when the plane is over the runway) does not kill the whole strip.
  for (let z = RUNWAY.zNorth; z < RUNWAY.zSouth; z += 40) {
    const seg = [
      project(RUNWAY.x - RUNWAY.halfWidth, y, z),
      project(RUNWAY.x + RUNWAY.halfWidth, y, z),
      project(RUNWAY.x + RUNWAY.halfWidth, y, z + 40),
      project(RUNWAY.x - RUNWAY.halfWidth, y, z + 40),
    ];
    if (seg.some((c) => c === null)) continue;
    poly(ctx, seg, '#3f3f46');
  }
  // Edge lines, also per segment.
  ctx.strokeStyle = '#e8e8e8';
  for (const side of [-1, 1]) {
    for (let z = RUNWAY.zNorth; z < RUNWAY.zSouth; z += 40) {
      const a = project(RUNWAY.x + side * (RUNWAY.halfWidth - 1.5), y, z);
      const b = project(RUNWAY.x + side * (RUNWAY.halfWidth - 1.5), y, z + 40);
      if (a && b) {
        ctx.lineWidth = Math.max(1, a.scale * 0.5);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
  }
  ctx.fillStyle = '#f5f5f5';
  for (let z = RUNWAY.zNorth + 30; z < RUNWAY.zSouth - 20; z += 46) {
    const a = project(RUNWAY.x - 0.8, y, z);
    const b = project(RUNWAY.x + 0.8, y, z);
    const c = project(RUNWAY.x + 0.8, y, z + 20);
    const d = project(RUNWAY.x - 0.8, y, z + 20);
    if (a && b && c && d) poly(ctx, [a, b, c, d], '#f5f5f5');
  }
  // Threshold stripes at both ends.
  for (const endZ of [RUNWAY.zNorth + 4, RUNWAY.zSouth - 16]) {
    for (let i = -3; i <= 3; i += 1) {
      if (i === 0) continue;
      const a = project(RUNWAY.x + i * 2.4 - 0.9, y, endZ);
      const b = project(RUNWAY.x + i * 2.4 + 0.9, y, endZ);
      const c = project(RUNWAY.x + i * 2.4 + 0.9, y, endZ + 12);
      const d = project(RUNWAY.x + i * 2.4 - 0.9, y, endZ + 12);
      if (a && b && c && d) poly(ctx, [a, b, c, d], '#ffffff');
    }
  }
  // Runway edge lights.
  for (let z = RUNWAY.zNorth; z <= RUNWAY.zSouth; z += 58) {
    for (const side of [-1, 1]) {
      const s = project(RUNWAY.x + side * (RUNWAY.halfWidth + 3), y + 1, z);
      if (s && s.depth < 1500) {
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(1.2, s.scale * 0.9), 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawObjects(ctx, world) {
  const items = [];
  for (const house of world.houses) items.push({ type: 'house', ...house });
  for (const tree of world.trees) items.push({ type: 'tree', ...tree });
  items.push({ type: 'lighthouse', x: LIGHTHOUSE.x, z: LIGHTHOUSE.z });
  const drawn = [];
  for (const item of items) {
    const gy = groundHeight(item.x, item.z);
    const s = project(item.x, gy, item.z);
    if (!s || s.depth > 2400) continue;
    drawn.push({ item, s, gy });
  }
  drawn.sort((a, b) => b.s.depth - a.s.depth);
  for (const { item, s } of drawn) {
    if (item.type === 'tree') {
      const hgt = 15 * item.s * s.scale;
      const r = 6.5 * item.s * s.scale;
      if (r < 0.8) continue;
      ctx.strokeStyle = '#5d4630';
      ctx.lineWidth = Math.max(1, s.scale * 0.8);
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y - hgt * 0.5); ctx.stroke();
      ctx.fillStyle = '#2f6129';
      ctx.beginPath(); ctx.arc(s.x, s.y - hgt * 0.75, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a7434';
      ctx.beginPath(); ctx.arc(s.x - r * 0.3, s.y - hgt * 0.9, r * 0.6, 0, Math.PI * 2); ctx.fill();
    } else if (item.type === 'house') {
      const wpx = item.w * s.scale;
      const hpx = item.h * s.scale;
      if (wpx < 2) continue;
      const walls = ['#e8dcc4', '#dfc9a8', '#e5e0d5', '#d9b48c'][Math.floor(item.hue * 4) % 4];
      ctx.fillStyle = walls;
      ctx.fillRect(s.x - wpx / 2, s.y - hpx, wpx, hpx);
      ctx.fillStyle = ['#b5502f', '#9c4a38', '#7a4a68'][Math.floor(item.hue * 3) % 3];
      ctx.beginPath();
      ctx.moveTo(s.x - wpx * 0.62, s.y - hpx);
      ctx.lineTo(s.x, s.y - hpx * 1.55);
      ctx.lineTo(s.x + wpx * 0.62, s.y - hpx);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe9a3';
      ctx.fillRect(s.x - wpx * 0.18, s.y - hpx * 0.55, Math.max(1.4, wpx * 0.14), Math.max(1.4, hpx * 0.2));
    } else {
      // Lighthouse: striped tower on the east point.
      const wpx = 11 * s.scale;
      const hpx = 52 * s.scale;
      if (wpx < 1.5) continue;
      for (let band = 0; band < 5; band += 1) {
        ctx.fillStyle = band % 2 ? '#c33b2e' : '#f2ede2';
        const bw = wpx * (1 - band * 0.09);
        ctx.fillRect(s.x - bw / 2, s.y - hpx * ((band + 1) / 5), bw, hpx / 5 + 1);
      }
      const g = ctx.createRadialGradient(s.x, s.y - hpx - 3, 1, s.x, s.y - hpx - 3, 26 * s.scale);
      g.addColorStop(0, 'rgba(255,240,170,0.9)');
      g.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = g;
      ctx.fillRect(s.x - 26 * s.scale, s.y - hpx - 3 - 26 * s.scale, 52 * s.scale, 52 * s.scale);
    }
  }
  // Village label post: a harbour buoy line in the bay, simple orange dots.
  void VILLAGE;
}

function drawClouds(ctx, world) {
  const sorted = [...world.clouds].sort((a, b) => {
    const da = (a.x - cam.x) * cam.fx + (a.z - cam.z) * cam.fz;
    const db = (b.x - cam.x) * cam.fx + (b.z - cam.z) * cam.fz;
    return db - da;
  });
  for (const cloud of sorted) {
    const s = project(cloud.x, cloud.y, cloud.z);
    if (!s || s.depth > 4200) continue;
    const r = cloud.s * s.scale;
    if (r < 3) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (const [ox, oy, orad] of [[0, 0, 1], [-0.7, 0.12, 0.62], [0.7, 0.1, 0.66], [0.25, -0.18, 0.55]]) {
      ctx.beginPath();
      ctx.ellipse(s.x + ox * r, s.y + oy * r * 0.4, r * orad, r * orad * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function ringBasis(index) {
  const prev = index === 0 ? { x: RUNWAY.x, z: RUNWAY.zSouth, y: 40 } : RINGS[index - 1];
  const next = index + 1 < RINGS.length ? RINGS[index + 1] : { x: RUNWAY.x, z: RUNWAY.zSouth - 200, y: 30 };
  const cur = RINGS[index];
  let dx = next.x - prev.x;
  let dz = next.z - prev.z;
  const len = Math.hypot(dx, dz) || 1;
  dx /= len; dz /= len;
  // u: horizontal perpendicular to travel; v: mostly-up perpendicular.
  return { cur, u: { x: dz, y: 0, z: -dx }, v: { x: 0, y: 1, z: 0 } };
}

function drawRings(ctx, world) {
  for (let i = RINGS.length - 1; i >= 0; i -= 1) {
    const { cur, u, v } = ringBasis(i);
    const isCurrent = i === world.ringIndex;
    const done = world.ringsDone[i];
    const pulse = isCurrent ? 1 + Math.sin(world.time * 4) * 0.045 : 1;
    const radius = 30 * pulse;
    const pts = [];
    let visible = true;
    for (let k = 0; k <= 30; k += 1) {
      const a = (k / 30) * Math.PI * 2;
      const px = cur.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * radius;
      const py = cur.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * radius;
      const pz = cur.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * radius;
      const s = project(px, py, pz);
      if (!s) { visible = false; break; }
      pts.push(s);
    }
    if (!visible || pts.length < 2) continue;
    const centre = project(cur.x, cur.y, cur.z);
    if (!centre || centre.depth > 3200) continue;
    ctx.save();
    ctx.beginPath();
    pts.forEach((pt, k) => (k === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.closePath();
    if (done) {
      ctx.strokeStyle = 'rgba(90,220,120,0.5)';
      ctx.lineWidth = Math.max(1.5, centre.scale * 1.1);
      ctx.shadowBlur = 0;
    } else if (isCurrent) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = Math.max(3, centre.scale * 2.6);
      ctx.shadowColor = '#ffb700';
      ctx.shadowBlur = 18;
    } else {
      ctx.strokeStyle = 'rgba(140,225,255,0.65)';
      ctx.lineWidth = Math.max(2, centre.scale * 1.6);
      ctx.shadowColor = '#54c8ff';
      ctx.shadowBlur = 8;
    }
    ctx.stroke();
    ctx.restore();
    if (isCurrent) {
      ctx.fillStyle = '#fff3b0';
      ctx.font = `bold ${Math.max(11, Math.min(20, centre.scale * 9))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`RING ${i + 1}`, centre.x, centre.y - 34 * centre.scale - 8);
    }
  }
}

function drawPlaneChase(ctx, world, W, H) {
  const p = world.plane;
  const cx = W / 2;
  const cy = H * 0.66;
  const s = Math.min(W, H) / 620;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.roll * 0.72);
  ctx.scale(s, s);
  // Main wing.
  ctx.fillStyle = '#c8402f';
  poly(ctx, [
    { x: -128, y: 16 }, { x: -30, y: -6 }, { x: 30, y: -6 }, { x: 128, y: 16 },
    { x: 122, y: 30 }, { x: 26, y: 16 }, { x: -26, y: 16 }, { x: -122, y: 30 },
  ], '#c8402f');
  ctx.fillStyle = '#f3ead8';
  ctx.fillRect(-128, 20, 256, 5);
  // Tailplane and fin (nearest the camera, at the bottom).
  poly(ctx, [
    { x: -58, y: 86 }, { x: 58, y: 86 }, { x: 48, y: 100 }, { x: -48, y: 100 },
  ], '#c8402f');
  poly(ctx, [
    { x: -5, y: 52 }, { x: 5, y: 52 }, { x: 4, y: 104 }, { x: -4, y: 104 },
  ], '#a83224');
  // Fuselage, nose at the top (away from camera).
  const body = ctx.createLinearGradient(-20, 0, 20, 0);
  body.addColorStop(0, '#d9cdb2');
  body.addColorStop(0.5, '#fbf5e4');
  body.addColorStop(1, '#d9cdb2');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -104);
  ctx.bezierCurveTo(15, -80, 19, -30, 17, 20);
  ctx.bezierCurveTo(15, 60, 9, 92, 0, 102);
  ctx.bezierCurveTo(-9, 92, -15, 60, -17, 20);
  ctx.bezierCurveTo(-19, -30, -15, -80, 0, -104);
  ctx.fill();
  // Red cheatline.
  ctx.fillStyle = '#c8402f';
  ctx.fillRect(-17.5, 6, 35, 7);
  // Canopy.
  const glass = ctx.createLinearGradient(0, -58, 0, -6);
  glass.addColorStop(0, '#9fd4ef');
  glass.addColorStop(1, '#2c5d84');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -32, 10.5, 27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(-3.5, -44, 3.4, 11, -0.2, 0, Math.PI * 2);
  ctx.fill();
  // Propeller at the nose: spinner plus a spinning blurred disc.
  ctx.fillStyle = 'rgba(40,40,46,0.28)';
  ctx.beginPath(); ctx.arc(0, -106, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,36,0.75)';
  ctx.lineWidth = 5;
  for (const off of [0, Math.PI]) {
    const a = p.propAngle + off;
    ctx.beginPath();
    ctx.moveTo(0, -106);
    ctx.lineTo(Math.cos(a) * 32, -106 + Math.sin(a) * 32);
    ctx.stroke();
  }
  ctx.fillStyle = '#c8402f';
  ctx.beginPath(); ctx.arc(0, -106, 6.5, 0, Math.PI * 2); ctx.fill();
  // Wingtip navigation lights.
  ctx.fillStyle = '#ff4444';
  ctx.beginPath(); ctx.arc(-126, 22, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3dff62';
  ctx.beginPath(); ctx.arc(126, 22, 4, 0, Math.PI * 2); ctx.fill();
  // Landing gear, when down and near the ground or on final.
  const gh = groundHeight(p.x, p.z);
  if (p.gear && p.alt - gh < 80) {
    ctx.fillStyle = '#2b2b30';
    for (const gx of [-38, 38]) {
      ctx.fillRect(gx - 3, 26, 6, 18);
      ctx.beginPath(); ctx.arc(gx, 50, 9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillRect(-3, 92, 6, 12);
    ctx.beginPath(); ctx.arc(0, 108, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawCockpit(ctx, world, W, H) {
  // Nose cowling and prop blur at the bottom centre, frame pillars at the sides.
  ctx.fillStyle = '#a83224';
  ctx.beginPath();
  ctx.moveTo(W * 0.36, H);
  ctx.lineTo(W * 0.44, H * 0.78);
  ctx.quadraticCurveTo(W * 0.5, H * 0.74, W * 0.56, H * 0.78);
  ctx.lineTo(W * 0.64, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(35,35,40,0.35)';
  ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.765, W * 0.055, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(24,26,32,0.92)';
  for (const side of [0, 1]) {
    ctx.beginPath();
    const x0 = side ? W : 0;
    const x1 = side ? W * 0.9 : W * 0.1;
    ctx.moveTo(x0, 0); ctx.lineTo(x1, 0); ctx.lineTo(x1, H); ctx.lineTo(x0, H);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(0, 0, W, H * 0.045);
}

function dial(ctx, x, y, r, label, valueText, needleAngle, colour = '#ffd76a') {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
  g.addColorStop(0, '#23262e');
  g.addColorStop(1, '#101216');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a6270';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = '#cfd6df';
  for (let i = 0; i <= 10; i += 1) {
    const a = -Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const a = -Math.PI * 0.75 + clamp(needleAngle, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3;
  ctx.shadowColor = colour;
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e8edf2';
  ctx.beginPath(); ctx.arc(x, y, r * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9fb4c8';
  ctx.font = `bold ${Math.max(9, r * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y - r * 0.42);
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold ${Math.max(10, r * 0.3)}px ui-monospace, monospace`;
  ctx.fillText(valueText, x, y + r * 0.62);
  ctx.restore();
}

function drawHorizonGauge(ctx, x, y, r, world) {
  const p = world.plane;
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-p.roll);
  const pitchPx = clamp(p.pitch, -0.5, 0.5) * r * 1.1;
  ctx.fillStyle = '#3f8fd2';
  ctx.fillRect(-r, -r + pitchPx - r, r * 2, r * 2);
  ctx.fillStyle = '#8a6b42';
  ctx.fillRect(-r, pitchPx, r * 2, r * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-r, pitchPx - 1, r * 2, 2);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = '#5a6270';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#ffd76a';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.18, y); ctx.lineTo(x - r * 0.18, y + r * 0.14);
  ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.18, y); ctx.lineTo(x + r * 0.18, y + r * 0.14);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#9fb4c8';
  ctx.font = `bold ${Math.max(9, r * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', x, y - r * 1.18);
  ctx.restore();
}

function drawPanel(ctx, world, W, H) {
  const panelH = Math.max(118, H * 0.185);
  const y0 = H - panelH;
  const grad = ctx.createLinearGradient(0, y0, 0, H);
  grad.addColorStop(0, '#2a2e36');
  grad.addColorStop(0.12, '#191c21');
  grad.addColorStop(1, '#0c0e11');
  ctx.fillStyle = grad;
  ctx.fillRect(0, y0, W, panelH);
  ctx.fillStyle = '#c8402f';
  ctx.fillRect(0, y0, W, 3);
  const cy = y0 + panelH * 0.56;
  const r = panelH * 0.36;
  const p = world.plane;
  const kmh = Math.round(p.speed * 3.6);
  dial(ctx, W * 0.13, cy, r, 'AIRSPEED', `${kmh}`, p.speed / 95);
  drawHorizonGauge(ctx, W * 0.315, cy, r, world);
  dial(ctx, W * 0.5, cy, r, 'ALTITUDE', `${Math.max(0, Math.round(p.alt))}m`, p.alt / 320, '#7ce7ff');
  // Throttle quadrant.
  const tx = W * 0.63;
  ctx.fillStyle = '#9fb4c8';
  ctx.font = `bold ${Math.max(9, r * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('THROTTLE', tx, cy - r * 1.02);
  ctx.fillStyle = '#23262e';
  ctx.fillRect(tx - 10, cy - r * 0.85, 20, r * 1.7);
  ctx.strokeStyle = '#5a6270'; ctx.strokeRect(tx - 10, cy - r * 0.85, 20, r * 1.7);
  ctx.fillStyle = '#ff9d3c';
  const th = p.throttle * r * 1.7;
  ctx.fillRect(tx - 10, cy + r * 0.85 - th, 20, th);
  ctx.fillStyle = '#e8edf2';
  ctx.font = `bold ${Math.max(10, r * 0.28)}px ui-monospace, monospace`;
  ctx.fillText(`${Math.round(p.throttle * 100)}%`, tx, cy + r * 1.1);
  // Gear and mission readouts.
  const gx = W * 0.76;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb4c8';
  ctx.font = `bold ${Math.max(10, r * 0.26)}px system-ui, sans-serif`;
  ctx.fillText('GEAR', gx, cy - r * 0.72);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = p.gear ? '#3dff62' : '#394048';
    ctx.beginPath(); ctx.arc(gx + 12 + i * 26, cy - r * 0.38, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#9fb4c8';
  ctx.fillText('RINGS', gx, cy + r * 0.22);
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold ${Math.max(13, r * 0.42)}px ui-monospace, monospace`;
  ctx.fillText(`${world.ringIndex} / ${RINGS.length}`, gx + 58, cy + r * 0.24);
  ctx.fillStyle = '#9fb4c8';
  ctx.font = `bold ${Math.max(10, r * 0.26)}px system-ui, sans-serif`;
  ctx.fillText('NEXT', gx, cy + r * 0.78);
  ctx.fillStyle = '#7ce7ff';
  ctx.font = `bold ${Math.max(11, r * 0.3)}px ui-monospace, monospace`;
  const nextLabel = world.ringIndex < RINGS.length ? RINGS[world.ringIndex].label : 'RUNWAY 36';
  ctx.fillText(nextLabel.toUpperCase(), gx + 52, cy + r * 0.8);
}

function drawCompass(ctx, world, W) {
  const p = world.plane;
  const w = Math.min(430, W * 0.44);
  const x0 = W / 2 - w / 2;
  const y = 14;
  ctx.fillStyle = 'rgba(10,14,20,0.62)';
  ctx.fillRect(x0, y, w, 30);
  ctx.strokeStyle = 'rgba(160,190,220,0.5)';
  ctx.strokeRect(x0, y, w, 30);
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y, w, 30); ctx.clip();
  ctx.fillStyle = '#dfe9f2';
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.textAlign = 'center';
  const headingDeg = ((p.heading * 180) / Math.PI % 360 + 360) % 360;
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(headingDeg + d) % 360) + 360) % 360;
    const x = W / 2 + (d / 60) * (w / 2);
    if (x < x0 || x > x0 + w) continue;
    if (deg % 30 === 0) {
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      ctx.fillText(names[deg] || String(deg / 10).padStart(2, '0'), x, y + 20);
    } else {
      ctx.fillRect(x, y + 20, 1.5, 6);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 6, y + 30); ctx.lineTo(W / 2 + 6, y + 30); ctx.lineTo(W / 2, y + 38);
  ctx.closePath(); ctx.fill();
}

function drawHUD(ctx, world, W, H, ui) {
  const p = world.plane;
  const hdg = ((Math.round((p.heading * 180) / Math.PI) % 360) + 360) % 360;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(10,14,20,0.55)';
  ctx.fillRect(14, 12, 218, 92);
  ctx.fillStyle = '#aef3ff';
  ctx.font = 'bold 21px ui-monospace, monospace';
  ctx.fillText(`ALT ${Math.max(0, Math.round(p.alt))} m`, 26, 42);
  ctx.fillText(`SPD ${Math.round(p.speed * 3.6)} km/h`, 26, 70);
  ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, 26, 98);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(10,14,20,0.55)';
  ctx.fillRect(W - 232, 12, 218, 92);
  ctx.fillStyle = '#ffe9a3';
  ctx.fillText(`SCORE ${world.score}`, W - 26, 42);
  ctx.fillStyle = '#dfe9f2';
  ctx.font = 'bold 17px ui-monospace, monospace';
  const t = Math.max(0, world.flightTime);
  ctx.fillText(`TIME ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, W - 26, 68);
  ctx.fillText(`RING ${Math.min(world.ringIndex + (world.ringIndex < RINGS.length ? 1 : 0), RINGS.length)}/${RINGS.length}`, W - 26, 94);
  drawCompass(ctx, world, W);
  // Guidance to the next ring (or the runway), under the compass.
  let tx;
  let tz;
  let ty;
  let label;
  if (world.ringIndex < RINGS.length) {
    const ring = RINGS[world.ringIndex];
    tx = ring.x; tz = ring.z; ty = ring.y;
    label = `RING ${world.ringIndex + 1} · ${ring.label}`;
  } else {
    tx = RUNWAY.x; tz = RUNWAY.zSouth - 120; ty = 20;
    label = 'FINAL · RUNWAY AHEAD';
  }
  const dist = Math.round(Math.hypot(tx - p.x, tz - p.z));
  const bearing = Math.atan2(tx - p.x, -(tz - p.z));
  const rel = wrapAngle(bearing - p.heading);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,14,20,0.55)';
  const tw = 300;
  ctx.fillRect(W / 2 - tw / 2, 56, tw, 30);
  ctx.fillStyle = world.ringIndex < RINGS.length ? '#ffd23e' : '#3dff62';
  ctx.font = 'bold 14px ui-monospace, monospace';
  ctx.fillText(`${label} · ${dist} m`, W / 2, 76);
  // Direction arrow.
  ctx.save();
  ctx.translate(W / 2 - tw / 2 - 22, 71);
  ctx.rotate(rel);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  void ty;
  // Warnings.
  ctx.textAlign = 'center';
  if (p.airborne && p.speed < 27) {
    if (Math.floor(world.time * 3) % 2 === 0) {
      ctx.fillStyle = '#ff5147';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText('STALL', W / 2, H * 0.3);
    }
  }
  if (world.ringIndex >= RINGS.length && p.airborne) {
    ctx.fillStyle = '#3dff62';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('ALL RINGS FLOWN — LAND ON THE RUNWAY', W / 2, H * 0.24);
  }
  if (ui.muted) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fb4c8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('SOUND OFF (M)', W - 18, H - Math.max(118, H * 0.185) - 10);
  }
}

function panelBox(ctx, W, H, title, colour, lines, footer) {
  ctx.fillStyle = 'rgba(8,12,20,0.55)';
  ctx.fillRect(0, 0, W, H);
  const bw = Math.min(640, W * 0.86);
  const bh = 64 + lines.length * 27 + 58;
  const x = (W - bw) / 2;
  const y = Math.max(54, H * 0.16);
  ctx.fillStyle = 'rgba(13,20,32,0.92)';
  ctx.fillRect(x, y, bw, bh);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, bw, bh);
  ctx.textAlign = 'center';
  ctx.fillStyle = colour;
  ctx.font = 'bold 37px system-ui, sans-serif';
  ctx.fillText(title, W / 2, y + 52);
  ctx.fillStyle = '#e8eef5';
  ctx.font = '16.5px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 88 + i * 27));
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(footer, W / 2, y + bh - 18);
}

function drawOverlay(ctx, world, W, H, ui) {
  if (ui.screen === SCREEN_TITLE) {
    ctx.fillStyle = 'rgba(8,14,26,0.34)';
    ctx.fillRect(0, 0, W, H * 0.62);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12;
    ctx.fillText('KESTREL DAWN', W / 2, H * 0.17);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 25px system-ui, sans-serif';
    ctx.fillText('I S L A N D   H O P P E R', W / 2, H * 0.17 + 40);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#dcebf7';
    ctx.fillText('Dawn mail run: thread all six sky-rings over Kestrel Island,', W / 2, H * 0.17 + 76);
    ctx.fillText('then put her down gently on the home runway.', W / 2, H * 0.17 + 100);
    ctx.fillStyle = 'rgba(10,16,26,0.78)';
    const bw = Math.min(600, W * 0.8);
    ctx.fillRect(W / 2 - bw / 2, H * 0.17 + 122, bw, 104);
    ctx.fillStyle = '#e8eef5';
    ctx.font = '15.5px system-ui, sans-serif';
    ctx.fillText('W / S — throttle      Arrow Down / Up — climb / dive', W / 2, H * 0.17 + 148);
    ctx.fillText('Arrow Left / Right or A / D — bank & turn      C — cockpit view', W / 2, H * 0.17 + 174);
    ctx.fillText('P — pause      R — restart      M — mute      Hold mouse & move — steer', W / 2, H * 0.17 + 200);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('CLICK OR PRESS ENTER TO TAKE OFF', W / 2, H * 0.17 + 256);
    if (ui.best > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Best score: ${ui.best}`, W / 2, H * 0.17 + 284);
    }
    return;
  }
  if (ui.screen === SCREEN_PAUSE) {
    panelBox(ctx, W, H, 'PAUSED', '#7ce7ff', ['The dawn mail waits for no one — but it can wait a moment.'], 'Press P or Esc to resume · R to restart');
    return;
  }
  if (ui.screen === SCREEN_OVER) {
    const p = world.plane;
    panelBox(ctx, W, H, p.splashed ? 'DOWN IN THE SEA' : 'CRASHED', '#ff6b5e', [
      p.splashed ? 'The Kestrel ditched in the bay. The mail got wet.' : 'The Kestrel came down hard on Kestrel Island.',
      `Rings flown: ${world.ringIndex} of ${RINGS.length}   ·   Score: ${world.score}`,
      `Best score: ${ui.best}`,
    ], 'Press R or click to fly again');
    return;
  }
  if (ui.screen === SCREEN_LANDED) {
    panelBox(ctx, W, H, 'DOWN SAFELY — TOO SOON', '#ffd23e', [
      'A gentle touchdown, but the mail run is not finished:',
      `${RINGS.length - world.ringIndex} ring(s) still wait over the island.`,
      `Score: ${world.score}   ·   Best score: ${ui.best}`,
    ], 'Press R or click to fly the full run');
    return;
  }
  if (ui.screen === SCREEN_SUCCESS) {
    const b = ui.breakdown || { rings: world.score, timeBonus: 0, landing: 0, total: world.score };
    panelBox(ctx, W, H, 'MISSION COMPLETE', '#3dff62', [
      'All six rings threaded and a gentle touchdown. The island wakes up happy.',
      `Rings: ${b.rings}   ·   Time bonus: ${b.timeBonus}   ·   Landing bonus: ${b.landing}`,
      `TOTAL: ${b.total}   ·   Time: ${ui.timeText || ''}   ·   Rating: ${ui.rating || ''}`,
      `Best score: ${ui.best}`,
    ], 'Press R or click to fly again');
  }
}

/** Draw one frame. ui: { screen, view, best, muted, rating, timeText, breakdown } */
export function render(ctx, world, ui, W, H) {
  makeCamera(world, W, H);
  ctx.save();
  // Bank the world view around the screen centre.
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-world.plane.roll * 0.34);
  ctx.translate(-W / 2, -H / 2);
  drawSky(ctx, world, W, H);
  drawGround(ctx, world);
  drawRunway(ctx);
  drawObjects(ctx, world);
  drawRings(ctx, world);
  drawClouds(ctx, world);
  ctx.restore();
  if (ui.view === 'cockpit') drawCockpit(ctx, world, W, H);
  else drawPlaneChase(ctx, world, W, H);
  drawPanel(ctx, world, W, H);
  drawHUD(ctx, world, W, H, ui);
  drawOverlay(ctx, world, W, H, ui);
}
