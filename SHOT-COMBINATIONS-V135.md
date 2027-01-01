# OnlyBadminton Arena V135: contextual shot guide

There are **36 named normal and reach-assisted tactical variations** (28 standing/jumping, eight lunge/dive), plus four explicitly armed trick shots and continuous swipe service. They use five shared physical shot families (clear/lift, drop, net, drive, smash) and the original articulated stroke rig. They are not 36 entirely new animation clips. Left/straight/right placement is continuous rather than an extra fixed count.

## What selects a shot?

| Input or situation | Effect |
| --- | --- |
| Swipe length | Intentional displacement from the dead zone: compact <27%, long ≥60% of the calibrated full stroke. Longer gestures target farther away; very long strokes can go out. |
| Active swipe speed | Slow ≤0.65 screen-short-edge lengths/s; fast ≥1.05. Speed leads power; short fast and long slow are different. |
| Direction | ↑ clear/lift, ↓ attack, → drive, ← left/backhand intent, ↗ drop/slice, ↖ net/touch. Horizontal angle steers landing; the actual racket side is chosen from shuttle position. |
| Incoming trajectory | Actual sampled speed, descent angle, incoming smash/drive, and height determine pressure. A low fast incoming smash is normally blocked, lifted, or counter-driven rather than overhead-smashed. |
| Player position and movement | Front, mid, rear court, shuttle ahead/behind, racket side, distance to contact, and movement away from the contact determine the feasible stroke. An awkward stretch prefers a defensive return. |
| Active reach / jump | Auto Footwork may use a physically reachable lunge or dive when normal movement cannot arrive. Manual controls stay optional. A jump smash needs a real active jump and high contact. |
| Timing / stamina | Contact, stamina, court/net rules, correct doubles receiver, and shot recovery still apply. A swipe is not a guaranteed hit. |

## Swipe families and their conditions

| # | Variant | Main combination and actual contact |
| --- | --- | --- |
| 1 | Forehand Clear | ↑ medium-fast or long; high contact on racket side. |
| 2 | Backhand Clear | ↑/← long or brisk; high left-side contact. |
| 3 | Forehand Attacking Clear | Long fast ↑ on balanced high contact; flatter/deeper attacking arc. |
| 4 | Backhand Attacking Clear | Long fast ↑/← on high left-side midcourt contact, balanced. |
| 5 | Forehand Lift | Longer ↑ from a low racket-side shuttle, especially under pressure. |
| 6 | Backhand Lift | Longer ↑/← from a low left-side shuttle or pressure. |
| 7 | Forehand Overhead Drop | Soft ↗ or short controlled ↓ high on racket side. |
| 8 | Backhand Overhead Drop | Soft ↗/↓ high on left side. |
| 9 | Forehand Low Arm Drop | Short gentle ↗/side gesture, low/middle height, enough room to play a checked return. |
| 10 | Backhand Low Arm Drop | Same low checked stroke, actual left-side contact. |
| 11 | Forehand Slice Drop | Fast short/medium diagonal at balanced overhead racket-side contact without a long clear or deep attack. |
| 12 | Backhand Slice Drop | Fast short/medium diagonal at balanced overhead left-side contact outside rear court. |
| 13 | Forehand Drive | Medium/fast horizontal or strong chest-height return on racket side. |
| 14 | Backhand Drive | Horizontal/fast chest-height return on actual left side. |
| 15 | Forehand Counter Drive | Fast medium horizontal/downward return against pressure, chest-height and in reach. |
| 16 | Backhand Counter Drive | Same counterattack on actual left side. |
| 17 | Forehand Net Shot | Soft short ↖/↑ near the net, racket side. |
| 18 | Backhand Net Shot | Same gentle net touch on left side. |
| 19 | Forehand Defensive Block | Short/slow gesture against a fast or falling incoming shuttle, racket side. |
| 20 | Backhand Defensive Block | Same pressure absorption on actual left side. |
| 21 | Forehand Smash | Fast medium-long ↓ at feasible high balanced racket-side contact. |
| 22 | Backhand Smash | Fast ↓ at feasible high left-side contact. |
| 23 | Jump Smash | Jump before actual high racket-side contact, then fast ↓. |
| 24 | Forehand Net Kill | Fast ↓, above-tape shuttle close to net, ahead/in reach, racket side; compact drive motion and short attacking flight. |
| 25 | Backhand Net Kill | Same above-tape near-net attack on left side. |
| 26 | Rear Backhand Clear | Long/brisk ↑/← high in rear left court; original rear backhand pivot. |
| 27 | Rear Backhand Drop | Short/soft checked overhead drop in rear left court. |
| 28 | Rear Backhand Smash | Fast ↓ high in rear left court, balanced and not an impossible backward stretch. |

## Active reach variations (8)

Auto Footwork first compares ordinary running with lunge reach, then with dive reach. It only accelerates the player if the real predicted landing and contact are feasible; there is no automatic credit for touching a marker. Manual Lunge/Dive controls are still available. A genuine shot input is needed after automatic reach.

| # | Variant | Combination |
| --- | --- | --- |
| 29 | Forehand Lunge Block | Active lunge, low racket-side contact, short/soft swipe. |
| 30 | Backhand Lunge Block | Same lunge with low left-side contact. |
| 31 | Forehand Lunge Lift | Active lunge, low racket-side contact, long ↑/firm lift intent or DEFEND. |
| 32 | Backhand Lunge Lift | Same active lunge lift on left side. |
| 33 | Forehand Dive Save | Active dive only for a low emergency beyond lunge reach; short/soft swipe on racket side. |
| 34 | Backhand Dive Save | Same dive save on left side. |
| 35 | Forehand Dive Lift | Active dive, low racket-side contact, longer upward/firm lift intent or DEFEND. |
| 36 | Backhand Dive Lift | Same dive lift on left side. |

## Explicit extras

- **Tweener**: Hold or double-tap to arm, then ↑ between the legs when feasible.
- **Behind the Back**: Arm, then ← at a feasible low/waist-height opposite-side rescue. It must not steal an overhead backhand smash.
- **Reverse Slice**: Arm, then → on a feasible deceptive contact.
- **Fake Smash Drop**: Arm, then ↓ for deception. A missed deliberate trick does not become an ordinary return.
- **Continuous serve**: Serve direction, speed and length retain V134's service calibration; gentle frontcourt and deeper service animations blend based on real diagonal service target.
- **Buttons**: ATTACK, DEFEND, SMASH still use the same three controls, but the actual incoming contact chooses the safe stroke. A high smash request can become a drive or lift at lower contact; DEFEND can make a block or lift during reach.

## Verification and limits

A pure numeric sweep reaches all 36 advertised named variants and solves their actual drag trajectories. Controlled native browser staging uses the real incoming shuttle solver, legal contact gate and native touch gestures: a short swipe against a normal clear makes a low-arm drop; the same short gesture against a fast low smash makes a defensive block; a real high forecourt opportunity triggers the net kill. Automatic lunge/dive tests retain the genuine reach gate and distinguish short block/save from long lift, including the native 3D rig and Buttons. Local multiplayer relay transmits bounded gesture length/speed/direction or smart-button intent; the host resolves the actual contact and sends the committed label. The opponent AI retains its existing tactical placement and difficulty rules, with modest real trajectory/reach bias. Existing stamina/recovery and manual options are preserved. Actual physical-device feel still depends on playing conditions and timing.
