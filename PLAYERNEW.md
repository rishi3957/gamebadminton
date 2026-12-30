# PlayerNew

Source: user-supplied model URL https://badmintongo.live/models/characters/athlete-pro-5.glb?v=4.

The supplied GLB is a static T-pose mesh: 47,310 vertices, 59,848 triangles, three embedded texture maps, no skeleton or animation clips. PlayerNew is a separate derived model; none of the previous Locker athletes is replaced. The source topology, UVs and embedded texture bytes remain intact. The 17-joint Arena skeleton, inverse bind matrices and 16 motion clips are byte-identical to the canonical asset. Rig-fit revision 2 measures joint landmarks on the static T-pose (separately on each arm and leg), then adapts the visual mesh to those existing animation pivots with anatomical four-influence skin envelopes. The dominant fingers are curved around the existing shaft using a length-preserving flex arc; model-specific grip pressure and free-hand relaxation morphs use the existing gameplay animation controls. No gameplay pose curves or racket IK have been replaced. Original baked outfit/skin textures are retained; racket customization remains available.

The source file contains no copyright/license statement. Source attribution, SHA-256 and measured anatomical landmark coordinates are recorded in the derived asset metadata; ensure the source may be redistributed before public reuse.

Rebuild from the supplied original file:

    python tools/build-playernew.py /path/to/athlete-pro-5.glb
    npm run models:manifest
    npm run models:check
