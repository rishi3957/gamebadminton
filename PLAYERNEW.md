# PlayerNew

Source: user-supplied model URL https://badmintongo.live/models/characters/athlete-pro-5.glb?v=4.

The supplied GLB is a static T-pose mesh: 47,310 vertices, 59,848 triangles, three embedded texture maps, no skeleton or animation clips. PlayerNew is a separate derived model; none of the previous Locker athletes is replaced. The source topology, UVs and embedded texture bytes remain intact. The 17-joint Arena skeleton, inverse bind matrices and 16 motion clips are byte-identical to the canonical asset. Rig-fit revision 2 measures joint landmarks on the static T-pose (separately on each arm and leg), then adapts the visual mesh to those existing animation pivots with anatomical four-influence skin envelopes. The dominant fingers are curved around the existing shaft using a length-preserving flex arc; model-specific grip pressure and free-hand relaxation morphs use the existing gameplay animation controls. No gameplay pose curves or racket IK have been replaced. Original baked outfit/skin textures are retained; racket customization remains available.

The source file contains no copyright/license statement. Source attribution, SHA-256 and measured anatomical landmark coordinates are recorded in the derived asset metadata; ensure the source may be redistributed before public reuse.

Rebuild from the supplied original file:

    python tools/build-playernew.py /path/to/athlete-pro-5.glb
    npm run models:manifest
    npm run models:check

## Optional PlayerNew · Pro Motion (V100)

The original PlayerNew and all other Locker entries remain available. The Pro
Motion variant loads the supplied static T-pose as a separate content-addressed
asset and measures anatomical joints at runtime. It constructs a Three.js
17-bone hierarchy, normalized four-joint skin envelopes, hand-local bind
rotations and two grip/relaxation morph channels. The original torso, limbs,
topology and textures are not reposed into the older canonical rest silhouette.

The experimental visual controller adds stroke-specific load, lead, late whip
and follow-through guides with critically damped overlapping motion. It uses
no authored locomotion clips. The existing authoritative foot placement,
two-bone solving, rally timing, contact/racket IK, trick-safe routing, jump,
dive, lunge, hydration, intro, replay, and networking remain in Arena. All 26
visual stroke types are covered, with the existing safe special-shot and
service guides retained at the boundaries and exact contact targets.

The optional Locker controls include jersey pattern, headband or visor,
racket wristband, and the existing appearance color controls. These are
visual-only and saved on the device for the Pro Motion variant. The static
source file is cached by content fingerprint; it is not loaded for other
athletes.

Behavioral reference: the user-linked characters-BhVrNo1b.js bundle. The
reference code and its dependencies are not copied, imported at runtime or
included in this repository. This is an independent implementation of the
character approach, not a byte-for-byte port of that bundle's proprietary
animation, accessory, face/hair, or shader catalogs. The existing source
asset rights caveat above remains applicable.
