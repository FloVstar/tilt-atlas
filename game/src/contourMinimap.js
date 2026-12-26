// contourMinimap.js — the unrotated contour atlas with the route, colour-matched globes/sockets, legend and gravity arrow.

import { REGIONS, ROUTE, SOCKETS, WORLD, GLOBE_MARKS } from './worldMap.js';
import { socketOpen } from './globePhysics.js';

export function drawContourMinimap(ctx, width, height, state, contours) {
  const panelW = 344, panelH = 244;
  const x = width - panelW - 18;
  const y = height - panelH - 18;
  const pad = 14, header = 26, legend = 26;
  const mapW = panelW - pad * 2;
  const mapH = panelH - pad * 2 - header - legend;
  const sx = mapW / WORLD.width;
  const sy = mapH / WORLD.height;

  ctx.save();
  ctx.fillStyle = 'rgba(16,22,27,0.94)';
  ctx.strokeStyle = '#d9b670';
  ctx.lineWidth = 2.5;
  round(ctx, x, y, panelW, panelH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff0c4';
  ctx.font = 'bold 16px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CONTOUR ATLAS · ROUTE', x + pad, y + 20);

  ctx.save();
  ctx.translate(x + pad, y + header + 2);
  ctx.beginPath(); ctx.rect(0, 0, mapW, mapH); ctx.clip();
  for (const r of REGIONS) {
    ctx.fillStyle = r.ground;
    ctx.fillRect(r.from * sx, 0, (r.to - r.from) * sx, mapH);
  }
  ctx.strokeStyle = 'rgba(52,62,56,0.48)';
  ctx.lineWidth = 1.2;
  for (const band of contours) {
    ctx.beginPath();
    for (const [a, b] of band.segs) {
      ctx.moveTo(a.x * sx, a.y * sy);
      ctx.lineTo(b.x * sx, b.y * sy);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = '#3c7988';
  ctx.lineWidth = 8;
  ctx.beginPath();
  for (let vy = 0; vy <= WORLD.height; vy += 55) {
    const vx = 240 + vy * 0.82 + 130 * Math.sin(vy / 290) + 60 * Math.cos(vy / 130);
    if (vy === 0) ctx.moveTo(vx * sx, vy * sy); else ctx.lineTo(vx * sx, vy * sy);
  }
  ctx.stroke();

  ctx.strokeStyle = '#2d2113';
  ctx.lineWidth = 7;
  ctx.setLineDash([]);
  trace(ctx, ROUTE, sx, sy);
  ctx.stroke();
  ctx.strokeStyle = '#ffe7a8';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([7, 5]);
  trace(ctx, ROUTE, sx, sy);
  ctx.stroke();
  ctx.setLineDash([]);

  for (const s of SOCKETS) {
    const open = socketOpen(s, state.globes);
    const mark = GLOBE_MARKS[s.id];
    ctx.fillStyle = open || state.globes[s.id].seated ? 'rgba(255,248,225,0.85)' : 'rgba(56,62,66,0.85)';
    ctx.strokeStyle = open || state.globes[s.id].seated ? mark.color : '#9aa4aa';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s.x * sx, s.y * sy, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = open || state.globes[s.id].seated ? mark.dark : '#2b2f33';
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mark.numeral, s.x * sx, s.y * sy + 0.5);
  }
  for (const g of state.globes) {
    const mark = GLOBE_MARKS[g.id];
    ctx.fillStyle = mark.color;
    ctx.strokeStyle = '#1d1a15';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(g.x * sx, g.y * sy, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  const px = state.traveller.x * sx, py = state.traveller.y * sy;
  ctx.fillStyle = '#e3542f';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(px, py, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Gravity arrow on the map shows which way the whole board is being tipped.
  const gx = mapW - 24, gy = 24;
  const g = state.gravity.vector();
  ctx.fillStyle = '#1d252b';
  ctx.strokeStyle = '#fff0c4';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(gx, gy, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#f5ad3b';
  ctx.fillStyle = '#f5ad3b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(gx - g.x * 13, gy - g.y * 13);
  ctx.lineTo(gx + g.x * 15, gy + g.y * 15);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx + g.x * 16, gy + g.y * 16);
  ctx.lineTo(gx + g.x * 16 - g.x * 8 - g.y * 6, gy + g.y * 16 - g.y * 8 + g.x * 6);
  ctx.lineTo(gx + g.x * 16 - g.x * 8 + g.y * 6, gy + g.y * 16 - g.y * 8 - g.x * 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  // Colour/symbol legend: globe == socket == task row.
  const ly = y + panelH - 14;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 13px "Segoe UI", sans-serif';
  for (let i = 0; i < 3; i++) {
    const mark = GLOBE_MARKS[i];
    const lx = x + pad + i * 105;
    ctx.fillStyle = mark.color;
    ctx.beginPath(); ctx.arc(lx + 7, ly, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1d1a15';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff0c4';
    ctx.fillText(`${mark.numeral} ${mark.name}`, lx + 20, ly + 1);
  }
  ctx.restore();
}

function trace(ctx, pts, sx, sy) {
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x * sx, p.y * sy) : ctx.moveTo(p.x * sx, p.y * sy));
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
