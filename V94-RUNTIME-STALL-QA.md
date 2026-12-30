# V94 runtime stall and recovery

The reported device failure is not yet directly reproduced. Two concrete engine vulnerabilities were reproduced in Chromium/SwiftShader via **controlled QA faults** (no real-user device, no production connection):

- Host physics and outbound snapshots relied solely on requestAnimationFrame. Holding the host's tick callback while leaving the browser event loop alive froze baseline V93 at tick 13 and one snapshot for 1.4 seconds. V94's host-only watchdog advanced 30→114 ticks and 5→19 snapshots during the same 1.4 seconds without RAF. It shares the monotonic frame clock and bounded fixed-step accumulator; it cannot advance a truly suspended/closed browser.
- A single deliberately thrown non-context WebGL render error stopped the baseline frame loop permanently (tick 24→24). V94 recovered without reload, changed only session graphics quality when necessary, advanced tick 18→31, and restored actual 3D rendering. Three repeated renderer errors during a host match backed off and used the real compatibility renderer without detaching the original input canvas, then restored 3D graphics; host tick 59→210, snapshots 10→36. No uncaught browser errors on V94.
- A deliberate simulation error does not retry a partially applied authoritative step. V94 stops the game clock and offers explicit restart/quit while the scheduler continues. User input is cleared, score remains unchanged, restart starts a new match. Repeated renderer errors remain visible in local bounded diagnostics, not silently suppressed.
- Local native WebGL context-loss safety remains separate: offline freeze/recovery requires explicit resume; online keeps authoritative physics while the temporary compatibility view preserves visibility until GPU restoration. The fallback canvas is pointer-events:none; all original swipe and button handlers remain on the real court surface.

Replay retention has both a 12,000/6,000 frame maximum and a conservative estimated 48/24 MiB byte envelope (desktop/coarse pointer). Heavy bone/racket-ribbon frames trigger progressive downsampling; every scored point's first/final frames and winning clip remain. These estimates are not exact browser heap measurements. A synthetic pressure test using native-shaped typed arrays retained all 95 point clips with estimated peak 4,191,104 bytes under a 4,194,304 byte test limit. Lite's moving-camera background now reuses its backing Canvas rather than allocating another full-sized canvas each time.

Local diagnostics: `Arena.getRuntimeStatus()` exposes frame stage, tick, bounded most recent error, error count, host watchdog count, render retry/fallback state and context-loss state. No external reporting, user data, unbounded logs or frame history retained by the diagnostic itself.

Run:
- `ARENA_BASELINE=1 node tests/v94-runtime-browser.cjs` (controlled baseline reproduction)
- `node tests/v94-runtime-browser.cjs` (controlled native recovery)
- `node tests/v94-replay-memory.mjs` (byte budget, point retention)
- `node tests/v94-memory-browser.cjs` (native sustained doubles recording and replay)
- `node tests/v93-match-replay.mjs` (existing archive invariants)
- `node tests/browser-webgl-recovery.cjs` (existing native context recovery)

## Measured sustained native run

One actual low-quality native doubles best-of-three match (21 points, mobile 844×390 viewport, 60Hz fixed-step acceleration) completed 73 scored points, 8,571 replay samples and 2,902 archived frames. Archive estimated retention was 19,027,552 of 25,165,824 bytes. Mean observed estimate was 6,561 bytes per native frame, including 1,938 bytes of exact packed typed-array payload; maximum 7,088 estimated / 2,352 typed bytes. At the V93 count-only caps, this real frame shape projects approximately 39.4 MB mobile / 78.7 MB desktop estimated archive retention. Chrome post-GC JS heap measured 8.26 MB before → 35.14 MB after the match (not GPU/process memory). Full match replay, opponent POV, terminal seek, exit and immutable score passed; no uncaught page errors or spontaneous native failure. These results establish a memory-pressure risk, not a confirmed device OOM.

The existing actual `WEBGL_lose_context` regression also passed: offline lost/restored tick 101 unchanged, stale held charge cancelled, explicit resume continued at tick 113; online host tick 14→28 during loss remained unpaused. Zero page errors.
