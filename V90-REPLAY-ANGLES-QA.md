# V90 replay broadcast camera bank

The full native replay now provides thirteen Three.js camera views plus the tactical 2D diagram, while Lite presents only its actual tactical view. The existing seven native views are unchanged.

New views:
- Umpire Cam: elevated camera just court-side of the actual official's chair.
- Net Tape Cam: low camera at regulation tape height, looking across the woven net.
- Player POV and Opponent POV: two distinct eye-level lenses using the recorded athlete's head position, bounded shuttle-follow yaw/pitch, dynamic wide lens, native racket geometry, and near-lens own-body visibility cutaway. Mesh visibility is restored at the end of the render transaction.
- Corner Diagonal: off-court low-angle diagonal across both halves.
- Cable Cam: moving overhead diagonal derived from the recorded shuttle, not accumulated camera motion.

The existing ending-frame hold, seek, playback speed, restart and explicit Exit semantics are unchanged. Compact mobile camera selectors scroll independently so transport and Exit stay accessible.

Actual browser verification: `node tests/browser-v83-replay.cjs` rendered 149 real 60Hz fixed-step snapshots of a complete point and verified 14 distinct images, visible playing-court pixels in all native views, selected-angle state, preserved live simulation/pose, held final frame, restart, speed and pause restoration. `REPLAY_LITE=1 node tests/browser-v83-replay.cjs` verified the tactical-only fallback. Both passed with no page errors.
