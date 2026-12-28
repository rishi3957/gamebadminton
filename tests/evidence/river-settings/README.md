# Settings and local player profile (post-V42 UI only)
Stacked above River locker PR #3; no game.js, physics, renderer, main, or live
account/ranked changes.

New settings accessible from the header and Profile:
- Validated persistent graphics quality/default camera, Quick Play and training
  footwork; actual measured FPS/renderer/scale from existing Arena data. Full
  3D/Compatibility switch returns to Settings. No hardware benchmark claim.
- Desktop and touch control help grounded in actual input handlers; opens the
  real guided lesson. English only accurately stated, no pretend translation.
- Opt-in original non-musical local event cues via Web Audio (off by default),
  volume, audible test control; start, earned/lost point, training result and
  match completion events. No copyrighted music or new audio dependency. Cues
  are scoped to local Career matches, not multiplayer.
- Device preference reset keeps XP, coins, gear, cups and history intact.
- Profile shows lifetime match/loss/win-rate totals and recent session dates and
  exclusive filters: Quick singles, Quick doubles, Circuit and training.
  Up to 50 stored sessions, separately labeled from lifetime totals.

## Test evidence
Full npm test passed. Actual Chromium 143 390×844 emulated touch, local actual
WebGL and Lite modes. Settings selected Performance quality, actual renderer
reported scale 70%, live FPS; compatibility switch preserved preferences. Real
WebAudio oscillator starts were observed after explicit user gesture and actual
local match start/first point. Off/mute produced no oscillator start. Headless
audio audibility and physical mobile speaker are not verified.
A separate isolated four-session **synthetic** state verified the exclusive
history filters/dates (not actual player results). Reset preserved that progress
byte-for-byte. No accounts, production games or paid actions.

- [Actual WebGL Settings](01-settings-webgl.png)
- [Sound and language](02-sound-language.png)
- [Profile filter](03-filtered-profile.png)

Run `CHROMIUM_PATH=/path/to/chromium node tests/settings-browser.cjs`.
Rerun after integrating the V42 renderer; don't change V42 solely for this
settings feature.
