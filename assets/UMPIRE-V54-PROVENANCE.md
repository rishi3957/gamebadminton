# V54 seated neutral umpire

Exact V53 source 6d756832ac5bd9643a0a4dd0a60ec35cb40b40ec. **Microsoft Rocketbox Business_Male_02**, MIT, Copyright (c) 2020 Microsoft. Source pinned at [0943055db6ec570bcef9f2c8b41c9e5467c808f9](https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars/Professions/Business_Male_02); official repository [MIT licence](https://github.com/microsoft/Microsoft-Rocketbox/blob/0943055db6ec570bcef9f2c8b41c9e5467c808f9/LICENSE.md), redistributed notice [ROCKETBOX-LICENSE.md](ROCKETBOX-LICENSE.md). Neutral navy suit and real proportion source, no team's branding. No Adobe/Mixamo, BGL, or external animation poses used. No donor source FBX/textures distributed; only licensed compressed posed GLB derivative.

Source SHA256:
- Business_Male_02.fbx 8f00396b5038034bfa69d2f48b33d473ac2a99c915c9e265cb34f4e1ecea3374
- m008_body_color.tga 63155667b314dd4a3352dd6652ff47ac007010468c020fb4ae9cc7ed5b6c8065
- m008_head_color.tga 4a8a1591ef002a79518913fe47f33018341886bc956096a6f63f9fdace4b478b
- m008_opacity_color.tga a17361aecc6a53a6b0cede4bebddb36f3a8cb67ed6f469814d5a511e2eef4dd2

Original seated pose authored by landmark-aligned native limb lengths: 3° forward torso lean, thighs almost horizontal, shins nearly vertical, flat shoes and relaxed open hands directed toward lap. Native facial shape and suit texture retained. Body, head and opacity card geometry baked offline; three static mesh primitives, 7,448 triangles, **zero live bones, IK or animation clips**. Actual butt lower surface aligned to seat top 2.095m, shoe bottom 1.6902m aligned to footrest top 1.689m, root facing court (-X), off-court extents remain outside 3.05m sidelines. New platform and supports are decoration only. One shared head pivot has bounded visual-only gaze and point acknowledgement nod at 8Hz, paused/replay cameras do not advance gaze. Local GLTF failure retains original V53 umpire fallback; Lite unchanged. Only original public game geometry, no scoring or player/court dimensions/camera changes.

Reproduce with Blender 4.3.2, Python NumPy/Pillow: tools/umpire-v54/bake-seated-official.py using ARENA_UMPIRE_FBX and ARENA_UMPIRE_JSON; pack-official.py using ARENA_UMPIRE_JSON, ARENA_UMPIRE_TEXTURES, ARENA_UMPIRE_GLB. Final GLB 586,288 bytes, SHA256 1646bfa71af0272ef6e8a1177a1da299024841aa607901b5aa8913db62896e68. Source license accompanies deployed asset.

## Native WebGL visual QA
[Actual before/after native desktop screenshots and orientation traces](../tests/evidence/v54-umpire) matched 1280×720 DPR1 explicit High, court-relative forward dot 1.0 across action, court-side and rear orbit. V53 procedural figure 5 visible meshes/2,716 triangles → V54 textured figure 3/7,448. Actual action total draw calls 121→119, triangles 76,488→81,312 (+6.3%; includes new footrest). Side 104→102, 68,900→73,724. This is render geometry cost, not claimed FPS on physical device. Native game and fallback tests in tests/browser-realistic-umpire.cjs.

Final native low-quality match gate: 25 genuine distinct head updates through live flight and point phases, max yaw .1632rad, max pitch .0697rad, model min x3.2091m (outside court), sole1.690205m, seated top3.056m, three actual meshes/7,448 triangles, no page errors. Deliberately blocked model request retained original five-mesh court-facing fallback and playable ready state. Full npm EXIT0. All visual and native gates passed on isolated exact source; integrated whole-tree gate pending.
