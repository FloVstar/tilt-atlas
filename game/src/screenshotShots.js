// screenshotShots.js — deterministic viewpoints used to capture real browser screenshots.

import { DOWN } from './gravityTilt.js';
import { SOCKETS } from './worldMap.js';
import { stepGlobes } from './globePhysics.js';
import { stepCargo } from './riverAndCargo.js';

export const SHOT_NAMES = ['cover', 'river', 'orchard', 'quarry'];
let shotName = null;

export function loadShots() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('shot');
  if (name && SHOT_NAMES.includes(name)) shotName = name;
}

export function activeShot() {
  return shotName;
}

export function applyShot(name, state) {
  if (!SHOT_NAMES.includes(name)) return;
  state.shotMode = name;
  const g = state.gravity;
  const t = state.traveller;

  if (name === 'cover') {
    g.reset(DOWN + 0.72);
    t.mounted = false;
    t.x = 770; t.y = 990; t.vx = 0; t.vy = 0; t.facing = 0.6;
    t.cart = { x: 845, y: 1045, vx: 0, vy: 0, angle: 0.7 };
    state.globes[0].x = 790; state.globes[0].y = 940;
    state.globes[0].vx = 150; state.globes[0].vy = 140;
    state.globes[0].spin = 1.3;
    state.camera.x = 820; state.camera.y = 1010; state.camera.zoom = 0.66;
  } else if (name === 'river') {
    g.reset(DOWN - 0.88);
    t.mounted = true;
    t.cart = { x: 1350, y: 960, vx: -90, vy: 130, angle: -0.9 };
    t.x = 1350; t.y = 960;
    state.globes[1].x = 1890; state.globes[1].y = 790;
    state.globes[1].vx = 40; state.globes[1].vy = 150; state.globes[1].spin = 2.1;
    state.camera.x = 1560; state.camera.y = 880; state.camera.zoom = 0.62;
  } else if (name === 'orchard') {
    g.reset(DOWN + 0.42);
    t.mounted = false;
    t.x = 1970; t.y = 1180; t.vx = 0; t.vy = 0; t.facing = 0.2;
    t.cart = { x: 2040, y: 1245, vx: 0, vy: 0, angle: 0.4 };
    state.globes[0].x = SOCKETS[0].x; state.globes[0].y = SOCKETS[0].y; state.globes[0].seated = true;
    state.globes[1].x = SOCKETS[1].x; state.globes[1].y = SOCKETS[1].y; state.globes[1].seated = true;
    state.globes[2].x = 2750; state.globes[2].y = 620;
    state.camera.x = 1990; state.camera.y = 1180; state.camera.zoom = 0.65;
  } else if (name === 'quarry') {
    g.reset(DOWN + 0.62);
    t.mounted = true;
    t.cart = { x: 2920, y: 1330, vx: 100, vy: 120, angle: 0.75 };
    t.x = 2920; t.y = 1330;
    state.globes[0].x = SOCKETS[0].x; state.globes[0].y = SOCKETS[0].y; state.globes[0].seated = true;
    state.globes[1].x = SOCKETS[1].x; state.globes[1].y = SOCKETS[1].y; state.globes[1].seated = true;
    state.globes[2].x = 3020; state.globes[2].y = 1440;
    state.globes[2].vx = 110; state.globes[2].vy = 100; state.globes[2].spin = 3.4;
    state.camera.x = 2990; state.camera.y = 1400; state.camera.zoom = 0.66;
  }
  // Let cargo drift into a natural pile for the still.
  for (let i = 0; i < 45; i++) {
    stepCargo(state.cargo, g.vector(), 1 / 60, state.globes);
    stepGlobes(state.globes, g.vector(), 1 / 60);
  }
  state.camera.rotation = g.boardRotation();
}
