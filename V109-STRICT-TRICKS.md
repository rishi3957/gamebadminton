# V109 — Exact trick selection and cleaner racket swing

- Hold + directional swipe explicitly selects the named trick (up Tweener, left Behind the Back, right Reverse Slice, down Fake Smash Drop). The named trick must pass the existing contact and pose checks. Otherwise play the selected dry swing and miss; never substitute a normal shot, another trick, an automatic lunge/dive return, or a fake contact.
- While the gesture is armed or after a failed release, automatic human returns for that incoming flight are suppressed. A fresh explicit shot can supersede it. Ordinary unarmed high-backhand-smash priority, normal shots, AI, partner and online authority stay unchanged.
- Four distinct eased racket arcs, proximal loading and follow-through with smooth recovery. Dry Tweener loads hips/knees gradually. The Mixamo dry rescue path uses actual limb lengths and a rotation-only clearance correction, leaving all original bone positions and scales intact. Existing legal contact anchors are retained.
- Regression: full `npm test`; `tests/v109-trick-strict-browser.cjs` (eight real held gestures, four legal exact hits and four mismatched misses); `tests/v109-trick-motion-browser.cjs` (native paths and dry motion); `tests/browser-v72-trick-frames.cjs` (legal special contacts and frame clearance); `tests/v108-training-picker-browser.cjs` (training remains responsive). Browser tests use `ARENA_CHROMIUM=/tmp/chromium` where available.

No changes to the current original athlete assets, ordinary shots or shuttle physics.
