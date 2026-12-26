// globePhysics.js — three heavy stone globes rolling under tilted gravity into their matching socket rings.

import { CRATERS, SOCKETS, WORLD, riverDistance, slopeAt } from './worldMap.js';

export const GLOBE_RADIUS = 44;
export const ESCORT_RADIUS = 260;
export const SOCKET_LATCH_RADIUS = 75;
const GRAVITY_PULL = 265;
const SLOPE_PULL = 240;
const ROLL_DRAG = 0.95;

export function createGlobes() {
  return CRATERS.map((c, id) => ({
    id,
    region: c.region,
    x: c.x,
    y: c.y,
    vx: 0,
    vy: 0,
    spin: 0,
    radius: GLOBE_RADIUS,
    seated: false,
    tone: ['#b9aa8b', '#a99d79', '#8c9092'][id]
  }));
}

export function seatedCount(globes) {
  return globes.filter(g => g.seated).length;
}

export function socketOpen(socket, globes) {
  return socket.needs <= seatedCount(globes);
}

export function stepGlobes(globes, gravity, dt, traveller) {
  for (const g of globes) {
    if (g.seated) continue;
    
    // Gravity anchor: globe only rolls from tilt if traveller or cart is within ESCORT_RADIUS.
    const distToTraveller = Math.hypot(g.x - traveller.x, g.y - traveller.y);
    const inEscortRange = distToTraveller <= ESCORT_RADIUS;

    if (inEscortRange) {
      const s = slopeAt(g.x, g.y);
      let ax = gravity.x * GRAVITY_PULL - s.gx * SLOPE_PULL;
      let ay = gravity.y * GRAVITY_PULL - s.gy * SLOPE_PULL;

      const inWater = riverDistance(g.x, g.y) < 65;
      const drag = inWater ? ROLL_DRAG * 2.4 : ROLL_DRAG;
      g.vx += (ax - g.vx * drag) * dt;
      g.vy += (ay - g.vy * drag) * dt;
    } else {
      // Outside escort range, apply heavy braking/damping so it stays put.
      g.vx -= g.vx * 6.0 * dt;
      g.vy -= g.vy * 6.0 * dt;
    }

    const speed = Math.hypot(g.vx, g.vy);
    if (speed > 520) {
      g.vx = g.vx / speed * 520;
      g.vy = g.vy / speed * 520;
    }
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.spin += (g.vx * 0.4 + g.vy * 0.2) * dt / g.radius;

    const pad = g.radius + 16;
    if (g.x < pad) { g.x = pad; g.vx = Math.abs(g.vx) * 0.35; }
    if (g.x > WORLD.width - pad) { g.x = WORLD.width - pad; g.vx = -Math.abs(g.vx) * 0.35; }
    if (g.y < pad) { g.y = pad; g.vy = Math.abs(g.vy) * 0.35; }
    if (g.y > WORLD.height - pad) { g.y = WORLD.height - pad; g.vy = -Math.abs(g.vy) * 0.35; }
  }

  // Globes shove each other aside rather than overlapping.
  for (let i = 0; i < globes.length; i++) {
    for (let j = i + 1; j < globes.length; j++) {
      const a = globes[i], b = globes[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const min = a.radius + b.radius;
      if (d < min) {
        const push = (min - d) * 0.5;
        const nx = dx / d, ny = dy / d;
        if (!a.seated) { a.x -= nx * push; a.y -= ny * push; a.vx -= nx * 40; a.vy -= ny * 40; }
        if (!b.seated) { b.x += nx * push; b.y += ny * push; b.vx += nx * 40; b.vy += ny * 40; }
      }
    }
  }

  // A socket pulls its own globe in when open; socket latch requires traveller standing inside SOCKET_LATCH_RADIUS.
  for (const g of globes) {
    if (g.seated) continue;
    const s = SOCKETS[g.id];
    if (!socketOpen(s, globes)) continue;
    const dx = s.x - g.x, dy = s.y - g.y;
    const d = Math.hypot(dx, dy);
    if (d < 125) {
      const pull = (1 - d / 125) * 520;
      g.vx += (dx / (d || 1)) * pull * dt;
      g.vy += (dy / (d || 1)) * pull * dt;
    }
    const distToSocketTraveller = Math.hypot(traveller.x - s.x, traveller.y - s.y);
    const travellerInSocket = distToSocketTraveller <= SOCKET_LATCH_RADIUS;

    if (d < s.radius * 0.68 && travellerInSocket) {
      g.x = s.x;
      g.y = s.y;
      g.vx = 0;
      g.vy = 0;
      g.seated = true;
    }
  }
}

export function globeStateLabel(globe, globes, traveller) {
  if (globe.seated) return 'SEATED';
  if (!socketOpen(SOCKETS[globe.id], globes)) return 'SOCKET SEALED';
  const s = SOCKETS[globe.id];
  const dx = s.x - globe.x, dy = s.y - globe.y;
  const d = Math.hypot(dx, dy);
  if (d < 140) {
    const travellerInSocket = Math.hypot(traveller.x - s.x, traveller.y - s.y) <= SOCKET_LATCH_RADIUS;
    return travellerInSocket ? 'LATCHING...' : 'STAND IN SOCKET TO LATCH';
  }
  const inRange = Math.hypot(globe.x - traveller.x, globe.y - traveller.y) <= ESCORT_RADIUS;
  return inRange ? 'ESCORTING & ROLLING' : 'ESCORT NEARBY TO ROLL';
}
