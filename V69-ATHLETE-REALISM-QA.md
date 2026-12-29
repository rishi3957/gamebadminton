# V69 — Calibrated athletic ready pose, real hand-parent racket and full-body motion

## Native ready calibration
The actual licensed male and female skinned rigs are retained to preserve their calibrated body dimensions, hand anatomy, court-shoe sole geometry and collision/contact authority. Render-only body balance is calibrated against the real two-link thigh/shin lengths and immutable world-space ankle locks instead of an arbitrary constant hip height. The ready carriage now transitions into the footwork and shot preparation, not a static T-pose.

Actual V68 ready receive had knee flexion around 50–57°. Native browser V69 medians (degrees):
| Actor | Left knee | Right knee | Forward torso lean |
| --- | ---: | ---: | ---: |
| Male human | 21.68 | 23.54 | 12.07 |
| Male AI | 21.77 | 23.17 | 12.39 |
| Female human | 21.54 | 23.42 | 12.07 |
| AI in female match | 21.63 | 23.63 | 12.23 |

12 actual settled ready samples per group; .476m stance is 1.363× shoulder width; off hand .29m ahead, wrist near chest, handle .134–.138m above chest and tip above/forward; planted ankle target drift near machine precision. The test uses actual normal ready receiving and guided receiving, not pose injection. Native male/female model screenshots inspected; both visible.

## Sportswear and racket
- Region-aware skin, knit fabric and rubber PBR roughness, antialiased fabric micro-normal, wristbands and ankle socks. Male jersey/shorts and female original fitted athletic clothing remain licensed; hand/skin and shoe topology are untouched, cosmetic colors retained.
- CC0 racket's original 4,392 triangles, surface coordinates and native grip geometry retained; original texture detail adds carbon-shaft, tapered cone/T-joint, wrapped grip accents, and 72 actual string-end grommets (864 small triangles, one extra material). Grip dimensions and calibrated .63 local impact center unchanged. Reproducible asset script and provenance included.
- Racket now truly parented under RightHand, with existing physically solved stringbed position/quaternion and exact .86 world scale maintained. Two independent 240-pose numeric checks confirm root-parent vs hand-parent transform equivalence below .001mm. Replay retains both bone-local and backwards-compatible root-local pose, restores actual contact after cinematic rendering.

## Footwork and swings
- Free locomotion root remains more directly net-facing; hip/chest counter-rotate naturally, lower limbs distinguish forward/diagonal chase, sideways chasse, backward low steps and rear crossover using measured court velocity. Existing split-step micro-hop and exact world-space plant scheduler retained. Expanded directional tests show zero planted drift and actual shoe separation. Lower exhausted swing height ~47mm vs normal110mm in same 1.5m/s fixture, no plant drift.
- Deep low-lunge lead anchor moved closer under bent knee, trailing toe lower/longer, true planted anchor retained; swing/serve physics and real contact eligibility unchanged.
- Original overhead backscratch, torso arch, progressive hip→torso→elbow→hand→shaft phases; high rear-backhand elbow and smooth cross-body follow-through. Distinct smash and checked-drop release. Preview now uses wrist-centered spherical guide rather than interpolating through opposing vectors, while true impact IK remains exact. No protected third-party clips or music copied.
- Existing match-wide stamina, recovery charges, net-cord, score/referee and online protocol unchanged. V69 changes are visual and equipment only.

Native animation measurements and final release gate: see continuation below.

### Actual stroke validation
Final native smash: full loaded shaft .377m below wrist and .436m behind, elbow .259m above shoulder, actual stringbed contact error 1.95mm, face plane error 0°, maximum anatomical wrist 72.77°, 188 planted samples max drift 1.1e-10m. Earlier linear ramp had 79° smash/113° drop one-frame release flip; spherical release reduced these to 43.1°/40.6° (actual contacts 1.66/1.27mm). Final earlier backscratch restores deeper shaft lag with 50.4° max observed smash rotation. Actual earlier rear backhand smash contact1.66mm and face0°. These are input-driven simulation/renderer checks, not motion-capture recordings or a claim of visual identity with another game.
