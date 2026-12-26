// contourMinimap.js — the unrotated contour atlas with the route, sockets, globes and gravity arrow.

import { REGIONS, ROUTE, SOCKETS, WORLD } from './worldMap.js';
import { socketOpen } from './globePhysics.js';

export function drawContourMinimap(ctx, width, height, state, contours) {
  const panelW = 296, panelH = 204;
  const x = width - panelW - 22;
  const y = height - panelH - 22;
  const pad = 16, header = 26;
  const mapW = panelW - pad * 2;
  const mapH = panelH - pad * 2 - header;
  const sx = mapW / WORLD.width;
  const sy = mapH / WORLD.height;

  ctx.save();
  ctx.fillStyle = 'rgba(19,25,30,0.90)';
  ctx.strokeStyle = '#c7a869';
  ctx.lineWidth = 2;
  round(ctx, x, y, panelW, panelH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f0d9a4';
  ctx.font = 'bold 14px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CONTOUR ATLAS  ·  ROUTE', x + pad, y + 19);

  ctx.save();
  ctx.translate(x + pad, y + header + 4);
  ctx.beginPath(); ctx.rect(0, 0, mapW, mapH); ctx.clip();
  for (const r of REGIONS) {
    ctx.fillStyle = r.ground;
    ctx.fillRect(r.from * sx, 0, (r.to - r.from) * sx, mapH);
  }
  ctx.strokeStyle = 'rgba(64,72,66,0.45)';
  ctx.lineWidth = 1;
  for (const band of contours) {
    ctx.beginPath();
    for (const [a, b] of band.segs) {
      ctx.moveTo(a.x * sx, a.y * sy);
      ctx.lineTo(b.x * sx, b.y * sy);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = '#3c7988';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let vy = 0; vy <= WORLD.height; vy += 55) {
    const vx = 240 + vy * 0.82 + 130 * Math.sin(vy / 290) + 60 * Math.cos(vy / 130);
    if (vy === 0) ctx.moveTo(vx * sx, vy * sy); else ctx.lineTo(vx * sx, vy * sy);
  }
  ctx.stroke();

  ctx.strokeStyle = '#4b2f12';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ROUTE.forEach((p, i) => i ? ctx.lineTo(p.x * sx, p.y * sy) : ctx.moveTo(p.x * sx, p.y * sy));
  ctx.stroke();
  ctx.setLineDash([]);

  for (const s of SOCKETS) {
    const open = socketOpen(s, state.globes);
    ctx.strokeStyle = state.globes[s.id].seated ? '#f5c85a' : open ? '#e6b85a' : '#5d6569';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(s.x * sx, s.y * sy, 7, 0, Math.PI * 2); ctx.stroke();
  }
  for (const g of state.globes) {
    ctx.fillStyle = g.seated ? '#f5c85a' : '#3a3327';
    ctx.strokeStyle = '#fff3d2';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(g.x * sx, g.y * sy, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  const px = state.traveller.x * sx, py = state.traveller.y * sy;
  ctx.fillStyle = '#e3542f';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Gravity arrow on the map shows which way the whole board is being tipped.
  const gx = mapW - 24, gy = 24;
  const g = state.gravity.vector();
  ctx.strokeStyle = '#1d252b';
  ctx.fillStyle = '#1d252b';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(gx, gy, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx - g.x * 12, gy - g.y * 12);
  ctx.lineTo(gx + g.x * 13, gy + g.y * 13);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx + g.x * 13, gy + g.y * 13);
  ctx.lineTo(gx + g.x * 13 - g.x * 7 - g.y * 5, gy + g.y * 13 - g.y * 7 + g.x * 5);
  ctx.lineTo(gx + g.x * 13 - g.x * 7 + g.y * 5, gy + g.y * 13 - g.y * 7 - g.x * 5);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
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
