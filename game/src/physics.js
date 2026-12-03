// Car physics: fixed-timestep, deterministic. A car has a heading (where it
// points) and a velocity angle (where it moves); the velocity angle chases
// the heading at the grip rate, so handbraking produces a real slide.
import { PHYSICS, TRACK, CARS, SHORTCUT } from './config.js';
import { centre, groundAt, nearestSample, onShortcut, shortcutFlooded, SHORTCUT_ENTRY, SHORTCUT_EXIT } from './track.js';

export function makeCar(def, index, gridSample) {
  const c = centre[gridSample];
  const lat = (index % 2 === 0 ? -1 : 1) * 22; // stagger the grid, two abreast
  const nx = Math.cos(c.angle + Math.PI / 2), ny = Math.sin(c.angle + Math.PI / 2);
  return {
    def, index,
    x: c.x + nx * lat, y: c.y + ny * lat,
    heading: c.angle, velAngle: c.angle, speed: 0,
    lap: 1, lapStartMs: 0, bestLapMs: 0, lastLapMs: 0,
    finishMs: 0, finished: false, raceMs: 0,
    sample: gridSample, prog: gridSample / centre.length,
    along: gridSample / centre.length - 1, totalProgress: 0,
    offTrack: 0, draftFrames: 0, driftFrames: 0, shortcutFrames: 0,
    waterFrames: 0, woodFrames: 0, skid: [], // skid-mark trail (rendered)
    steering: 0, throttle: 0, brake: 0, handbrake: false,
    draft: false, onShort: false,
  };
}

// Ground speed factor (multiplies max speed and accel).
// 'sand' here is AMBIENT beach sand (loose, 0.55) — the packed shortcut
// sand (0.70) is handled by the special case in stepCar, so cutting
// across the beach is genuinely slower than taking the shortcut.
export function groundFactor(ground) {
  switch (ground) {
    case 'asphalt': return 1.0;
    case 'wood': return PHYSICS.wood;
    case 'sand': return PHYSICS.sandBeach;
    case 'grass': return PHYSICS.offAsphalt;
    case 'water': return PHYSICS.water;
    default: return 1.0;
  }
}

// One physics step. `input` = { steer (-1..1), throttle (0..1), brake (0..1), handbrake (bool) }.
// `others` = other cars (for slipstream + collisions). `t` = race time (s).
export function stepCar(car, input, dt, t, others, obstacles) {
  if (car.finished) return;
  const ground = groundAt(car.x, car.y, t);
  const gf = ground === 'sand' && onShortcut(car.x, car.y)
    ? (shortcutFlooded(t) ? PHYSICS.water : PHYSICS.sandShortcut)
    : groundFactor(ground);
  car.onShort = onShortcut(car.x, car.y);
  if (car.onShort) car.shortcutFrames++;
  if (ground === 'water') car.waterFrames++;
  if (ground === 'wood') car.woodFrames++;
  // Off-track = not on a racing surface. Racing surfaces: asphalt, pier
  // wood, and the beach shortcut's dry sand. Beach sand, grass and lagoon
  // water are off-track.
  const racingSurface = ground === 'asphalt' || ground === 'wood' || (ground === 'sand' && car.onShort);
  if (!racingSurface) car.offTrack++;

  // Slipstream: a car directly ahead, within draftDist, roughly in front.
  let draft = false;
  for (const o of others) {
    if (o === car || o.finished) continue;
    const dx = o.x - car.x, dy = o.y - car.y;
    const d = Math.hypot(dx, dy);
    if (d < PHYSICS.draftDist && d > 4) {
      const ang = Math.atan2(dy, dx);
      let diff = ang - car.heading;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      if (Math.abs(diff) < 0.5) { draft = true; break; }
    }
  }
  car.draft = draft;
  if (draft) car.draftFrames++;

  const maxSpd = PHYSICS.maxSpeed * gf * (draft ? PHYSICS.draftBoost : 1);
  const accel = PHYSICS.accel * gf * (car.def.skill || 1);
  // Steering: authority grows with speed, capped so slow cars still turn.
  const spdN = Math.min(1, Math.abs(car.speed) / PHYSICS.maxSpeed);
  const steerRate = (input.handbrake ? PHYSICS.driftGrip : PHYSICS.grip) * (0.35 + 0.65 * spdN);
  car.heading += input.steer * steerRate * dt * Math.sign(car.speed || 1);
  // Velocity angle chases the heading (grip); handbrake slows the chase = slide.
  const chase = (input.handbrake ? PHYSICS.driftGrip : PHYSICS.grip * 1.6) * dt;
  let diff = car.heading - car.velAngle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  car.velAngle += Math.max(-chase, Math.min(chase, diff));
  if (input.handbrake && Math.abs(car.speed) > 120) car.driftFrames++;

  // Longitudinal.
  if (input.throttle > 0) car.speed += accel * input.throttle * dt;
  if (input.brake > 0) car.speed -= PHYSICS.brake * input.brake * dt;
  if (input.throttle <= 0 && input.brake <= 0) car.speed -= Math.sign(car.speed) * 60 * dt;
  // Reverse (only when nearly stopped and brake held).
  if (input.brake > 0 && car.speed < 5 && car.speed > -PHYSICS.maxReverse) car.speed -= PHYSICS.reverse * dt;
  // Drag + cap.
  car.speed *= (1 - PHYSICS.drag * dt);
  if (car.speed > maxSpd) car.speed = Math.max(maxSpd, car.speed - PHYSICS.brake * dt);
  if (car.speed < -PHYSICS.maxReverse) car.speed = -PHYSICS.maxReverse;
  if (Math.abs(car.speed) < 2 && input.throttle <= 0) car.speed = 0;

  // Integrate.
  car.x += Math.cos(car.velAngle) * car.speed * dt;
  car.y += Math.sin(car.velAngle) * car.speed * dt;
  car.raceMs += dt * 1000;

  // Collisions with obstacles (circles): push out + lose speed.
  for (const ob of obstacles) {
    const dx = car.x - ob.x, dy = car.y - ob.y;
    const d = Math.hypot(dx, dy);
    const min = ob.r + PHYSICS.carRadius;
    if (d < min && d > 0.01) {
      const push = (min - d);
      car.x += (dx / d) * push; car.y += (dy / d) * push;
      car.speed *= 0.55;
    }
  }
  // Car-car: soft push-apart (no damage, keeps the pack racing).
  // Finished cars are parked and do not block the cars still racing.
  for (const o of others) {
    if (o === car || o.finished) continue;
    const dx = car.x - o.x, dy = car.y - o.y;
    const d = Math.hypot(dx, dy);
    const min = PHYSICS.carRadius * 2;
    if (d < min && d > 0.01) {
      const push = (min - d) / 2;
      car.x += (dx / d) * push; car.y += (dy / d) * push;
      if (car.speed > o.speed) car.speed *= 0.97;
    }
  }

  // Skid trail (a few points while drifting or hard cornering).
  if ((input.handbrake && Math.abs(car.speed) > 150) || Math.abs(diff) > 0.35) {
    car.skid.push({ x: car.x, y: car.y, a: car.heading, life: 1 });
    if (car.skid.length > 40) car.skid.shift();
  }
  for (const s of car.skid) s.life -= dt * 0.25;
  car.skid = car.skid.filter((s) => s.life > 0);

  // Lap / progress tracking via unwrapped distance (in laps). `prog` is the
  // lap-relative position (0..1); on the shortcut it is the chord parameter
  // mapped to [entry, exit] so the shortcut credits its progress. `along`
  // accumulates signed lap-fractions (wrap-aware), so reversing across the
  // line does not count a lap and the shortcut's progress is credited.
  const prevProg = car.prog;
  const ns = nearestSample(car.x, car.y);
  let prog;
  if (car.onShort) {
    // Project onto the shortcut chord (0 at entry, 1 at exit).
    const ax = SHORTCUT.a[0], ay = SHORTCUT.a[1], bx = SHORTCUT.b[0], by = SHORTCUT.b[1];
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    let tt = ((car.x - ax) * dx + (car.y - ay) * dy) / len2;
    tt = Math.max(0, Math.min(1, tt));
    prog = (SHORTCUT_ENTRY + tt * (SHORTCUT_EXIT - SHORTCUT_ENTRY)) / centre.length;
  } else {
    prog = ns.index / centre.length;
  }
  car.prog = prog;
  let dProg = prog - prevProg;
  if (dProg < -0.5) dProg += 1; // crossed the line forward
  if (dProg > 0.5) dProg -= 1;  // crossed the line backward (reversing)
  // A huge jump means the nearest-sample search flipped; ignore it.
  if (Math.abs(dProg) < 0.2) car.along += dProg;
  car.sample = ns.index;
  car.totalProgress = car.along;
  if (car.along >= car.lap) {
    const lapMs = car.raceMs - car.lapStartMs;
    car.lastLapMs = lapMs;
    if (!car.bestLapMs || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
    car.lap++;
    car.lapStartMs = car.raceMs;
    if (car.lap > TRACK.laps) {
      car.finished = true;
      car.finishMs = car.raceMs;
      car.lap = TRACK.laps;
    }
  }
}
