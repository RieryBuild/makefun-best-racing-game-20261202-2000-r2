// Rendering: a pre-rendered static world (lagoon, island, track, palms,
// pier, landmarks) + dynamic water/tide, cars, skid, spray. Bright midday
// tropical palette — NOT a sunset.
import { WORLD, VIEW, PALETTE, TRACK, SHORTCUT, ISLAND, GROVES, CARS, OBSTACLES } from './config.js';
import { centre, surface, islandAt, tideAt, shortcutFlooded, onShortcut } from './track.js';
import { CAR_SHAPE, CAR_LIGHTS } from './cars.js';
import { mulberry32 } from './random.js';

let staticCanvas = null;

// ---- Static world (rendered once) ----
function buildStatic() {
  const cv = document.createElement('canvas');
  cv.width = WORLD.w; cv.height = WORLD.h;
  const g = cv.getContext('2d');
  const rng = mulberry32(0x7A9A);
  // Lagoon base (deep -> shallow gradient, sunlit).
  const lg = g.createRadialGradient(ISLAND.cx, ISLAND.cy, 200, ISLAND.cx, ISLAND.cy, 1500);
  lg.addColorStop(0, PALETTE.lagoonShallow);
  lg.addColorStop(0.55, PALETTE.lagoon);
  lg.addColorStop(1, PALETTE.lagoonDeep);
  g.fillStyle = lg;
  g.fillRect(0, 0, WORLD.w, WORLD.h);
  // Coral reef speckles in the lagoon (deterministic dots).
  for (let i = 0; i < 260; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    if (islandAt(x, y) !== 'water') continue;
    g.fillStyle = rng() > 0.5 ? 'rgba(255,107,129,0.25)' : 'rgba(255,255,255,0.18)';
    g.beginPath(); g.arc(x, y, 2 + rng() * 5, 0, Math.PI * 2); g.fill();
  }
  // Island: grass body + sand band. Draw the island as a wobbly ellipse.
  const steps = 96;
  const path = new Path2D();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wob = 1 + (ISLAND.wobble / ISLAND.rx) * Math.sin(3 * a + 1.7);
    const x = ISLAND.cx + Math.cos(a) * ISLAND.rx * wob;
    const y = ISLAND.cy + Math.sin(a) * ISLAND.ry * wob;
    if (i === 0) path.moveTo(x, y); else path.lineTo(x, y);
  }
  path.closePath();
  // Sand band: draw the island slightly larger in sand, then grass inside.
  g.save();
  g.fillStyle = PALETTE.sand;
  g.fill(path);
  // Grass: scale the island path inward by the sand band.
  g.translate(ISLAND.cx, ISLAND.cy);
  const sx = (ISLAND.rx - ISLAND.sandBand) / ISLAND.rx;
  const sy = (ISLAND.ry - ISLAND.sandBand) / ISLAND.ry;
  g.scale(sx, sy);
  g.translate(-ISLAND.cx, -ISLAND.cy);
  g.fillStyle = PALETTE.grass;
  g.fill(path);
  g.restore();
  // Grass texture: darker speckles.
  for (let i = 0; i < 500; i++) {
    const x = ISLAND.cx + (rng() * 2 - 1) * ISLAND.rx * 0.9;
    const y = ISLAND.cy + (rng() * 2 - 1) * ISLAND.ry * 0.9;
    if (islandAt(x, y) !== 'grass') continue;
    g.fillStyle = rng() > 0.5 ? 'rgba(58,125,58,0.35)' : 'rgba(255,255,255,0.08)';
    g.beginPath(); g.arc(x, y, 1 + rng() * 3, 0, Math.PI * 2); g.fill();
  }
  // Sand texture: speckles.
  for (let i = 0; i < 350; i++) {
    const x = ISLAND.cx + (rng() * 2 - 1) * ISLAND.rx;
    const y = ISLAND.cy + (rng() * 2 - 1) * ISLAND.ry;
    if (islandAt(x, y) !== 'sand') continue;
    g.fillStyle = rng() > 0.5 ? 'rgba(217,184,120,0.5)' : 'rgba(255,255,255,0.3)';
    g.beginPath(); g.arc(x, y, 1 + rng() * 2.5, 0, Math.PI * 2); g.fill();
  }
  // Volcano peak (dormant, green) — the island landmark, centre-north.
  drawVolcano(g, 1280, 620);
  // Beach resort huts (south beach) + umbrellas.
  drawResort(g, rng);
  // The track: asphalt ribbon with kerbs, centre line, start/finish.
  drawTrack(g);
  // The beach shortcut chord (dry sand, darker than the beach).
  drawShortcut(g);
  // Palm groves + tyre stacks.
  drawPalms(g, rng);
  drawTyres(g, rng);
  return cv;
}
function drawVolcano(g, x, y) {
  // A green dormant volcano: a broad cone with a crater, palm ring at base.
  g.save();
  g.translate(x, y);
  const grad = g.createRadialGradient(0, -10, 10, 0, 0, 150);
  grad.addColorStop(0, '#2f7a33');
  grad.addColorStop(0.7, '#3a8a3e');
  grad.addColorStop(1, '#4da34d');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(-150, 60); g.quadraticCurveTo(-60, -90, 0, -110);
  g.quadraticCurveTo(60, -90, 150, 60); g.closePath(); g.fill();
  // Crater (dark ellipse) + a wisp of cloud (not smoke — dormant).
  g.fillStyle = '#1f5c22';
  g.beginPath(); g.ellipse(0, -88, 34, 12, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath(); g.ellipse(0, -118, 44, 14, 0, 0, Math.PI * 2); g.fill();
  g.restore();
}
function drawResort(g, rng) {
  // A row of beach huts + umbrellas along the south beach (y ~1330).
  const huts = [[980, 1345], [1080, 1360], [1560, 1352], [1680, 1340]];
  for (const [x, y] of huts) {
    g.fillStyle = '#f7e8c8';
    g.fillRect(x - 22, y - 14, 44, 28);
    g.fillStyle = '#e8413d';
    g.beginPath(); g.moveTo(x - 26, y - 12); g.lineTo(x, y - 32); g.lineTo(x + 26, y - 12); g.closePath(); g.fill();
    g.fillStyle = '#7a5230';
    g.fillRect(x - 4, y + 14, 8, 10);
  }
  for (let i = 0; i < 8; i++) {
    const x = 900 + rng() * 800, y = 1310 + rng() * 40;
    g.fillStyle = ['#ff6b81', '#ffd32a', '#1e90ff'][i % 3];
    g.beginPath(); g.arc(x, y, 12, Math.PI, 0); g.fill();
    g.strokeStyle = '#7a5230'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke();
  }
}
function drawTrack(g) {
  const N = centre.length;
  // Asphalt ribbon (wide stroke along the centreline).
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = PALETTE.asphaltEdge;
  g.lineWidth = TRACK.width + 10;
  g.beginPath();
  centre.forEach((c, i) => { if (i === 0) g.moveTo(c.x, c.y); else g.lineTo(c.x, c.y); });
  g.closePath(); g.stroke();
  g.strokeStyle = PALETTE.asphalt;
  g.lineWidth = TRACK.width;
  g.beginPath();
  centre.forEach((c, i) => { if (i === 0) g.moveTo(c.x, c.y); else g.lineTo(c.x, c.y); });
  g.closePath(); g.stroke();
  // Kerbs: red/white dashes along both edges.
  for (const side of [-1, 1]) {
    for (let i = 0; i < N; i += 14) {
      const c = centre[i];
      const nx = Math.cos(c.angle + Math.PI / 2) * side, ny = Math.sin(c.angle + Math.PI / 2) * side;
      const x = c.x + nx * (TRACK.width / 2 + 2), y = c.y + ny * (TRACK.width / 2 + 2);
      g.fillStyle = (Math.floor(i / 14) % 2 === 0) ? PALETTE.kerbRed : PALETTE.kerbWhite;
      g.save(); g.translate(x, y); g.rotate(c.angle);
      g.fillRect(-7, -4, 14, 8); g.restore();
    }
  }
  // Centre dashed line.
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 3; g.setLineDash([18, 22]);
  g.beginPath();
  centre.forEach((c, i) => { if (i === 0) g.moveTo(c.x, c.y); else g.lineTo(c.x, c.y); });
  g.closePath(); g.stroke();
  g.setLineDash([]);
  // Wooden pier: planks over the lagoon inlet (the wood-surface segment).
  g.save();
  for (let i = 0; i < N; i++) {
    if (surface[i] !== 'wood') continue;
    const c = centre[i];
    g.fillStyle = (i % 2 === 0) ? PALETTE.wood : PALETTE.woodDark;
    g.save(); g.translate(c.x, c.y); g.rotate(c.angle);
    g.fillRect(-6, -TRACK.width / 2, 12, TRACK.width); g.restore();
  }
  g.restore();
  // Start/finish checker (at sample 0).
  const s = centre[0];
  g.save(); g.translate(s.x, s.y); g.rotate(s.angle);
  for (let r = 0; r < 2; r++) for (let col = 0; col < 8; col++) {
    g.fillStyle = (r + col) % 2 === 0 ? '#111111' : '#ffffff';
    g.fillRect(-6 + r * 12, -TRACK.width / 2 + col * (TRACK.width / 8), 12, TRACK.width / 8);
  }
  g.restore();
  // Tyre marks (subtle dark arcs on the racing line, pre-baked).
  g.strokeStyle = 'rgba(20,20,25,0.18)';
  g.lineWidth = 7;
  for (let k = 0; k < 5; k++) {
    const start = Math.floor((k * N) / 5) + 20;
    g.beginPath();
    for (let i = 0; i < 40; i++) {
      const c = centre[(start + i) % N];
      const off = (k % 2 === 0 ? -18 : 18);
      const nx = Math.cos(c.angle + Math.PI / 2), ny = Math.sin(c.angle + Math.PI / 2);
      const x = c.x + nx * off, y = c.y + ny * off;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
}
function drawShortcut(g) {
  // The beach-shortcut chord: a sandy path (dry state; flooding is dynamic).
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = PALETTE.sandWet;
  g.lineWidth = SHORTCUT.width + 8;
  g.beginPath(); g.moveTo(SHORTCUT.a[0], SHORTCUT.a[1]); g.lineTo(SHORTCUT.b[0], SHORTCUT.b[1]); g.stroke();
  g.strokeStyle = PALETTE.sand;
  g.lineWidth = SHORTCUT.width;
  g.beginPath(); g.moveTo(SHORTCUT.a[0], SHORTCUT.a[1]); g.lineTo(SHORTCUT.b[0], SHORTCUT.b[1]); g.stroke();
  // Dotted centre line (a faint path).
  g.strokeStyle = 'rgba(122,82,48,0.5)';
  g.lineWidth = 2; g.setLineDash([10, 14]);
  g.beginPath(); g.moveTo(SHORTCUT.a[0], SHORTCUT.a[1]); g.lineTo(SHORTCUT.b[0], SHORTCUT.b[1]); g.stroke();
  g.setLineDash([]);
  g.restore();
}
function drawPalms(g, rng) {
  for (const [cx, cy, rad, count] of GROVES) {
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * rad;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      // Keep palms off the track (the track is drawn already; skip if on it).
      let onTrack = false;
      for (let k = 0; k < centre.length; k += 6) {
        if (Math.hypot(centre[k].x - x, centre[k].y - y) < TRACK.width / 2 + 16) { onTrack = true; break; }
      }
      if (onTrack) continue;
      drawPalm(g, x, y, 0.8 + rng() * 0.5, rng() * Math.PI * 2);
    }
  }
}
export function drawPalm(g, x, y, s, lean) {
  g.save(); g.translate(x, y); g.rotate(lean * 0.08);
  // Shadow (soft ellipse, offset by the sun).
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.beginPath(); g.ellipse(6 * s, 8 * s, 16 * s, 7 * s, 0, 0, Math.PI * 2); g.fill();
  // Trunk (a tapered, slightly curved line).
  g.strokeStyle = PALETTE.palmTrunk; g.lineWidth = 5 * s; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(4 * s, -12 * s, 8 * s, -22 * s); g.stroke();
  // Fronds (7 arcs from the crown).
  const cx = 8 * s, cy = -22 * s;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    g.strokeStyle = i % 2 === 0 ? PALETTE.palmLeaf : PALETTE.palmLeafDark;
    g.lineWidth = 4 * s;
    g.beginPath(); g.moveTo(cx, cy);
    g.quadraticCurveTo(cx + Math.cos(a) * 16 * s, cy + Math.sin(a) * 16 * s - 4 * s, cx + Math.cos(a) * 24 * s, cy + Math.sin(a) * 24 * s + 6 * s);
    g.stroke();
  }
  // Coconuts.
  g.fillStyle = '#6b4423';
  g.beginPath(); g.arc(cx - 3 * s, cy + 2 * s, 2.5 * s, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(cx + 3 * s, cy + 3 * s, 2.5 * s, 0, Math.PI * 2); g.fill();
  g.restore();
}
function drawTyres(g, rng) {
  // Tyre stacks in the runoff (the OBSTACLES positions from config.js).
  // Each stack is one clear tyre seen from above: a dark outer ring, a
  // grey sidewall, and a dark hub hole — it reads as a tyre, not a digit.
  for (const ob of OBSTACLES) {
    g.fillStyle = '#22242c';
    g.beginPath(); g.arc(ob.x, ob.y, 13, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#4a4e5a';
    g.beginPath(); g.arc(ob.x, ob.y, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#22242c';
    g.beginPath(); g.arc(ob.x, ob.y, 4.5, 0, Math.PI * 2); g.fill();
  }
}

// ---- Dynamic frame ----
export function render(ctx, state, cam, timeMs) {
  if (!staticCanvas) staticCanvas = buildStatic();
  const t = timeMs / 1000;
  ctx.save();
  // Camera: follow the player (with a speed lookahead), or the cover camera
  // (zoomed out over the whole island for the title shot). Zoom scales the
  // world; the clamp keeps the view inside the world at any zoom.
  const zoom = state.zoom || 1;
  let cx, cy;
  if (state.coverCam) {
    cx = state.coverCam.x; cy = state.coverCam.y;
  } else {
    const px = state.player.x, py = state.player.y;
    const look = Math.min(120, Math.abs(state.player.speed) * 0.25);
    cx = px + Math.cos(state.player.heading) * look;
    cy = py + Math.sin(state.player.heading) * look;
  }
  const hw = (VIEW.w / 2) / zoom, hh = (VIEW.h / 2) / zoom;
  cx = hw >= WORLD.w / 2 ? WORLD.w / 2 : Math.max(hw, Math.min(WORLD.w - hw, cx));
  cy = hh >= WORLD.h / 2 ? WORLD.h / 2 : Math.max(hh, Math.min(WORLD.h - hh, cy));
  cam.x = cx; cam.y = cy;
  ctx.translate(VIEW.w / 2, VIEW.h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  // Static world.
  ctx.drawImage(staticCanvas, 0, 0);
  // Animated shoreline waves (a few white arcs along the sand edge).
  drawWaves(ctx, t);
  // Flooded shortcut: water over the chord when the tide is high.
  if (shortcutFlooded(state.raceTime)) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(18,165,180,0.75)';
    ctx.lineWidth = SHORTCUT.width;
    ctx.beginPath(); ctx.moveTo(SHORTCUT.a[0], SHORTCUT.a[1]); ctx.lineTo(SHORTCUT.b[0], SHORTCUT.b[1]); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const f = (i + 1) / 6;
      const x = SHORTCUT.a[0] + (SHORTCUT.b[0] - SHORTCUT.a[0]) * f;
      const y = SHORTCUT.a[1] + (SHORTCUT.b[1] - SHORTCUT.a[1]) * f;
      ctx.beginPath(); ctx.arc(x, y, 6 + Math.sin(t * 2 + i) * 2, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  // Skid marks.
  for (const car of state.cars) {
    for (const s of car.skid) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
      ctx.fillStyle = `rgba(20,20,25,${0.35 * s.life})`;
      ctx.fillRect(-14, -11, 10, 4); ctx.fillRect(-14, 7, 10, 4);
      ctx.restore();
    }
  }
  // Cars (sorted by y so nearer cars draw last — top-down, draw in race order).
  const sorted = [...state.cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) drawCar(ctx, car, t);
  ctx.restore();
}
function drawWaves(ctx, t) {
  // A handful of animated wave arcs along the island's south beach + lagoon.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  const spots = [[900, 1330], [1300, 1340], [1700, 1330], [2050, 1200], [600, 500], [1900, 380]];
  for (let i = 0; i < spots.length; i++) {
    const [x, y] = spots[i];
    const ph = t * 1.4 + i * 1.3;
    ctx.beginPath();
    ctx.arc(x + Math.sin(ph) * 8, y, 14 + Math.sin(ph * 0.7) * 4, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  ctx.restore();
}
function drawCar(ctx, car, t) {
  const def = car.def;
  ctx.save();
  ctx.translate(car.x, car.y);
  // Shadow (offset down-right, soft).
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(4, 6, 24, 13, car.heading, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(car.heading);
  const S = CAR_SHAPE;
  // Wheels.
  ctx.fillStyle = '#16181d';
  for (const w of S.wheels) { ctx.fillRect(w.x, w.y, w.w, w.h); }
  // Body.
  ctx.fillStyle = def.colour;
  roundRect(ctx, S.body.x, S.body.y, S.body.w, S.body.h, S.body.r); ctx.fill();
  // Nose.
  ctx.fillStyle = def.colour;
  roundRect(ctx, S.nose.x, S.nose.y, S.nose.w, S.nose.h, S.nose.r); ctx.fill();
  // Accent stripe.
  ctx.fillStyle = def.accent;
  roundRect(ctx, S.stripe.x, S.stripe.y, S.stripe.w, S.stripe.h, S.stripe.r); ctx.fill();
  // Cabin (glass).
  ctx.fillStyle = '#1b2a3a';
  roundRect(ctx, S.cabin.x, S.cabin.y, S.cabin.w, S.cabin.h, S.cabin.r); ctx.fill();
  // Wing / lip.
  const wing = S.wing[def.wing];
  if (wing) {
    ctx.fillStyle = def.accent === '#ffffff' ? '#22242c' : def.accent;
    roundRect(ctx, wing.x, wing.y, wing.w, wing.h, wing.r); ctx.fill();
  }
  // Number (on the roof).
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(def.num), -1, 0);
  // Headlights + taillight.
  ctx.fillStyle = '#fff7ae';
  for (const h of CAR_LIGHTS.head) ctx.fillRect(h.x, h.y, h.w, h.h);
  ctx.fillStyle = '#ff2d2d';
  ctx.fillRect(CAR_LIGHTS.tail.x, CAR_LIGHTS.tail.y, CAR_LIGHTS.tail.w, CAR_LIGHTS.tail.h);
  ctx.restore();
  // Slipstream: a small tag above the PLAYER car only (the HUD carries the
  // player's slipstream state; tagging every drafting AI car stacks the
  // labels into an unreadable jumble in a pack).
  if (car.draft && car.def.player) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SLIPSTREAM+', car.x, car.y - 30);
    ctx.restore();
  }
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
