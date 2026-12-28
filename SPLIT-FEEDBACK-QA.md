# V48 Split feedback, released V47 baseline
Base exact 1ee51112c247b80dedce068f2918ec841699ae03. Native action is not broken: real portrait touch at existing #split center targets the button and fires one touchstart. Touch and X in ready, outgoing and early incoming normal singles each debit 2 stamina and activate 21 fixed ticks. Native two-thumb joystick plus Split boosts same analog input 4.876566m/s→5.708819/5.710496/5.712173m/s on baseline before boundary clipping. Candidate first two boosted samples match exactly. No change to speed, cost, duration (.36s), cooldown (.72s), movement, pose, shot/rule, guest path, button label/ID or CSS.

Baseline ready press at 100 stamina visually dips hips only 3.5–4cm, foot spread remains .300m; no root movement when stationary. This is a perceptual/feedback issue, not a handler failure. Incoming press can complete its brief active window before a delayed UI observer or be followed by a point callout. Low stamina and cooldown silently blocked on baseline.

Changes: existing active class updates synchronously on accepted local action, success text says MOVE NOW, data-split-state/title/aria-description describe active/cooldown/low-energy/ready/inactive, blocked repeat feedback does not replace a live non-Split contact/point cue. Same button id/name; no structural CSS edits. Pause, point and menu clear highlight via existing score lifecycle; timer remains unchanged. Arrow owns visible body animation.

Tests:
- `node tests/split-feedback.mjs` actual mock-DOM game engine: low-energy blocked with reason, accepted native touch handler immediate active, no duplicate cost/extension during cooldown, original timer, pause/resume, cooldown expiry, keyboard X, preserve critical flight cue, point/menu cleanup.
- `npm test` passes with this new regression.
- `ARENA_CHROMIUM=/tmp/chromium ARENA_ARTIFACTS=... node tests/browser-split-feedback.cjs` real Chromium WebGL portrait CDP touch and desktop X PASS; both accepted actions set active and reduce stamina in the exact same simulation tick, rejected cooldown retry no additional debit, pause/menu clears state. Real early normal flight touch and X both directions each 21 active flight ticks; two-thumb speed unchanged.
- Software WebGL browser, not user handset hardware. No claim of user-specific rendering response or changed gameplay mechanics.
