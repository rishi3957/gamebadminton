# V104 — stable arena look
Original courtside props are no longer premium-only. All nine anchors
(three officials, technical desk/chair/laptop, team kit, and two pairs of
hydration crate/cooler) are visible in native Low, Auto and High graphics.
Their shared layout is also drawn in the Lite/recovery court backdrop.

Auto picks a stable detail profile at match start from device pixel ratio
and pre-match frame rate, and pins the crowd representation for the match.
No autonomous stadium/material/prop profile switches in rallies. Resolution
changes are queued while the shuttle is airborne and applied only during
ready/point phases. Explicit manual graphics settings still take effect
immediately. Auto/Low use consistent lightweight contact shadows.
Actual GPU context interruption may still trigger the existing emergency
recovery path, without changing the selected quality for ordinary stalls.

Regression: mocked frame samples verify no midflight buffer reallocations,
fixed stadium detail, recovery after a point, and pause/hidden safety;
native WebGL browser exercises the props in all three quality settings,
real serve and point, mobile Auto, and Lite layout.
