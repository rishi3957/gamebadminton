# V136 swipe controls and targeting
V136 extends the V135 contextual shot guide with 18 named variants (54 contextual normal/reach variants in total, plus four explicit tricks). The 54 basic direction/length/speed input cells are not the same thing as 54 named shots. Shot selection also depends on actual incoming height, trajectory, reach, court depth, balance and racket side.

## Live swipe meters
- LENGTH: gesture displacement, not speed. In ordinary shots 0–30% targets frontcourt (0.55–2.15 m from the net), 30–70% midcourt (2.15–4.45 m), 70–100% rear (4.45–6.60 m), beyond 100% risks going long. The meter shows the intended zone, with special short-range shot envelopes and service targeting respected.
- POWER: continuous effort from length and active moving speed; faster swipes increase force at the same length. Contact, stamina, drag, net clearance and timing still matter.
- Direction: the existing six directional gestures remain; direction steers the aim and family. The physical shuttle contact side selects forehand/backhand automatically.
- Speed: slow ≤0.65, controlled <1.05, fast <2.20, very fast ≥2.20 normalized screen-short-edge lengths/second. The dead zone remains unchanged.
- The swipe trace is lifted farther above the finger without changing input geometry.

## Additional shot variations
| New variants | Selection when feasible |
| --- | --- |
| Forehand, backhand, rear-backhand and jump half smash | Fast downward attack at high contact, less impulse than full smash. |
| Forehand, backhand and rear-backhand stick smash | Very fast compact downward attack, high contact. |
| Forehand/backhand power drive and power counter drive | Very fast horizontal or chest-height attacking/countering return. |
| Forehand, backhand and rear-backhand punch clear | Very fast long upward clear at balanced high contact. |
| Forehand/backhand push | Compact controlled frontcourt attacking return. |
| Forehand/backhand spinning net | Gentle short frontcourt touch, with decaying shuttle tumble. |

A very fast high downward noncompact attack can produce the existing full smash. A short reachable shuttle near the net can instead produce a net kill; low or pressured contacts still favor feasible blocks, lifts and drives. Existing shot animation rig, service rules and manual trick input are retained.

The AI preserves normal net exchanges but recognizes repeated net returns and unguarded rear court, choosing a legal lift/clear when tactically appropriate instead of endlessly repeating identical drops.
