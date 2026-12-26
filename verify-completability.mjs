// verify-completability.mjs — proves the full Tilt Atlas objective can be finished under real physics.
// Steers the shared gravity vector (as Q/E or mouse wheel would) to seat globes I, II and III in order
// and verifies the socket lock order and the three-globe win state.

import { GravityTilt, DOWN } from './game/src/gravityTilt.js';
import { createGlobes, seatedCount, socketOpen, stepGlobes } from './game/src/globePhysics.js';
import { createCargo, stepCargo } from './game/src/riverAndCargo.js';
import { SOCKETS, CRATERS } from './game/src/worldMap.js';

const dt = 1 / 60;
const gravity = new GravityTilt(DOWN - 0.72);
const globes = createGlobes();
const cargo = createCargo();

function assert(cond, msg) {
  if (!cond) throw new Error('COMPLETABILITY FAILED: ' + msg);
}

assert(socketOpen(SOCKETS[0], globes), 'Socket I must be open at the start');
assert(!socketOpen(SOCKETS[1], globes), 'Socket II must start locked');
assert(!socketOpen(SOCKETS[2], globes), 'Socket III must start locked');
assert(seatedCount(globes) === 0, 'No globe starts seated');

for (let i = 0; i < 3; i++) {
  const socket = SOCKETS[i];
  assert(socketOpen(socket, globes), `Socket ${i + 1} must unlock before globe ${i + 1} can seat`);
  let steps = 0;
  while (!globes[i].seated && steps < 3600) {
    const g = globes[i];
    gravity.target = Math.atan2(socket.y - g.y, socket.x - g.x);
    gravity.step(dt);
    const vec = gravity.vector();
    stepGlobes(globes, vec, dt);
    stepCargo(cargo, vec, dt, globes);
    steps++;
  }
  console.log(`Globe ${i + 1} (${CRATERS[i].region}) seated: ${globes[i].seated}, steps ${steps} (${(steps * dt).toFixed(1)}s), at (${globes[i].x.toFixed(0)}, ${globes[i].y.toFixed(0)})`);
  assert(globes[i].seated, `Globe ${i + 1} could not reach socket ${i + 1}`);
  assert(seatedCount(globes) === i + 1, `Expected ${i + 1} seated globes`);
  if (seatedCount(globes) < 2) assert(!socketOpen(SOCKETS[2], globes), 'Socket III must stay locked until two globes are seated');
}

assert(seatedCount(globes) === 3, 'Win state (3 seated globes) did not trigger');
console.log('COMPLETABILITY PASSED: all 3 globes seated, socket III unlock order correct, win state reached');
