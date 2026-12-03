// AI drivers: follow the racing line, brake for corners, take the beach
// shortcut when it pays, avoid traffic, mild rubber-banding to keep the
// field close. Deterministic (no Math.random; per-car offsets from the seed).
import { PHYSICS, TRACK, SHORTCUT } from './config.js';
import { centre, nearestSample, onShortcut, shortcutFlooded, tideAt, SHORTCUT_ENTRY, SHORTCUT_EXIT } from './track.js';
import { mulberry32 } from './random.js';

// Per-car lateral offset (racing line) and skill jitter, seeded by car index.
export function aiProfile(index) {
  const rng = mulberry32(0xA17 + index * 7919);
  return {
    lateral: (rng() * 2 - 1) * 18,   // -18..18 px off the centreline (keeps cars on the asphalt)
    brakeEarly: 0.9 + rng() * 0.25,  // how early it brakes for corners
    shortcutBias: rng(),             // 0..1 — higher = more likely to take the shortcut
  };
}

// Target speed from the curvature ahead: sample the centreline angle change
// over the next ~1.2 s of travel; sharper = slower.
function targetSpeed(car, prof) {
  const look = Math.floor(18 + Math.abs(car.speed) * 0.06); // samples ahead
  const i0 = car.sample;
  const a0 = centre[i0].angle;
  const a1 = centre[(i0 + look) % centre.length].angle;
  let turn = a1 - a0;
  while (turn > Math.PI) turn -= 2 * Math.PI;
  while (turn < -Math.PI) turn += 2 * Math.PI;
  const sharp = Math.abs(turn);
  // Base: full speed on straights, ~55% in the sharpest corners.
  const t = Math.max(0.55, 1 - sharp * 0.9);
  return PHYSICS.maxSpeed * t * (car.def.skill || 1) * prof.brakeEarly;
}

// Steer toward a point (tx, ty) from the car's position/heading.
function steerTo(car, tx, ty) {
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.heading;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return Math.max(-1, Math.min(1, diff * 2.2));
}

// Decide the AI input for one frame. `pos` = current race position (1..8),
// `t` = race time (s), `others` = other cars.
export function aiInput(car, prof, pos, t, others) {
  const N = centre.length;
  // --- Shortcut decision ---
  // Take the beach shortcut when: it is dry NOW and will stay dry for the
  // whole crossing (tide 6 s out, below the 0.55 flood line — the crossing
  // takes ~2–4 s, so a 6 s buffer is a safe margin), the car is mid-field
  // or worse (pos >= 3), it is approaching the entry, and its bias says yes.
  // GAMBLERS: a car with a very high shortcut bias (> 0.75) uses almost no
  // lookahead (1 s) and a higher threshold (0.62) — it risks being caught
  // mid-chord by the rising tide. That is the flood biting: without a
  // gambler the tide is only a gate (the AI never touches water); with
  // one, the hazard is real and the water frames prove it.
  const entrySample = SHORTCUT_ENTRY;
  const distToEntry = (entrySample - car.sample + N) % N;
  const gamble = prof.shortcutBias > 0.75;
  const tideOk = gamble ? tideAt(t + 1) < 0.62 : tideAt(t + 6) < 0.55;
  const wantShortcut = !shortcutFlooded(t) && tideOk
    && (pos >= 3 || prof.forceShortcut)
    && prof.shortcutBias > 0.35 && distToEntry < 220 && distToEntry > 0 && !car.onShort;
  let tx, ty;
  if (wantShortcut || car.onShort) {
    // Aim at a point along the chord (or the exit when already on it).
    const f = car.onShort ? 0.9 : 0.15;
    tx = SHORTCUT.a[0] + (SHORTCUT.b[0] - SHORTCUT.a[0]) * f;
    ty = SHORTCUT.a[1] + (SHORTCUT.b[1] - SHORTCUT.a[1]) * f;
    // If on the shortcut and near the exit, aim past it to rejoin the loop.
    if (car.onShort) {
      const ex = centre[SHORTCUT_EXIT];
      tx = ex.x; ty = ex.y;
    }
  } else {
    // Racing line: a lookahead point on the centreline + lateral offset.
    // Short lookahead (6 + 5% of speed) so the car follows the track's
    // curvature instead of cutting corners and going off-track.
    const look = Math.floor(6 + Math.abs(car.speed) * 0.05);
    const idx = (car.sample + look) % N;
    const c = centre[idx];
    const nx = Math.cos(c.angle + Math.PI / 2), ny = Math.sin(c.angle + Math.PI / 2);
    // Overtaking: a slower car directly ahead — steer around it. Pick the
    // side opposite the car ahead's lateral position (so we go around, not
    // into it); the offset decays as we draw alongside.
    let lat = prof.lateral;
    for (const o of others) {
      if (o === car || o.finished) continue;
      const dx = o.x - car.x, dy = o.y - car.y;
      const d = Math.hypot(dx, dy);
      if (d < 95 && d > 4 && o.speed < car.speed + 20) {
        const ang = Math.atan2(dy, dx);
        let diff = ang - car.heading;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        if (Math.abs(diff) < 0.5) {
          // Car ahead: pass on the side opposite its lateral offset.
          // Keep the pass inside the track (half-width 52, car half-width
          // 11): an 18 px offset stays well on the asphalt.
          const side = (o.x * nx + o.y * ny) > (car.x * nx + car.y * ny) ? -1 : 1;
          lat = side * 18;
          break;
        }
      }
    }
    tx = c.x + nx * lat;
    ty = c.y + ny * lat;
  }
  const steer = steerTo(car, tx, ty);

  // --- Speed control ---
  let tgt = targetSpeed(car, prof);
  // Rubber-band: +3% per position behind the leader, -2% for the leader.
  tgt *= 1 + 0.03 * (pos - 1) - (pos === 1 ? 0.02 : 0);
  // On the shortcut (dry sand) the target is lower (sand grip).
  if (car.onShort) tgt *= 0.75;
  // Turning onto the shortcut is a sharp cut off the track — slow down to
  // make the turn instead of overshooting the entry.
  if (wantShortcut) tgt *= 0.55;
  // Traffic: a car directly ahead and close — lift off / brake a touch.
  // Finished cars are parked and do not slow the cars still racing.
  for (const o of others) {
    if (o === car || o.finished) continue;
    const dx = o.x - car.x, dy = o.y - car.y;
    const d = Math.hypot(dx, dy);
    if (d < 70 && d > 4) {
      const ang = Math.atan2(dy, dx);
      let diff = ang - car.heading;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      if (Math.abs(diff) < 0.45 && o.speed < car.speed) { tgt = Math.min(tgt, o.speed * 0.92); break; }
    }
  }
  const throttle = car.speed < tgt ? 1 : 0;
  const brake = car.speed > tgt * 1.08 ? 1 : 0;
  // Handbrake for the sharpest corners when fast (a real drift, not a slide).
  const look2 = Math.floor(14 + Math.abs(car.speed) * 0.05);
  const a0 = centre[car.sample].angle;
  const a1 = centre[(car.sample + look2) % N].angle;
  let turn = a1 - a0;
  while (turn > Math.PI) turn -= 2 * Math.PI;
  while (turn < -Math.PI) turn += 2 * Math.PI;
  const handbrake = Math.abs(turn) > 0.55 && Math.abs(car.speed) > 300 && !car.onShort;
  return { steer, throttle, brake, handbrake };
}
