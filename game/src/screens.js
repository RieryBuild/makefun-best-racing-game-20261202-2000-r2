// Screens: title, countdown, pause, results. Drawn in screen space.
import { VIEW, PALETTE, TRACK } from './config.js';

function fmtMs(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const mm = Math.floor(ms % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(mm).padStart(3, '0')}`;
}

export function drawTitle(ctx, state) {
  ctx.save();
  // Dim the world a touch so the title reads.
  ctx.fillStyle = 'rgba(8,30,44,0.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  // Eyebrow.
  ctx.fillStyle = '#ffd32a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('MAKE.FUN  •  BEST RACING GAME', VIEW.w / 2, 120);
  // Title (72 px, moved up so the volcano peak below it stays visible).
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('TROPICAL', VIEW.w / 2, 215);
  ctx.fillStyle = '#3fd2c0';
  ctx.fillText('ISLAND GP', VIEW.w / 2, 295);
  // Subtitle.
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('3 laps around the lagoon  •  8 cars  •  mind the tide — the beach', VIEW.w / 2, 345);
  ctx.fillText('shortcut is fast at low tide and flooded at high tide', VIEW.w / 2, 375);
  // Controls.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('ARROWS / WASD — drive      SPACE — handbrake      P — pause      R — restart', VIEW.w / 2, 440);
  // Best race (if any).
  if (state.bestRaceMs) {
    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`BEST RACE  ${fmtMs(state.bestRaceMs)}`, VIEW.w / 2, 526);
  }
  // Start prompt (blinking).
  const blink = Math.floor(Date.now() / 500) % 2 === 0;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER TO RACE', VIEW.w / 2, 600);
  }
  ctx.restore();
}

export function drawCountdown(ctx, n) {
  // n: 3, 2, 1, or 0 (GO).
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = n === 0 ? '#2ed573' : '#ffd32a';
  ctx.font = 'bold 120px system-ui, sans-serif';
  ctx.fillText(n === 0 ? 'GO!' : String(n), VIEW.w / 2, VIEW.h / 2 + 40);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,30,44,0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2 - 10);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('P — resume      R — restart', VIEW.w / 2, VIEW.h / 2 + 40);
  ctx.restore();
}

export function drawResults(ctx, state) {
  // Results panel: finish position, race time, best lap, top-5 times.
  const p = state.player;
  ctx.save();
  ctx.fillStyle = 'rgba(8,30,44,0.65)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x0 = VIEW.w / 2 - 300, y0 = 110, w = 600, h = 470;
  ctx.fillStyle = 'rgba(10,25,35,0.92)';
  roundRect(ctx, x0, y0, w, h, 14); ctx.fill();
  ctx.strokeStyle = '#3fd2c0'; ctx.lineWidth = 2;
  roundRect(ctx, x0, y0, w, h, 14); ctx.stroke();
  ctx.textAlign = 'center';
  const pos = state.positions.indexOf(p) + 1;
  ctx.fillStyle = '#ffd32a';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`FINISH — P${pos}`, VIEW.w / 2, y0 + 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(`RACE TIME  ${fmtMs(p.finishMs)}`, VIEW.w / 2, y0 + 108);
  ctx.fillText(`BEST LAP  ${fmtMs(p.bestLapMs)}`, VIEW.w / 2, y0 + 142);
  // Top-5: real finish times for finishers; unfinished cars show their
  // honest lap (never a fabricated time).
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = '#3fd2c0';
  ctx.fillText('TOP 5', VIEW.w / 2, y0 + 188);
  ctx.font = '17px system-ui, sans-serif';
  const rows = state.positions.slice(0, 5);
  rows.forEach((car, i) => {
    const y = y0 + 220 + i * 30;
    ctx.fillStyle = car.def.colour;
    ctx.fillRect(x0 + 90, y - 11, 14, 14);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${car.def.name}`, x0 + 116, y + 2);
    ctx.textAlign = 'right';
    const t = car.finished ? fmtMs(car.finishMs) : `LAP ${car.lap}/${TRACK.laps}`;
    ctx.fillText(t, x0 + w - 90, y + 2);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#b8c4cc';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('R — race again', VIEW.w / 2, y0 + h - 24);
  ctx.restore();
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
