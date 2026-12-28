# Local normal-match AI movement continuity

Baseline: `b05ed1ada65f8c21a09943a425730b0b6950c530` (combined V42 candidate). Scope is AI doubles cover/recovery/separation only, not shared moveActor, manual footwork, referee, CPU receiver contact logic, clock, rendering or tactics.

## Reproduction

Run `node tests/ai-movement-continuity.mjs` on this branch. To observe baseline, copy the test to the exact baseline checkout's tests directory and run with `--observe-baseline`. The test loads the real game.js with mock DOM, instruments each drive's actual position displacement, and steps the normal match at 25 ms, target 7, auto-footwork human controller using clear/drop/drive/smash in a fixed rotation, both modes, difficulties 0/1/2, seeds 1/321/442 (18 full games). Only continuous same-point flight ticks are sampled for speed and overlap, excluding setup/point resets.

The old doubles AI executes cover/recovery and separation each with a full tick, so total movement exceeds configured speed and the latter call overwrites the actual velocity. On exact baseline Hard partner reaches 6.611m/s against 5.85m/s. This is not teleportation, but movement budget and animation-velocity inconsistency.

| Measure | Baseline | Simple residual cap (rejected) | Residual cap + reserve (selected) |
|---|---:|---:|---:|
| Net-displacement speed over cap | 69 | 0 | 0 |
| Sum of actual drive distances over cap | 233 | 0 | 0 |
| Velocity mismatch (> .01m/s) | 233 | 0 | 0 |
| Peak AI speed m/s | 6.611 | 5.850 | 5.850 |
| Doubles teammate <.78m | 214 | 208 | 220 |
| Doubles teammate <.40m | 66 | 77 | 60 |
| Pair-flight ticks measured | 85,630 | 74,610 | 85,614 |
| Legal, non-intentional-miss AI receiver flights (doubles) | 779 | 663 | 779 |
| Actual return on those flights | 755 | 642 | 755 |

The selected cap preserves actual receiver opportunities and returns in every seeded game, with all 18 scores and AI contact counts unchanged. Hard seeds deep-overlap counts 30/14/21 become 26/13/19; Medium seed442 1→2. Shallow overlap increases slightly (0.250%→0.257%); deep overlap decreases (0.077%→0.070%). This is not a collision-free guarantee. A simple residual cap without earlier reserve reduces path and velocity errors but changes one Hard seed from 180 to 67 AI contacts and increases deep-overlap rate, so it is not selected. The reserve allows available separation speed to remain 2.4m/s when nearby cover/recovery would otherwise consume it.

All five CPU tactical families remain present per difficulty; shortest same-actor repeated contact interval across same point stays .50s; maximum same-family streak stays 10 (not necessarily same target), so this patch does not claim changed tactical intelligence. Shot counts (clear/drop/drive/net/smash) are Easy 16/31/16/6/26; Medium 30/118/43/27/108 → 30/117/44/27/108; Hard 55/297/103/166/182 unchanged. No claim of hardware-GPU/mobile performance or player-level realism.

Regression checks all seeded games complete, no over-budget displacement/path, aggregate velocity, bounded deep overlap and preserved actual receiver return availability.
