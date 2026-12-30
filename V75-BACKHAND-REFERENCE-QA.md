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
