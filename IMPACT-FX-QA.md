# Original local impact FX (post-V42)
Incremental after Settings/Profile PR #5. No game.js, simulation or copyrighted
audio changes. Module is loaded locally and cache-versioned with career.js.

## Integration contract
- `Arena.on('shot', {stroke, speed, side, serve, matchId?})`: real racket impact /
  serve only, never a queued swing or missed hit. Speed is km/h.
- `Arena.on('shuttleLand', {reason, side, matchId?})`: actual floor contact only.
- Career handles these only during its own local session. No online, replay,
  paused/stale match or menu playback from the new hooks. Off by default,
  shared opt-in and volume settings, no AudioContext creation/resume from impact
  callbacks. Existing user-gesture sound test/start cue unlocks context.
- Original bounded seeded noise buffers: soft racket impact ~27ms, regular
  ~36ms, strong smash ~45ms, lowpass cork/floor ~46ms. Bandpass/decay/gain vary
  with speed and stroke; no music, assets, external samples or game RNG mutation.

## Tests
`node tests/impact-fx.mjs` checks bounds, deterministic generated sample data,
separate strong/soft/floor specs, invalid inputs and suspended/mute guards.
`npm test` passed. Native Chromium Web Audio contract test used **synthetic
Arena event callbacks**, real native AudioBufferSource/Biquad/GainNode and
actual audio scheduling; no mocked audio engine. At volume 100, smash / net /
floor durations 45 / 27 / 46 ms and scheduled gains .141667 / .068056 / .045;
at volume 25 exactly one-quarter gain. Every sample bounded, no new context
while opted out, no new buffer starts for off, zero volume, stale or post-menu
events. No physical speaker audibility claim.

```sh
CHROMIUM_PATH=/path/to/chromium node tests/impact-fx-browser.cjs
# After Arrow adds actual shot/land event hooks in post-V42 core:
ARENA_REAL=1 CHROMIUM_PATH=/path/to/chromium node tests/impact-fx-browser.cjs
```
The latter drives a real local Lite serve and landing, records actual core event
payloads and native noise starts, then repeats a real muted serve. It cannot
pass on the old core without those hooks; must run on the integrated candidate.
