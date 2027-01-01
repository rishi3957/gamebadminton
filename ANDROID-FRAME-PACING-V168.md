# V168 Android frame pacing and diagnostics

Reported handset: Redmi Note 13 Pro 5G (Snapdragon 7s Gen 2, Adreno 710).
V167 compact meshes alone did not resolve reported stutter. V168 fixes the
previous intentional 30 Hz Auto cap on capable Android devices. All
non-constrained phones target 60 Hz, with a 30 Hz target for constrained
Android or an explicit `?fps=30` comparison. Simulation remains fixed at
60 Hz; no scoring, trajectory, swipe or reach changes.

Presentation deadlines skip missed refreshes rather than burst-catching up.
Camera and court HUD work run only on a presentation, using accumulated
actual time; a 120 Hz callback stream no longer updates the camera twice
per 60 Hz presentation. Android Auto uses the same textured court, model
LOD, lighting and painted projected shadows, omitting the additional
environment reflection, roughness texture and apron/floor bump sampling.
Explicit High and desktop presets retain the full reflection/material path.
The selected quality and backing density remain match-locked.

Remove render-only meshes from the invisible canonical pose drivers, keeping
the same bone transforms, racket socket and precise rigid shoe-sole probes.
Driver reads consume finalized matrices. Digit poses retain their scalar
channels without retaining unused hidden digit branches in the scene.
The live renderer skips matrix traversal of hidden actor/proxy/driver branches
only; gameplay solving, intro, Locker and replay retain their usual updates.

Local opt-in diagnostic: `?quality=auto&perf=1`. In a match it displays
actual renderer-presented FPS/target, RAF rate, callback p95, simulation p95,
CPU submission p95, backing size, draw calls, triangles and context losses.
No telemetry is sent anywhere. Physical handset FPS has not been measured;
a screenshot on the affected Android handset distinguishes presentation,
CPU, GPU/compositor and context-recovery problems.

Tests: synthetic 60/90/120/144 Hz refresh streams and dropped-frame
recovery; native Android emulated synthetic 120 callbacks produce 60
presentations, 60 camera updates and 60 authoritative simulation ticks;
native Auto and High material/quality locks, intro, compact models,
all four imported rig motion audits (same contact and bind metrics
as V167), actual touch serve/swipe, and full regression suite.
