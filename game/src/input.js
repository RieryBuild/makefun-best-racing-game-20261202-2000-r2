// Keyboard input: arrows/WASD to drive, Space handbrake, P pause, R restart,
// Enter to start. Exposes a plain object the game loop reads each frame.
export const keys = {
  up: false, down: false, left: false, right: false,
  handbrake: false, pause: false, restart: false, start: false,
};
let pausePressed = false, restartPressed = false, startPressed = false;

export function bindInput() {
  window.addEventListener('keydown', (e) => {
    switch (e.key) {
      case 'ArrowUp': case 'w': case 'W': keys.up = true; break;
      case 'ArrowDown': case 's': case 'S': keys.down = true; break;
      case 'ArrowLeft': case 'a': case 'A': keys.left = true; break;
      case 'ArrowRight': case 'd': case 'D': keys.right = true; break;
      case ' ': keys.handbrake = true; e.preventDefault(); break;
      case 'p': case 'P': if (!pausePressed) { keys.pause = true; pausePressed = true; } break;
      case 'r': case 'R': if (!restartPressed) { keys.restart = true; restartPressed = true; } break;
      case 'Enter': if (!startPressed) { keys.start = true; startPressed = true; } break;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    switch (e.key) {
      case 'ArrowUp': case 'w': case 'W': keys.up = false; break;
      case 'ArrowDown': case 's': case 'S': keys.down = false; break;
      case 'ArrowLeft': case 'a': case 'A': keys.left = false; break;
      case 'ArrowRight': case 'd': case 'D': keys.right = false; break;
      case ' ': keys.handbrake = false; break;
      case 'p': case 'P': pausePressed = false; break;
      case 'r': case 'R': restartPressed = false; break;
      case 'Enter': startPressed = false; break;
    }
  });
}
// Player input for one frame, from the keyboard state.
export function playerInput() {
  const steer = (keys.left ? -1 : 0) + (keys.right ? 1 : 0);
  return {
    steer,
    throttle: keys.up ? 1 : 0,
    brake: keys.down ? 1 : 0,
    handbrake: keys.handbrake,
  };
}
// Consume an edge-triggered key (pause / restart / start) — returns true once.
export function consume(which) {
  if (keys[which]) { keys[which] = false; return true; }
  return false;
}
