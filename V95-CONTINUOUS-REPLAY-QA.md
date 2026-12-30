# V95 continuous Play All

Full-match replay now uses one real simulation-time timeline from the first observed service-ready frame through the winning point, rather than concatenating only scored rally clips with artificial hold times. Local/host inter-point service, point rest, game interval and recovery are sampled at 10 Hz with exact phase-transition anchors. Guests consume their actual received match snapshots.

The same archive byte/frame budgets and adaptive downsampling apply to rally and inter-point samples. The continuous player references those existing objects; separate point chapters retain rally-only frames, not duplicated native bone data. Last-point replay still uses only the original bounded 60 Hz rally ring. A service timeout retains meaningful real ready-time in full replay, while its individual point can remain static. The visible score and phase are from the sampled frame, not the outcome of a future point.

Play All advances continuously across chapter boundaries without stopping/re-opening playback or changing camera. The general timeline, seek, speed, pause/restart, individual chapter selection, all native cameras, Lite fallback and exact final-frame hold remain. Missing guest telemetry or skipped point clips mark a partial recording/gap; unknown motion is not interpolated, and the last real observed frame is held until the next observed sample.

Acceptance:
- Pure archive test: continuous actual timestamps, shared frame identities, unchanged isolated point clips, correct score/phase and explicit gaps.
- Existing archive count/byte pressure tests: pass.
- Actual Lite best-of-three (14 points): 66,750 ms full timeline, 904 archive frames; real inter-point phase and score [0,1]; continuous play across 15,000→15,340 ms with same camera.
- Actual local host/guest fixture (7 points): both 21,316.67 ms full timeline; 349/104 frames; continuously crossed the first point with host [1,0] and guest [0,1] scoreboard perspective; individual/last/winning point, seek, exit, and rematch reset passed.
- Actual native WebGL (7 points): 25,316.67 ms continuous timeline; passed actual 3D Player POV crossing at 2,616.67→2,916 ms, playing state and correct score unchanged.
