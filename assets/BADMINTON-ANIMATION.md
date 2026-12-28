# Badminton stroke visual layer (independent authored choreography)

`badminton-kinetics.js` defines 14 right-handed stroke profiles. It does not read
or change game rules. Profiles model visual intent, not measured muscle forces,
real-game physics constants or any claim of BGL equivalence. Values use player
coordinates (+X racket side, +Y up, -Z toward net). Each return contains local
`hand`, `tip`, `off`, `hip`, `elbow` vectors; `twist`, `lean`, `roll`, `hipLead`
and `tilt` angle/coordination channels. Preparation translates from ready to
load, elbow/wrist-leading racket-head lag and an impact seed. Follow-through
uses exact captured impact, rapid release, stroke-specific checked/power
finish, and return to ready. Racket target orientation uses a non-collapsing
spherical interpolation so a rear-to-front stroke does not fold the racket
into the wrist. Lead hip rotation precedes torso uncoil; bounded hip shift
and shoulder tilt are visual only.

`sampleBadmintonStroke({type,phase,t,base,impact})` supports prep/post/dry,
`t` in [0,1], an optional ready/service pose and optional captured exact
impact (post). Fresh return objects; input untouched. `strokePreparationWindow`
returns a visual prep span in seconds. `blendStrokePose` handles between-frame
state transitions without collapsing the racket guide. The pro renderer
seeds the arm from these trajectories, then calls existing exact contact IK
and captures the actual resulting wrist/racket endpoint. It begins recovery
from that pose, not the old court-space target. Local-Y racket face rotation
changes orientation without moving the tip. Plant targets/root physics,
input/contact windows, shot outcomes, and gameplay timers are unchanged.

Optional `motion/nthu-badminton-motion.json` can add actual right-handed
forehand overhead curvature (clear/drop/smash/jumpSmash visual family only).
Its source labels do not distinguish these strokes. The renderer cycles five
available overhead samples between events (not inside a swing) and aligns
ready/backswing/hit source labels to authored timing. `blendRecordedOverhead`
adds bounded wrist/off-hand/torso/hip curvature, exactly zero at endpoints.
Racket orientation and distinct authored shot profiles remain deliberate.
Markerless estimate, not metric mocap: leave feet, root and contact solver
out of this layer. No borrowed backswing classification for backhands, serves,
drive or net. With no optional file, original authored kinetics still work;
when deployed, see separate provenance details and source MIT license.

## Regression

Run `node tests/badminton-kinetics.mjs`. It checks all 14 strokes over prep,
post and dry samples, finite/bounded local values, continuous racket and hand
curves, exact start/capture/end, non-collapsing guide, independent fore/backhand,
checked drop vs smash, flick vs short serve, and explicit lag/release ordering.
When the actual JSON is available (or `ARENA_OVERHEAD_DATA` points to it), it
also checks all five real overhead source variants and confirms bounded,
endpoint-preserving curvature. `Arena.getVisualStats()[i].impact.overheadSource`
reports the selected source variant only if an actual overhead clip was loaded.
This is diagnostic, not a claim of named source stroke type.
