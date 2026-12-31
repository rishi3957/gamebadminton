# V108 — In-court training and trick-shot attempts

- Enter Training once; choose any supported shot drill in the in-court native dropdown. The selector updates the feed, applies the right input mode and resets the individual drill's counters without a trip to the menu. Guided Lesson remains separate. Completed attempts stay attributed to the prior drill exactly once; empty sessions are discarded.
- Four advanced trick drills temporarily select Swipe even if the player's preferred controls are Buttons; changing back to a regular drill restores the preferred setting. Lite graphics retains regular drills and disables 3D-only tricks.
- In supported offline 3D play, a held directional trick release can play its real dry-swing pose without a shuttle contact. The existing legal contact pipeline and high-backhand priority take precedence; misses do not emit a shot/hit/success event, award a return, or modify the shuttle path. Serve controls, online authority and normal dry-swing fatigue/cooldown are unchanged.
- Training coaching respects hidden contact-marker preferences. Existing athlete choices and Arena assets remain unchanged.

Regression commands:
- `npm test`
- `ARENA_CHROMIUM=/tmp/chromium node tests/v108-training-picker-browser.cjs` (five layouts)
- `ARENA_CHROMIUM=/tmp/chromium ARENA_NATIVE=1 node tests/v108-training-picker-browser.cjs` (native 3D)
- `ARENA_CHROMIUM=/tmp/chromium node tests/v108-dry-trick-browser.cjs` (real touch input)
