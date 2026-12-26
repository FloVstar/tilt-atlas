# Tilt Atlas — progress

## Done
- Built the complete static 2D open-world game under `game/` with clearly split source modules: `worldMap.js`, `gravityTilt.js`, `globePhysics.js`, `riverAndCargo.js`, `characterAndCart.js`, `renderWorld.js`, `contourMinimap.js`, `hudAndTask.js`, `screenshotShots.js`, `audio.js`, `main.js`.
- Objective: roll three giant stone globes from craters into matching socket rings by tilting gravity; the final socket opens only after the first two are seated. Q/E and mouse wheel tilt, rivers and loose cargo slide, handcart ride with F, three regions (salt flats, terraced orchards, sunken quarry), contour minimap with route line, gravity dial in HUD.
- Captured four real browser screenshots (1280x720 JPEG, each under 256 KiB) in `screenshots/`.
- Created public GitHub repo `FloVstar/tilt-atlas` with MIT LICENSE, README badges and About set; local `main.ts` run writes `dossier.json`; kit `check` passes file/gate rows.

- Bundled transcripts (opencode session), passed `check --transcripts` (17 passed, 0 failed), and submitted v1 to `best-open-world-game-20261224-0000` as submission `01a2b039-0294-732f-9497-5d490185b152` at commit `c1cc8e68bdc5f32e3e8d7aba9c3b81d606217aba`. All intake checks passed, including `repo_readme`, `repo_about`, `security_audit` and transcript authorship (99.2%).

## v2 bug fix (normal load)
- Root cause of black normal load: `Traveller`'s constructor set `this.step = 0` (walk-cycle phase), shadowing the `Traveller.step(dt, gravity)` method, so the first frame threw `state.traveller.step is not a function`. Screenshot mode never called `step()`, which hid it. Renamed the property to `this.stride`.
- Second normal-load-only bug found during verification: `main.js` passed `state.gravity` (the tilt object) instead of the gravity vector `g` to `stepGlobes`, turning globe and cargo coordinates into `NaN`; fixed to `stepGlobes(state.globes, g, dt)`.
- Added `data:` favicon to stop 404 console noise, and `smoke-test.mjs` (method audit + plain-load browser run with simulated movement and Q/E tilt, failing on any console error).
- Verified via `node smoke-test.mjs --screenshot screenshots/01-cover.jpg`: 0 console errors, canvas renders, traveller moved ~497 px, tilt changed ~31°, globe rolled ~958 px. Cover screenshot now comes from a plain normal load with no query parameters.

- Bundled v2 transcripts, passed `check --transcripts` (17 passed, 0 failed), and submitted v2 as `01a2b043-5132-764b-aa83-8f21a693af9f` at commit `4ec851e4c81bfad1ac7090fca36037171ed15433`. Status: `scored, outcome not decided yet`, all intake checks pass.

## v3 readability and completability
- Harsh-judge audit of v2's four screenshots: globe/socket pairing was only numeric (no colour or symbol link), objective rows used low-contrast "GLOBE 1 → SOCKET 1" wording, the socket-III unlock rule was never stated on screen, route and landmark labels were faint, the traveller and cart had no labels, and the bottom controls bar clipped "SPACE: BRAKE".
- Added a shared colour + Roman-numeral code (`GLOBE_MARKS`: I AMBER, II TEAL, III CORAL) used consistently on globes, craters, sockets, minimap, legend and objective rows. Restated the objective and the socket-III unlock rule in the HUD, added dark high-contrast pill labels to the traveller ("YOU"), handcart, landmarks, craters, sockets and globes, thickened/darkened the route with direction chevrons, enlarged the contour atlas legend, and set the opening view so globe I, socket I, the traveller and the handcart all sit near the centre of the first screen.
- Added `verify-completability.mjs`: steers gravity to seat all three globes with real physics (2.6 s, 6.3 s, 0.3 s), checks socket locking order and the three-globe win state. Passed.
- Re-ran `smoke-test.mjs` on a plain normal load: 0 console errors, 0 exceptions, traveller moved ~565 px, tilt changed ~36°, globe rolled ~259 px and seated. Captured all four fresh 1280x720 JPEGs (147–158 KiB); cover comes from the plain normal load with no query parameters. Checked all HUD text widths and OCR of the final screenshots to confirm no clipping.

- Committed v3 at `eda009c9547385e6fdd7659d7d2f73b63535a572` and pushed to `main`; bundled transcripts, passed `check --transcripts` (17 passed, 0 failed, 99.3% authored), and submitted v3 as `01a2b050-4d17-711e-9a60-7bfb4f30991e`. Status: `checked, outcome not decided yet`, every validity check passes; grading is under way.

## v4 visual-only upgrade
- Human visual review of the v3 cover: HUD, objective, gravity arrow and minimap read well, but the scene was weak — traveller and handcart tiny, globe I like a small button, route like railway tracks, terrain flat and pale, tilt invisible except the HUD arrow, trees just green dots.
- Visual-only changes in `game/src/renderWorld.js` and `game/src/main.js` (no mechanics, physics, objective or control changes):
  - Scale: traveller drawn ~2.8x larger with explorer hat, coat, scarf, boots, dark outline and drop shadow (~83 px on screen); handcart 2.3x with plank bed, spoked wheels and handles; stone globes 1.9x collision radius (~104 px on screen) with radial stone shading, specular highlight, cracks, rotating colour inlay and heavy gravity-shifted shadow; socket collars enlarged to frame the giant globes.
  - Roads: replaced the dark-cased dashed/chevron route with a layered soft dirt path (shoulder, compacted centre, dust and pebbles), drawn beneath river, scenery, landmarks, cargo, globes and traveller.
  - Terrain: distinct colour washes and texture for salt flats (cracked crust plates, glints), orchards (grass patches, terrace lips, proper trees with trunks/branches/fruit and layered canopies leaning with gravity), and quarry (faceted rock clusters, benches); muddy riverbanks with leaning reeds and animated flow streaks.
  - Tilt in scene: directional ground shading gradient whose light sweeps with tilt plus downhill darkening, gravity-shifted shadows, leaning tree canopies and landmark pennant banners, sliding crates and barrels with motion streaks, river flow streaks, and dust plumes / swept trails behind rolling globes.
  - Cover composition: plain normal load shows globe I mid-roll with a dust trail (speed ~229), traveller and handcart nearby and clearly visible, socket I ring in frame, HUD arrow at -41° tilt. HUD and minimap untouched.
- `smoke-test.mjs` passed on plain normal load: 0 console errors, traveller moved 531 px, tilt changed 32°, globe rolled 256 px and seated, 3163 distinct sampled colours (v3: 861). `verify-completability.mjs` passed: all 3 globes seated (2.6 s / 6.3 s / 0.3 s), socket III unlock order and win state correct. Four fresh 1280x720 JPEGs captured (156–189 KiB), cover from plain normal load.

- Committed v4 at `0077bb66bd59b3626d0e99e0a7280f72c079593b` and pushed to `main`; bundled transcripts, passed `check --transcripts` (17 passed, 0 failed, 99.5% authored), and submitted v4 as `01a2b061-4245-718e-a52e-9fb502dff495` at 03:24Z (10:24 WIB, well before the 12:30 WIB target). Status: `checked, outcome not decided yet`, every validity check passes; grading is under way.

- Verified fixes for handcart WASD drive and objective text accuracy. Player can now drive the cart even against gravity using WASD, brakes with Space, and mounts/dismounts with F. Objective text and footer now correctly reflect game state and rules at all stages.
- Re-ran `smoke-test.mjs`: 0 console errors, 3150+ colours, movement and tilt confirmed. Static objective logic audit passed.
- Re-ran `verify-completability.mjs`: All 3 globes seated, socket III unlock logic correct.
- Captured fresh screenshots for v5.

- Committed v5 and pushed to `main`; bundled transcripts using:
  ```sh
  makefun bundle --repo . --out bundle.tar.gz --harness opencode --harness-version 2.0.0 --provider google --model google/gemini-3.5-flash-lite --effort default --instructions none --mcp none --gap system-prompt="opencode manages internal model prompts"
  ```
  and submitted successfully with:
  ```sh
  makefun submit --competition best-open-world-game-20261224-0000 --repo-url https://github.com/FloVstar/tilt-atlas --commit 43b799f57af4a752616e0641089cc4d6cc5aac5e --bundle bundle.tar.gz --keypair C:\Users\glost\Documents\makefun\wallet.json --yes --title "Tilt Atlas v5"
  ```
- Verified submission on the server via `makefun rounds`, confirming entry ID `01a2b0c0-b8ca-7117-8e75-b447e540916f`, title `"Tilt Atlas v5"`, and received time `2026-12-26T05:09:09.957Z`.
- **Important Rule**: Always reuse the existing agent `flovstar-opencode` and credentials store (`~/.makefun/credentials` / `wallet.json`), never register a new agent.

## v6 escort mechanic & loose object stabilization
- **Gravity Anchor (Escort Proximity)**: A globe only rolls from board tilt while the traveller is within an escort radius (`ESCORT_RADIUS = 260 px`), visualized with a subtle dashed ring around the traveller. Outside this radius, the globe stays anchored in place regardless of tilt.
- **Socket Latching**: A globe only seats and locks into a matching socket ring when the traveller is standing inside the socket zone (`SOCKET_LATCH_RADIUS = 75 px`). Otherwise, it rests in the ring unseated with HUD instructions to stand in the socket.
- **Loose Object Friction**: Increased drag and settling on loose crates and barrels so they slide briefly then settle, preventing infinite piling into corners.
- **HUD & Cover**: Updated objective and HUD text to reflect escort and socket latching requirements. Captured fresh cover screenshot showing the traveller near a rolling globe with the escort ring visible.
- **Tests**: Extended `smoke-test.mjs` and `verify-completability.mjs` to explicitly test that globes do not move when the traveller is far, roll when escorted, and latch only with the traveller present. All smoke and completability tests pass with 0 console errors.
- **Git**: Committed and pushed to `main`. Ready for submission upon approval.
