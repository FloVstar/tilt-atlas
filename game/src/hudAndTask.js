// hudAndTask.js — the task board, gravity dial, controls bar and completion banner.

import { SOCKETS, REGIONS } from './worldMap.js';
import { seatedCount, socketOpen } from './globePhysics.js';

export function drawHud(ctx, width, height, state) {
  const seated = seatedCount(state.globes);
  const g = state.gravity.vector();

  // Title and task panel on the left.
  ctx.save();
  panel(ctx, 18, 16, 302, 246);
  ctx.fillStyle = '#f5dfab';
  ctx.font = 'bold 27px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TILT ATLAS', 36, 52);
  ctx.fillStyle = '#c7b78f';
  ctx.font = '13px "Segoe UI", sans-serif';
  ctx.fillText('TIP THE BOARD · ROLL THE STONE GLOBES', 36, 72);
  ctx.strokeStyle = 'rgba(240,215,160,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(36, 84); ctx.lineTo(302, 84); ctx.stroke();

  ctx.fillStyle = '#fff2cc';
  ctx.font = 'bold 16px "Segoe UI", sans-serif';
  ctx.fillText(`TASK: SEAT ALL 3 GLOBES  (${seated}/3)`, 36, 110);

  for (let i = 0; i < 3; i++) {
    const globe = state.globes[i];
    const y = 136 + i * 39;
    const open = socketOpen(SOCKETS[i], state.globes);
    ctx.fillStyle = globe.seated ? 'rgba(245,200,90,0.22)' : 'rgba(255,255,255,0.06)';
    round(ctx, 34, y - 20, 270, 32, 6);
    ctx.fill();
    ctx.fillStyle = globe.seated ? '#f5c85a' : open ? '#e8d8ae' : '#8d969b';
    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    const label = globe.seated ? `SEATED in Socket ${i + 1}` : open ? `ROLL GLOBE ${i + 1} → SOCKET ${i + 1}` : `GLOBE ${i + 1} · Socket ${i + 1} SEALED`;
    ctx.fillText(label, 44, y + 1);
    ctx.fillStyle = globe.seated ? '#f5c85a' : '#c2b394';
    ctx.font = '12px "Segoe UI", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(REGIONS[i].name.split(' ')[0], 294, y + 1);
    ctx.textAlign = 'left';
  }
  ctx.restore();

  // Gravity dial in the top right.
  ctx.save();
  const cx = width - 84, cy = 86, r = 56;
  ctx.fillStyle = 'rgba(19,25,30,0.90)';
  ctx.strokeStyle = '#c7a869';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(240,215,160,0.30)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r - 6, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#e8b85a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - g.x * 32, cy - g.y * 32);
  ctx.lineTo(cx + g.x * 36, cy + g.y * 36);
  ctx.stroke();
  ctx.fillStyle = '#f5c85a';
  ctx.beginPath();
  ctx.moveTo(cx + g.x * 44, cy + g.y * 44);
  ctx.lineTo(cx + g.x * 30 - g.y * 12, cy + g.y * 30 + g.x * 12);
  ctx.lineTo(cx + g.x * 30 + g.y * 12, cy + g.y * 30 - g.x * 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f5dfab';
  ctx.font = 'bold 14px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GRAVITY', cx, cy - r - 15);
  ctx.fillText(`${Math.round(state.gravity.tiltDegrees())}° TILT`, cx, cy + r + 26);
  ctx.restore();

  // Controls bar along the bottom left.
  ctx.save();
  panel(ctx, 18, height - 54, 560, 36);
  ctx.fillStyle = '#f0d9a4';
  ctx.font = 'bold 15px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Q / E or WHEEL: TILT BOARD    WASD: MOVE    F: RIDE HANDCART    SPACE: BRAKE', 34, height - 30);
  ctx.restore();

  // Region label under the gravity dial.
  ctx.save();
  const reg = state.traveller.x < 1150 ? REGIONS[0] : state.traveller.x < 2300 ? REGIONS[1] : REGIONS[2];
  ctx.fillStyle = '#f0d9a4';
  ctx.font = 'bold 16px "Segoe UI", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(reg.name, width - 22, height - 240);
  ctx.restore();

  if (seated === 3) {
    ctx.save();
    panel(ctx, width / 2 - 250, 22, 500, 62);
    ctx.fillStyle = '#f5c85a';
    ctx.font = 'bold 26px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THREE GLOBES SEATED · ATLAS BALANCED', width / 2, 62);
    ctx.restore();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(19,25,30,0.90)';
  ctx.strokeStyle = '#c7a869';
  ctx.lineWidth = 2;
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
