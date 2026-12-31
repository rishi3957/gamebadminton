# V107 — native Mixamo locomotion and optional MOVE in Auto Footwork
Only the optional uploaded Mixamo athlete changes animation behavior. Its
own uploaded Walking and Running quaternion clips now own free locomotion
for the full body. Native arm arcs, hip bob and sway are retained; a small
right-wrist carry correction holds the procedural racket outside the legs.
The original clip's root translation is sampled into the visual model group
rather than mutating any bone position or scale. Phase-aligned Walk/Run
actions track actual travelled distance, turn visually into side movement,
and reverse their phase when backpedalling. A damped rotation layer blends
toward athletic ready or an imminent/committed shot only, never overriding
free walking/running with old Arena pose or foot-lock guides. Existing
original five model animation paths, scoring and shuttle physics are unchanged.

Mobile: with Auto Footwork ON, the MOVE joystick including its attached
sprint ring and label is visually hidden and inert by default. OFF restores
the manual layout. The editor always shows MOVE, and its "MOVE in Auto"
toggle is an independent saved per Swipe/Buttons and screen orientation
override; manually hidden controls stay hidden. Turning Auto ON clears
held joystick movement without modifying the sprint radius or other buttons.

Tests: actual uploaded 52-bone native samples match mixer rotation to
floating-point tolerance when moving (except the racket wrist and
gripping fingers); bone positions/scales unchanged. Actual full Arena input
retests serve, forehand, smash, backhand smash, backhand, net and drop
contact plus replay/intro. Mobile native touch tested all four input mode/
orientation slots, editor visibility override, cancellation and reload.
