# Arena V75: reference-led backhand stroke upgrade

Reference: Rishi's supplied public Badminton GO reel https://www.instagram.com/reel/Dhjq941sc4k/ (38.6 s, viewed muted on December 30, 2026). Observations: deep left-court chase with racket up, plant before charge; the chest turns away from net through the rear overhead load, racket cocked near the opposite shoulder, elbow leads then wrist releases, free hand counterbalances, body recovers toward net. Lower/mid-court AI backhand shown as compact punch with a lateral plant, unlike a rear-overhead shot. No third-party assets, motion files, code or audio imported; all poses are original biomechanical guides.

## Implementation
- Three rear overhead variants sustain a visibly greater shoulder turn in load and contact (~128° authored load, distinct from compact drive), with an across-body elevated elbow, racket lag, and controlled return to court-facing stance.
- Clear carries the racket up; smash uses a fast lower exit; drop checks the swing. The existing exact contact solver remains authoritative and earlier rear-specific anticipation guides the racket continuously toward actual shuttle position.
- Existing lower-body world-space foot locks, ordinary movement, AI/local shot selection, stamina, collision, timing windows, serve and shuttle flight are not altered. Mid-court drive and low lift retain their compact technique.
- Also includes the V75 trick-input preference/capability maintenance candidate, described separately.

## Native tests (isolated V74-based animation candidate)
Real seed 42 WebGL feeds with original input and actual shuttle contact, not synthetic calls to pose the athlete; native 3D shot QA:
| rear stroke | max prep shoulder turn | contact turn (magnitude) | tip error | planted samples | max planted drift | prep-to-impact racket gap |
|---|---:|---:|---:|---:|---:|---:|
| Clear | 122.15° | 79.58° | 1.070 mm | 201 | 1.28e-10 m | 40.1 mm |
| Smash | 122.20° | 74.48° | 1.696 mm | 195 | 1.19e-10 m | 46.6 mm |
| Drop | 122.11° | 80.73° | 1.099 mm | 202 | 9.26e-11 m | 40.7 mm |

All three recovered to neutral, remained within continuity limits and preserved locked feet. Numerical regression guards validate high load/lag, clear-vs-smash release, mid-court punch compactness, and recovery. Reference fidelity is a subjective visual comparison, not exact animation parity. Physical phone hardware not tested.

## Integrated test results
The final V75 runtime with the training-input fix and cache keys passed `npm test`, real Lite touch ordinary return, and actual native 3D behind-the-back trick with 0.20 mm tip error and matching legal landing. In the exact candidate integrated native rear backhand census (all three passed strict threshold of 110° preparation, 70° at contact):
- Clear 122.15° preparation, 79.58° impact, 0.183 mm error, 199 planted samples.
- Smash 122.20° preparation, 74.48° impact, 0.641 mm error, 222 planted samples.
- Drop 122.13° preparation, 80.73° impact, 1.089 mm error, 196 planted samples.
All recovered; preparation-to-contact tip steps 38.8–42.5 mm. Baseline native peak shoulder turn 95.51° (different actual contact height; no claim of identical geometry). Candidate clear load maintained >90° body turn for 13 ticks versus six in baseline; >110° for eight candidate ticks and zero baseline ticks. No claim of pixel-perfect reference or natural-rally frequency.

## Final retained 0.42-second reference refinement
The 0.35-second candidate was then extended to a 0.42-second *visual-only* preparation for the three rear backhand variants (ordinary strokes and gameplay timing windows unchanged). The candidate's elbow-loaded phase below 90° grew from three fixed ticks to five, about 67 ms versus 34 ms, and maximum clear hand step fell from 226 to 152 mm in the matched native drill. Three isolated exact runtime native gates passed: peak shoulder turn 123.45–123.52°, contact error 1.07, 1.70 and 1.81 mm; planted feet and racket continuity retained. Racket/grip diagnostics remained safe at contact. This longer preparation is the final animation, not the 0.35-second intermediate.

Final integrated `.42` strict real rear-contact recheck passed all three: actual preparation peaks 123.49°, 123.52°, 123.45°, impact turn 79.58°, 74.48°, 80.73°, contact errors 1.775, 2.106, 1.808 mm respectively; 578 planted samples, maximum drift 1.85e-10 m. Actual mobile landscape CDP touch BH OVERHEAD DROP also passed, normal legal contact. An initial native census accepted a low (1.61 m) ordinary backhand as a rear clear and failed its rear-turn assertion; strict harness now requires the intended real visual variant, with earlier still-physical input to hit high instead of a late low ball. Full final npm suite passed. No physical hit-window change.
