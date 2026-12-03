// Main loop + state machine: title -> countdown -> racing -> paused/finished.
// Fixed timestep (1/60), deterministic seed. Exposes window.__game and
// window.__shotReady for the screenshot + playtest harnesses.
import { VIEW, TRACK, CARS, PHYSICS } from './config.js';
import { SAMPLES } from './track.js';
import { makeCar } from './physics.js';
import { aiProfile } from './ai.js';
import { render } from './render.js';
import { drawHUD } from './hud.js';
import { drawTitle, drawCountdown, drawPaused, drawResults } from './screens.js';
import { keys, bindInput, consume } from './input.js';
import { raceStep, sortPositions } from './race.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w; canvas.height = VIEW.h;

export const state = {
  mode: 'title', // title | countdown | racing | paused | finished
  cars: [], player: null, positions: [],
  raceTime: 0, countdownMs: 0, countdownN: 3,
  bestRaceMs: 0, autoDrive: false, shot: null,
  cam: { x: 1280, y: 800 }, zoom: 1, coverCam: null, frozen: false,
  timeMs: 0, frame: 0,
};

function setupRace() {
  // Grid: 8 cars, two abreast, just behind the start line (sample N-30).
  // Slowest first: the fastest car (the player, skill 1.00) starts P8 at
  // the back and has a field to fight through — it can draft the cars
  // ahead and earns the rubber-band boost, instead of starting on pole
  // with no one to draft and a -2% leader penalty.
  const gridSample = SAMPLES - 30;
  const order = CARS.map((def, i) => ({ def, i }))
    .sort((a, b) => (a.def.skill || 1) - (b.def.skill || 1));
  state.cars = [];
  order.forEach(({ def, i }, row) => {
    const pair = Math.floor(row / 2);
    const s = (gridSample - pair * 28 + SAMPLES) % SAMPLES;
    const car = makeCar(def, i, s);
    car.profile = aiProfile(i);
    state.cars.push(car);
  });
  state.player = state.cars.find((c) => c.def.player);
  sortPositions(state);
  state.raceTime = 0;
  state.countdownMs = 0;
  state.countdownN = 3;
  state.frozen = false;
  state.coverCam = null;
  state.zoom = 1;
}

function step(dt) {
  state.timeMs += dt * 1000;
  state.frame++;
  if (state.frozen) return;
  if (state.mode === 'racing') raceStep(state, dt);
}

function draw() {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  render(ctx, state, state.cam, state.timeMs);
  if (state.mode === 'racing' || state.mode === 'paused') drawHUD(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'countdown') drawCountdown(ctx, state.countdownN);
  if (state.mode === 'paused') drawPaused(ctx);
  if (state.mode === 'finished') drawResults(ctx, state);
}

// Fixed-timestep loop.
let last = 0, acc = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  if (!last) last = ts;
  let dt = (ts - last) / 1000;
  last = ts;
  if (dt > 0.25) dt = 0.25;
  acc += dt;
  if (consume('pause') && (state.mode === 'racing' || state.mode === 'paused')) {
    state.mode = state.mode === 'racing' ? 'paused' : 'racing';
  }
  if (consume('restart') && state.mode !== 'title') {
    setupRace();
    state.mode = 'countdown'; state.countdownMs = 0; state.countdownN = 3;
  }
  if (consume('start') && state.mode === 'title') {
    setupRace();
    state.mode = 'countdown'; state.countdownMs = 0; state.countdownN = 3;
  }
  if (state.mode === 'countdown') {
    state.countdownMs += dt * 1000;
    const n = 3 - Math.floor(state.countdownMs / 800);
    state.countdownN = Math.max(0, n);
    if (state.countdownMs >= 2400) state.mode = 'racing';
  }
  while (acc >= PHYSICS.dt) {
    step(PHYSICS.dt);
    acc -= PHYSICS.dt;
  }
  draw();
  if (!window.__shotReady) window.__shotReady = true;
}

// Boot.
bindInput();
setupRace();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  state.shot = shot;
  state.autoDrive = true;
  const info = stageShot(shot, state, setupRace);
  window.__shotInfo = info;
} else {
  state.mode = 'title';
}
window.__game = state;
window.__shotReady = false;
requestAnimationFrame(frame);
