# V88 — Premium arena graphics and Athlete Studio

A visual presentation update. Match rules, scoring, contact eligibility, shuttle physics, deterministic game state, stamina, socket transforms, animation behavior, cosmetics/persistence, and live Supabase room transport retain their established contracts. All five Locker athlete choices remain available (Male, Female, Court Blue, Court Navy, Aero). Aero remains built from original rigid procedural Three.js geometry rather than an external GLB.

## Athlete Studio

- The Locker portrait renders at 480 × 660, with a larger responsive frame, selected athlete name, and existing accessible orbit/zoom controls. The hero portrait uses 840 × 620.
- The independent preview scene has a procedurally painted studio cyclorama, neutral warm key/cool fill/rim lamps, graphite presentation platform, metallic edge inlay, and a soft floor contact. The match scene, actor transform, score and renderer exposure are restored after each capture.
- Settings retain the original Adaptive, High and Performance preference values; High now advertises premium visuals. The full 3D/Lite fallback and existing cosmetic choices remain intact.

## Verification

The actual native studio browser test (`tests/browser-v88-studio.cjs`) captures male and Aero renders, tests visible recolor / 360° orbit, verifies pixel-exact recolor reset, confirms no mutation of authoritative pose/phase/exposure, and checks portrait mobile bounds. Initial studio test: over 50,000 orbit-changed pixels and 14,000 recolor-changed pixels in 480 × 660 captures; reset difference was zero; 390px mobile portrait preview stayed inside the 366px card.

Only report real-device frame rates after testing an actual device. Software Chromium is a correctness and visual comparison environment, not a mobile benchmark.

## Environment and athlete upgrades

- Procedural PVC sport-mat color, micro-normal and roughness maps with subtle use marks; world-aligned engineered maple around the court, navy apron, painted line shading, satin metal net posts and a tier-specific stadium reflection environment. No screen bloom or visual changes to match geometry.
- High tier 1024 × 1024 desktop / 768 × 768 mobile physical shadows; tier-gated detail fixtures, reflections and maps. New overhead floodlight segments, LED gallery ribbons, improved seat/crowd depth and broadcast fascia. Adaptive can shed these extra details; Performance and Lite remain available.
- All five existing Locker choices gain tonal jersey panels and derivative-filtered performance-knit patterns, skin tone variations, hair strands and footwear surface detail. Court Navy retains its skort and ponytail; Aero has more continuous anatomy, nose and defined lip line, conformal headband and tapered joints. Rigid Aero geometry has no imported model or skinning requirement.
- Native athlete WebGL test passed all five variants, cosmetic recolor and actual racket contact. Measured contact errors: Aero flick serve 1.324 mm, rival smash 0.600 mm. Final rigid suite: 17 canonical joints, 64 rigid meshes, 43,256 vertices, 1.7607 m rest height; exact grip and sole invariants retained.
- Final integrated studio render: male 53,458 orbit pixels and 16,129 color pixels; Aero 50,673 orbit and 14,478 color pixels; zero reset differences; actual pose, phase and match exposure unchanged. Mobile 390px viewport showed 250px preview within 366px card, no overflow.
- Actual High native render verified 1024² shadow map, 14 native casters, PBR roughness, normal and reflection maps, 3 visible detail fixtures, court and wood surface, crowd atlas, 211 draw calls / 145,746 triangles in the controlled environment-only frame. A software shader's first-frame compilation time is **not** device FPS.
- Full `npm test` regression completed successfully; renderer changes are isolated from match-authoritative rules.
- Final same-viewport High/Low native test passed: High shadow map + reflections and fixture groups on, Low 0.70 resolution with physical shadows, premium roughness/reflection/apron maps, and decorative fixture groups off. Actual Lite 844 × 390 ready-state rendered. All variants shared camera projection, initial score and physical court dimensions; no page or shader errors.
- Integrated mobile (844 × 390) with Aero selected passed the actual walk-out Skip → point → 151-frame native replay → hydration → replay → next serve flow. Score/server preserved; exact +37.5 hydration award; 12 recorded swing-ribbon frames, no errors.
