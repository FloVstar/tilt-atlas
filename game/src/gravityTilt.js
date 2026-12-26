// gravityTilt.js — Q/E and mouse-wheel tilt with angular inertia, and the resulting gravity vector.

import { WORLD } from './worldMap.js';

export const DOWN = Math.PI / 2;

export class GravityTilt {
  constructor(angle = DOWN + 0.72) {
    this.angle = angle;
    this.target = angle;
    this.angularVelocity = 0;
    this.keys = { q: false, e: false };
  }

  handleKey(code, down) {
    if (code === 'KeyQ') this.keys.q = down;
    if (code === 'KeyE') this.keys.e = down;
  }

  handleWheel(deltaY) {
    this.target += Math.sign(deltaY) * 0.19;
  }

  reset(angle) {
    this.angle = angle;
    this.target = angle;
    this.angularVelocity = 0;
    this.keys.q = false;
    this.keys.e = false;
  }

  step(dt) {
    const turn = (this.keys.e ? 1 : 0) - (this.keys.q ? 1 : 0);
    if (turn !== 0) this.target += turn * 1.35 * dt;
    // A heavy board: the tilt angle eases toward the target with spring and damping.
    const diff = this.target - this.angle;
    this.angularVelocity += (diff * 26 - this.angularVelocity * 7.5) * dt;
    this.angle += this.angularVelocity * dt;
  }

  vector() {
    return { x: Math.cos(this.angle), y: Math.sin(this.angle) };
  }

  // Camera rotation that keeps gravity pointing down the screen, so the board visibly tilts.
  boardRotation() {
    return DOWN - this.angle;
  }

  tiltDegrees() {
    let d = ((this.angle - DOWN) * 180 / Math.PI) % 360;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return d;
  }
}

export const BOARD_MARGIN = 70;

export function boardCorners() {
  const w = WORLD.width, h = WORLD.height, m = BOARD_MARGIN;
  return [
    { x: -m, y: -m }, { x: w + m, y: -m },
    { x: w + m, y: h + m }, { x: -m, y: h + m }
  ];
}
