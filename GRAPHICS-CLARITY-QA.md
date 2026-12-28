# Graphics clarity settings
UI-only change on released V45 main `4787360`. No changes to game.js,
quality defaults, adaptation, camera, physics, assets or network state.
Shows the measured court canvas backing pixels, display target (CSS court size
times current device pixel ratio), and the smaller per-axis density percentage.
This is density, not image quality or pixel area percentage. The dashboard FPS
is a current renderer sample, not a hardware or gameplay benchmark.
Quality choices keep the existing auto/high/low values and persistence. Lite
labels its simpler 2D renderer rather than claiming high-quality 3D.

Real local Chromium, DPR 2, synthetic mobile viewport (software WebGL):
- Portrait 390 × 844: auto/high 448 × 918 vs display target 780 × 1598 (57%);
  low 273 × 559 (35%). High still warns of a renderer cap, accurately.
- High persists after reload; actual landscape resize 970 × 409 vs 1688 × 712
  (57%). Lite 844 × 356 vs 1688 × 712 (50%) with high preference retained;
  reset returns auto. Zero page errors.
- The test independently reads actual canvas dimensions, DPR, and visible UI.
  Its assertions intentionally do not pin V45 resolution caps so V46 can
  independently improve render density. Screenshots and report in
  `tests/evidence/v46-clarity/` are V45 baseline plus this UI, NOT V46 renderer proof.
- `npm test` passed. `node tests/graphics-clarity-browser.cjs` passed.
