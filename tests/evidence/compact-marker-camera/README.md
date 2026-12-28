# Compact portrait Action camera ring safe zone (base 854c92c)
Read-only baseline and isolated camera/projection change. Actual Chromium 143
software WebGL, default zoom, fixed seed 5 manual defense/deep smash drills.
No simulated input/state, physics, score, marker world, controls or other
viewport changes. Camera-only temporary pitch uses measured shot heading
top minus 12 px (bounds cached), guarantees the minimum correction immediately,
eases surplus down, and skips noncompact/non-Action/explicit zoom-in modes.

| Scenario | Before: center overlaps controls | After | Below 12px safe bound after |
|---|---:|---:|---:|
| 320×568 defense, 4 sampled feeds | 34/43 | 0/41 | 0/41 |
| 320×568 deep smash, 5 sampled feeds | 103/127 | 0/123 | 0/123 |
| 390×844 defense negative control | 0/24 | 0/28 | not applicable |
| 844×390 smash negative control | 0/59 | 0/67 | not applicable |

Sample counts depend on real renderer timing. All corresponding sampled
feed marker world coordinates matched exactly before/after (4 defense, 5 smash,
2 portrait control, 3 landscape control). Minimum extra clearance beyond
the prescribed 12px margin: 2.13px defense, 2.06px smash. Max applied pitch:
3.70° defense, 13.50° deep smash. Noncompact correction exactly zero. Actual
wheel handler zoom-in bypass and recenter tested; no cameraZoom change from
the new function. No local head/foot projection left screen in those compact
sample frames. At deepest feeds tilting down raises upper court/opponent
relative to HUD; inspect screenshots in final visual gate rather than claiming
whole court framing unchanged. No physical device claim.

[Before defense](before-defense.png) / [After defense](after-defense.png)
[Before deep smash](before-smash.png) / [After deep smash](after-smash.png)
[Baseline report](baseline.json) / [Patched report](patched.json)

`npm test` PASS. Reproduce:
```sh
CHROMIUM_PATH=/path/to/chromium node tests/compact-marker-camera.cjs
ARENA_BASELINE=1 ARENA_ROOT=/path/to/exact-854c92c CHROMIUM_PATH=/path/to/chromium node tests/compact-marker-camera.cjs
```
Only game.js camera/projection plus test/evidence; candidate/main not changed.
