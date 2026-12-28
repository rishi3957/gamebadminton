# Portrait sports HUD visual polish
Base: River compact camera PR #7 (2e54d18), itself exact V42 854c92c.
Arrow's later integrated worktree is not required for the paint-only diff.
Use this incremental commit independently after PR #7. Portrait-only CSS:
coherent score broadcast panel, grouped stats strip, clear stamina, shot
instrument, and distinct tactile shot pads; original navy/teal/lime colors.
All original score, stamina/rally/top-smash, timing, power, contact,
flight, callout, formation and controls remain; no layout or gameplay change.

Actual Chromium 143 software WebGL, emulated mobile normal/manual seeded
21-point doubles games, before/after same setup. Actual dual touch joystick
+ flick serve; incoming flight screen. 10 ready / 16 active-flight controls
at **each** viewport; all active centers hit. Every target x/y/width/height
matched exactly (0px delta) across before/after; score/telemetry and shot
meter/callout remained separate. No increased HUD bounding area in sampled
screens; no changes to stage, camera or court. Landscape computed paint
identical. Live render timing differs (do not compare pixels as if fixed).

| Viewport | Before | After |
|---|---|---|
| 320×568 | [Screenshot](before-320.png) | [Screenshot](after-320.png) |
| 390×844 | [Screenshot](before-390.png) | [Screenshot](after-390.png) |
| 844×390 (negative control) | [Screenshot](before-844.png) | [Screenshot](after-844.png) |

[Actual touch charge on 320](after-320-charge.png) — dual-touch hold
showed the separate live gauge and matching power percentage; releasing
serves and removes the gauge, in all three sizes. On-screen gauge and
overcharge behavior remain actual, no simulated score/charge values.

PR7 deep-smash smoke repeated after skin: 127 actual sampled incoming
frames, zero below safe bound and zero touch-target overlap; fixed seed
marker world unchanged. [Report](deep-ring.json).

[Before geometry/paint](before.json) · [After](after.json) ·
[After charge](after-charge.json)

No physical-device or final integration claim. Full npm test PASS.
Reproduce with Playwright and Chromium:
```sh
ARENA_ROOT=/path/to/2e54d18 CHROMIUM_PATH=/path/to/chromium HUD_ARTIFACTS=/tmp/hud-before node tests/sports-hud-browser.cjs
CHROMIUM_PATH=/path/to/chromium HUD_ARTIFACTS=/tmp/hud-after HUD_BASELINE_REPORT=/tmp/hud-before/report.json node tests/sports-hud-browser.cjs
HUD_CHARGE_ONLY=1 CHROMIUM_PATH=/path/to/chromium node tests/sports-hud-browser.cjs
MARKER_SCENARIO=320-smash CHROMIUM_PATH=/path/to/chromium node tests/compact-marker-camera.cjs
```
No main/Pages or physics changes.
