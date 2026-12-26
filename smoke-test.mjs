// smoke-test.mjs — normal-load browser smoke test for Tilt Atlas (Node 22, no external packages).
// Starts a local static server and headless Chrome, loads game/index.html with NO query parameters,
// captures every console error and uncaught exception, simulates several seconds of movement and
// Q/E tilt, and exits non-zero if anything fails.
//
//   node smoke-test.mjs [--screenshot path/to/cover.jpg]

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const chromePaths = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
];
const chrome = chromePaths.find(p => exists(p));
if (!chrome) throw new Error('Chrome not found; install desktop Chrome');

function exists(p) {
  try { return statSync(p).isFile(); } catch { return false; }
}
import { statSync } from 'node:fs';

const args = process.argv.slice(2);
const shotArg = args.indexOf('--screenshot');
const screenshotPath = shotArg === -1 ? null : resolve(args[shotArg + 1]);

const port = 8099;
const debugPort = 9333;
const profile = mkdtempSync(join(tmpdir(), 'tilt-atlas-smoke-'));

// Static audit: every class method called on state objects must actually exist on the prototype.
const [{ GravityTilt }, { Traveller }, { GameAudio }, { objectiveLines }] = await Promise.all([
  import('./game/src/gravityTilt.js'),
  import('./game/src/characterAndCart.js'),
  import('./game/src/audio.js'),
  import('./game/src/hudAndTask.js')
]);
const requiredMethods = {
  GravityTilt: ['step', 'handleKey', 'handleWheel', 'reset', 'vector', 'boardRotation', 'tiltDegrees'],
  Traveller: ['step', 'handleKey', 'toggleMount', 'reset'],
  GameAudio: ['ensure', 'update', 'chime']
};
for (const [name, methods] of Object.entries(requiredMethods)) {
  const proto = ({ GravityTilt, Traveller, GameAudio })[name].prototype;
  for (const m of methods) {
    if (typeof proto[m] !== 'function') throw new Error(`method audit: ${name}.${m} is missing`);
  }
}
const traveller = new Traveller();
if (typeof traveller.step !== 'function') throw new Error('method audit: Traveller instance shadows step()');

// Verify objectiveLines logic across game states.
const mockGlobes = [
  { seated: false }, { seated: false }, { seated: false }
];
if (objectiveLines({ globes: mockGlobes }).footer !== 'RULE: SOCKET III UNLOCKS AFTER I & II') throw new Error('objectiveLines failure at 0 seated');
mockGlobes[0].seated = true; mockGlobes[1].seated = true;
if (objectiveLines({ globes: mockGlobes }).footer !== 'ALL SOCKETS OPEN — ROLL CORAL III HOME') throw new Error('objectiveLines failure at 2 seated');
mockGlobes[2].seated = true;
if (objectiveLines({ globes: mockGlobes }).footer !== 'COMPLETE · ALL THREE GLOBES SEATED') throw new Error('objectiveLines failure at 3 seated');
mockGlobes[0].seated = false; mockGlobes[1].seated = false;
if (objectiveLines({ globes: mockGlobes }).footer !== 'CORAL III SEATED — ROLL AMBER I TO SOCKET I') throw new Error('objectiveLines failure when III seated before I/II');

console.log('METHOD AUDIT & OBJECTIVE LOGIC ok');

const server = spawn(process.execPath, [join(here, 'serve.ts'), '--port', String(port)], { stdio: 'ignore' });
const browser = spawn(chrome, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--force-device-scale-factor=1', '--window-size=1280,720',
  `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, 'about:blank'
], { stdio: 'ignore' });

const wait = ms => new Promise(r => setTimeout(r, ms));
let ws;
try {
  let target;
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      target = list.find(t => t.type === 'page');
      if (target) break;
    } catch { /* still starting */ }
    await wait(150);
  }
  if (!target) throw new Error('Chrome DevTools endpoint did not start');

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      errors.push('exception: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push('console.error: ' + msg.params.args.map(a => a.value ?? a.description).join(' '));
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      errors.push('log: ' + msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const n = ++id;
    pending.set(n, { res, rej });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const key = (type, code, keyName, vk) => send('Input.dispatchKeyEvent', {
    type: type === 'keyDown' ? 'rawKeyDown' : type,
    code, key: keyName, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk
  });
  const readState = async () => {
    const r = await send('Runtime.evaluate', {
      expression: `JSON.stringify({
        ready: window.__tiltAtlasReady === true,
        search: location.search,
        title: document.title,
        angle: window.__tiltAtlas?.gravity.angle,
        tiltDegrees: window.__tiltAtlas?.gravity.tiltDegrees(),
        x: window.__tiltAtlas?.traveller.x,
        y: window.__tiltAtlas?.traveller.y,
        globe0x: window.__tiltAtlas?.globes[0].x,
        globe0y: window.__tiltAtlas?.globes[0].y
      })`,
      returnByValue: true
    });
    return JSON.parse(r.result.value);
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  // Plain normal load, no screenshot mode or query parameters.
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/` });
  await wait(1800);
  const before = await readState();
  if (!before.ready) throw new Error('game did not become ready on normal load');
  if (before.search !== '') throw new Error('normal load unexpectedly had query parameters');

  // Check that real pixels were drawn (not a black page).
  const pixels = await send('Runtime.evaluate', {
    expression: `(() => {
      const c = document.getElementById('atlas');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const set = new Set();
      for (let i = 0; i < d.length; i += 4 * 97) set.add((d[i] << 16) | (d[i+1] << 8) | d[i+2]);
      return set.size;
    })()`,
    returnByValue: true
  });
  if (pixels.result.value < 20) throw new Error(`canvas looks blank (${pixels.result.value} distinct sampled colours)`);

  if (screenshotPath) {
    const cap = await send('Page.captureScreenshot', { format: 'jpeg', quality: 86 });
    writeFileSync(screenshotPath, Buffer.from(cap.data, 'base64'));
    console.log('SCREENSHOT', screenshotPath);
  }

  // Several seconds of real keyboard play: D to walk right, Q to tilt, E to tilt back, F to mount, W/S to move.
  await key('keyDown', 'KeyD', 'd', 68);
  await key('keyDown', 'KeyQ', 'q', 81);
  await wait(2200);
  await key('keyUp', 'KeyQ', 'q', 81);
  await key('keyDown', 'KeyE', 'e', 69);
  await wait(1800);
  await key('keyUp', 'KeyE', 'e', 69);
  await key('keyUp', 'KeyD', 'd', 68);
  await key('keyDown', 'KeyF', 'f', 70);
  await key('keyUp', 'KeyF', 'f', 70);
  await key('keyDown', 'KeyW', 'w', 87);
  await wait(1200);
  await key('keyUp', 'KeyW', 'w', 87);
  await wait(300);
  const after = await readState();
  const moved = Math.hypot(after.x - before.x, after.y - before.y);
  const tiltDelta = Math.abs(after.tiltDegrees - before.tiltDegrees);
  const globeMoved = Math.hypot(after.globe0x - before.globe0x, after.globe0y - before.globe0y);
  console.log('NORMAL LOAD', JSON.stringify(before));
  console.log('AFTER PLAY', JSON.stringify(after));
  console.log('MOVED', moved.toFixed(1), 'TILT_DELTA_DEG', tiltDelta.toFixed(1), 'GLOBE_MOVED', globeMoved.toFixed(1), 'DISTINCT_COLOURS', pixels.result.value);
  if (moved < 10) throw new Error('character did not move');
  if (tiltDelta < 5) throw new Error('Q/E tilt did not change gravity');
  if (globeMoved < 10) throw new Error('globe did not roll under gravity');
  if (errors.length) throw new Error('console errors:\n' + errors.join('\n'));
  console.log('SMOKE TEST PASSED: 0 console errors, normal load renders, character moves, Q/E tilt works, globe rolls');
} finally {
  if (ws) ws.close();
  browser.kill();
  server.kill();
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
}
