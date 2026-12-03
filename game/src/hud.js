// HUD: speed, lap, position, best lap, race time, minimap, position tower,
// tide gauge. Drawn in screen space after the world render.
import { VIEW, PALETTE, CARS, TRACK, SHORTCUT } from './config.js';
import { centre, tideAt, shortcutFlooded, TRACK_LENGTH } from './track.js';
import { KMH_PER_PXS } from './config.js';

function fmtMs(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const mm = Math.floor(ms % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(mm).padStart(3, '0')}`;
}

export function drawHUD(ctx, state) {
  const p = state.player;
  const pos = state.positions.indexOf(p) + 1;
  ctx.save();
  // --- Top-left: position + lap ---
  ctx.fillStyle = 'rgba(10,20,30,0.55)';
  roundRect(ctx, 16, 14, 190, 86, 10); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(`P${pos}`, 28, 52);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#ffd32a';
  ctx.fillText(`LAP ${Math.min(p.lap, TRACK.laps)}/${TRACK.laps}`, 92, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`TIME ${fmtMs(p.raceMs)}`, 28, 76);
  ctx.fillText(`BEST ${fmtMs(p.bestLapMs)}`, 28, 92);
  // --- Top-right: speed ---
  const kmh = Math.round(Math.abs(p.speed) * KMH_PER_PXS);
  ctx.fillStyle = 'rgba(10,20,30,0.55)';
  roundRect(ctx, VIEW.w - 206, 14, 190, 86, 10); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), VIEW.w - 66, 58);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#ffd32a';
  ctx.fillText('km/h', VIEW.w - 28, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(p.draft ? 'SLIPSTREAM +12%' : (p.onShort ? 'BEACH SHORTCUT' : ''), VIEW.w - 28, 80);
  // --- Bottom-left: tide gauge ---
  const tide = tideAt(state.raceTime);
  const flooded = shortcutFlooded(state.raceTime);
  ctx.fillStyle = 'rgba(10,20,30,0.55)';
  roundRect(ctx, 16, VIEW.h - 66, 230, 50, 10); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(flooded ? 'TIDE: HIGH — SHORTCUT FLOODED' : 'TIDE: LOW — SHORTCUT OPEN', 28, VIEW.h - 44);
  // Tide bar.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(28, VIEW.h - 34, 206, 8);
  ctx.fillStyle = flooded ? '#12a5b4' : '#3fd2c0';
  ctx.fillRect(28, VIEW.h - 34, 206 * tide, 8);
  // --- Bottom-right: minimap ---
  drawMinimap(ctx, state);
  // --- Right edge: position tower ---
  drawTower(ctx, state);
  ctx.restore();
}
function drawMinimap(ctx, state) {
  const mw = 210, mh = 132;
  const x0 = VIEW.w - mw - 16, y0 = VIEW.h - mh - 16;
  ctx.fillStyle = 'rgba(10,20,30,0.6)';
  roundRect(ctx, x0, y0, mw, mh, 10); ctx.fill();
  const sx = mw / 2560, sy = mh / 1600;
  // Track outline.
  ctx.strokeStyle = '#f5f6fa';
  ctx.lineWidth = 2;
  ctx.beginPath();
  centre.forEach((c, i) => {
    const x = x0 + c.x * sx, y = y0 + c.y * sy;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath(); ctx.stroke();
  // Shortcut chord (dashed).
  ctx.strokeStyle = '#f2d8a0';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x0 + SHORTCUT.a[0] * sx, y0 + SHORTCUT.a[1] * sy);
  ctx.lineTo(x0 + SHORTCUT.b[0] * sx, y0 + SHORTCUT.b[1] * sy);
  ctx.stroke();
  ctx.setLineDash([]);
  // Cars.
  for (const car of state.cars) {
    ctx.fillStyle = car.def.colour;
    ctx.beginPath();
    ctx.arc(x0 + car.x * sx, y0 + car.y * sy, car === state.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car === state.player) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x0 + car.x * sx, y0 + car.y * sy, 7, 0, Math.PI * 2); ctx.stroke();
    }
  }
}
function drawTower(ctx, state) {
  // Position tower: 8 rows, race order, gap to the car ahead.
  const x0 = VIEW.w - 226, y0 = 118;
  ctx.fillStyle = 'rgba(10,20,30,0.55)';
  roundRect(ctx, x0, y0, 210, 8 * 22 + 14, 10); ctx.fill();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  state.positions.forEach((car, i) => {
    const y = y0 + 14 + i * 22;
    ctx.fillStyle = car.def.colour;
    ctx.fillRect(x0 + 10, y - 7, 12, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${i + 1}`, x0 + 28, y + 3);
    ctx.fillText(car.def.name, x0 + 52, y + 3);
    if (i > 0) {
      // Gap to the leader in metres (1 px = 0.5 m; a lap is ~3.2 km).
      const gapM = (state.positions[0].totalProgress - car.totalProgress) * TRACK_LENGTH * 0.5;
      ctx.fillStyle = '#b8c4cc';
      ctx.textAlign = 'right';
      ctx.fillText(`+${gapM.toFixed(0)}m`, x0 + 200, y + 3);
      ctx.textAlign = 'left';
    }
  });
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
