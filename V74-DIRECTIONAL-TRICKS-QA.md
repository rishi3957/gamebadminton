# V74 – four directional trick shots

In local full 3D Swipe mode, hold the court briefly or double-tap then swipe. Cardinal direction selects the trick; unarmed swipes, serves, motion and power meter retain their existing behavior.

| Armed gesture | Shot | Physical use |
| --- | --- | --- |
| Up | Tweener | Low between-the-legs emergency return |
| Left | Behind the Back | Rear-side waist-height return |
| Right | Reverse Slice | Overhead cross-court slice drop |
| Down | Fake Smash Drop | Smash-shaped overhead preparation, checked soft straight drop |

The two new IDs use the original athlete's articulated overhead rig with distinct wrist and release poses, exact real physical stringbed contact, and genuine low-drop trajectories. The reverse slice deliberately changes lane; the fake smash retains its lane and lands shorter. Power still changes depth; an underpowered contact can hit the net and excess can go out. Deceptions require a real high forehand opportunity, stamina above 15%, and the existing timed marker/reach gate. The shared overhead wind-up can resolve into either high deception. A requested wrong/late/unreachable trick falls back to a normal legal return, never another special. Original emergency rescue geometry and preparation remain authoritative. The local Pro/Master AI can occasionally choose the high deceptions when eligible; its existing emergency probability is preserved. Network/referee modes do not accept trick IDs. No new camera shake, zoom, pause or hit-stop.

Two additional physical training cards (24 total), with exact directional instruction, legal matching shot credit and temporary Swipe setting restored on exit. The gesture guide and feedback show the armed identity; simple tap/hold cannot launch. Original court audio uses soft impact for both deceptions, not smash haptics, and accepted trick-only crowd reaction.

## Verification

- Native WebGL real mobile Training menu / touch hold / swipe: all four trained special IDs, actual contact and legal scored landing. Behind Back and Tweener use the previous collision-safe corridors, reverse slice had 0.221 mm contact and fake smash drop 2.904 mm.
- Controlled native high-contact fixtures for both human and AI, 4/4 with 19 incoming preview frames each, real impact error below .33 mm and exactly one accepted special event. This proves the controlled conditions, not frequency in natural rallies or visual realism on every physical device.
- Numeric trajectory tests for both sides/modes: cross-court versus shorter straight drop, actual net crossing, power, and eligibility. 108 new reachable contact targets <2 mm numeric solver residual, 19 visual stroke profiles.
- Actual CDP touch gesture routing in portrait 320×568 and landscape 844×390, all four directions and cancellation/hysteresis; normal unarmed swipe direction, power and aim preserved.
- Full npm regression, plus native rescue and training cases and actual ordinary swipe browser checks. Use `tests/browser-v73-trick-training.cjs` with `ONLY_TRICK` as needed and `DECEPTION_QA=1` with `tests/browser-v71-trick-returns.cjs` for controlled high-contact checks.
