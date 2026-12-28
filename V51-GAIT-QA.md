# V51 — Original support-synchronised court gait

## Reference and scope

Private comparison only (official [Adobe Mixamo FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) and [Additional Terms](https://wwwimages2.adobe.com/content/dam/cc/en/legal/servicetou/Mixamo-Addl-Terms-en_US-20210623.pdf)): five user-authorized official Adobe Mixamo animation-only directional jog references, reviewed locally as aggregated joint-motion ranges. They are generic jogs, not badminton motion capture. None of their FBX bytes, sampled poses, converted skeleton tracks, time-series reference data, or reusable animations are included in the game patch. No machine-learning training was performed. Implemented game movement is independently authored from general movement observations and reads existing Arena foot locks.

Generic jog cycles lasted about 0.70–0.83s, corresponding to approximately 144–171 steps/min under a two-steps-per-cycle assumption. Lateral hip vertical excursion about 6–7cm with 5–6cm planar residual sway; rear/general jogging had larger excursions. Root-motion forward and lateral clips moved about 2.4–2.6m/s, far slower than Arena's existing 5.6m/s maximum normal control speed. Direct animation retargeting at full in-game speed would therefore either skate or exceed anatomical planted-foot reach. Generic jog arm swings also lower a badminton racket too far.

New authored support-phase offsets add a short pelvis dip/load and partial rise during each actual single-support swing, pelvis side transfer, gentle opposing hip/chest rotation and more off-arm counterbalance. Offsets return exactly to zero at swing endpoints, are toned down for short high-speed support runways, and are disabled on impact, serving, split, jump or reach; stroke preparation fades them out. Existing male/female 17-joint skeleton, foot scheduler, planted targets, movement authority, shot IK, racket datum, scoring, controls and physics are unchanged. No new assets.

## Source and pure gates

Baseline 1f7fbe73657547fa332c3f691939591136005dc6 (tree d291c349086d1967e60d81903249da17962b573e). Isolated authored patch SHA-256 a53bf76d23a7cbaaac9eb800c0a3f042bff65b9ffa685e0731f995a38647c0e4. Production changes assets/gait-dynamics.js, assets/pro-athlete.js, assets/body-balance.js; tests/gait-dynamics.mjs included in npm; tests/browser-gait-dynamics.cjs performs actual controls/renderer comparison, optional read-only test-only closeup capture.

Final npm test EXIT0. New pure gate: mirrored support symmetry, exact handover zero, prep fade and special-action gates, short-runway damping; range -2.8/+1.499cm vertical and ±2.2cm local side; max continuous .01 phase increment 0.00226 units.

## Actual game WebGL A/B

Real entrypoint on exact V50 baseline and final V51 authored candidate, manual touch joystick forward at ~1.568m/s and actual keyboard full-speed forward/lateral/rear/diagonal at 5.599m/s. 159 paired fixed ticks matched exact root position, velocity, foot-target swing ownership and world XYZ targets within 1e-7m. Same-state match is post-hoc on actual public game telemetry, not a replayed simulation of an external clip.

| Direction | Matched frames | Baseline → candidate pelvis vertical range (cm) | Baseline → candidate side sway (cm) | Late minus load pelvis rise (cm) |
|---|---:|---:|---:|---:|
| Walk | 48 | 3.19 → 4.94 | 2.16 → 3.58 | +0.24 → +1.45 |
| Forward | 30 | 3.46 → 4.89 | 2.18 → 4.51 | -1.33 → +0.58 |
| Side | 30 | 6.26 → 8.48 | 2.17 → 4.80 | -0.14 → +0.77 |
| Rear | 26 | 5.42 → 5.63 | 2.18 → 4.51 | -0.94 → +2.93 |
| Diagonal | 25 | 6.35 → 6.99 | 2.20 → 4.75 | +0.01 → +1.38 |

First draft rejected because side vertical range rose to 9.94cm. Runway attenuation reduced that to 8.48cm while retaining side sway. Side motion remains more vertical than generic jog reference, at over 2x root movement speed; this is not a claim of BGL parity. Existing real high-speed gameplay needs high short-step cadence to respect single support and fixed reach. Further substantive cadence overhaul would require a separate review of movement speed and aerial/stance tradeoffs rather than simply copying generic jog clips.

All five directional actual gates EXIT0: zero planted lock misses, max raw sampled lock error 1.315e-10m, true rendered sole min -0.807mm (within existing 8mm visual tolerance).

Strict actual left/right cadence and reversal (three repeats) EXIT0: 157 fixed single-support ticks / 0 dual; 123 actual airborne-single ticks /0 dual; no sampled plant drift or lock miss; maximum sampled locked-bone error 2.30e-10m.

Strict true sole EXIT0: ready +3.964/+3.425mm; jump 197 samples min +1.772mm, both airborne apex .678m; lunge 39 min +2.424mm; dive 77 min +.899mm.

Strict actual contact/anatomy EXIT0: 12 real poses; short serve 1.188mm, smash 1.519mm, backhand 0.550mm. Zero handle penetration; minimum grip clearance 2.470mm; max wrist bend 72.735 degrees, minimum sole -0.032mm, serve pinch max 5.44e-12m. Evidence is generated from the original game only. No external animation assets are included for distribution.

Strict actual anatomy/contact EXIT0: 12 real captured/replayed poses, short serve contact error 1.188mm, forehand smash 1.519mm, backhand 0.550mm; native max wrist 72.735°, min actual grip clearance +2.470mm, zero handle penetration, native free-hand serve pinch <=5.44e-12m, true sole minimum -0.032mm. This independently verifies that the new motion accents did not change the established grip/racket chain.
