# PlayerNew

Source: user-supplied model URL https://badmintongo.live/models/characters/athlete-pro-5.glb?v=4.

The supplied GLB is a static T-pose mesh: 47,310 vertices, 59,848 triangles, three embedded texture maps, no skeleton or animation clips. PlayerNew is a separate derived model; none of the previous Locker athletes is replaced. The source topology, UVs and embedded texture bytes remain intact. A fitted 17-joint Arena skeleton, normalized four-influence weights, a grip-oriented right hand and the existing 16 motion clips allow PlayerNew to participate in the same court animation and racket attachment pipeline. Original baked outfit/skin textures are retained; racket customization remains available.

The source file contains no copyright/license statement. Source attribution and SHA-256 are recorded in the derived asset metadata; ensure the source may be redistributed before public reuse.

Rebuild from the supplied original file:

    python tools/build-playernew.py /path/to/athlete-pro-5.glb
    npm run models:manifest
    npm run models:check
