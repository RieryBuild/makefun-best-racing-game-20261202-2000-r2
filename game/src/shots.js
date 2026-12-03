// Staged screenshot scenes (?shot=cover|race|shortcut|finish). Each runs the
// REAL physics synchronously to a chosen moment, then freezes the race so
// the screenshot captures that exact moment. No mock-ups, no staged poses
// outside the sim — every car is where the physics put it.
import { PHYSICS, ISLAND } from './config.js';
import { groundAt } from './track.js';
import { raceStep } from './race.js';

export function isShotMode() {
  return new URLSearchParams(location.search).has('shot');
}

// Run the race forward synchronously until `stop(state)` is true or the
// step budget is spent. Returns the number of steps run.
function simulate(state, maxSteps, stop) {
  let n = 0;
  for (; n < maxSteps; n++) {
    raceStep(state, PHYSICS.dt);
    if (state.mode === 'finished') break;
    if (stop && stop(state)) break;
  }
  return n;
}

export function stageShot(shot, state, setupRace) {
  setupRace();
  state.autoDrive = true;
  state.frozen = false;
  if (shot === 'cover') {
    // Title screen over the whole island (zoomed out, lagoon loop obvious).
    // The camera sits south of the island centre so the volcano peak lands
    // in the upper third, clear of the centred title text.
    state.mode = 'title';
    state.coverCam = { x: ISLAND.cx, y: ISLAND.cy + 150 };
    state.zoom = 0.45;
    return { scene: 'cover', steps: 0 };
  }
  if (shot === 'race') {
    // A slipstream moment on the pier bridge: simulate until the player is
    // on the wooden pier (ground 'wood') with a pack around it.
    state.mode = 'racing';
    const steps = simulate(state, 60 * 90, (s) => {
      if (s.raceTime < 6) return false;
      const g = groundAt(s.player.x, s.player.y, s.raceTime);
      if (g !== 'wood') return false;
      // A pack: at least one other car within 160 px.
      return s.cars.some((c) => c !== s.player && Math.hypot(c.x - s.player.x, c.y - s.player.y) < 160);
    });
    state.frozen = true;
    return { scene: 'race', steps, raceTime: state.raceTime };
  }
  if (shot === 'shortcut') {
    // The beach shortcut at low tide: force the player to take it, then
    // freeze mid-shortcut (dry sand + waterline visible). forceShortcut
    // bypasses the mid-field rule so the staged player takes it on lap 1.
    state.player.profile.shortcutBias = 0.95;
    state.player.profile.forceShortcut = true;
    state.mode = 'racing';
    const steps = simulate(state, 60 * 90, (s) => s.player.onShort && s.raceTime > 5);
    state.frozen = true;
    return { scene: 'shortcut', steps, raceTime: state.raceTime, onShort: state.player.onShort };
  }
  if (shot === 'finish') {
    // The full race to the player's finish, then the results screen.
    // Zoom out to the whole island afterwards, so the results panel sits
    // over the finish line with the volcano-island silhouette behind it
    // (not a dark close-up of the south straight).
    state.mode = 'racing';
    const steps = simulate(state, 60 * 180, null);
    state.coverCam = { x: ISLAND.cx, y: ISLAND.cy };
    state.zoom = 0.5;
    state.frozen = true;
    return { scene: 'finish', steps, raceTime: state.raceTime, mode: state.mode };
  }
  // Unknown shot: fall back to the title.
  state.mode = 'title';
  return { scene: 'cover', steps: 0 };
}
