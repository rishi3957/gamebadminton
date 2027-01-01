# V165 Android browser frame pacing

## Fixed budgets, not mid-match adaptation

Android is detected once from the platform/UA. Balanced Auto starts at a 1.0× CSS-pixel backing scale rather than 1.35×, and sufficiently constrained devices (reported RAM <=2 GB or <=4 logical CPUs) use 0.85× and a 30 Hz presentation budget. High still uses the full High lighting, materials, geometry and synchronized shadow maps; Android density is bounded to 1.5× / 850k backing pixels (1.1× / 480k on constrained devices). The separate Low preset is unchanged. Android avoids multisampled WebGL buffers and caps texture anisotropy at 4×. Desktop and non-Android keep their existing render budgets. Fixed 60 Hz simulation, input, service time, AI, replay frames, animation and shuttle physics are unmodified. Quality changes still queue for the next match.

## HUD CPU improvement

Stop writing unchanged hidden/disabled attributes for service clock, energy panel, athlete/landing cues and formation HUD. Ignore MutationObserver records if an attribute's final value is unchanged. Reuse the last power-dock solution for unchanged actual obstacle rectangles, and evaluate only distinct clamped candidates (same scoring and tie order). Preserve custom layouts, visibility and the existing rules for avoiding collisions.

## Browser check

Actual Chromium WebGL with an Android phone viewport (844×390, DPR 3, Android UA), real scene loaded and active service HUD, baseline V164 versus V165:
- Backing pixels 546,720 → 300,464 (45% fewer); MSAA on → off.
- Twelve steady HUD/presentation callbacks: 8 redundant collision searches → 0. Same 260,822 triangles and 293 draw calls in the tested scene.
- Both normal and constrained Android profiles were exercised, plus High and desktop; presentation quota and per-match graphics lock verified.

These are software-WebGL/emulation diagnostics, not a measured FPS claim for an actual Android handset. Actual device test is still needed to determine remaining GPU/thermal or network limits.
