// characterAndCart.js — the traveller on foot and the two-wheeled handcart, both with weight and momentum.

import { CART_START, PLAYER_START, WORLD, slopeAt } from './worldMap.js';

export class Traveller {
  constructor() {
    this.x = PLAYER_START.x;
    this.y = PLAYER_START.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 0;
    this.stride = 0;
    this.mounted = false;
    this.cart = {
      x: CART_START.x,
      y: CART_START.y,
      vx: 0,
      vy: 0,
      angle: 0
    };
    this.keys = { w: false, a: false, s: false, d: false, space: false };
  }

  reset() {
    this.x = PLAYER_START.x;
    this.y = PLAYER_START.y;
    this.vx = 0;
    this.vy = 0;
    this.mounted = false;
    this.cart = { x: CART_START.x, y: CART_START.y, vx: 0, vy: 0, angle: 0 };
  }

  handleKey(code, down) {
    if (code === 'KeyW' || code === 'ArrowUp') this.keys.w = down;
    if (code === 'KeyS' || code === 'ArrowDown') this.keys.s = down;
    if (code === 'KeyA' || code === 'ArrowLeft') this.keys.a = down;
    if (code === 'KeyD' || code === 'ArrowRight') this.keys.d = down;
    if (code === 'Space') this.keys.space = down;
  }

  toggleMount() {
    if (this.mounted) {
      this.mounted = false;
      this.x = this.cart.x + 52;
      this.y = this.cart.y + 30;
      this.vx = this.cart.vx * 0.5;
      this.vy = this.cart.vy * 0.5;
    } else if (Math.hypot(this.x - this.cart.x, this.y - this.cart.y) < 110) {
      this.mounted = true;
      this.x = this.cart.x;
      this.y = this.cart.y;
    }
  }

  step(dt, gravity) {
    const ix = (this.keys.d ? 1 : 0) - (this.keys.a ? 1 : 0);
    const iy = (this.keys.s ? 1 : 0) - (this.keys.w ? 1 : 0);
    const pad = 24;

    if (this.mounted) {
      const c = this.cart;
      const slope = slopeAt(c.x, c.y);
      const braking = this.keys.space;
      // Player drive is much stronger than gravity drift, so WASD always wins even uphill.
      const DRIVE = 720;
      const DRIFT = 120;
      let ax = braking ? 0 : gravity.x * DRIFT - slope.gx * 100 + ix * DRIVE;
      let ay = braking ? 0 : gravity.y * DRIFT - slope.gy * 100 + iy * DRIVE;
      if (!braking && ix && iy) {
        const shrink = DRIVE * (1 - Math.SQRT1_2);
        ax -= ix * shrink;
        ay -= iy * shrink;
      }
      c.vx += ax * dt;
      c.vy += ay * dt;
      const drag = braking ? 8.0 : 1.8;
      c.vx -= c.vx * drag * dt;
      c.vy -= c.vy * drag * dt;
      const speed = Math.hypot(c.vx, c.vy);
      if (speed > 480) { c.vx = c.vx / speed * 480; c.vy = c.vy / speed * 480; }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (ix !== 0 || iy !== 0) {
        const targetAngle = Math.atan2(iy, ix);
        let diff = targetAngle - c.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        c.angle += diff * Math.min(1, dt * 8);
      } else if (speed > 25) {
        const velAngle = Math.atan2(c.vy, c.vx);
        let diff = velAngle - c.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        c.angle += diff * Math.min(1, dt * 5);
      }
      clamp(c, pad);
      this.x = c.x;
      this.y = c.y;
      this.vx = c.vx;
      this.vy = c.vy;
    } else {
      const slope = slopeAt(this.x, this.y);
      this.vx += (ix * 540 + gravity.x * 90 - slope.gx * 60) * dt;
      this.vy += (iy * 540 + gravity.y * 90 - slope.gy * 60) * dt;
      this.vx -= this.vx * 4.2 * dt;
      this.vy -= this.vy * 4.2 * dt;
      const speed = Math.hypot(this.vx, this.vy);
      if (speed > 250) { this.vx = this.vx / speed * 250; this.vy = this.vy / speed * 250; }
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      clamp(this, pad);
      if (speed > 20) {
        this.facing = Math.atan2(this.vy, this.vx);
        this.stride += speed * dt * 0.045;
      }
      // The handcart also drifts on its own when the board is tilted hard.
      const cs = slopeAt(this.cart.x, this.cart.y);
      this.cart.vx += (gravity.x * 150 - cs.gx * 80) * dt;
      this.cart.vy += (gravity.y * 150 - cs.gy * 80) * dt;
      this.cart.vx -= this.cart.vx * 2.2 * dt;
      this.cart.vy -= this.cart.vy * 2.2 * dt;
      this.cart.x += this.cart.vx * dt;
      this.cart.y += this.cart.vy * dt;
      clamp(this.cart, 34);
    }
  }
}

function clamp(body, pad) {
  if (body.x < pad) { body.x = pad; body.vx = Math.abs(body.vx) * 0.2; }
  if (body.x > WORLD.width - pad) { body.x = WORLD.width - pad; body.vx = -Math.abs(body.vx) * 0.2; }
  if (body.y < pad) { body.y = pad; body.vy = Math.abs(body.vy) * 0.2; }
  if (body.y > WORLD.height - pad) { body.y = WORLD.height - pad; body.vy = -Math.abs(body.vy) * 0.2; }
}
