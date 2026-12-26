// main.js — boots Tilt Atlas, runs the fixed-step world simulation and draws the frame.

import { GravityTilt, DOWN } from './gravityTilt.js';
import { createGlobes, seatedCount, stepGlobes } from './globePhysics.js';
import { createCargo, stepCargo } from './riverAndCargo.js';
import { Traveller } from './characterAndCart.js';
import { loadShots, applyShot, activeShot } from './screenshotShots.js';
import {
  buildContours, drawDesk, beginBoard, endBoard, drawBoardBase,
  drawTerrainRelief, drawRoute, drawRiver, drawScenery, drawLandmarks,
  drawCratersAndSockets, drawCargo, drawGlobes, drawTraveller
} from './renderWorld.js';
import { drawContourMinimap } from './contourMinimap.js';
import { drawHud } from './hudAndTask.js';
import { GameAudio } from './audio.js';

loadShots();

const canvas = document.getElementById('atlas');
const ctx = canvas.getContext('2d');
const contours = buildContours();
const audio = new GameAudio();

const state = {
  gravity: new GravityTilt(DOWN - 0.72),
  globes: createGlobes(),
  cargo: createCargo(),
  traveller: new Traveller(),
  camera: { x: 880, y: 1020, zoom: 0.62, rotation: DOWN - (DOWN - 0.72) },
  time: 0,
  shotMode: null
};
window.__tiltAtlas = state;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

const shot = activeShot();
if (shot) applyShot(shot, state);

window.addEventListener('keydown', (e) => {
  if (state.shotMode) return;
  audio.ensure();
  if (['KeyQ', 'KeyE', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  state.gravity.handleKey(e.code, true);
  state.traveller.handleKey(e.code, true);
  if (e.code === 'KeyF' && !e.repeat) state.traveller.toggleMount();
});
window.addEventListener('keyup', (e) => {
  state.gravity.handleKey(e.code, false);
  state.traveller.handleKey(e.code, false);
});
window.addEventListener('wheel', (e) => {
  if (state.shotMode) return;
  audio.ensure();
  e.preventDefault();
  state.gravity.handleWheel(e.deltaY);
}, { passive: false });
window.addEventListener('pointerdown', () => audio.ensure());

function step(dt) {
  state.time += dt;
  state.gravity.step(dt);
  const g = state.gravity.vector();
  state.traveller.step(dt, g);
  stepGlobes(state.globes, g, dt, state.traveller);
  stepCargo(state.cargo, g, dt, state.globes);

  const t = state.traveller;
  state.camera.x += (t.x - state.camera.x) * Math.min(1, dt * 3.2);
  state.camera.y += (t.y - state.camera.y) * Math.min(1, dt * 3.2);
  const targetRot = state.gravity.boardRotation();
  let diff = targetRot - state.camera.rotation;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  state.camera.rotation += diff * Math.min(1, dt * 4.5);

  const speed = Math.max(
    Math.hypot(t.vx, t.vy),
    ...state.globes.map(b => Math.hypot(b.vx, b.vy))
  );
  audio.update(speed, state.gravity.angularVelocity, seatedCount(state.globes));
}

function draw() {
  const w = canvas.width, h = canvas.height;
  const g = state.gravity.vector();
  drawDesk(ctx, w, h, state.camera.rotation);
  beginBoard(ctx, state.camera, w, h);
  drawBoardBase(ctx, state.camera.rotation, state.gravity);
  drawTerrainRelief(ctx, contours, state.gravity);
  drawRoute(ctx);
  drawRiver(ctx, g, state.time);
  drawScenery(ctx, state.gravity, state.time);
  drawLandmarks(ctx, state.gravity, state.time);
  drawCratersAndSockets(ctx, state.globes, state.time, state.gravity);
  drawCargo(ctx, state.cargo, state.gravity);
  drawGlobes(ctx, state.globes, g, state.time);
  drawTraveller(ctx, state.traveller, state.time, state.gravity);
  endBoard(ctx);
  drawContourMinimap(ctx, w, h, state, contours);
  drawHud(ctx, w, h, state);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.shotMode) step(dt);
  draw();
  window.__tiltAtlasReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
