# OnlyBadminton Arena

An original browser-based badminton game prototype using JavaScript and Three.js (MIT license). Play as a guest, without installing software.

## Run locally
```bash
python3 -m http.server 8080
```
Open http://localhost:8080. On mobile, open the served URL in a modern browser. The game has a Canvas compatibility renderer when WebGL is unavailable.

## Current features (Arena V12)
- Singles and doubles against tactical AI (four difficulties), unlimited practice.
- 7/15/21-point games, best-of-three, scoring, service rotation, match stats.
- Six primary strokes, short/flick serves, backhand drop/smash combos, jump smash, lunge and dive, 14 procedural actions.
- Dual-thumb joystick and shots, adaptive mobile portrait/landscape, swipe camera and five presets.
- Quadratic-drag shuttle trajectories, contact-zone checking, net and boundary faults, stamina/power and speed/time telemetry.
- Original stadium and character assets generated procedurally in the game.

## Development status
The live prototype is a local AI game. Online matchmaking, remote play, cloud accounts, competitive rankings, tournaments/locker and storefront are not yet implemented. BGL (Badminton GO) is a gameplay reference only; no proprietary source/assets are included. The reference's live animation/physics parity is not verified.

## License
Three.js is distributed under the license in `three-LICENSE.txt`. The original Arena implementation remains the project owner's source.
