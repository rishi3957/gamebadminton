# V89 three smart Buttons

Buttons mode exposes only ATTACK, DEFEND and SMASH during rallies, and SHORT SERVE / FLICK SERVE during the player's service state. Old touch IDs remain stable for saved customized layouts, but unused shot buttons and redundant manual BH toggle are hidden only in Buttons. Swipe retains its original gesture resolver, directional guide, trick input, camera lock and BH selector.

The deterministic policy selects a stroke from current reachable or planned contact height, depth and racket side. ATTACK chooses a low net touch, drive, overhead/backhand drop or safe lift when too low. DEFEND chooses clear/lift or a suitable net block. SMASH selects a valid overhead, high backhand or active jump smash; low contact safely falls back to a drive, net touch or lift. A queued smart intent is re-resolved at the actual local contact, without extending the existing timing/reach gate or changing charge power. J smart assist is Buttons-only; explicit keyboard shots remain available.

Guest online input transmits the existing concrete shot and technique identifiers rather than a new protocol action. Host/referee remains responsible for contact eligibility and scoring. The policy is pure and independent of physics/rendering. Browser tests use real deterministic feeds and no forced shuttle/actor poses.

Tests:
- `node tests/v89-smart-buttons.mjs`: 252 contexts and existing network input sanitizer.
- `node tests/v89-smart-buttons-browser.cjs`: Lite landscape 844×390, portrait 390×844 and desktop 960×640. Actual service and return contact, disjoint in-bounds smart UI, no J in Swipe, guest packet accepted and actual authorized host return. 
- `NATIVE=1 node tests/v89-smart-buttons-browser.cjs`: equivalent native WebGL mobile pass (when Chromium is available).
