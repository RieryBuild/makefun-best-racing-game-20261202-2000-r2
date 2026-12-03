// TROPICAL ISLAND GP — config: constants, palette, track, cars.
// Fresh design for r2 (not copied from r1). Track: a clean closed loop around
// a lagoon island, with a wooden pier bridge (east), a sharp north-east
// corner, a north-west headland detour, and a beach-shortcut chord (north)
// that is fast at low tide and flooded at high tide.
export const WORLD = { w: 2560, h: 1600 };
export const VIEW = { w: 1280, h: 720 };
export const TRACK = { width: 104, laps: 3, cars: 8 };
// Centreline control points (closed loop, clockwise from start/finish).
// Start/finish on the south beach straight, heading east.
export const LOOP = [
  [900, 1250], [1280, 1290], [1660, 1270], [1960, 1200],
  [2140, 1060], [2220, 900], [2240, 760],
  [2200, 620], [2080, 540], [1900, 480], [1680, 450], [1440, 440],
  [1200, 450], [1000, 380], [800, 360], [640, 420], [560, 560],
  [600, 720], [720, 820], [760, 1000], [820, 1160],
];
// Pier bridge (wooden planks over the lagoon inlet): the straight segment
// from LOOP[5] (2220,900) to LOOP[6] (2240,760). Surface 'wood' there.
export const PIER = { from: 5, to: 6 };
// Beach shortcut chord (north): connects LOOP[11] (1440,440) to LOOP[18]
// (720,820) across the sand. Dry at low tide (fast), flooded at high tide.
// Period 36 s: the tide cycles inside a ~44 s race (dry lap 1, flooded
// lap 2, dry again lap 3). The flood starts at t~9.6 s, while the lap-1
// leaders are still mid-chord — a gambler gets caught by the rising tide,
// so the hazard bites (water frames > 0) instead of being a gate the AI
// never touches.
export const SHORTCUT = { a: [1440, 440], b: [720, 820], width: 64, period: 36 };
// Island mask: ellipse-ish blob; lagoon is outside it. Sand is a band inside
// the island edge; grass is the interior.
export const ISLAND = { cx: 1280, cy: 800, rx: 980, ry: 620, wobble: 46, sandBand: 90 };
// Palm groves (deterministic, seeded): [cx, cy, radius, count]
export const GROVES = [
  [860, 700, 130, 14], [1500, 900, 120, 12], [1080, 560, 110, 10],
  [1780, 880, 100, 9], [700, 1050, 90, 8], [2000, 1150, 80, 7],
  [1250, 1000, 110, 10], [1700, 600, 90, 8],
];
export const PHYSICS = {
  dt: 1 / 60,
  accel: 340,
  brake: 620,
  reverse: 200,
  maxSpeed: 560,     // px/s (~202 km/h)
  maxReverse: 160,
  grip: 5.2,
  driftGrip: 2.1,
  drag: 0.35,
  offAsphalt: 0.45,  // grass off-track
  water: 0.30,       // lagoon water (slow, but recoverable — not a trap)
  wood: 0.82,        // pier planks
  sandShortcut: 0.70, // beach shortcut (dry sand, packed) — faster than the detour
  sandBeach: 0.55,   // ambient beach sand (loose) — slower than the packed shortcut sand
  draftDist: 130,
  draftBoost: 1.12,
  carRadius: 15,
  lapCheckpoints: 8,
};
// Car roster: 8 cars, distinct colour + number + roof/spoiler silhouette.
export const CARS = [
  { name: 'YOU', colour: '#ff4757', accent: '#ffffff', num: 1, wing: 'gt', skill: 1.00, player: true },
  { name: 'MARINA', colour: '#2ed573', accent: '#0a3d1e', num: 7, wing: 'lip', skill: 0.97 },
  { name: 'CORAL', colour: '#ffa502', accent: '#5a2d00', num: 23, wing: 'gt', skill: 0.95 },
  { name: 'REEF', colour: '#1e90ff', accent: '#eaf6ff', num: 44, wing: 'none', skill: 0.93 },
  { name: 'PALM', colour: '#eccc68', accent: '#3d2b00', num: 12, wing: 'lip', skill: 0.91 },
  { name: 'TIDE', colour: '#a55eea', accent: '#ffffff', num: 88, wing: 'gt', skill: 0.89 },
  { name: 'SAND', colour: '#ff6b81', accent: '#3d0a12', num: 31, wing: 'none', skill: 0.87 },
  { name: 'SURF', colour: '#7bed9f', accent: '#0a3d1e', num: 5, wing: 'lip', skill: 0.85 },
];
// Palette: bright midday tropical (NOT a sunset — avoids SUNSET conflation).
export const PALETTE = {
  lagoonDeep: '#0b6e8f', lagoon: '#12a5b4', lagoonShallow: '#3fd2c0',
  sand: '#f2d8a0', sandWet: '#d9b878', grass: '#4da34d', grassDark: '#3a7d3a',
  palmTrunk: '#7a5230', palmLeaf: '#2f9e44', palmLeafDark: '#1f7a2e',
  asphalt: '#3c3f4a', asphaltEdge: '#2c2f38', kerbRed: '#e8413d', kerbWhite: '#f5f6fa',
  wood: '#a9713f', woodDark: '#7d5027', coral: '#ff6b81', white: '#ffffff',
  sky: '#7fd4e8', sun: '#ffd32a',
};
// Tyre-stack obstacles (circles the physics pushes cars out of).
// They sit in the runoff, 62 px off the centreline (track half-width 52) —
// they punish going wide, they never block the racing line. Positions
// computed from centreline samples 120/210/330/480/580.
export const OBSTACLES = [
  { x: 1662, y: 1324, r: 12 }, { x: 2181, y: 1099, r: 12 },
  { x: 2057, y: 485, r: 12 }, { x: 1074, y: 362, r: 12 }, { x: 512, y: 499, r: 12 },
];
export const KMH_PER_PXS = 0.36; // 560 px/s ≈ 202 km/h
