// hudAndTask.js — the objective board, colour-keyed task rows, gravity dial, controls bar and win banner.

import { SOCKETS, REGIONS, GLOBE_MARKS } from './worldMap.js';
import { seatedCount, socketOpen } from './globePhysics.js';

// Single source of truth for the objective text, also asserted by smoke-test.mjs.
export function objectiveLines(state) {
  const seated = seatedCount(state.globes);
  const rows = state.globes.map((globe, i) => {
    const mark = GLOBE_MARKS[i];
    const open = socketOpen(SOCKETS[i], state.globes);
    return globe.seated ? `${mark.name} globe seated in SOCKET ${mark.numeral}`
      : open ? `ROLL ${mark.name} ${mark.numeral} → SOCKET ${mark.numeral}`
      : `SOCKET ${mark.numeral} SEALED (needs ${seated}/2)`;
  });
  // The footer describes the actual remaining work, never a globe that is already seated.
  let footer;
  if (seated === 3) {
    footer = 'COMPLETE · ALL THREE GLOBES SEATED';
  } else if (state.globes[2].seated) {
    const next = state.globes.findIndex(globe => !globe.seated);
    const mark = GLOBE_MARKS[next];
    footer = `CORAL III SEATED — ROLL ${mark.name} ${mark.numeral} TO SOCKET ${mark.numeral}`;
  } else if (socketOpen(SOCKETS[2], state.globes)) {
    footer = 'ALL SOCKETS OPEN — ROLL CORAL III HOME';
  } else {
    footer = 'RULE: SOCKET III UNLOCKS AFTER I & II';
  }
  return {
    objective: `OBJECTIVE: SEAT ALL 3 GLOBES  (${seated}/3)`,
    rows,
    footer,
    seated
  };
}

export function drawHud(ctx, width, height, state) {
  const { objective, rows, footer, seated } = objectiveLines(state);
  const g = state.gravity.vector();

  // Title and objective panel on the left.
  ctx.save();
  panel(ctx, 18, 16, 356, 278);
  ctx.fillStyle = '#fff0c4';
  ctx.font = 'bold 30px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TILT ATLAS', 36, 52);
  ctx.fillStyle = '#d7c69c';
  ctx.font = 'bold 13px "Segoe UI", sans-serif';
  ctx.fillText('TIP GRAVITY · MATCH EACH GLOBE TO ITS SOCKET', 36, 73);
  ctx.strokeStyle = 'rgba(240,215,160,0.40)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(36, 86); ctx.lineTo(356, 86); ctx.stroke();

  ctx.fillStyle = '#f5c85a';
  ctx.font = 'bold 18px "Segoe UI", sans-serif';
  ctx.fillText(objective, 36, 112);

  for (let i = 0; i < 3; i++) {
    const globe = state.globes[i];
    const mark = GLOBE_MARKS[i];
    const open = socketOpen(SOCKETS[i], state.globes);
    const y = 138 + i * 42;
    ctx.fillStyle = globe.seated ? 'rgba(245,200,90,0.22)' : 'rgba(255,255,255,0.07)';
    round(ctx, 34, y - 21, 322, 36, 7);
    ctx.fill();
    ctx.strokeStyle = globe.seated || open ? mark.color : 'rgba(150,160,155,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = globe.seated || open ? mark.color : '#7d878c';
    ctx.beginPath(); ctx.arc(53, y - 3, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = globe.seated || open ? mark.dark : '#22282c';
    ctx.font = 'bold 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mark.numeral, 53, y - 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = globe.seated ? '#ffe08a' : open ? '#fff4d2' : '#98a2a7';
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.fillText(rows[i], 72, y + 2);
  }
  ctx.fillStyle = seated === 3 ? '#a9e0b0' : seated < 2 ? '#f5ad3b' : '#ffe08a';
  ctx.font = 'bold 14px "Segoe UI", sans-serif';
  ctx.fillText(footer, 36, 278);
  ctx.restore();

  // Gravity dial in the top right.
  ctx.save();
  const cx = width - 84, cy = 86, r = 56;
  ctx.fillStyle = 'rgba(16,22,27,0.94)';
  ctx.strokeStyle = '#d9b670';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(240,215,160,0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r - 6, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#f5ad3b';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - g.x * 32, cy - g.y * 32);
  ctx.lineTo(cx + g.x * 36, cy + g.y * 36);
  ctx.stroke();
  ctx.fillStyle = '#f5ad3b';
  ctx.beginPath();
  ctx.moveTo(cx + g.x * 45, cy + g.y * 45);
  ctx.lineTo(cx + g.x * 30 - g.y * 12, cy + g.y * 30 + g.x * 12);
  ctx.lineTo(cx + g.x * 30 + g.y * 12, cy + g.y * 30 - g.x * 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff0c4';
  ctx.font = 'bold 15px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GRAVITY', cx, cy - r - 15);
  ctx.fillText(`${Math.round(state.gravity.tiltDegrees())}° TILT`, cx, cy + r + 27);
  ctx.restore();

  // Controls bar along the bottom left.
  ctx.save();
  panel(ctx, 18, height - 54, 700, 36);
  ctx.fillStyle = '#fff0c4';
  ctx.font = 'bold 15px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Q / E or WHEEL: TILT GRAVITY    WASD: WALK    F: RIDE HANDCART    SPACE: BRAKE', 34, height - 30);
  ctx.restore();

  // Region label under the gravity dial.
  ctx.save();
  const reg = state.traveller.x < 1150 ? REGIONS[0] : state.traveller.x < 2300 ? REGIONS[1] : REGIONS[2];
  ctx.fillStyle = '#fff0c4';
  ctx.font = 'bold 18px "Segoe UI", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(reg.name, width - 22, height - 274);
  ctx.restore();

  if (seated === 3) {
    ctx.save();
    panel(ctx, width / 2 - 280, 22, 560, 66);
    ctx.fillStyle = '#ffe08a';
    ctx.font = 'bold 27px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ALL THREE GLOBES SEATED · ATLAS BALANCED', width / 2, 64);
    ctx.restore();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16,22,27,0.94)';
  ctx.strokeStyle = '#d9b670';
  ctx.lineWidth = 2.5;
  round(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function round(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
