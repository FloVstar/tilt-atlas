// verify-completability.mjs — proves the full Tilt Atlas objective can be finished under real physics.
// Steers the shared gravity vector (as Q/E or mouse wheel would) to seat globes I, II and III in order
// and verifies the socket lock order and the three-globe win state.

import { GravityTilt, DOWN } from './game/src/gravityTilt.js';
import { createGlobes, seatedCount, socketOpen, stepGlobes } from './game/src/globePhysics.js';
import { createCargo, stepCargo } from './game/src/riverAndCargo.js';
import { SOCKETS, CRATERS } from './game/src/worldMap.js';
import { Traveller } from './game/src/characterAndCart.js';

const dt = 1 / 60;
const gravity = new GravityTilt(DOWN - 0.72);
const globes = createGlobes();
const cargo = createCargo();
const traveller = new Traveller();

function assert(cond, msg) {
  if (!cond) throw new Error('COMPLETABILITY FAILED: ' + msg);
}

// Test v6 escort anchor: globe does NOT move from tilt when traveller is far away.
const initialX = globes[0].x, initialY = globes[0].y;
traveller.x = 0; traveller.y = 0; // far away
gravity.target = DOWN + 1.5;
for (let i = 0; i < 30; i++) {
  gravity.step(dt);
  stepGlobes(globes, gravity.vector(), dt, traveller);
}
assert(Math.hypot(globes[0].x - initialX, globes[0].y - initialY) < 1, 'Globe must not move when traveller is far away');

// Test v6 escort anchor: globe DOES move when traveller is close.
traveller.x = globes[0].x; traveller.y = globes[0].y; // right next to globe
for (let i = 0; i < 60; i++) {
  gravity.step(dt);
  stepGlobes(globes, gravity.vector(), dt, traveller);
}
assert(Math.hypot(globes[0].x - initialX, globes[0].y - initialY) > 5, 'Globe must move when traveller escorts it');

console.log('ESCORT PROXIMITY TESTS PASSED');

// Reset globes for full completion test
const globes2 = createGlobes();
const traveller2 = new Traveller();

assert(socketOpen(SOCKETS[0], globes2), 'Socket I must be open at the start');
assert(!socketOpen(SOCKETS[1], globes2), 'Socket II must start locked');
assert(!socketOpen(SOCKETS[2], globes2), 'Socket III must start locked');
assert(seatedCount(globes2) === 0, 'No globe starts seated');

for (let i = 0; i < 3; i++) {
  const socket = SOCKETS[i];
  assert(socketOpen(socket, globes2), `Socket ${i + 1} must unlock before globe ${i + 1} can seat`);
  let steps = 0;
  while (!globes2[i].seated && steps < 5000) {
    const g = globes2[i];
    gravity.target = Math.atan2(socket.y - g.y, socket.x - g.x);
    gravity.step(dt);
    const vec = gravity.vector();
    // Traveller escorts the globe and stands in socket when close
    traveller2.x = g.x + 20;
    traveller2.y = g.y + 20;
    stepGlobes(globes2, vec, dt, traveller2);
    // Move traveller to socket when globe gets near socket
    if (Math.hypot(socket.x - g.x, socket.y - g.y) < 160) {
      traveller2.x = socket.x;
      traveller2.y = socket.y;
    }
    stepCargo(cargo, vec, dt, globes2);
    steps++;
  }
  console.log(`Globe ${i + 1} (${CRATERS[i].region}) seated: ${globes2[i].seated}, steps ${steps} (${(steps * dt).toFixed(1)}s), at (${globes2[i].x.toFixed(0)}, ${globes2[i].y.toFixed(0)})`);
  assert(globes2[i].seated, `Globe ${i + 1} could not reach socket ${i + 1}`);
  assert(seatedCount(globes2) === i + 1, `Expected ${i + 1} seated globes`);
  if (seatedCount(globes2) < 2) assert(!socketOpen(SOCKETS[2], globes2), 'Socket III must stay locked until two globes are seated');
}

assert(seatedCount(globes2) === 3, 'Win state (3 seated globes) did not trigger');
console.log('COMPLETABILITY PASSED: all 3 globes escorted & seated, socket III unlock order correct, win state reached');
