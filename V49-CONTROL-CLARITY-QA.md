# V49 mobile action hierarchy and feedback

Base: exact V48 main `1e90d80fa2181df1c80d3e952c3b4ecaab5839d4`.
Scope: original HUD layout and presentation only. Reference concepts supplied by
Arrow (independent round actions, larger power pad, forehand above, backhand
lower-left, separate movement actions and contextual soft shots). No copied
artwork, source code, audio, or exact third-party layout.

## What changed

- Smash is the largest individual action at the lower right, forehand above,
  backhand lower-left. Drive is offset from smash; net/drop remain accessible.
  Serve controls remain the original two actionable Short/Flick inputs.
- Court-overlay groups stay unboxed and pointer-transparent. Existing IDs,
  handlers, hold/release, backhand slide combo, and keyboard controls are intact.
- The existing valid contact marker drives contextual visual emphasis and a
  textual heading: high contact = HIT NOW; low contact = SOFT NOW. Net and drop
  are emphasized near the net, only drop away from the net. Feedback resets when
  the real contact window closes, pauses, or leaves play. No input is disabled
  by a recommendation, and no predicted eligibility is treated as actual.
- Existing athlete-relative charge gauge is wider, percentage larger, with
  actual sweet band, low/overcharge colors and selected button outline. Stamina
  retains numeric percentage and fill; low/critical colors are presentation
  thresholds only (not action gates). Dashed split cooldown retains V48 state.
- No motion, pose, contact, timing, physics, scoring, camera or audio changes.
  The camera's existing dynamic compact heading bounds continue to apply.
- The smallest landscape meter widens to prevent overlap with the shot heading.
  No main merge or user release in this slice.

## Reproduction

Run in a checkout with Playwright/Chromium available, using the existing
`tests/unboxed-touch-browser.cjs` and V48 baseline report, plus
`tests/v49-touch-feedback-browser.cjs`, `tests/compact-marker-camera.cjs`,
and `npm test`. All browser tests are local simulated offline game sessions
with actual WebGL rendering and native touch dispatch. No production accounts,
ranked matches, or hardware performance claims.

Evidence is in `tests/evidence/v49-control-clarity`. Screenshots intentionally
show the V48 badge because the version and release cache keys are integration
owner's responsibility.

Real 390×844 contact windows: high 1.928m created attack/HIT NOW, returned
to SHOTS on late; net drill 1.487m created net/SOFT NOW, returned to SHOTS on
reach. Native BH MOD toggled SMASH ↔ BH SMASH; native Jump produced JUMP SMASH
and stamina 92%, then restored SMASH after landing. No fake contact injection.

| Viewport | Smash target | Ready / rally targets | Open court gap hits in rally |
|---|---:|---:|---:|
| 320×568 | 69×69 | 8 / 14 | 543 |
| 390×844 | 73×73 | 8 / 14 | 651 |
| 568×320 | 72×72 | 8 / 14 | 618 |
| 844×390 | 72×72 | 8 / 14 | 631 |

All four: native joystick + held serve, matching visible power percentage,
real release to flight, gauge hidden and joystick recentered; no target
overlap, no shrunk V48 target, no group input interception, no score/meter
or meter/heading overlap, zero page errors. This simulator does not certify
physical touchscreen ergonomics or performance.

Compact marker: 44 defense and 114 smash samples at 320×568; all above
the existing heading safe zone, zero control-center overlaps, min 2.081 px
extra clearance. Real zoom and recenter passed.
390×844 defense: 30 samples, no overlap, zero camera pitch correction.
844×390 smash: 66 samples, no overlap and zero pitch correction; the
portrait heading-height bound is not applicable to landscape.
Full compact-marker runner and npm test passed.
