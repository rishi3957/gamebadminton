# Post-V41 CPU tactics: descending-smash acceptance

The original CPU could label a rising trajectory a smash. Reproduced with an Easy singles CPU at (-2.4, 2.15, -1) m, opponent forward-right (1.9, 1.5), seed 442. The actual CPU tactical selector chose a smash whose initial vertical velocity was +0.506 m/s; net crossing was above contact height. The fix rejects nominally upward or tape-blocked smash candidates, rechecks selected smash after the same skill-dependent aim error, and falls back to the best non-smash candidate without rerolling the error. No player-shot, movement, rendering or clock rule changed.

## Reproducibility

Run `node tests/ai-tactics-sample.mjs` on this branch. For the before measurement, use a separate checkout of the V41 candidate `a1d1204`, copy only `tests/ai-tactics-sample.mjs` into its tests folder, and run `node tests/ai-tactics-sample.mjs --observe-baseline`. Both execute the actual game module with a mocked DOM and the same seeded CPU selector / drag solver. The flag only disables the post-fix invariant to record the legacy violation.

Each of the 1,800 independent scenarios starts a fresh 21-point match, placing both opponents forward (singles human x=1.9,z=1.5; doubles partner x=-1.9,z=1.5). The CPU position equals the shuttle contact x,z. Cartesian matrix: modes singles/doubles, difficulty 0/1/2/3, contact z=-1,-2,-3.5,-5.5,-6.2 m, y=.6,1.1,1.6,2.15,2.35 m, x=-2.4,0,2.4 m, seeds 1,321,442. These are synthetic selector coverage cases (including high/low heights for boundary robustness), not frequencies measured during actual matches.

| Outcome | V41 candidate | Post-fix |
| --- | ---: | ---: |
| Scenarios | 1,800 | 1,800 |
| Clearly rising smashes (vy > 0.10 m/s or crossing > contact + 0.05 m) | 37 | 0 |
| Unsuitable smashes (vy >= 0, absent crossing or net at <=1.55 m) | 48 | 0 |
| Smash selections | 594 | 552 |
| Drive selections | 486 | 528 |
| Clear selections | 537 | 537 |
| Drop selections | 183 | 183 |
| Ordinary net/out outcomes, all shots | 114 | 105 |

The front-opponent grid did not select net shots: this is a context-specific choice, not a general absence. The separate 256-case regression in `tests/core-regression.mjs` varies opponent depths 1.5/5.5 m and includes all five tactical shot families (clear, drive, drop, net, smash), 84 viable smashes and 6 ordinary faults after the fix. Skill-dependent reaction, miss, precision and selection-rank fields remain unchanged. The change deliberately does not guarantee that every AI shot lands in.

**Positive actual launch control:** Hard singles (difficulty 2), contact (-2.4,2.35,-3.5) m, seed 1, same forward opponent. Both before and after choose smash, planned duration 0.6458 s; the actual CPU launch has vy=-4.8132 m/s, net crossing y=1.8076 m (>1.55 m), landing (-2.4283,0.0351,4.5744) m within singles bounds. The script verifies the genuine launch matches the planned landing. These are engine-model values, not real athlete/measurement calibration.

Full `npm test` passes, including manual-keys engine normal AI singles 21–0 (56 player returns, longest rally 24), doubles 21–1 (81 player and 20 partner returns, longest rally 26). Those matches use actual game logic/DOM events served by a mocked DOM, not real browser/device play. Actual browser verification remains unavailable locally (Chromium executable absent; permitted distribution download denied). Keep this separate from V41 until Arrow's integration and browser retest.
