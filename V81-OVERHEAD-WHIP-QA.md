# V81 — Overhead kinetic whip and native racket-tip ribbon

The native ordinary overhead and high rear-backhand pose guides now use a common three-stage **visual** clock:
- 0.00–0.35 wind-up, eased-out draw into the cocked arm and dropped racket head.
- 0.35–0.55 power whip, late cubic acceleration with staggered trunk, shoulder pole, elbow extension and wrist/shaft channels; the actual impact joins the incoming and outgoing animation at 0.52. During the earlier part of the loading phase the shoulder/core lead before the elbow and hand catch up.
- 0.55–1.00 broad, decelerating follow-through, using a bounded ease-out cubic time map with continuous spherical shaft interpolation and an actual-contact-anchored release. The cubic bound avoids a one-frame shaft flip.

Nominal proximal/distal release endpoints are set 40 ms apart: trunk, shoulder, elbow, wrist. The elbow cock uses a 70° interior angle (~110° of flexion from straight) while the wrist remains lagged. Native grip and exact fixed bone lengths remain authoritative. The visual smash face aims along the real outgoing trajectory, with a slight downward closure and bounded redundant wrist/elbow correction; clears and drops retain their proper trajectory-driven aim. V80 signed leftward backhand torso rotation and V79 gameplay contact/rules/physics are unchanged.

A short translucent white/cyan ribbon is sampled from the **actual posed top outer racket frame** (not shuttle or a guessed trajectory). It is active only during 0.35–0.60 of the swing, camera-facing for readability, fading over 110 ms, at most 11 samples. The head follows the posed racket on each fixed step. Discontinuity/teleport, menu/point reset, context loss and stroke change discard old samples. It is hidden from archived replay/intro views rather than falsely attached to a different time/state. No extra camera shake or slow motion. Compact drives, lifts, low drops and special trick timings remain as before.

## Native software-WebGL evidence
- Player: actual 844×390 CDP touch diagonal, BH OFF, PERFECT; exact same legal 81 km/h / 7.016° deep return as V80, 3.500 mm visible racket-centre error, positive 118.45° peak shoulder coil, nine right-foot swing samples. Actual ribbon visible in eight frames, anchored to the real racket tip; the visual racket-centre speed grew from ~3.1 m/s at the start of the acceleration window to ~26.2 m/s at a late pre-contact frame (fixed-step pose displacements, not a measured real athlete speed).
- Rival: controlled incoming clear fixture, normal AI movement and self-selected high-left attack; 15° / 58 km/h legal return, 3.614 mm contact error, 125.27° positive shoulder coil, 70° interior elbow during the loaded pose, twelve visible ribbon frames, independently matched actual head samples. The closed stringbed plane remains aligned to the visual outgoing direction.
- Other real touch contacts: forehand overhead clear, forehand smash, forehand drop, rear backhand clear/drop, compact backhand drive/lift/low drop. Five overhead variants show a real ribbon during the acceleration window; compact variants have none. Contact errors ≤2.36 mm, corrected forehand/backhand rotation directions preserved.
- All 67 sequential `npm test` stages passed. Numeric tests cover all nine ordinary overhead profiles, actual contact endpoints, 40 ms channel separation, bounded shaft steps, release deceleration, ribbon lifetime/capacity/teleport cleanup. Existing game/AI/physics/fatigue/score and native-grip regression gates remain intact.

Repeat:
```sh
npm test
ARENA_CHROMIUM=/path/to/chromium node tests/v78-integrated-native.cjs
ARENA_CHROMIUM=/path/to/chromium node tests/v79-backhand-native-ai.cjs
ARENA_CHROMIUM=/path/to/chromium node tests/v80-backhand-turn-native.cjs
```

Validated on software-WebGL with a deterministic simulation clock, not physical-phone frame-rate or production live multiplayer testing.
