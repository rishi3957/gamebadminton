# V80 — Correct right-handed backhand rotation direction

The V79 shoulder turn audit used an unsigned angle: both native smash poses turned about 123° **toward the racket side**, so it could pass while the right shoulder moved away from the net.

V80 measures and applies signed Y rotation in the actor-local frame: +X is racket side, -Z faces the net, +Y is up. A positive local yaw moves the dominant right shoulder **forward** toward the net, and negative yaw is the established forehand load. The native rig's 180° model alignment and the rival's mirrored court orientation are not reasons to invert the sign a second time. One shared signed yaw helper drives hips, spine, chest and support knee directions. Backhand load, impact and recovery never reverse the authored coil onto the racket side; the more compact drive/lift/low-drop retain smaller, realistic turns. Corrected toe orientation follows the left-side crossover. The Lite/proxy rig uses the same sign.

The arm seed now gives the non-racket side high-elbow guide priority over the ordinary forehand pole during a backhand load. It does not change the physical contact position, arm length, stamina, scoring, shot classification or the V79 shuttle solver.

## Actual native signed measurements

| Actual gesture/receive | Signed peak shoulder turn | Racket contact error |
|---|---:|---:|
| Player rear overhead backhand smash, BH OFF, real touch | +123.86° | 3.51 mm |
| AI rear overhead backhand smash, controlled incoming clear and normal AI choice | +124.45° | 3.62 mm |
| Player normal forehand overhead clear | -45.13° | 1.98 mm |
| Player rear backhand clear | +124.08° | 1.34 mm |
| Player rear backhand drop | +123.80° | 0.94 mm |
| Player backhand drive | +14.79° | 1.00 mm |
| Player low backhand lift | +15.20° | 0.44 mm |
| Player low backhand drop | +15.81° | 0.14 mm |

At peak backhand smash preparation, the player's actual right elbow and wrist were on the non-racket side (actor-local X -0.270 m, -0.210 m), and the AI's were -0.259 m, -0.199 m. Their measured signed shoulder loads stayed positive and unwound toward the net; actual impact still occurs via the physical racket solver. Player's real 844×390 touch diagonal was PERFECT, legal and 7.016° down; the rival selected its own legal 15° attack on the controlled feed. The AI test seeds the incoming player launch and initial actor positions but never sets the rival's stroke, contact, or outgoing flight.

Separate real touch drill inputs validate the forehand versus five other backhand variants. The signed numeric gate covers all nine visual backhand families, both net orientations, opposite forehand loading and the pivot toe. Historical V43 contact reconstruction retains its exact recorded backhand release seed, rather than replacing the archived measurement with current V80 authoring.

Repeat:
```sh
npm test
ARENA_CHROMIUM=/path/to/chromium node tests/v78-integrated-native.cjs
ARENA_CHROMIUM=/path/to/chromium node tests/v79-backhand-native-ai.cjs
ARENA_CHROMIUM=/path/to/chromium node tests/v80-backhand-turn-native.cjs
```

Software WebGL fixed-step tests only, not physical handset or live competitive multiplayer QA. No change to gameplay physics, contact reach, or network authority.
