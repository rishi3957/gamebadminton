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

## Follow-up: actual candidate fields and laptop HUD
Candidate `getGraphics()` fields are read when available: nativeDpr, maxScale,
clarityFloor, backingWidth/Height, cssWidth/Height, detail. Older versions
fall back to canvas/DOM only and report unavailable limits/detail honestly.
`ARENA_REQUIRE_CLARITY_API=1 node tests/graphics-clarity-browser.cjs`
requires candidate fields and checks them against the actual visible canvas,
not just the labels. No renderer mutation.

Desktop Chromium WebGL at 1067×720 reproduced a real V45 visible-KEYS HUD
collision: central scoreboard obscured stamina/rally telemetry. Compact
desktop CSS now reserves distinct left and right columns; immersive mode
retains its court HUD and legend badges get actual line-box space.
`node tests/desktop-hud-browser.cjs` passed all four ready/flight × immersive/
clickable-keys stages. Scoreboard and telemetry overlap area = 0; all stage HUD
bounds and 4 or 15 actual clickable button hit tests passed; all 8 immersive
key badges within footer. Evidence: `tests/evidence/v46-desktop-hud/`.
No claims about Mac hardware or V46 renderer until integrated check.

## Arrow's exact candidate validation (local only)
Combined River UI/HUD commit `01ac9cf` with Arrow's Slack patch exactly.
Patch SHA-256 `242c214a81d94ef60c5073d132a65a1e8f2e4715e78e3d5a4188b8d7e08a57e5`;
resulting game.js git blob `312099bfc48672575fe36f30870b23ae268689e4`.
No Arrow source is included in this PR; QA used a detached local worktree.
Strict renderer API gate PASS:
- DPR2, Auto settings sample 585×1198 vs 780×1598 (75%, performance detail),
  High 780×1598 (100%, full detail), Low 273×559 (35%, performance).
- High persists reload, portrait→landscape target 1688×712 equals actual
  High buffer (100%); Lite reports its actual 844×356 and 50% separate from
  saved High, reset returns auto. Native DPR 2, maxScale 2, clarityFloor 1.2
  matched API and UI; no page errors. Auto is a settings sample, not sustained
  in-match floor proof.
- 1067×720 actual WebGL, immersive/KEYS ready/flight all PASS; zero overlap,
  all 4/15 visible buttons hit, 8 legend badges within footer.
- Evidence in `tests/evidence/v46-exact-candidate/`; no main changes.
- Final CSS column refinement verified independently on the same candidate
  at 390×844 and resized 320×568 DPR2: all five pairs remain inside the card,
  labels at least 91 CSS px, no horizontal overflow and actual buffer/target
  reflow updates. `node tests/graphics-clarity-compact.cjs` PASS. At 320 client
  court 320×523, actual auto 480×784 versus display target 640×1046.
