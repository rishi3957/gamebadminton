# V79 — Backhand smash reliability and native power chain

V78's actor-local high-left test is retained exactly (`localX < -0.20`, `height >= 1.65 m`). A fast vertical/down-diagonal gesture now takes priority over an incompatible armed trick; preview/aim feedback agrees with the actual shot. Slow active travel stays a controlled backhand drop; a stationary hold after a flick does not turn it into a slow shot. Legal low behind-back rescues remain strictly below 1.35 m. Normal forehand, jump, fatigue conversion, score, reach and the other valid trick routes are preserved.

Local tactical AI evaluates the **actual reduced-impulse backhand flight**, its landing and net clearance after precision error, instead of scoring a theoretical forehand. Near/mid-depth attacking targets and a reachable, time-budgeted racket-side stance improve genuine left-side attack opportunities, without expanding the contact window. Both court sides use the same model and footwork.

The skinned rig preserves a locked left support while the dominant foot completes a crossing pivot, including from an already-lifted right foot as the actor brakes. It uses the existing original rear overhead sequence with an added compact anatomical elbow load, faster racket roll, and a bounded pelvis load-to-upward-drive. The actual contact solve and grounded leg lengths are unchanged. The wrist follows the existing native grip/physical racket-face solver.

Flight stays at 87.5% of the equivalent forehand's initial speed with gravity and quadratic drag. Clean legal 15–25° attacks take priority. If court depth/height make that angle impossible, the solver finds the steepest legal shallower flight at the same speed and steering direction, rather than flattening the shot to reach an arbitrary depth. Weak net errors and overcharge outs remain real. High backhand stamina debit and white/cyan trail are retained; Lite now uses cyan too. A brighter, shorter procedural backhand impact and the styled actual-contact callout apply to both roles; the callout persists briefly while the separate movement HUD remains responsive. No ordinary camera hit-stop or shake added.

## Evidence on integrated local V79

- Actual software-WebGL, 844×390 touch emulation, real CDP diagonal swipe, BH OFF, normal practice clear feed and fixed-step clock (no contact/score injection): PERFECT, localX −0.280 m, 2.352 m height, 81 km/h, **7.016°** downward versus V78's 1.71° at the same contact/input, net clearance 1.570 m, actual IN return 1/1, no fault, racket-centre error **3.676 mm**. Nine right-foot swing samples, planted before contact, shoulder turn 123.3°, smallest measured elbow 42.6°, actual visual load/extension.
- Actual software-WebGL rival receive in singles from a controlled incoming clear fixture (test sets initial actor positions and incoming player launch only; AI movement, selection, contact, outgoing path/scoring are normal engine behavior): localX −0.282 m, 2.375 m height, **15.0°**, 58 km/h, net clearance 1.988 m, legal opposite-court landing, racket-centre error **4.026 mm**. Native shoulder turn 123.9°, elbow crosses 47.0° (minimum 32.3°), dominant foot planted before contact, grip and actual face projection 0.996. Actual AI sound/cue event emitted, native callout rendered.
- Independent real normal-mode Lite-engine match runs, ordinary player hit inputs, no seeded contacts/positions/points and actual rival tactic selection: legal 15° high-left backhands in singles and doubles. These are match-logic tests, not actual full-match WebGL observations.
- All 65 sequential `npm test` stages passed on the integrated source, including full engine matches and AI movement continuity (18 games, 0 excessive movements, 0 path budget or aggregate velocity mismatches). Pure numeric mirrored singles/doubles flight gates include speed ratio, steep and shallow legal launch, aerodynamic speed decay, low-net/out faults, direction/height/soft input boundaries, planted crossover, original procedural impact and high stamina debit. Existing right-side Auto-receive fixture now uses a seed producing the actual wide smash instead of an AI drop; the gate is unchanged.

Repeat:
```sh
npm test
ARENA_CHROMIUM=/path/to/chromium node tests/v78-integrated-native.cjs
ARENA_CHROMIUM=/path/to/chromium node tests/v79-backhand-native-ai.cjs
```

Physical handset motion/performance, independent full-match WebGL rival backhand observation, live multiplayer and production ranked hosting are not claimed. Local V79 source, no deployment.
