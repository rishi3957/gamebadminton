# V166 Deeper mobile optimization

Rishi reported that V165 still stuttered on his Android browser; another game ran smoothly on the same phone. We profiled the actual WebGL scene and fixed two expensive sources rather than lowering player model quality.

- **Grip solver:** the default Blender male/female athletes were running an iterative finger/handle collision search for every finger every fixed simulation step. Finger collision is relative to the rigid hand/socket. Cache collision-resolved local finger quaternions by the actual socket position/rotation/scale, uniform hand scale, all user grip/offset settings, and 9 tiny pressure intervals. Pressure modulates curl by only 6%; the maximum quantization change in the default grasp is less than 0.25°. Exact pressure solving remains for the Locker and walk-out. Recompute on customization/socket changes. Collision segment interpolation moved to racket-local space (mathematically identical, fewer world matrix updates). No repeated offset collision check when the accepted offset has not changed.
- **Transforms:** proxy posing, canonical driver and rendered source rig update only their own subtrees; preserve Three.js SkinnedMesh matrix updates and the 60 Hz physics/contact/replay clock.
- **Scene:** batch rigid gate, bench, bag and racket-grip geometry by material; retain actual transforms, UVs, materials and all props. On Android Auto/Low, seated coaches use the existing original textured, 7,448-triangle seated mesh with distinct home/away coach uniforms, animated head gaze, and correctly calibrated seat/sole height. Full coach rig remains for entrance and High. Remove its unused heavy hierarchy from the live scene, restore it for intro. Zero-intensity intro spotlights no longer cost live shader work.
- **Pacing:** Android Auto/Low target a fixed 30 presentations/second (High targets 60 on capable Android). All input and simulation remain fixed 60 Hz; no automatic quality/resolution changes mid-match. Android projected contact shadow textures 64×64 instead of 128×128, with same world size and softness.

## Measured regression

Same 844×390 DPR3 Android-shaped Chromium, Centre Court, default Blender male singles, software WebGL:

| Metric | V165 | V166 |
|---|---:|---:|
| Main-pass draw calls | 294 | 202 |
| Main-pass triangles | 260,834 | 211,222 |
| Active athlete triangles | 109,412 | 109,412 |
| Walkout dressing draw calls | 126 | 34 |
| 60 fixed simulation steps | 663.3 ms | 203.5 ms |

A second V166 run measured 165.2 ms for 60 steps; both visible default rigs recorded 58 cache hits and 8 misses. These software-rendering diagnostic measurements are not a real Android handset FPS benchmark. Native motion audit passed male and female Blender bind lengths, anatomical hinge, planted feet and sampled smash/net contact (<0.0001 m). Android browser checked compact coaches, full intro coach posing, stable quality lock, 64px shadows, 30 Hz presentation and unchanged full player geometry. Actual handset verification remains necessary.
