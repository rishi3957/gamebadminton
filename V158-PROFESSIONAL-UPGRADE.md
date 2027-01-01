# V158 professional tournament upgrade

Independently authored OnlyBadminton Arena improvements, retaining the V157 four-factor swipe HUD, control presets, Locker, training, casual rooms, scoring, replay and existing venues. No proprietary AERIS code or assets were added.

## Features

- **Opponent roster:** six fictional profiles, original illustrated portraits, nationalities and a selected rival's actual 3D studio preview. The selected player's cached rig and kit are applied in Quick Play; standard training, circuit and online appearance remain independent. Tactical scoring, shot pace, reaction, recovery and repeat-shot adaptation differ by rival, but all strokes obey the same contact and scoring rules.
- **Venues:** four new original architecture types (Malaysia, Birmingham, Copenhagen, Hangzhou) alongside Centre Court, New Delhi, Jakarta, Seoul, Tokyo, Alpine Lake and Ocean Coast. Distinct crowds, entrances, led boards, flags, lighting and outdoor scenery; original court dimensions and fixed match graphics preserved.
- **Motion:** source rig knee-axis and outsole fitting, layered Mixamo action poses and wrist continuity. See V158-ATHLETE-MOTION-QA.md for native pose measurements and remaining limitations.
- **Input:** optional right aim stick for touch Buttons mode, standard browser Gamepad controls, existing keyboard and Swipe controls maintained. The local and casual online host paths validate shot eligibility and aim. Physical controller hardware was not available to the test environment.
- **Shuttle/rallies:** contact-plan-relative timing/stance for modern inputs and a faster numerically equivalent drag/crossing solver. Full actual Expert match with an automated measured-input driver produced a longest 85-contact rally; see V158-PHYSICS-QA.md. This is not a guaranteed rally length or a human playability claim.
- **Broadcast:** live rear, diagonal, sideline, overhead and action views, active venue and actual match/game-point labels, synchronized court scoreboards, revised entrance framing, actual positive/negative end reactions, unchanged replay/skip functionality.
- **Rendering:** no repeated hidden stadium rendering under the opaque career menu after warmup. The separate 3D avatar/rival preview renders on demand; match return keeps the selected quality and native 3D. Native software WebGL tests verify appearance/rendering behavior, not hardware-specific mobile FPS or latency.

## Verification

Focused tests exercise live browser roster selection and real 3D material/rig appearance, all four new venues in High desktop / Low mobile / Lite, actual four-rail swipe interaction, gamepad browser API fixture and touch aim, real online guest inputs, full Expert rallies, native athlete poses, 5 live camera modes and 14 replay views, actual intro/score/end-state behavior and hidden menu GPU budget. Unit and integration tests maintain deterministic simulation, legacy control/serve compatibility, power calibration, legal scoring and input validation. Model data is unchanged; only source rig fitting and visual behavior were updated.

The combined release passed the full `npm test` suite after refreshing obsolete fixture paths and aligning camera regression with the new bounded high-shuttle framing. Integrated browser tests passed all four source-rig motion audits, 5 viewport-size swipe HUD tests, desktop/portrait/landscape standard gamepad fixtures, real 3D rival palette/model switching, all five native in-flight camera views, and the full 85-contact rally match.
