# V133 renderer reliability

The earlier recovery notice was driven by a catch around **all** presentation work. A courtside animation, contact shadow or winning-shot visual exception could set the same recovery flag as a genuine WebGL render failure, freezing otherwise healthy offline play. Also, the vendored Three renderer pushes scene render-list and render-state stacks, but normally pops them only along the success path. A thrown draw callback left a stale stack depth on the next retry.

V133 makes a targeted local patch to the existing Three.js distribution (MIT license unchanged): the render method records the entering depths of both stacks and restores them and their current pointers in its exception path before rethrowing. Normal rendering is unchanged. The import map specifies one cache-busted runtime URL for the game and all its Three modules; do not import a second copy of Three.

- Independently retry optional presentation passes; a failure in one is not a failed court frame. A failed recorded winning-shot presentation returns to the real court immediately.
- Reset framebuffer, viewport, state and retry one failed main render *in the same frame*. Only genuinely failed primary and retry draws enter the safe waiting state. After five consecutive failed pairs, one controlled context rebuild per match is permitted; no repeated forced-loss loop.
- On actual WebGL loss, keep offline match score, shuttle, poses and timer frozen until the first healthy frame restores 3D, then automatically resume a previously running match. Preserve a deliberate user pause. Room authority/transport keep running online.
- Bound ordinary live draw submissions to 60 Hz, independent of 60 Hz physics and graphics mode. One intro backing allocation is capped by the existing pixel budget; no frame-rate-driven quality changes, no compatibility overlay.
- Local diagnostics: `Arena.getRuntimeStatus()` distinguishes optional failures, render retries, actual context losses/restorations and controlled rebuilds. No remote reporting.

`tests/v133-render-recovery-browser.cjs` intentionally injects controlled optional-effect and real-WebGL render stack exceptions (V132 baseline) and actual context loss/restoration. The user's particular GPU/driver has not been reproduced by this controlled test; a browser can still genuinely lose a context and must be permitted to restore it.
