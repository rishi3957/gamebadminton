# Android draw and pose budget (V169)

Feedback: Redmi Note 13 Pro 5G still stuttered on V168. The user's screenshot confirmed V168, but contained no performance counters; the physical bottleneck is not yet verified.

- Compact seated official asset uses the existing source and original textures/UVs, the same named nodes, head pivot, body and material/attire contracts. Attribute-aware offline simplification retains exact source vertices, normals, UVs and extrema. 7,448 → 2,745 triangles per official (63% fewer); original desktop asset remains available, including Android `?modelDetail=full`.
- Android static equipment solids merge into one vertex-colored diffuse batch; the emissive screen stays separate. Exact geometry, material colors, footprint, and positions retained.
- Invisible canonical pose-driver intermediate pelvis updates no longer traverse all descendants when the rigid sole probes and world accessors already update the needed paths. Final full world-matrix update remains. Source upper-body IK likewise avoids repetitive descendant propagation before final publication, while skinned sole alignment retains the complete leg matrices.
- Android projected floor shadow canvas updates have separate 125ms phase slots rather than all two/four texture uploads landing on the same frame. High's synchronized physical shadow pass unchanged. 60 Hz fixed simulation and graphics preset lock unchanged.

Actual software-WebGL scene in Chrome Android landscape: V168 201 calls/136,758 triangles → V169 189 calls/103,837 triangles (24.1% fewer), same 844×356 backing and two skinned players. Portrait 393×735 Auto: 144 calls/84,922 triangles. This measures scene workload, **not physical phone FPS**. Four Android motion audits (male, female, uploaded female, Mixamo) produced byte-identical numeric reports versus V168; actual touch serve and swipe power regression passed. Native coaches, judges, shoe floor datum, intro, and quality lock passed. Full npm regression suite and staggered shadow unit gate passed.

Physical follow-up: https://game.onlybadminton.com/?v=169&quality=auto&perf=1 ; compare actual FPS/RAF, simulation time, submit time, calls/tris, recovery. If a phone still stutters, use real frame-time counters before further quality changes.
