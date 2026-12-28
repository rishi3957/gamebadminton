# OnlyBadminton Arena

An original browser badminton game, built with JavaScript and Three.js. Play as a guest on mobile or desktop without installing software.

[Play current published beta](https://rishi3957.github.io/gamebadminton/) · [QA and release limits](RELEASE-QA.md)

## Local development

```sh
python3 -m http.server 8080
```

Open http://localhost:8080. WebGL renders the 3D arena; a Canvas compatibility renderer is available on devices without WebGL.

## Features under development
- Singles and doubles vs tactical AI (four difficulties), selectable 7/15/21 points and best-of-three.
- Six primary strokes, short/flick serves, backhand, drop, jump smash, lunge, dive, sprint and split-step with timing and stamina.
- Dual-thumb controls, portrait/landscape, five camera modes, no selection/zoom during gameplay.
- Quadratic-drag shuttle trajectories, racket-contact zone and inverse kinematics, faults, physical flight telemetry.
- Original procedural stadium and racket/shuttle geometry; licensed skinned athletes, motion-derived directional footwork and original badminton stroke IK.
- Four drills, local knockout tournament, virtual cosmetic shop, daily rewards, XP/history, recorded last-rally cinematic and tactical replay, and optional account-backed cloud save/restore.
- Supabase guest multiplayer (heartbeat, bounded message queues, reconnect): private room codes, public casual matchmaking, singles and doubles. Browser-host authority is not suitable for competitive ranked results.

## Verification and limits
See [RELEASE-QA.md](RELEASE-QA.md), [INTEGRATION.md](INTEGRATION.md) and [MULTIPLAYER.md](MULTIPLAYER.md).
BGL (Badminton GO) is a gameplay reference only; no proprietary source/assets are included. Exact animation, physics and graphics parity is not independently verified. Do not treat the beta as a fully verified production release.

## License
Three.js is distributed under the license in `three-LICENSE.txt`. See [asset provenance](assets/PROVENANCE.md) and [motion data licenses](assets/motion/README.md) for the independently licensed CC0/CC BY/MIT athlete and motion sources. Original Arena implementation remains the project owner's source.
