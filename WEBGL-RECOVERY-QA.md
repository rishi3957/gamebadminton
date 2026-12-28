# Offline WebGL context recovery (V42)
 
Baseline: public main commit `3e0f8e2`, package version 0.42.0. Tested its exact files
on a loopback HTTP server, not the V43 candidate. Synthetic local 7-point singles,
manual footwork, seeded rival, authentic WebGL model loaded in Chromium/SwiftShader,
960×640, low graphics. No real account, network game, production load or physical
GPU was used. The browser's real `WEBGL_lose_context` extension supplied native
loss and restore events during an incoming rally with movement and shot-charge
keys held. Sampled over 2.5 seconds of lost context, followed by screenshot and
restore. Exact starting ticks vary slightly with browser scheduling.
 
**Reproduction:** baseline continued simulation while the court was blank.
One run advanced from tick 103 (0–0, incoming rally, charged input) to tick 260
(0–1, ready) during the 2.5-second loss. It restored at tick 287. The user could
lose a point with no visible shuttle.
 
**Fix:** offline active phases pause on native loss (also check the context before
the next simulation step), clear held movement/charge/pointers and pending shot,
show a recovery-specific pause message, and disable resume/restart while graphics
are unavailable. Three.js performs its own context/resource restoration; after
the first successful render the existing pause controls become available, but
the match stays paused until explicit resume. No physics constants, AI, score
rules, referee, network transport or fallback renderer changed. Normal pause text
is restored on resume/restart/menu. Old keyboard auto-repeat cannot reactivate
a cancelled movement hold.
 
The browser gate checks frozen tick, score, shuttle, actors, elapsed simulation
time, marker visibility, charge cancellation, disabled resume (including Escape),
explicit continuation of the same match, no held-shot release or old-movement
acceleration, and no page errors. Screenshots show the blank baseline court,
frozen/recovering panel, restored court, and genuine court/athletes/contact ring
after resume. Local synthetic host guard verifies that an online-mode match
continues ticking without being paused by this offline-only safety change. This
is not a claim about a live referee or networked match.
 
All `npm test` suites passed. The existing `browser-graphics-mode.cjs` suite passed
selected Lite, return to genuine WebGL, and initial unavailable-WebGL mobile Lite
fallback with real serve. Physical device/browser GPU recovery remains untested.
 
Run:
 
```sh
ARENA_CHROMIUM=/path/to/chromium node tests/browser-webgl-recovery.cjs
ARENA_BASELINE=1 ARENA_SOURCE_ROOT=/path/to/v42-checkout \
  ARENA_CHROMIUM=/path/to/chromium node tests/browser-webgl-recovery.cjs
```
 
See [raw snapshots](tests/evidence/webgl-recovery/) and PNG screenshots.
`ARENA_ARTIFACTS` can select a different output directory.
