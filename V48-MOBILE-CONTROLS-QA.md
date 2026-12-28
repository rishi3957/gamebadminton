# V48 original independent mobile controls
Baseline: released V47 main 1ee5111, source tree 0124a689.
Reference: [official Badminton GO How to Play](https://badmintongo.live/how-to-play.html),
accessed Dec 28 2026. Actual guest page loaded in cloud browser but explicitly
reported 3D graphics unavailable. The public guide's rendered court screenshot
is a desktop view, not a mobile run. Its phone/tablet controls section confirms
left stick, isolated Short/Flick serve actions, distinct rally and movement
actions and customizable touch placement. Exact BGL mobile coordinates were
not observed. No reference source inspection, downloaded assets or copied
artwork. The proposed mobile arrangement is our original ergonomic interpretation
of this functional reference and Rishi's explicit unboxed-button requirement.

CSS-only layout (no HTML IDs, JS, keyboard bindings, camera, model, physics or
network state changes). Left stick between individual lunge/dive and sprint/split
pills; independently staggered right shot buttons, primary backhand/forehand
on the lower reachable edge, smash next to them. Landscape uses two compact
rows with primary pair and smash near lower right. Jump/BH modifier remain
separate; Short/Flick use reachable lower locations with existing labels and
larger prior hit sizes. No shared boxed control panel or click-capturing
wrapper: only interactive targets are hit regions. Score, stamina, power,
timing/callout and formation telemetry retained. Active Split and other
latched action feedback remains visible. Existing no-zoom/text-selection
rules unchanged.

Real normal seeded doubles WebGL, four viewports, local software browser:
320x568, 390x844, 568x320, 844x390. Before/after screenshots and report JSON
in `tests/evidence/v48-unboxed-controls/`. Each 8 ready / 14 flight control
target center hit, all targets inside viewport and pairwise nonoverlapping.
Every target width/height remains >= actual baseline tolerance .6px, including
larger serve/assist targets; movement actions increased height. Native two-thumb
joystick plus held serve shot, genuine charge indicator synchronized with power,
release enters flight and resets joystick. Incoming marker center clear of
all controls (320 stays above the existing heading guard). Group backgrounds,
shadows and pointer events absent; sampled open-court gaps per rally (6px grid)
509/625/542/546 vs zero baseline. Actual keyboard handlers untouched.
`node tests/unboxed-touch-browser.cjs` PASS with `ARENA_TOUCH_COMPARE`
pointed at the actual baseline report. Baseline invocation `ARENA_ROOT=...`
`ARENA_TOUCH_BASELINE=1`. Fresh actual browser per viewport, not fake touch.
No hardware performance or exact reference parity claim.

Existing actual `compact-hud-browser.cjs` PASS through orientation change,
preserving same match and active controls. Existing actual
`compact-marker-camera.cjs` PASS: 48 defense +125 deep smash samples at
320x568, zero unsafe and zero control overlaps, minimum extra clearance
2.087px, explicit zoom bypass/recenter. At 390x844 27 defense samples and
844x390 64 deep smash samples, zero control overlaps and zero compact pitch
(the portrait heading safety condition is not applicable to landscape).
Marker raw rows retained. No camera logic changed.
Full `npm test` PASS (exit 0).
