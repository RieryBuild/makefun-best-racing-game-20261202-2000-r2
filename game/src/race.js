// Race update: one fixed-timestep update of all cars (inputs, physics,
// positions, finish). Shared by main.js (live loop) and shots.js (staged
// synchronous simulation), so the staged screenshots run the real physics.
import { OBSTACLES } from './config.js';
import { stepCar } from './physics.js';
import { aiInput } from './ai.js';
import { playerInput } from './input.js';

export function sortPositions(state) {
  state.positions = [...state.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishMs - b.finishMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
}

export function raceStep(state, dt) {
  if (state.mode !== 'racing') return;
  state.raceTime += dt;
  sortPositions(state);
  for (const car of state.cars) {
    const pos = state.positions.indexOf(car) + 1;
    const input = car.def.player && !state.autoDrive
      ? playerInput()
      : aiInput(car, car.profile, pos, state.raceTime, state.cars);
    car.steering = input.steer; car.throttle = input.throttle;
    car.brake = input.brake; car.handbrake = input.handbrake;
    stepCar(car, input, dt, state.raceTime, state.cars, OBSTACLES);
  }
  sortPositions(state);
  if (state.player.finished) {
    // The player's race is over. Unfinished cars are NOT given fabricated
    // finish times — that would show fake times as real on the results
    // screen. They stay unfinished (finishMs null) and the results screen
    // shows their honest gap ("+Xs" behind the leader) instead.
    // In letAllFinish mode (the logic test's completability check) the
    // race keeps running until every car genuinely finishes.
    if (!state.letAllFinish || state.cars.every((c) => c.finished)) {
      if (!state.bestRaceMs || state.player.finishMs < state.bestRaceMs) {
        state.bestRaceMs = state.player.finishMs;
      }
      state.mode = 'finished';
    }
  }
}
