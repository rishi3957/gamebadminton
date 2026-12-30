# Arena V84 — Organic athletes and stadium walk-out

## Visual athlete refinements
- Retains the original native male/female skinned athletes, rig, skinning weights and calibrated racket/sole contracts. Refines rest-space calf and forearm taper, fabric-covered shoulders, jersey/shorts creases, cloth material details, athletic forehead band, hair, and shoe surface details. Source model files remain unchanged; visual geometry refinements are bounded to approximately 8.3 mm.
- A deterministic living-motion layer adds subtle chest breathing, planted weight shift, head/eye-line tracking, relaxed wrist/finger movements, and head-first overlapping upper-body/pelvis follow-through. Idle serving gets a bounded upper-body breath without disturbing the calibrated shuttle pinch. Stroke preparation, airborne/reach/recovery and exact impact solves retain priority.

## Extended stadium entry
- 10.05-second local pre-match presentation: opposite LED-lined sideline tunnel gates, soft sweeping spotlights/beams, players and separate native trackwear coaches, diagonal shoulder-slung kit bags with straps and protruding racket grips, player wave and wristband/jersey adjustment, chair-side bag release and motivating fist-bump, seated coaches, net-facing opponent nod and real racket-tip tap, umpire glance, jog, two warm-up shadow swings and toe bounce before the original service poses.
- Three continuous camera sequences move from court-side gate to technical-area drop-off to elevated gameplay. Head/shoulders anticipate the turns before the hip/feet with 0.16/0.08 second visual look-ahead. Skip Intro remains prominent and immediately restores the ready state, with both bags and coaches seated. Coaches are decorative scene objects, never additional simulation participants. Lite renders the benches with a compatibility intro; network matches do not acquire a local broadcast pause.
- Original stereo crowd applause is synthesized from irregular nonmusical hand-claps and stadium reflections. Original locally generated PA welcome is routed through the existing gesture-unlocked WebAudio context. Both stop immediately on Skip, natural completion or mute/visibility/menu. See [audio provenance](assets/ARENA-INTRO-AUDIO-PROVENANCE.md).

## QA
- `node tests/v84-organic-motion.mjs`: 1,736 male, 614 native female and 1,726 fallback-female rest vertices refined, maximum changes 8.30/7.37/7.78 mm, exact grip/sole constraints, staged motion and stroke gates.
- `node tests/browser-v84-organic.cjs`: actual WebGL male/female browser shots, serving chest movement ~0.01043 quaternion radians, idle chest movement ~0.0149, pelvis sway ~3.49/3.03 cm, visible hand relaxation, planted-foot errors below 1 nanometre in the fixed-step fixture. Actual flick serve and smash contacts ~0.60–1.32 mm; no page/shader errors. Forehead band visually inspected above eyes.
- `node tests/v83-walkout.mjs`: updated extended timeline, exact service positions, coach bag/drop/seat, two warm-ups, bounded head/shoulder lead and camera final state.
- `node tests/v83-walkout-native.cjs`: actual native WebGL seven beat captures, animated coach with shoulder sling, bag dropped at bench, coach seated after tap and skip, actual opponent-facing planted tap (<1 mm separation), exact live pose/score/clock restored; native auto duration ~10.13 seconds under the software-rendering test.
- `node tests/v84-intro-audio.mjs`: deterministic stereo 10.35-second bed and tail, separate voice, cancellation including outstanding decode, zero audio when muted or unpermitted.
- `node tests/v84-intro-audio-browser.cjs`: actual Quick Play trusted gesture on Lite and WebGL; one existing AudioContext, real stereo applause and 5.44-second synthetic PA voice while intro lock is active, both stopped on skip, muted intro silent, no page errors.
- `ARENA_LITE=1 node tests/v83-broadcast-integration.cjs`: real compatibility skip, both team benches/bags, replay controls, +37.5 hydration and next serve; match state unchanged and no page errors.

Native browser and fixed-step probes are evidence of tested poses and state, not performance measurements across all physical devices.
