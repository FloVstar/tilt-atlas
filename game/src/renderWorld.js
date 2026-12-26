// renderWorld.js — draws the tilted board, terrain, contour relief, river, route, landmarks, globes, cargo and traveller.

import {
  BOARD_MARGIN, boardCorners
} from './gravityTilt.js';
import { ROUTE, LANDMARKS, CRATERS, SOCKETS, REGIONS, WORLD, GLOBE_MARKS, heightAt, hash, regionAt } from './worldMap.js';
import { GLOBE_RADIUS, seatedCount, socketOpen } from './globePhysics.js';
import { riverFlowArrows } from './riverAndCargo.js';

// Marching-squares contour segments, computed once from the shared height field.
export function buildContours() {
  const step = 55;
  const levels = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5, 4.5];
  const out = [];
  for (const level of levels) {
    const segs = [];
    for (let y = 0; y < WORLD.height - step; y += step) {
      for (let x = 0; x < WORLD.width - step; x += step) {
        const h00 = heightAt(x, y), h10 = heightAt(x + step, y);
        const h11 = heightAt(x + step, y + step), h01 = heightAt(x, y + step);
        const pts = [];
        const edge = (a, b, ax, ay, bx, by) => {
          if ((a < level) !== (b < level)) {
            const t = (level - a) / (b - a);
            pts.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t });
          }
        };
        edge(h00, h10, x, y, x + step, y);
        edge(h10, h11, x + step, y, x + step, y + step);
        edge(h11, h01, x + step, y + step, x, y + step);
        edge(h01, h00, x, y + step, x, y);
        for (let i = 0; i + 1 < pts.length; i += 2) segs.push([pts[i], pts[i + 1]]);
      }
    }
    out.push({ level, segs });
  }
  return out;
}

export function drawDesk(ctx, width, height, rotation) {
  ctx.fillStyle = '#1a2026';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.strokeStyle = 'rgba(160,180,190,0.05)';
  ctx.lineWidth = 2;
  for (let i = -1600; i <= 1600; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, -1400);
    ctx.lineTo(i, 1400);
    ctx.stroke();
  }
  ctx.restore();

  // Gravity-aligned desk compass marks outside the board.
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(rotation);
  ctx.strokeStyle = 'rgba(215,190,140,0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, Math.min(width, height) * 0.46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function beginBoard(ctx, camera, width, height) {
  ctx.save();
  ctx.translate(width * 0.50, height * 0.49);
  ctx.rotate(camera.rotation);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
}

export function drawBoardBase(ctx, rotation) {
  const m = BOARD_MARGIN;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 45;
  ctx.shadowOffsetY = 26;
  ctx.fillStyle = '#6b5b42';
  roundRect(ctx, -m, -m, WORLD.width + 2 * m, WORLD.height + 2 * m, 28);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#b79c6e';
  ctx.lineWidth = 6;
  roundRect(ctx, -m, -m, WORLD.width + 2 * m, WORLD.height + 2 * m, 28);
  ctx.stroke();

  ctx.save();
  roundRect(ctx, 0, 0, WORLD.width, WORLD.height, 8);
  ctx.clip();
  for (const r of REGIONS) {
    ctx.fillStyle = r.ground;
    ctx.fillRect(r.from, 0, r.to - r.from, WORLD.height);
  }
  const corners = boardCorners();
  ctx.fillStyle = 'rgba(40,30,20,0.06)';
  for (let i = 0; i < 16; i++) {
    ctx.fillRect(0, (i * 143) % WORLD.height, WORLD.width, 8);
  }
  // A soft horizon ridge of silhouettes along the north edge of the board.
  ctx.fillStyle = 'rgba(72,66,54,0.26)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let x = 0; x <= WORLD.width; x += 40) {
    ctx.lineTo(x, 55 + 26 * Math.sin(x / 170) + 18 * Math.cos(x / 61));
  }
  ctx.lineTo(WORLD.width, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawTerrainRelief(ctx, contours) {
  ctx.save();
  roundRect(ctx, 0, 0, WORLD.width, WORLD.height, 8);
  ctx.clip();

  // Region-specific surface marks: salt crust, orchard terraces and trees, quarry benches and rails.
  ctx.strokeStyle = 'rgba(150,126,84,0.32)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 70; i++) {
    const x = 60 + hash(i * 5 + 3) * 1030;
    const y = 80 + hash(i * 5 + 4) * 2000;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 30 + hash(i + 9) * 45, y - 14 + hash(i + 13) * 28);
    ctx.lineTo(x + 75 + hash(i + 21) * 40, y + 8 + hash(i + 31) * 30);
    ctx.stroke();
  }
  for (let i = 0; i < 62; i++) {
    const x = 1200 + hash(i * 7 + 11) * 1040;
    const y = 100 + hash(i * 7 + 12) * 2000;
    ctx.fillStyle = i % 3 === 0 ? '#6f7e42' : '#839150';
    ctx.beginPath();
    ctx.arc(x, y, 14 + hash(i + 71) * 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(50,60,28,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(55,60,64,0.45)';
  ctx.lineWidth = 5;
  for (const y of [520, 980, 1480]) {
    ctx.beginPath();
    ctx.moveTo(2360, y);
    ctx.lineTo(3360, y + 120);
    ctx.stroke();
  }
  for (let k = 0; k < 7; k++) {
    ctx.strokeStyle = 'rgba(40,44,48,0.30)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(2300 + k * 165, 0);
    ctx.lineTo(2300 + k * 165, WORLD.height);
    ctx.stroke();
  }
  // Topographic contour lines, shared with the minimap.
  for (const band of contours) {
    ctx.strokeStyle = band.level < 0 ? 'rgba(64,88,96,0.22)' : 'rgba(92,74,44,0.22)';
    ctx.lineWidth = band.level % 2 > 0 ? 2.5 : 1.5;
    ctx.beginPath();
    for (const [a, b] of band.segs) {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawRiver(ctx, gravity, time) {
  ctx.save();
  roundRect(ctx, 0, 0, WORLD.width, WORLD.height, 8);
  ctx.clip();
  for (const [width, colour] of [[132, '#8ea6a3'], [110, '#5a8f9b'], [74, '#3c7988']]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let y = -60; y <= WORLD.height + 60; y += 35) {
      const x = 240 + y * 0.82 + 130 * Math.sin(y / 290) + 60 * Math.cos(y / 130);
      if (y === -60) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  riverFlowArrows(ctx, gravity, time);
  ctx.restore();
}

export function drawRoute(ctx) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Dark casing plus bright road centre: readable on salt, orchard and quarry alike.
  ctx.strokeStyle = 'rgba(46,34,18,0.72)';
  ctx.lineWidth = 42;
  trace(ctx, ROUTE);
  ctx.stroke();
  ctx.strokeStyle = '#fff3cf';
  ctx.lineWidth = 24;
  trace(ctx, ROUTE);
  ctx.stroke();
  ctx.strokeStyle = '#b46324';
  ctx.lineWidth = 8;
  ctx.setLineDash([26, 20]);
  ctx.lineDashOffset = -10;
  trace(ctx, ROUTE);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i + 1 < ROUTE.length; i++) {
    const a = ROUTE[i], b = ROUTE[i + 1];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(ang);
    ctx.fillStyle = '#b46324';
    ctx.beginPath();
    ctx.moveTo(14, 0); ctx.lineTo(-8, -11); ctx.lineTo(-3, 0); ctx.lineTo(-8, 11);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const p of ROUTE) {
    ctx.fillStyle = '#fff4d2';
    ctx.strokeStyle = '#5b3d1c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawLandmarks(ctx) {
  ctx.save();
  for (const l of LANDMARKS) {
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.fillStyle = 'rgba(32,26,18,0.25)';
    ctx.beginPath();
    ctx.ellipse(6, 12, 56, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#514535';
    ctx.strokeStyle = '#e5cf9c';
    ctx.lineWidth = 3;
    if (l.kind === 'kiln') {
      ctx.beginPath(); ctx.moveTo(-38, 22); ctx.lineTo(-26, -44); ctx.lineTo(26, -44); ctx.lineTo(38, 22); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e9a24c'; ctx.fillRect(-12, -12, 24, 24);
    } else if (l.kind === 'weir') {
      ctx.fillRect(-52, -16, 104, 32); ctx.strokeRect(-52, -16, 104, 32);
      for (let i = -40; i <= 40; i += 20) { ctx.beginPath(); ctx.moveTo(i, -16); ctx.lineTo(i, 16); ctx.stroke(); }
    } else if (l.kind === 'terrace') {
      for (let k = 0; k < 4; k++) { ctx.strokeRect(-46 + k * 7, -30 + k * 14, 92 - k * 14, 14); }
    } else if (l.kind === 'viaduct') {
      ctx.fillRect(-64, -14, 128, 28); ctx.strokeRect(-64, -14, 128, 28);
      for (const x of [-46, -16, 16, 46]) { ctx.beginPath(); ctx.arc(x, 0, 10, 0, Math.PI * 2); ctx.stroke(); }
    } else if (l.kind === 'headframe') {
      ctx.beginPath(); ctx.moveTo(-34, 26); ctx.lineTo(0, -56); ctx.lineTo(34, 26); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -56, 12, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillRect(-44, -24, 88, 48); ctx.strokeRect(-44, -24, 88, 48);
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.stroke();
    }
    pillLabel(ctx, l.name, 0, 58, '#fff2cc', '#2c2418', 22);
    ctx.restore();
  }
  ctx.restore();
}

export function drawCratersAndSockets(ctx, globes, time) {
  ctx.save();
  for (const c of CRATERS) {
    const mark = GLOBE_MARKS[c.id];
    ctx.strokeStyle = 'rgba(52,40,24,0.62)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = mark.color;
    ctx.lineWidth = 7;
    ctx.setLineDash([18, 12]);
    ctx.beginPath(); ctx.arc(c.x, c.y, c.radius * 0.82, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(50,40,28,0.12)';
    ctx.beginPath(); ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2); ctx.fill();
    pillLabel(ctx, `CRATER ${mark.numeral} · ${mark.name}`, c.x, c.y + c.radius + 30, '#fff2cc', mark.dark, 19);
  }
  for (const s of SOCKETS) {
    const open = socketOpen(s, globes);
    const seated = globes[s.id]?.seated;
    const mark = GLOBE_MARKS[s.id];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = seated ? mark.color : open ? 'rgba(255,248,225,0.55)' : 'rgba(58,62,66,0.62)';
    ctx.beginPath(); ctx.arc(0, 0, s.radius + 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2d2418';
    ctx.lineWidth = 13;
    ctx.beginPath(); ctx.arc(0, 0, s.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = seated || open ? mark.color : '#8c969c';
    ctx.lineWidth = 9;
    ctx.setLineDash(open || seated ? [] : [14, 10]);
    ctx.beginPath(); ctx.arc(0, 0, s.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    if (open || seated) {
      ctx.strokeStyle = seated ? mark.color : `rgba(255,255,255,${0.55 + 0.3 * Math.sin(time * 3 + s.id)})`;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, s.radius + 20, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.strokeStyle = '#2d3134';
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(-34, -34); ctx.lineTo(34, 34); ctx.moveTo(34, -34); ctx.lineTo(-34, 34); ctx.stroke();
    }
    ctx.fillStyle = open || seated ? mark.dark : '#d6dadd';
    ctx.font = 'bold 32px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(seated ? '✓' : mark.numeral, 0, 1);
    ctx.textBaseline = 'alphabetic';
    const label = seated ? `SOCKET ${mark.numeral} · SEATED`
      : open ? `SOCKET ${mark.numeral} · ${mark.name}` : `SOCKET ${mark.numeral} · LOCKED`;
    pillLabel(ctx, label, 0, s.radius + 36, '#fff2cc', open || seated ? mark.dark : '#2b2f33', 19);
    ctx.restore();
  }
  ctx.restore();
}

export function drawCargo(ctx, cargo) {
  ctx.save();
  for (const c of cargo) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.fillStyle = ['#b88951', '#a27544', '#8c6b48'][c.tone];
    ctx.strokeStyle = '#4a341d';
    ctx.lineWidth = 3;
    const s = c.size;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.beginPath();
    ctx.moveTo(-s / 2, -s / 2); ctx.lineTo(s / 2, s / 2);
    ctx.moveTo(s / 2, -s / 2); ctx.lineTo(-s / 2, s / 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function drawGlobes(ctx, globes) {
  ctx.save();
  for (const g of globes) {
    const mark = GLOBE_MARKS[g.id];
    ctx.save();
    const speed = Math.hypot(g.vx, g.vy);
    if (speed > 40 && !g.seated) {
      const nx = -g.vx / speed, ny = -g.vy / speed;
      ctx.strokeStyle = mark.color;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (const off of [-20, 0, 20]) {
        ctx.beginPath();
        ctx.moveTo(g.x + nx * (g.radius + 6) + ny * off, g.y + ny * (g.radius + 6) - nx * off);
        ctx.lineTo(g.x + nx * (g.radius + 32 + speed * 0.05) + ny * off, g.y + ny * (g.radius + 32 + speed * 0.05) - nx * off);
        ctx.stroke();
      }
    }
    ctx.translate(g.x, g.y);
    ctx.fillStyle = 'rgba(30,24,16,0.35)';
    ctx.beginPath(); ctx.ellipse(8, 12, g.radius + 4, g.radius - 4, 0, 0, Math.PI * 2); ctx.fill();
    const grad = ctx.createRadialGradient(-14, -16, 6, 0, 0, g.radius);
    grad.addColorStop(0, '#f5edd8');
    grad.addColorStop(0.55, g.tone);
    grad.addColorStop(1, '#5c5549');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, g.radius, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, g.radius, 0, Math.PI * 2); ctx.clip();
    ctx.rotate(g.spin);
    ctx.strokeStyle = mark.color;
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.arc(0, 0, g.radius * 0.7, -1.1, 1.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, g.radius * 0.7, Math.PI - 1.1, Math.PI + 1.1); ctx.stroke();
    ctx.strokeStyle = 'rgba(46,40,30,0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, g.radius * 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#2d261b';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, 0, g.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = mark.color;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, g.radius - 4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff8e4';
    ctx.strokeStyle = mark.dark;
    ctx.lineWidth = 5;
    ctx.font = 'bold 30px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(mark.numeral, 0, 2);
    ctx.fillText(mark.numeral, 0, 2);
    ctx.textBaseline = 'alphabetic';
    pillLabel(ctx, `GLOBE ${mark.numeral} · ${mark.name}`, 0, -g.radius - 26, '#fff2cc', mark.dark, 19);
    ctx.restore();
  }
  ctx.restore();
}

export function drawTraveller(ctx, traveller, time) {
  const c = traveller.cart;
  const ca = traveller.mounted ? c.angle : Math.atan2(c.vy, c.vx);
  const speed = Math.hypot(c.vx, c.vy);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(Number.isFinite(ca) ? ca : 0);
  if (speed > 60) {
    ctx.strokeStyle = 'rgba(80,62,40,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-30 - speed * 0.08, 0); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(25,20,14,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 10, 42, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4b321c';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(32, -14); ctx.lineTo(52, -14); ctx.moveTo(32, 14); ctx.lineTo(52, 14); ctx.stroke();
  ctx.fillStyle = '#a97943';
  ctx.strokeStyle = '#3e2916';
  ctx.lineWidth = 3;
  ctx.fillRect(-30, -20, 62, 40);
  ctx.strokeRect(-30, -20, 62, 40);
  ctx.beginPath(); ctx.moveTo(-30, -20); ctx.lineTo(32, 20); ctx.moveTo(32, -20); ctx.lineTo(-30, 20); ctx.stroke();
  ctx.fillStyle = '#3b2d1f';
  ctx.beginPath(); ctx.arc(-18, -23, 12, 0, Math.PI * 2); ctx.arc(-18, 23, 12, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  pillLabel(ctx, 'HANDCART', c.x, c.y - 48, '#fff2cc', '#4b321c', 17);

  ctx.save();
  ctx.translate(traveller.x, traveller.y);
  if (traveller.mounted) ctx.translate(-20, -28);
  ctx.fillStyle = 'rgba(25,20,14,0.3)';
  ctx.beginPath(); ctx.ellipse(4, 12, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
  const swing = Math.sin(traveller.stride) * 6;
  ctx.strokeStyle = '#24323c';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 4); ctx.lineTo(-8 + swing, 18);
  ctx.moveTo(4, 4); ctx.lineTo(10 - swing, 18);
  ctx.stroke();
  ctx.fillStyle = '#d56b3f';
  ctx.beginPath(); ctx.arc(0, -8, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f0cfa2';
  ctx.beginPath(); ctx.arc(2, -12, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a4652';
  ctx.beginPath(); ctx.arc(2, -18, 9, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#e8b85c';
  ctx.beginPath(); ctx.moveTo(-10, -7); ctx.lineTo(-20 + Math.sin(time * 4) * 3, 6); ctx.lineTo(-6, 4); ctx.closePath(); ctx.fill();
  pillLabel(ctx, 'YOU', 0, -46, '#fff2cc', '#8a2c12', 18);
  ctx.restore();
}

export function endBoard(ctx) {
  ctx.restore();
}

export function pillLabel(ctx, text, x, y, fg, border, size = 18) {
  ctx.save();
  ctx.font = `bold ${size}px "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 20;
  const h = size + 12;
  ctx.fillStyle = 'rgba(24,20,15,0.90)';
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 7);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.fillText(text, x, y + 1);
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

function trace(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
}
