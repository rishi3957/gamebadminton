# V50 truthful court presentation

Exact base: V49 public main `d30bd8112e3df1dd6be90759e3499e5605facef1`,
tree `2249657e527b9dc960d3d3fb6690401e6312fa22`. Standalone River slice;
no main merge. Reference concepts supplied by Arrow, implemented as
original geometry and styles, with no third-party game assets or music.

## Changes

- A broken cyan ring tracks the **actual current server** in the ready
  phase. Subtle source service box plus stronger diagonal receiving
  target are calculated from existing serving-side/score parity and
  singles/doubles dimensions. They disappear when play starts.
- A separate ground ring and center dot are recorded only at the actual
  terminal shuttle sample, not a predicted trajectory/receive zone.
  Cyan IN, coral OUT, amber service/other ground fault. Midair tape
  collision does not create a ground landing result. Point/message and
  contact marker semantics are unchanged; drill callout also includes
  explicit result text when a real ground outcome exists.
- Athlete-side status chip reads actual jump height/timers, lunge/dive,
  racket readiness, local cooldown, fatigue (numeric stamina <30),
  movement and serve state. AIRBORNE requires real root height; recovery
  is explicitly action-specific (does not claim all controls are locked).
  Existing true release grades and power show in a short-lived separate
  line after actual contact. No grade produced merely because the
  predicted receive zone is green or a player holds a button.
- Labels are pointer-transparent and positioned only where they fit in
  canvas bounds without clipping or covering live controls/HUD rectangles;
  otherwise the established top HUD/result callout remains available.
  Ground geometry is never moved to invent a convenient visual location.
  Existing V49 independent circular action controls remain identical.
- Both WebGL and Lite use the same world location/geometry meaning.
  Replay render hides the live overlays. Ready/pause/menu/result clears
  stale chips. Guest only displays a ground result when the existing
  accepted host snapshot records a flight-to-point transition, an
  explicit ground outcome reason, and ground endpoint coordinates;
  generic/ambiguous or missing snapshots do not invent a landing.
  No multiplayer schema, network input, camera, movement, pose, stamina,
  scoring or contact-eligibility edits.

## Test method

`node tests/court-presentation.mjs`, `npm test`,
`tests/v50-court-presentation-browser.cjs` (normal and `ARENA_LITE=1`),
`tests/unboxed-touch-browser.cjs` (compare V49 geometry),
`tests/compact-hud-browser.cjs`, `tests/compact-marker-camera.cjs`.
Actual offline normal/practice runtime, native touch and real simulated
shuttle events; no fabricated positions or contact windows. Browser
device viewports are emulated, not physical phones; no hardware FPS or
live multiplayer claim. Screenshots retain V49 badge until integration
owner increments version.

## Actual results

- WebGL and Lite each passed real 390×844 native scenarios. Initial doubles
  server slot 0 ring centered at (1.35, 2.70), source box center
  (1.525, 3.96), target (-1.525, -3.96), both 3.05×3.96 m. The next
  actual serving side/score parity validated; singles used 2.59×4.72 m
  source/target boxes. Holding the native joystick into the wrong service
  half produced real SERVICE FAULT, with the amber ring at the actual
  shuttle endpoint, without changing the legal shaded boxes.
- Actual IN endpoint (-0.1214, 4.6126) m; WebGL actual OUT endpoint
  (2.0950, -7.3522) m. Ring center exactly matched the event snapshot's
  shuttle X/Z; no contact marker present during the result.
- Native jump observed AIRBORNE; LUNGE followed by LUNGE RECOVERY
  after actual timer expiry. Actual held/released forehand carried a
  real release timing grade and numeric power; overcharge caused a real
  OUT. Low-stamina presentation threshold tested separately in helper.
- Four native WebGL sizes (320×568, 390×844, 568×320, 844×390):
  8 ready and 14 rally hit targets per size, no overlap/shrink or blocked
  controls, two-thumb native hold/release/reset, open court gaps.
- Actual compact HUD/rotation passed; 320×568 marker multi-feed
  49 defense +94 smash samples, zero unsafe/overlap, min 2.084px positive
  clearance. 390×844 and 844×390 had 26 and 86 samples respectively,
  zero control overlaps and zero compact pitch; the portrait heading
  threshold is not applied to landscape. Existing camera gestures pass.
- Browser evidence: `tests/evidence/v50-court-presentation`.
  Engine harnesses rewrite the new import to a file URL for existing
  data-URL test execution; this is test plumbing only.
