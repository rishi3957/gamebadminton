# Arena core integration (v1)

The game is an ES module with a browser global `window.Arena`. Wait for the `arena-ready` window event, or use `window.Arena` if already initialized.

## Career / training

- `Arena.startMatch({mode, difficulty, target, games, camera, drill})` opens an actual game. Mode = singles, doubles, practice. Difficulty 0–3; target 7/15/21; games 1 or 3. Camera behind/action/tv/high/free. Drill tutorial/smash/net/defense.
- `Arena.on(event, callback)` -> unsubscribe function. Events matchStart, point, matchEnd, drillUpdate, menu. Details are `Arena.getStats()`: matchId, mode, difficulty, target, games, gameNumber, points (two scores), gamesWon, won, totalHits, partnerHits, longestRally, topSmash, practiceFeeds, practiceReturns, drill, drillStreak, drillBest, drillFaults, durationMs, phase.
- `Arena.setCosmetics({shirtColor,shoeColor,racketColor})` changes human player's visible kit; supply #RRGGBB only.
- `Arena.openMenu()` returns to game setup. Do not leave a second overlay open while starting matches.

## Multiplayer (transport-agnostic host-authority beta)

Slots: 0 near player 1 (host), 1 far player 1, 2 near partner, 3 far partner. Host assigns authenticated, connected peers to slots. A slot not listed in remoteSlots remains AI-controlled (except host slot 0).

- `Arena.connectNetwork({role:'host'|'guest',localSlot,remoteSlots,sendInput,sendSnapshot})` then `Arena.startMatch(options)` in both views.
- Transport calls host's `Arena.receiveInput(slot,payload)`. Guest payload contains moveX/moveZ (normalized, local guest view) or action shot/jump/lunge/dive; shot in clear/forehand/backhand/drive/drop/net/smash, power [0.05,1], optional technique and monotonic seq.
- Host sends authoritative snapshots about 20Hz. Transport calls guest `Arena.applySnapshot(snapshot)`; scores and coordinates are mirrored from the guest's own slot. Never accept snapshots from non-host or forward untrusted guest slot assignments.
- `Arena.disconnectNetwork()` on room leave. Transport must ensure auth, room membership, host proof, sequencing, reconnect, rate limits, and handle backend availability.
- This is an integration interface with tested simulated input/snapshots, not evidence of remote Supabase play. Real device/client tests required. Client host can cheat; ranked results need authoritative server validation for production.

## Checks
```sh
node --check game.js
node tests/core-regression.mjs
```

- V65 local play: distance-driven fatigue and rival HUD, fatigue-limited contact, realistic directional movement/split/lunge, context swing curves, and real power net/out. See [V65 QA](V65-FATIGUE-FOOTWORK-SWING-QA.md).

- V66: match-wide symmetrical fatigue, format multiplier, 3-second breath recovery and tired trajectories. See [V66 QA](V66-MATCH-FATIGUE-QA.md).

## V67
- Tactical match-wide recovery boosters, stamina calibration, native drink/towel animation and responsive recovery HUD. See V67-RECOVERY-BOOSTER-QA.md.

## V68
- Quadratic drag path tangent, six-percent net-cord simulation, original velocity-scaled impact/haptic audio, high-clear framing and confirmed decisive-shot slow motion. See V68-FEATHER-CINEMATICS-QA.md.

## V69
- Native calibrated ready stance, material/racket detail, hand-parent grip, velocity-driven footwork and exhaustion posture. See V69-ATHLETE-REALISM-QA.md.

## V70
- Removed ordinary rally high-clear zoom-out, smash shake/zoom and impact hit-stop; preserved normal camera tracking and decisive-point presentation. See V70-STABLE-RALLY-CAMERA-QA.md.

## V71
- Added local behind-back and tweener emergency returns, manual swipe arming, symmetric trick stamina and higher-tier AI chances, collision-aware articulated rig, accepted-contact gold cue / cyan-gold trail and original crowd reaction. No ordinary camera effects restored. See V71-TRICK-SHOTS-QA.md.

## V72
- Made both trick-shot actions visually distinguishable via longer continuous actual-contact-anchored flick/crouch and recovery, earlier visual anticipation, and named cue. Preserved normal camera and V71 gameplay timing. See V72-TRICK-ANIMATION-QA.md.

## V73
Trick-shot wind-up now precedes physical launch; 22 real training cards with matching legal shot credit. See V73-TRICK-TRAINING-QA.md.

## V74
Four armed swipe directions: up Tweener, left Behind Back, right cross-court Reverse Slice, down Fake Smash Drop. Two new dedicated real training cards; see V74-DIRECTIONAL-TRICKS-QA.md.

## V79
Contextual high-left smash priority, active swipe-speed gate, reachable mirrored AI attack stance and real reduced-impulse tactical flight selection, compact native elbow/grounded power drive, steeper legal deep flight, and distinct impact presentation. See [V79 QA](V79-BACKHAND-SMASH-QA.md). No new ranked or hosted protocol claim.

## V80
Signed actor-local non-racket side torso/hip rotation for all nine native backhand variants; mirrored right-foot direction and across-body elbow guidance. Actual player and rival shoulder-turn/contact measurements in [V80 QA](V80-BACKHAND-TURN-QA.md). V79 triggers and flight rules unchanged.

## V81
Native ordinary overhead power swing uses staged visual easing, 40 ms staggered proximal/distal guide release, contact locked to the physical impact at visual .52, and a bounded actual-racket-head acceleration ribbon. See [V81 QA](V81-OVERHEAD-WHIP-QA.md). V80 direction and V79 physics remain intact.

- **V82:** Unified five-joint visual kinetic whip, deceptive overhead drops, low net/lift planted lunge, trajectory-targeted racket face and shot-weighted real-tip ribbon. See [V82 QA](V82-UNIFIED-KINETIC-WHIP-QA.md).

- **V83:** 60 Hz broadcast instant replay, 5.65-second native match walk-out, and 3.5-second hydration/towel recovery. See [V83 QA](V83-BROADCAST-QA.md).

- **V84:** Organic native-athlete refinements, living micro-motion, 10.05-second illuminated tunnel/coaches/kit walkout, and original gesture-gated WebAudio stadium introduction. See [V84 QA](V84-ATHLETE-WALKOUT-QA.md).
