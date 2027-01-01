# V137: continuous, position-dependent swipe travel
This replaces the V136 fixed opponent-relative depth calibration, not its shot variants.

- Normalized length is displacement beyond the existing gesture dead zone, with the existing screen-relative scale.
- One full swipe (100%) requests 13.40 m of longitudinal travel, measured from the actual shuttle contact. A 20% swipe requests 2.68 m. Front/mid/rear are target labels, not landing buckets.
- Example: at a contact 1.40 m from the net, 20% targets 1.28 m into the other court. From 5.30 m back it targets 2.62 m short of the net: a real fault. Slightly larger/smaller swipes within every zone have distinct trajectories.
- Active speed still determines power and shot variation. Aim controls lateral placement; contact height, racket side, trajectory, movement and stamina still affect technique and execution.
- The physics solver first attempts the original power-driven arc. When that would miss the specified depth, a real drag-trajectory inverse solve finds the feasible launch closest to the intended impulse. Timing, fatigue, actual contact, net collisions, overhitting and court lines still matter. No target snapping or automatic scoring.
- The persistent SWIPE rail shares the power dock, shows requested travel in meters and the target zone (NET, FRONT, MID, REAR, OUT). Color bands move according to contact depth. It retains the last swipe, even while the power charge overlay has disappeared; cancellation restores the prior selection.
- Service rules and serve physics are unchanged. Serve preview shows its actual requested travel/target.

Automated checks include 1,008 distinct physical landings across three contact depths, six gestures, both court sides and both hands, and native contact tests for same-length frontcourt/rearcourt returns, actual fault scoring, meter retention and incremental shots.
