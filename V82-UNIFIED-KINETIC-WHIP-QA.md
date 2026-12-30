# Arena V82: Unified kinetic-whip swing system

## Implementation
- All 19 physical stroke profiles and 7 contextual visual variants use the same renderer-only kinetic clock, including the two native athletes, doubles partners, service, dry swings, power strokes, drives, net/lift/drop and all tricks. Proxy animation uses the shared clock where available.
- Phase landmarks are 0.35 wind-up, 0.52 physical impact, 0.55 follow-through, and 1.0 ready. Quadratic cocking, exponential/cubic release and cubic-eased recovery use shot-specific spherical curves; five joint channels have 40 ms real-time peak offsets from hip to trunk to shoulder to elbow to wrist. Exact contact and recovery endpoints remain authoritative.
- Forehand and backhand overhead drops (including fake-smash drop) sample the exact corresponding smash guide through 0.42, then blend into a checked wrist release. Native rear-backhand drop shares the crossover plant and early power preparation; its load assistance tapers out rather than disappearing abruptly. High side-aware clears select the overhead variant.
- Low front-court shots now have planted visual support even when the mover is already legally within reach. Existing lunge/saves remain authoritative, and the wrist guide is not replaced by the synthetic lunge. No extra gameplay reach, energy charge, collision, scoring, or new shot authority was introduced.
- The existing native contact IK aligns the feasible stringbed plane toward measured outgoing velocity; true smashes retain slight downward closure. The white/cyan tip ribbon samples the actual solved racket frame only from 0.35 through 0.60, with wider/brighter smash and softer drop/net style. Trick-safe corridors, exact lengths, and replay/context resets remain intact.

## Verification
- `node tests/v82-kinetic-all.mjs`: all 26 profiles, five 40 ms peaks, exact impact/recovery, bounded racket lengths and continuity, identical overhead drop/smash guides through 0.42, slower drop contact, high lift carry and ribbon intensity/windows.
- `npm test`: full regression, including deterministic match, touch, authoritative physics and native math tests.
- `ARENA_ALL_SWINGS=1 node tests/v80-backhand-turn-native.cjs`: 13 real input-driven mobile WebGL drill cases, not synthetic hits. Forehand clear/smash/drop, rear backhand clear/drop, backhand drive/lift/low drop, forehand lift/low drop, net, drive and forehand. Contact error range approximately 0.038–2.353 mm; all had at least four actual visible ribbon samples. Backhand lift/drop pelvis about 0.60 m with planted lead foot; net 0.65 m. All actual contact faces were aligned within feasible grip constraints.
- `node tests/v78-integrated-native.cjs`: real player swipe, perfect timing, 81 km/h BH smash, 3.50 mm contact error, 114.85° signed shoulder turn, 8 ribbon frames, legal return. 
- `node tests/v79-backhand-native-ai.cjs`: controlled incoming feed, genuine AI-selected BH smash, 58 km/h, 15° downward angle, 3.61 mm contact error, 123.28° signed shoulder turn, 12 ribbon frames, legal return.
- `node tests/browser-v71-trick-returns.cjs`: six native rescue-trick fixtures for both sides with contact and collision-safe full transition; `DECEPTION_QA=1` verified four player/AI native slice and fake-smash-drop fixtures. Controlled feed fixtures are not a substitute for arbitrary live matches.

For WebGL tests on the cloud runner, set `ARENA_CHROMIUM=/tmp/chromium`. No change to shuttle physics or scoring; constrained grip geometry may limit the exact stringbed normal even when the outgoing vector is used as its target.
