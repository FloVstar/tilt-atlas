// riverAndCargo.js — loose cargo that slides and piles up under tilted gravity, plus river flow.

import { WORLD, cargoSeeds, riverDistance } from './worldMap.js';

export function createCargo() {
  return cargoSeeds().map((s, id) => ({
    id,
    x: s.x,
    y: s.y,
    vx: 0,
    vy: 0,
    size: s.size,
    angle: 0,
    spin: 0,
    tone: s.tone
  }));
}

export function stepCargo(cargo, gravity, dt, globes) {
  for (const c of cargo) {
    const inWater = riverDistance(c.x, c.y) < 60;
    const pull = inWater ? 420 : 220;
    const drag = inWater ? 2.5 : 4.2; // Higher friction and settling so cargo stops instead of piling infinitely
    c.vx += (gravity.x * pull - c.vx * drag) * dt;
    c.vy += (gravity.y * pull - c.vy * drag) * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.angle += (c.vx - c.vy) * dt * 0.0025;
    c.spin = Math.min(1, Math.hypot(c.vx, c.vy) / 160);

    const pad = c.size + 14;
    if (c.x < pad) { c.x = pad; c.vx = Math.abs(c.vx) * 0.2; }
    if (c.x > WORLD.width - pad) { c.x = WORLD.width - pad; c.vx = -Math.abs(c.vx) * 0.2; }
    if (c.y < pad) { c.y = pad; c.vy = Math.abs(c.vy) * 0.2; }
    if (c.y > WORLD.height - pad) { c.y = WORLD.height - pad; c.vy = -Math.abs(c.vy) * 0.2; }

    for (const g of globes) {
      const dx = c.x - g.x, dy = c.y - g.y;
      const d = Math.hypot(dx, dy) || 1;
      const min = g.radius + c.size * 0.7;
      if (d < min) {
        c.x = g.x + dx / d * min;
        c.y = g.y + dy / d * min;
        c.vx += dx / d * 30;
        c.vy += dy / d * 30;
      }
    }
  }

  // Crates bump into each other so they form visible piles against the tilted edge.
  for (let i = 0; i < cargo.length; i++) {
    const a = cargo[i];
    for (let j = i + 1; j < cargo.length; j++) {
      const b = cargo[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const min = (a.size + b.size) * 0.75;
      if (d < min) {
        const push = (min - d) * 0.5;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

export function riverFlowArrows(ctx, gravity, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(230,247,250,0.55)';
  ctx.fillStyle = 'rgba(230,247,250,0.55)';
  ctx.lineWidth = 3;
  for (let y = 140; y < WORLD.height; y += 130) {
    const x = 240 + y * 0.82 + 130 * Math.sin(y / 290) + 60 * Math.cos(y / 130);
    const drift = ((time * 46 + y * 0.7) % 130) - 65;
    const ax = x + gravity.x * drift * 0.4;
    const ay = y + gravity.y * drift * 0.4;
    const dx = gravity.x * 26, dy = gravity.y * 26;
    ctx.beginPath();
    ctx.moveTo(ax - dx, ay - dy);
    ctx.lineTo(ax + dx, ay + dy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax + dx, ay + dy);
    ctx.lineTo(ax + dx - dx * 0.35 - dy * 0.25, ay + dy - dy * 0.35 + dx * 0.25);
    ctx.lineTo(ax + dx - dx * 0.35 + dy * 0.25, ay + dy - dy * 0.35 - dx * 0.25);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
