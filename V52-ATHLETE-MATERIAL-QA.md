# V52 athlete material polish (original graphics)

Exact input a7aa87ce18b269c47f095452fa8161789ee8a0fb, tree d76816f25019680cee3f3433218610e536930888, isolated athlete material patch SHA256 5d8a6bb84bada6758023b8642adbd00d2a86c2b9bbedd44fd4c0f6302d18b428. Production files: assets/athlete-materials.js, assets/pro-athlete.js (material entry point only). Real diagnostic: tests/browser-athlete-material-compare.cjs.

## Provenance and unchanged geometry

All materials independently authored in JS, original mathematical iris texture and original canvas number wordmark, no externally downloaded art. Existing CC0 skin/garment textures, both rigged athlete GLBs, vertex positions, joints/weights, inverse bind matrices, 16 animation clips, exact racket and foot contact geometry all unchanged. Existing GLB provenance: assets/ATHLETE-V48-PROVENANCE.md and assets/ATHLETE-V50-FEMALE-PROVENANCE.md.

* Male body GLB SHA256 f51af231896a78d9faf1eb0c37c0e8a1dd20602d77cf122a60b747b70dfbfa30
* Female body GLB SHA256 1ee7dd52e9dfbd83697e35681f33a6348ade64ed8e8d761e7ecfa5b723501824

Existing skin shader retains original licensed atlas/vertex colors, rebalances excess warmth, softens knee tone, adjusts material roughness/very small warm diffuse fill and native CC0 head normal detail. No invented grid/noise on skin. Iris shader uses original 256px procedural radial amber/brown fibers, natural visibly distinct smaller pupil; sclera and brows adjust color/roughness. Hair has warmer color, roughness and subtle physical sheen, no geometry changes. Jersey uses rest-position seam/yoke/side panels, small original chest stripe, localized source circle albedo and embossed normal neutralization, anti-aliased subtle microfiber weave, crisp original 512px canvas crew number. Shorts add subtle weave/seams/trim. Existing user shirt/skin/hair/shorts/shoe/racket cosmetic paths remain available.

## Actual visual verification

Actual native Chromium WebGL on intended V52 scene (key 2.75, hemisphere .88, fill .75, rim .95, exposure1.10; 1280×720 desktop, High detail, 1280×591 court native). Test server served exact V51 versus V52 athlete material source over the same intended V52 scene, identical replay pose for each male and female closeup, same model meshes. Both gender variants actual selected, five closeup angles/parts and real playable action-camera screenshot each, zero browser errors or shader failures. Draft was rejected for regular artificial skin pore grid and faint residual source chest mark; refined final eliminates both. Native close-up confirms brown pupil/iris delineation, chest circle gone and cloth seam/panel details, slight warm hair/skin correction. Existing head hairline, eyebrow card geometry and sleeve deformation remain stylized/angular at extreme zoom; material work cannot be represented as a replacement anatomical rig or BGL parity.

Result: material A/B final EXIT0, and earlier full npm EXIT0. Actual matched close-up and playable comparison screenshots were inspected during integration testing. 

Final strict native grip/impact gate EXIT0 (9 real captured/replayed poses, two actual contact events): short serve error 1.173mm, smash 2.167mm, max native wrist 72°, min actual grip clearance +2.470mm, zero handle penetration, minimum actual sole +.730mm, native free-hand serve pinch <=2.07e-12m.

Final true rendered outsole EXIT0: ready +2.848/+2.221mm; jump 167 sampled poses, both airborne peak .678m; lunge 49 samples min -.860mm, dive 61 samples min -.140mm. Lunge/dive sub-millimeter floor offsets satisfy the unchanged 8mm visual clearance gate. Both actual GLBs unchanged. This independently verifies material changes did not affect contact geometry. Separate pixel-by-pixel cosmetic tint reset gate not run on this candidate; recommended for final integrated build. No more source edits.
