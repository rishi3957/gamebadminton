# V47 umpire orientation, exact V46 base `15414fd`
The neutral seated official at x=+3.71m models shirt/tie, arms, knees and
feet in local -Z. V46 used yaw -90°, mapping that front to +X (away from
court) and toward the chair's backrest. Correct yaw +90° maps front to -X
toward the court. Hair remains the back of head, and the seated posture,
chair, materials, geometry and placement are unchanged. No athlete,
rules, physics, camera, input, quality or network changes. New profile-only
diagnostic has no per-frame work or geometry mutation.

Actual software WebGL Chromium at 1280×720 DPR2 High, default Action plus
same Free camera orbit to court side and chair-back side via real mouse
drag/zoom. Baseline is the exact V46 code with the same read-only
diagnostic added and original -90° yaw retained. Corrected patch differs
in only facing rotation and comment; diagnostic doesn't affect rendering.
Full court captures and native DPR clips (not model edits) in
`tests/evidence/v47-umpire-facing/{before,after}/`.

| Metric | V46 | V47 patch |
|---|---:|---:|
| World forward vector | +X | -X |
| Front dot toward court | -1 | +1 |
| Front dot toward court-side camera | -0.9994 | +0.9994 |
| Front dot toward outside camera | +0.9984 | -0.9984 |
| Static official meshes | 5 | 5 |
| Local vertices / triangles | 7301 / 2716 | 7301 / 2716 |
| Whole scene calls/triangles, Action | 117 / 151206 | 117 / 151206 |
| Whole scene calls/triangles, either Free side | 112 / 150522 | 112 / 150522 |

All mesh vertex counts and weighted position checksums matched exactly,
group position identical, matching side cameras and zero page errors.
No FPS/hardware claim. Browser gate `node tests/umpire-facing-browser.cjs`
passed independently against baseline and fixed. For baseline replay,
use a separate 15414fd worktree with only the same profile instrumentation
and original yaw, then `ARENA_ROOT=... ARENA_UMPIRE_BASELINE=1`.
Use `ARENA_UMPIRE_COMPARE=<baseline report.json>` to verify matching
geometry and actual draw/triangle counts in the fixed build.
Full `npm test` PASS (exit 0).
