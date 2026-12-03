// Track: centreline spline, surfaces, island mask, tide, shortcut, checkpoints.
import { LOOP, PIER, SHORTCUT, ISLAND, TRACK, PHYSICS } from './config.js';

const N = 720; // centreline samples (evenly spaced by arc length)

// Catmull-Rom spline through closed control points, sampled uniformly.
function splinePoints(pts, samples) {
  const n = pts.length;
  const raw = [];
  const per = Math.max(8, Math.floor(samples / n));
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      raw.push([x, y]);
    }
  }
  // Resample evenly by arc length.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1], b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length];
  const out = [];
  let seg = 0;
  for (let k = 0; k < samples; k++) {
    const d = (k / samples) * total;
    while (seg < raw.length - 1 && cum[seg + 1] < d) seg++;
    const a = raw[seg], b = raw[(seg + 1) % raw.length];
    const f = (d - cum[seg]) / Math.max(1e-9, cum[seg + 1] - cum[seg]);
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return { points: out, length: total };
}

const { points, length } = splinePoints(LOOP, N);
export const TRACK_LENGTH = length;
export const SAMPLES = N;

// Tangent angle per sample.
export const centre = points.map(([x, y], i) => {
  const nx = points[(i + 1) % N], px = points[(i - 1 + N) % N];
  return { x, y, angle: Math.atan2(nx[1] - px[1], nx[0] - px[0]) };
});

// Surface per sample: 'wood' on the pier-bridge segment (LOOP[PIER.from..to]),
// 'asphalt' everywhere else. A sample is wood when its nearest control
// segment is the pier segment.
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx, cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}
const pierA = LOOP[PIER.from], pierB = LOOP[PIER.to];
export const surface = centre.map((c) => {
  const dPier = segDist(c.x, c.y, pierA[0], pierA[1], pierB[0], pierB[1]);
  // Wood when the sample sits on the pier straight (close to it and between
  // the two control points' span). The pier is a straight run, so distance
  // to the segment is the discriminator.
  return dPier < TRACK.width * 0.5 ? 'wood' : 'asphalt';
});

// ---- Island mask ----
function islandRadiusAt(angle) {
  // Ellipse radii with a smooth 3-lobe wobble so the coast is not a perfect oval.
  const wob = 1 + (ISLAND.wobble / ISLAND.rx) * Math.sin(3 * angle + 1.7);
  return { rx: ISLAND.rx * wob, ry: ISLAND.ry * wob };
}
export function islandAt(x, y) {
  // Returns 'water' | 'sand' | 'grass'.
  const dx = x - ISLAND.cx, dy = y - ISLAND.cy;
  const angle = Math.atan2(dy, dx);
  const { rx, ry } = islandRadiusAt(angle);
  const q = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
  if (q >= 1) return 'water';
  // Distance to the edge (approx): 1 - sqrt(q), scaled by the local radius.
  const edge = (1 - Math.sqrt(q)) * Math.min(rx, ry);
  return edge < ISLAND.sandBand ? 'sand' : 'grass';
}

// ---- Tide ----
// tideAt(t): 0 = low (shortcut dry), 1 = high (shortcut flooded). Sinusoidal,
// period SHORTCUT.period, starts at low tide at t = 0.
export function tideAt(t) {
  return 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / SHORTCUT.period - Math.PI / 2);
}
export function shortcutFlooded(t) {
  return tideAt(t) > 0.55;
}
// Shortcut chord: distance from a point to the chord segment.
export function shortcutDist(x, y) {
  return segDist(x, y, SHORTCUT.a[0], SHORTCUT.a[1], SHORTCUT.b[0], SHORTCUT.b[1]);
}
export function onShortcut(x, y) {
  // Only when OFF the track: the chord meets the asphalt at the entry/exit,
  // so a car on the track near the exit must NOT count as "on the shortcut"
  // (the old version flagged back-of-grid cars and steered them into the
  // flooded chord, and groundAt slowed them to water speed on the asphalt).
  const ns = nearestSample(x, y);
  if (ns.dist <= TRACK.width / 2) return false;
  return shortcutDist(x, y) <= SHORTCUT.width / 2;
}
// ---- Nearest centreline sample ----
export function nearestSample(x, y) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < N; i++) {
    const dx = centre[i].x - x, dy = centre[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bd) };
}
// Surface under a point at race time t ('asphalt' | 'wood' | 'sand' | 'grass' | 'water').
// The track wins over the shortcut: a car on the asphalt near the chord's
// entry/exit is on asphalt, not in the (possibly flooded) shortcut.
export function groundAt(x, y, t) {
  const ns = nearestSample(x, y);
  if (ns.dist <= TRACK.width / 2) return surface[ns.index];
  if (onShortcut(x, y)) return shortcutFlooded(t) ? 'water' : 'sand';
  return islandAt(x, y);
}
// ---- Checkpoints & lap progress ----
// 8 checkpoints, evenly spaced; checkpoint 0 is the start/finish line.
export const CHECKPOINTS = Array.from({ length: PHYSICS.lapCheckpoints }, (_, k) => Math.floor((k * N) / PHYSICS.lapCheckpoints));
export function checkpointIndex(sampleIndex) {
  // Which checkpoint segment a sample index falls in (0..7).
  return Math.floor((sampleIndex / N) * PHYSICS.lapCheckpoints) % PHYSICS.lapCheckpoints;
}
// Progress of a car (0..1 of the current lap) from its nearest sample.
export function lapProgress(sampleIndex) {
  return sampleIndex / N;
}
// Shortcut entry/exit as centreline sample indices (for lap-progress mapping).
export const SHORTCUT_ENTRY = nearestSample(SHORTCUT.a[0], SHORTCUT.a[1]).index;
export const SHORTCUT_EXIT = nearestSample(SHORTCUT.b[0], SHORTCUT.b[1]).index;
// Validate: minimum distance between centreline samples that are far apart
// ALONG the track (> 40 samples either way). A healthy loop keeps distant
// parts of the track apart (no self-intersection); nearby samples are
// adjacent by construction and are excluded.
export function validateLoop() {
  let min = Infinity, pair = null;
  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      const along = Math.min(j - i, N - (j - i));
      if (along <= 40) continue;
      const d = Math.hypot(centre[i].x - centre[j].x, centre[i].y - centre[j].y);
      if (d < min) { min = d; pair = [i, j]; }
    }
  }
  return { minDist: min, pair };
}
