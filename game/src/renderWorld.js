// renderWorld.js — draws the tilted board, textured terrain, soft dirt paths, landmarks, giant globes, cargo and traveller.
// v4 is a visual-only pass: every change here affects drawing, never simulation state or physics.

import {
  BOARD_MARGIN, boardCorners, DOWN
} from './gravityTilt.js';
import { ROUTE, LANDMARKS, CRATERS, SOCKETS, REGIONS, WORLD, GLOBE_MARKS, heightAt, hash, riverCenter, riverDistance } from './worldMap.js';
import { GLOBE_RADIUS, ESCORT_RADIUS, seatedCount, socketOpen } from './globePhysics.js';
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
          if ((a < level && b >= level) || (b < level && a >= level)) {
            const t = (level - a) / (b - a);
            pts.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t });
          }
        };
        edge(h00, h10, x, y, x + step, y);
        edge(h10, h11, x + step, y, x + step, y + step);
        edge(h11, h01, x + step, y + step, x, y + step);
        edge(h01, h00, x, y + step, x, y);
        if (pts.length >= 2) segs.push([pts[0], pts[1]]);
        if (pts.length === 4) segs.push([pts[2], pts[3]]);
      }
    }
    out.push({ level, segs });
  }
  return out;
}

// Deterministic scenery placed once; drawing leans and shades it with the live gravity vector.
const SCENERY = buildScenery();
function buildScenery() {
  const salt = [], grass = [], trees = [], rocks = [], reeds = [];
  for (let i = 0; i < 60; i++) {
    const x = 70 + hash(i * 5 + 3) * 1040;
    const y = 70 + hash(i * 5 + 4) * 2060;
    if (riverDistance(x, y) < 105) continue;
    salt.push({ x, y, r: 24 + hash(i + 9) * 44, rot: hash(i + 41) * Math.PI, kind: i % 3 });
  }
  for (let i = 0; i < 115; i++) {
    const x = 1180 + hash(i * 7 + 2) * 1080;
    const y = 70 + hash(i * 7 + 5) * 2060;
    if (riverDistance(x, y) < 100) continue;
    grass.push({ x, y, rx: 28 + hash(i + 17) * 52, ry: 14 + hash(i + 23) * 24, tone: i % 4 });
  }
  for (let i = 0; i < 56; i++) {
    const x = 1230 + hash(i * 11 + 1) * 1000;
    const y = 90 + hash(i * 11 + 6) * 2020;
    if (riverDistance(x, y) < 115) continue;
    trees.push({ x, y, s: 0.82 + hash(i + 53) * 0.55, tone: i % 3 });
  }
  for (let i = 0; i < 78; i++) {
    const quarry = i < 62;
    const x = quarry ? 2340 + hash(i * 13 + 3) * 990 : 80 + hash(i * 13 + 7) * 1020;
    const y = 70 + hash(i * 13 + 9) * 2060;
    if (riverDistance(x, y) < 105) continue;
    rocks.push({ x, y, r: 16 + hash(i + 71) * 26, rot: hash(i + 83) * Math.PI, quarry, tone: i % 3 });
  }
  for (let y = 90; y < WORLD.height - 40; y += 64) {
    const cx = riverCenter(y);
    const jitter = (hash(y) - 0.5) * 22;
    reeds.push({ x: cx - 80 + jitter, y, side: -1, s: 0.8 + hash(y + 3) * 0.5 });
    reeds.push({ x: cx + 80 - jitter, y: y + 28, side: 1, s: 0.8 + hash(y + 7) * 0.5 });
  }
  return { salt, grass, trees, rocks, reeds };
}

export function drawDesk(ctx, width, height, rotation) {
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#26241f');
  grad.addColorStop(0.55, '#191816');
  grad.addColorStop(1, '#101112');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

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

export function drawBoardBase(ctx, rotation, gravity) {
  const m = BOARD_MARGIN;
  const g = gravity.vector();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 55;
  ctx.shadowOffsetX = g.x * 26;
  ctx.shadowOffsetY = 16 + g.y * 26;
  ctx.fillStyle = '#584830';
  roundRect(ctx, -m, -m, WORLD.width + 2 * m, WORLD.height + 2 * m, 28);
  ctx.fill();
  ctx.restore();
  // Bevelled wooden frame with a lit upper edge and a shaded downhill edge.
  ctx.strokeStyle = '#c1a372';
  ctx.lineWidth = 7;
  roundRect(ctx, -m, -m, WORLD.width + 2 * m, WORLD.height + 2 * m, 28);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(28,20,12,0.55)';
  ctx.lineWidth = 5;
  roundRect(ctx, -m + 8, -m + 8, WORLD.width + 2 * m - 16, WORLD.height + 2 * m - 16, 22);
  ctx.stroke();

  ctx.save();
  roundRect(ctx, 0, 0, WORLD.width, WORLD.height, 8);
  ctx.clip();
  for (const r of REGIONS) {
    ctx.fillStyle = r.ground;
    ctx.fillRect(r.from, 0, r.to - r.from, WORLD.height);
  }
  // Distinct colour washes give each region its own identity without altering the map data.
  const saltWash = ctx.createLinearGradient(0, 0, 1150, 0);
  saltWash.addColorStop(0, 'rgba(247,236,208,0.46)');
  saltWash.addColorStop(1, 'rgba(231,203,166,0.28)');
  ctx.fillStyle = saltWash;
  ctx.fillRect(0, 0, 1150, WORLD.height);

  const orchardWash = ctx.createLinearGradient(1150, 0, 2300, 0);
  orchardWash.addColorStop(0, 'rgba(152,158,88,0.34)');
  orchardWash.addColorStop(0.5, 'rgba(126,146,74,0.42)');
  orchardWash.addColorStop(1, 'rgba(112,132,68,0.32)');
  ctx.fillStyle = orchardWash;
  ctx.fillRect(1150, 0, 1150, WORLD.height);

  const quarryWash = ctx.createLinearGradient(2300, 0, WORLD.width, 0);
  quarryWash.addColorStop(0, 'rgba(118,126,134,0.40)');
  quarryWash.addColorStop(1, 'rgba(92,102,114,0.50)');
  ctx.fillStyle = quarryWash;
  ctx.fillRect(2300, 0, WORLD.width - 2300, WORLD.height);

  // Soft region seams.
  for (const edge of [1150, 2300]) {
    const seam = ctx.createLinearGradient(edge - 55, 0, edge + 55, 0);
    seam.addColorStop(0, 'rgba(74,62,40,0)');
    seam.addColorStop(0.5, 'rgba(74,62,40,0.18)');
    seam.addColorStop(1, 'rgba(74,62,40,0)');
    ctx.fillStyle = seam;
    ctx.fillRect(edge - 55, 0, 110, WORLD.height);
  }
  // Quarry bench terraces cut across the stone floor.
  for (let k = 0; k < 7; k++) {
    const x = 2300 + k * 165;
    ctx.fillStyle = 'rgba(42,50,58,0.14)';
    ctx.fillRect(x, 0, 12, WORLD.height);
    ctx.fillStyle = 'rgba(218,224,226,0.12)';
    ctx.fillRect(x + 12, 0, 6, WORLD.height);
  }
  for (const y of [520, 980, 1480]) {
    ctx.strokeStyle = 'rgba(44,52,60,0.30)';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(2360, y); ctx.lineTo(3360, y + 120); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,228,230,0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(2360, y - 6); ctx.lineTo(3360, y + 114); ctx.stroke();
  }
  // A subtle directional shading gradient whose light direction shifts with the board's tilt angle.
  // Mixing a fixed-world light with gravity makes the shaded band sweep across terrain as you tilt.
  const lightAngle = Math.atan2(g.y, g.x) * 0.42 - 1.95;
  const dx = Math.cos(lightAngle), dy = Math.sin(lightAngle);
  const cx = WORLD.width / 2, cy = WORLD.height / 2;
  const grad = ctx.createLinearGradient(cx - dx * 1950, cy - dy * 1950, cx + dx * 1950, cy + dy * 1950);
  grad.addColorStop(0, 'rgba(255,244,208,0.22)');
  grad.addColorStop(0.42, 'rgba(255,244,208,0.03)');
  grad.addColorStop(0.62, 'rgba(30,36,48,0.05)');
  grad.addColorStop(1, 'rgba(24,30,44,0.30)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Downhill darkening aligned with gravity reinforces which way the table is tipped.
  const shade = ctx.createLinearGradient(cx - g.x * 1800, cy - g.y * 1800, cx + g.x * 1800, cy + g.y * 1800);
  shade.addColorStop(0, 'rgba(255,240,198,0.08)');
  shade.addColorStop(0.55, 'rgba(255,240,198,0)');
  shade.addColorStop(1, 'rgba(22,28,40,0.16)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  // Soft distant ridge silhouettes along the north edge of the board.
  ctx.fillStyle = 'rgba(70,62,50,0.22)';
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

export function drawTerrainRelief(ctx, contours, gravity) {
  ctx.save();
  roundRect(ctx, 0, 0, WORLD.width, WORLD.height, 8);
  ctx.clip();
  const g = gravity.vector();

  // Salt crust: pale cracked plates with mineral edges and crystal glints.
  for (const p of SCENERY.salt) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.kind === 0 ? 'rgba(255,250,234,0.55)' : 'rgba(215,188,152,0.34)';
    ctx.strokeStyle = p.kind === 2 ? 'rgba(186,142,110,0.42)' : 'rgba(156,132,96,0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const rr = p.r * (0.74 + hash(p.x + k * 7) * 0.34);
      if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.65);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.65);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    if (p.kind === 0) {
      ctx.strokeStyle = 'rgba(255,255,245,0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-p.r * 0.3, -p.r * 0.15); ctx.lineTo(p.r * 0.22, p.r * 0.1); ctx.stroke();
    }
    ctx.restore();
  }
  // Grass patches across the orchard terraces.
  const grassTones = ['rgba(110,132,62,0.42)', 'rgba(142,158,78,0.42)', 'rgba(92,118,58,0.36)', 'rgba(168,168,96,0.34)'];
  for (const p of SCENERY.grass) {
    ctx.fillStyle = grassTones[p.tone];
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(62,78,36,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - p.rx * 0.4, p.y + p.ry * 0.3);
    ctx.lineTo(p.x - p.rx * 0.2, p.y - p.ry * 0.35);
    ctx.moveTo(p.x + p.rx * 0.25, p.y + p.ry * 0.2);
    ctx.lineTo(p.x + p.rx * 0.42, p.y - p.ry * 0.28);
    ctx.stroke();
  }
  // Orchard terrace contours with a small shadow lip.
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(72,66,34,0.16)';
  for (let k = 0; k < 7; k++) {
    const x = 1200 + k * 150;
    ctx.beginPath();
    for (let y = 0; y <= WORLD.height; y += 70) {
      const xx = x + 18 * Math.sin(y / 190 + k);
      if (y === 0) ctx.moveTo(xx, y); else ctx.lineTo(xx, y);
    }
    ctx.stroke();
  }
  // Topographic contour lines, shared with the minimap.
  for (const band of contours) {
    ctx.strokeStyle = band.level < 0 ? 'rgba(52,76,84,0.26)' : 'rgba(84,68,40,0.24)';
    ctx.lineWidth = band.level % 2 > 0 ? 2.5 : 1.5;
    ctx.beginPath();
    for (const [a, b] of band.segs) {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }
  // Small downhill rock chips and dust streaks that point with gravity.
  ctx.strokeStyle = 'rgba(60,52,38,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 80; i++) {
    const x = hash(i * 19 + 5) * WORLD.width;
    const y = hash(i * 19 + 8) * WORLD.height;
    if (riverDistance(x, y) < 90) continue;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + g.x * (16 + hash(i + 4) * 18), y + g.y * (16 + hash(i + 4) * 18));
    ctx.stroke();
  }
  ctx.restore();
}

export function drawRoute(ctx) {
  // A soft compacted-dirt path: no parallel rails, no sleepers, no dashed centre line.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const layers = [
    ['rgba(72,50,26,0.20)', 52],
    ['rgba(140,102,58,0.42)', 38],
    ['rgba(186,146,94,0.58)', 24],
    ['rgba(226,196,148,0.42)', 11]
  ];
  for (const [colour, width] of layers) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    trace(ctx, ROUTE);
    ctx.stroke();
  }
  // Irregular dust and pebbles break up the edges so it reads as trodden earth.
  for (let i = 0; i + 1 < ROUTE.length; i++) {
    const a = ROUTE[i], b = ROUTE[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
    for (let k = 0; k < Math.ceil(len / 85); k++) {
      const t = (k + hash(i * 31 + k * 7)) / Math.ceil(len / 85);
      const off = (hash(i * 17 + k * 13) - 0.5) * 38;
      const px = a.x + (b.x - a.x) * t + nx * off;
      const py = a.y + (b.y - a.y) * t + ny * off;
      ctx.fillStyle = k % 2 ? 'rgba(96,70,40,0.28)' : 'rgba(244,224,186,0.28)';
      ctx.beginPath(); ctx.arc(px, py, 2 + hash(i + k * 3) * 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

export function drawRiver(ctx, g, time) {
  ctx.save();
  roundRect(ctx, 0, 0, WORLD.width, WORLD.height, 8);
  ctx.clip();
  // Muddy banks and shaded water edges.
  for (const [width, colour] of [[176, 'rgba(104,88,60,0.42)'], [154, '#8d9c86'], [132, '#87a3a1'], [110, '#5a8f9b'], [74, '#366f80']]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let y = -60; y <= WORLD.height + 60; y += 35) {
      const x = riverCenter(y);
      if (y === -60) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Flow streaks drift along gravity, making the tilt visible in the water itself.
  ctx.lineCap = 'round';
  for (let y = 40; y < WORLD.height; y += 42) {
    const cx = riverCenter(y);
    const drift = ((time * 54 + y * 0.8) % 140) - 70;
    const sx = cx + g.x * drift * 0.55 + (hash(y + 11) - 0.5) * 60;
    const sy = y + g.y * drift * 0.55;
    const len = 26 + hash(y + 19) * 34;
    ctx.strokeStyle = y % 84 ? 'rgba(226,246,250,0.38)' : 'rgba(255,255,255,0.26)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx - g.x * len * 0.5, sy - g.y * len * 0.5);
    ctx.lineTo(sx + g.x * len * 0.5, sy + g.y * len * 0.5);
    ctx.stroke();
  }
  riverFlowArrows(ctx, g, time);
  // Reeds and grass leaning downhill along both riverbanks.
  const lean = Math.max(-1, Math.min(1, (Math.atan2(g.y, g.x) - DOWN) * 1.25));
  for (const r of SCENERY.reeds) {
    ctx.strokeStyle = '#4b6b3f';
    ctx.lineWidth = 3;
    for (let k = -1; k <= 1; k++) {
      const bx = r.x + k * 8 * r.s, by = r.y + k * 4;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + g.x * 9 * r.s, by - 16 * r.s, bx + (g.x * 16 + lean * 9) * r.s, by - 30 * r.s);
      ctx.stroke();
      ctx.fillStyle = '#87683b';
      ctx.beginPath(); ctx.ellipse(bx + (g.x * 16 + lean * 9) * r.s, by - 30 * r.s, 3, 7, lean * 0.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

export function drawScenery(ctx, gravity, time) {
  ctx.save();
  roundRect(ctx, 0, 0, WORLD.width, WORLD.height, 8);
  ctx.clip();
  const g = gravity.vector();
  const lean = Math.max(-1, Math.min(1, (gravity.angle - DOWN) * 1.4));

  // Rock clusters with lit and shaded faces.
  for (const r of SCENERY.rocks) {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.rot);
    ctx.fillStyle = 'rgba(28,26,24,0.30)';
    ctx.beginPath(); ctx.ellipse(6 + g.x * 7, 9 + g.y * 7, r.r * 1.15, r.r * 0.65, 0, 0, Math.PI * 2); ctx.fill();
    const dark = r.quarry ? ['#5b656e', '#68737d', '#4e5963'][r.tone] : ['#9b8770', '#ab957a', '#8d7b64'][r.tone];
    const light = r.quarry ? '#aab5bc' : '#d5c3a6';
    ctx.fillStyle = dark;
    ctx.strokeStyle = 'rgba(34,32,28,0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-r.r, r.r * 0.45);
    ctx.lineTo(-r.r * 0.55, -r.r * 0.7);
    ctx.lineTo(r.r * 0.35, -r.r * 0.85);
    ctx.lineTo(r.r, r.r * 0.3);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(-r.r * 0.55, -r.r * 0.7);
    ctx.lineTo(r.r * 0.35, -r.r * 0.85);
    ctx.lineTo(r.r * 0.1, -r.r * 0.05);
    ctx.lineTo(-r.r * 0.6, r.r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Proper trees: trunk, branches and layered canopy that leans with the gravity direction.
  for (const t of SCENERY.trees) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.scale(t.s, t.s);
    const sway = Math.sin(time * 1.6 + t.x * 0.01) * 2;
    const dx = lean * 24 + g.x * 10 + sway;
    ctx.fillStyle = 'rgba(26,32,20,0.30)';
    ctx.beginPath(); ctx.ellipse(8 + g.x * 12, 10 + g.y * 8, 34, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#45301c';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.quadraticCurveTo(dx * 0.25, -22, dx * 0.6, -48);
    ctx.stroke();
    ctx.strokeStyle = '#6a4b2b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(dx * 0.42, -35); ctx.lineTo(dx * 0.6 - 16, -54);
    ctx.moveTo(dx * 0.45, -38); ctx.lineTo(dx * 0.6 + 16, -56);
    ctx.stroke();
    const cx = dx * 0.7, cy = -62;
    const dark = ['#38562c', '#44632f', '#2f4e2b'][t.tone];
    const mid = ['#55783a', '#67843c', '#4c7038'][t.tone];
    const light = ['#86a34d', '#94ab53', '#789948'][t.tone];
    ctx.fillStyle = dark;
    ctx.strokeStyle = '#20301a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 7, 38, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = mid;
    ctx.beginPath();
    ctx.arc(cx - 20, cy - 6, 22, 0, Math.PI * 2);
    ctx.arc(cx + 18, cy - 8, 24, 0, Math.PI * 2);
    ctx.arc(cx, cy - 20, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.arc(cx - 6 - lean * 5, cy - 25, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d4823b';
    for (const [fx, fy] of [[-18, 2], [12, -14], [22, 8], [-2, 14]]) {
      ctx.beginPath(); ctx.arc(cx + fx, cy + fy, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawLandmarks(ctx, gravity, time) {
  ctx.save();
  const g = gravity.vector();
  const lean = Math.max(-1, Math.min(1, (gravity.angle - DOWN) * 1.35));
  for (const l of LANDMARKS) {
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.fillStyle = 'rgba(24,20,14,0.32)';
    ctx.beginPath(); ctx.ellipse(8 + g.x * 10, 14 + g.y * 8, 62, 34, 0, 0, Math.PI * 2); ctx.fill();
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
    // A pennant banner streams downhill, visibly leaning with the board's tilt.
    ctx.strokeStyle = '#2c2116';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-58, 18); ctx.lineTo(-58 + lean * 10, -72); ctx.stroke();
    const bx = -58 + lean * 10, by = -72;
    const flutter = Math.sin(time * 5 + l.x) * 5;
    ctx.fillStyle = '#d97636';
    ctx.strokeStyle = '#3b2312';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + g.x * 44 + lean * 18, by + g.y * 44 + flutter);
    ctx.lineTo(bx + g.x * 30 + 16 + lean * 14, by + g.y * 30 + 18 + flutter);
    ctx.lineTo(bx, by + 26);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    pillLabel(ctx, l.name, 0, 62, '#fff2cc', '#2c2418', 22);
    ctx.restore();
  }
  ctx.restore();
}

export function drawCratersAndSockets(ctx, globes, time, gravity) {
  ctx.save();
  const g = gravity.vector();
  for (const c of CRATERS) {
    const mark = GLOBE_MARKS[c.id];
    const pit = ctx.createRadialGradient(c.x - g.x * 30, c.y - g.y * 30, 20, c.x, c.y, c.radius);
    pit.addColorStop(0, 'rgba(42,34,24,0.06)');
    pit.addColorStop(0.7, 'rgba(40,32,22,0.22)');
    pit.addColorStop(1, 'rgba(32,26,18,0.42)');
    ctx.fillStyle = pit;
    ctx.beginPath(); ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(52,40,24,0.68)';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = mark.color;
    ctx.lineWidth = 7;
    ctx.setLineDash([18, 12]);
    ctx.beginPath(); ctx.arc(c.x, c.y, c.radius * 0.82, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    // Once a globe has rolled away, its own label carries the colour code; keep the crater label off the globe.
    if (Math.hypot(globes[c.id].x - c.x, globes[c.id].y - c.y) > 260) {
      pillLabel(ctx, `CRATER ${mark.numeral} · ${mark.name}`, c.x, c.y + c.radius + 30, '#fff2cc', mark.dark, 19);
    }
  }
  const R = visualGlobeRadius();
  for (const s of SOCKETS) {
    const open = socketOpen(s, globes);
    const seated = globes[s.id]?.seated;
    const mark = GLOBE_MARKS[s.id];
    ctx.save();
    ctx.translate(s.x, s.y);
    // Carved stone collar sized to frame the giant globe.
    ctx.fillStyle = 'rgba(24,20,14,0.34)';
    ctx.beginPath(); ctx.ellipse(6 + g.x * 10, 10 + g.y * 10, R + 18, R + 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = seated ? mark.color : open ? 'rgba(255,246,218,0.62)' : 'rgba(62,66,70,0.72)';
    ctx.beginPath(); ctx.arc(0, 0, R + 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(28,24,18,0.32)';
    ctx.beginPath(); ctx.arc(0, 0, R - 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2d2418';
    ctx.lineWidth = 13;
    ctx.beginPath(); ctx.arc(0, 0, R + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = seated || open ? mark.color : '#8c969c';
    ctx.lineWidth = 9;
    ctx.setLineDash(open || seated ? [] : [16, 12]);
    ctx.beginPath(); ctx.arc(0, 0, R + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    if (open || seated) {
      ctx.strokeStyle = seated ? mark.color : `rgba(255,255,255,${0.55 + 0.3 * Math.sin(time * 3 + s.id)})`;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, R + 26, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.strokeStyle = '#2d3134';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(-44, -44); ctx.lineTo(44, 44); ctx.moveTo(44, -44); ctx.lineTo(-44, 44); ctx.stroke();
    }
    ctx.fillStyle = open || seated ? mark.dark : '#d6dadd';
    ctx.font = 'bold 38px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(seated ? '✓' : mark.numeral, 0, 2);
    ctx.textBaseline = 'alphabetic';
    const label = seated ? `SOCKET ${mark.numeral} · SEATED`
      : open ? `SOCKET ${mark.numeral} · ${mark.name}` : `SOCKET ${mark.numeral} · LOCKED`;
    pillLabel(ctx, label, 0, R + 48, '#fff2cc', open || seated ? mark.dark : '#2b2f33', 19);
    ctx.restore();
  }
  ctx.restore();
}

// Visual-only scale: physics keeps GLOBE_RADIUS, but the carved stone sphere reads as giant.
function visualGlobeRadius() {
  return GLOBE_RADIUS * 1.9;
}

export function drawCargo(ctx, cargo, gravity) {
  ctx.save();
  const g = gravity.vector();
  for (const c of cargo) {
    const s = c.size * 1.65;
    const speed = Math.hypot(c.vx, c.vy);
    ctx.save();
    if (speed > 45) {
      const nx = -c.vx / speed, ny = -c.vy / speed;
      ctx.strokeStyle = 'rgba(64,48,30,0.34)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(c.x + nx * s * 0.5, c.y + ny * s * 0.5);
      ctx.lineTo(c.x + nx * (s * 0.5 + speed * 0.09), c.y + ny * (s * 0.5 + speed * 0.09));
      ctx.stroke();
    }
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.fillStyle = 'rgba(20,16,12,0.34)';
    ctx.beginPath(); ctx.ellipse(4 + g.x * 7, 6 + g.y * 7, s * 0.72, s * 0.48, 0, 0, Math.PI * 2); ctx.fill();
    if (c.tone === 1) {
      // Staved barrel with iron hoops.
      const wood = ['#a87540', '#956637', '#b3824c'][c.id % 3];
      ctx.fillStyle = wood;
      ctx.strokeStyle = '#3a2614';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, -s * 0.5);
      ctx.quadraticCurveTo(-s * 0.62, 0, -s * 0.4, s * 0.5);
      ctx.lineTo(s * 0.4, s * 0.5);
      ctx.quadraticCurveTo(s * 0.62, 0, s * 0.4, -s * 0.5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#2d3134';
      ctx.lineWidth = 3;
      for (const yy of [-s * 0.27, s * 0.27]) {
        ctx.beginPath(); ctx.moveTo(-s * 0.52, yy); ctx.lineTo(s * 0.52, yy); ctx.stroke();
      }
      ctx.fillStyle = '#c49359';
      ctx.beginPath(); ctx.ellipse(0, -s * 0.5, s * 0.4, s * 0.14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      // Wooden crate with plank seams and brace.
      ctx.fillStyle = ['#b88951', '#a27544', '#8c6b48'][c.tone];
      ctx.strokeStyle = '#4a341d';
      ctx.lineWidth = 3.5;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-s / 2, -s / 6); ctx.lineTo(s / 2, -s / 6);
      ctx.moveTo(-s / 2, s / 6); ctx.lineTo(s / 2, s / 6);
      ctx.moveTo(-s / 2, -s / 2); ctx.lineTo(s / 2, s / 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawGlobes(ctx, globes, g, time) {
  ctx.save();
  const R = visualGlobeRadius();
  for (const globe of globes) {
    const gMark = GLOBE_MARKS[globe.id];
    const speed = Math.hypot(globe.vx, globe.vy);
    ctx.save();
    if (speed > 28 && !globe.seated) {
      // Dust plume and swept motion trail behind the rolling stone globe.
      const nx = -globe.vx / speed, ny = -globe.vy / speed;
      const px = -ny, py = nx;
      const trailLen = Math.min(230, 70 + speed * 0.45);
      for (let k = 0; k < 5; k++) {
        const t = (k + 1) / 5;
        const puffX = globe.x + nx * (R * 0.75 + trailLen * t) + px * Math.sin(time * 6 + k * 1.7) * 12;
        const puffY = globe.y + ny * (R * 0.75 + trailLen * t) + py * Math.sin(time * 6 + k * 1.7) * 12;
        ctx.fillStyle = `rgba(126,106,78,${0.26 * (1 - t)})`;
        ctx.beginPath(); ctx.arc(puffX, puffY, (14 + k * 6) * (1 - t * 0.35), 0, Math.PI * 2); ctx.fill();
      }
      ctx.lineCap = 'round';
      for (const off of [-30, 0, 30]) {
        ctx.strokeStyle = `rgba(245,225,185,${0.34 + Math.min(0.3, speed / 600)})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(globe.x + nx * R * 0.9 + px * off, globe.y + ny * R * 0.9 + py * off);
        ctx.lineTo(globe.x + nx * (R + trailLen * 0.9) + px * off, globe.y + ny * (R + trailLen * 0.9) + py * off);
        ctx.stroke();
      }
    }
    ctx.translate(globe.x, globe.y);
    // Heavy cast shadow shifted downhill by gravity.
    const sx = 10 + g.x * 18, sy = 14 + g.y * 18;
    const shadow = ctx.createRadialGradient(sx, sy, R * 0.35, sx, sy, R * 1.2);
    shadow.addColorStop(0, 'rgba(18,14,9,0.55)');
    shadow.addColorStop(0.65, 'rgba(18,14,9,0.30)');
    shadow.addColorStop(1, 'rgba(18,14,9,0)');
    ctx.fillStyle = shadow;
    ctx.beginPath(); ctx.ellipse(sx, sy, R * 1.2, R * 1.05, 0, 0, Math.PI * 2); ctx.fill();

    const grad = ctx.createRadialGradient(-R * 0.34, -R * 0.36, R * 0.06, 0, 0, R);
    grad.addColorStop(0, '#fff9e8');
    grad.addColorStop(0.28, '#e3d8be');
    grad.addColorStop(0.68, globe.tone);
    grad.addColorStop(1, '#484238');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
    ctx.rotate(globe.spin);
    // Carved inlaid colour bands that visibly rotate as the globe rolls.
    ctx.strokeStyle = gMark.color;
    ctx.lineWidth = 13;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.72, -1.05, 1.05); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, R * 0.72, Math.PI - 1.05, Math.PI + 1.05); ctx.stroke();
    ctx.strokeStyle = 'rgba(42,36,26,0.62)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.31, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, R * 0.51, 0.4, 2.3); ctx.stroke();
    // Stone cracks with a pale chipped edge.
    const cracks = [
      [[-R * 0.7, -R * 0.2], [-R * 0.4, -R * 0.08], [-R * 0.25, R * 0.18], [-R * 0.05, R * 0.35]],
      [[R * 0.55, -R * 0.55], [R * 0.36, -R * 0.3], [R * 0.46, -R * 0.05]],
      [[R * 0.2, R * 0.62], [R * 0.05, R * 0.42], [R * 0.18, R * 0.24]]
    ];
    for (const pts of cracks) {
      ctx.strokeStyle = 'rgba(255,248,226,0.35)';
      ctx.lineWidth = 5;
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x + 2, y + 2) : ctx.moveTo(x + 2, y + 2)); ctx.stroke();
      ctx.strokeStyle = 'rgba(42,34,24,0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    }
    // Specular sheen and lower-right occlusion.
    const sheen = ctx.createLinearGradient(-R, -R, R, R);
    sheen.addColorStop(0, 'rgba(255,255,245,0.22)');
    sheen.addColorStop(0.45, 'rgba(255,255,245,0)');
    sheen.addColorStop(1, 'rgba(20,18,14,0.34)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-R, -R, R * 2, R * 2);
    ctx.restore();

    ctx.strokeStyle = '#241d14';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = gMark.color;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, R - 5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff8e4';
    ctx.strokeStyle = gMark.dark;
    ctx.lineWidth = 6;
    ctx.font = 'bold 40px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(gMark.numeral, 0, 2);
    ctx.fillText(gMark.numeral, 0, 2);
    ctx.textBaseline = 'alphabetic';
    pillLabel(ctx, `GLOBE ${gMark.numeral} · ${gMark.name}`, 0, -R - 26, '#fff2cc', gMark.dark, 20);
    ctx.restore();
  }
  ctx.restore();
}

export function drawTraveller(ctx, traveller, time, gravity) {
  const c = traveller.cart;
  const g = gravity.vector();
  const lean = Math.max(-1, Math.min(1, (gravity.angle - DOWN) * 1.3));
  const ca = traveller.mounted ? c.angle : Math.atan2(c.vy, c.vx);
  const speed = Math.hypot(c.vx, c.vy);
  const CS = 2.3;

  // Draw escort proximity ring around traveller
  ctx.save();
  ctx.strokeStyle = 'rgba(245,200,90,0.32)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(traveller.x, traveller.y, ESCORT_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Handcart: larger, with planked bed, spoked wheels and handles.
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(Number.isFinite(ca) ? ca : 0);
  ctx.scale(CS, CS);
  if (speed > 60) {
    ctx.strokeStyle = 'rgba(80,62,40,0.40)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-30 - speed * 0.08, 0); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(20,16,12,0.36)';
  ctx.beginPath(); ctx.ellipse(6 + g.x * 5, 12 + g.y * 5, 50, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3b2614';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(32, -14); ctx.lineTo(58, -14); ctx.moveTo(32, 14); ctx.lineTo(58, 14); ctx.stroke();
  ctx.fillStyle = '#b68349';
  ctx.strokeStyle = '#3a2614';
  ctx.lineWidth = 3.5;
  ctx.fillRect(-30, -20, 62, 40);
  ctx.strokeRect(-30, -20, 62, 40);
  ctx.strokeStyle = 'rgba(62,40,20,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-30, -7); ctx.lineTo(32, -7);
  ctx.moveTo(-30, 7); ctx.lineTo(32, 7);
  ctx.stroke();
  ctx.strokeStyle = '#3a2614';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-30, -20); ctx.lineTo(32, 20); ctx.moveTo(32, -20); ctx.lineTo(-30, 20); ctx.stroke();
  for (const wy of [-23, 23]) {
    ctx.fillStyle = '#3b2d1f';
    ctx.strokeStyle = '#1e1710';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-18, wy, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#c19a60';
    ctx.lineWidth = 2;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 3) {
      ctx.beginPath(); ctx.moveTo(-18, wy); ctx.lineTo(-18 + Math.cos(a) * 10, wy + Math.sin(a) * 10); ctx.stroke();
    }
  }
  ctx.restore();
  pillLabel(ctx, 'HANDCART', c.x, c.y + 62 * CS, '#fff2cc', '#4b321c', 18);

  // Traveller: 2.8x scale with a clear explorer silhouette, dark outline, drop shadow and scarf.
  const TS = 2.8;
  ctx.save();
  ctx.translate(traveller.x, traveller.y);
  if (traveller.mounted) ctx.translate(-20 * CS, -28 * CS);
  ctx.scale(TS, TS);
  ctx.fillStyle = 'rgba(18,14,10,0.38)';
  ctx.beginPath(); ctx.ellipse(4 + g.x * 4, 12 + g.y * 4, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
  const swing = Math.sin(traveller.stride) * 7;
  ctx.strokeStyle = '#1d242a';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 3); ctx.lineTo(-9 + swing, 20);
  ctx.moveTo(4, 3); ctx.lineTo(11 - swing, 20);
  ctx.stroke();
  ctx.strokeStyle = '#3b2615';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-9 + swing, 20); ctx.lineTo(-13 + swing, 21);
  ctx.moveTo(11 - swing, 20); ctx.lineTo(15 - swing, 21);
  ctx.stroke();
  // Coat and satchel with a dark outline.
  ctx.fillStyle = '#d56b3f';
  ctx.strokeStyle = '#2a1810';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-11, -14); ctx.lineTo(11, -14); ctx.lineTo(14, 7); ctx.lineTo(-14, 7); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a3420';
  ctx.fillRect(-11, -4, 22, 4);
  ctx.fillStyle = '#8c5a2c';
  ctx.beginPath(); ctx.arc(-13, 2, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Scarf flutters downhill with gravity.
  ctx.fillStyle = '#f0b64d';
  ctx.strokeStyle = '#6a3d16';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-8, -13);
  ctx.lineTo(-15 + g.x * 10 + lean * 6, -7 + g.y * 8 + Math.sin(time * 5) * 2);
  ctx.lineTo(-6 + g.x * 6, -4 + g.y * 5);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Head and wide-brim explorer hat.
  ctx.fillStyle = '#f0cfa2';
  ctx.strokeStyle = '#2a1810';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(2, -20, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a4652';
  ctx.beginPath(); ctx.ellipse(2, -27, 16, 4, lean * 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(2, -29, 9, Math.PI, 0); ctx.fill(); ctx.stroke();
  ctx.restore();
  pillLabel(ctx, 'YOU', traveller.x, traveller.y - 46 * TS, '#fff2cc', '#8a2c12', 19);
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
