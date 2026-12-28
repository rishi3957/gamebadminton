# Arena athlete head source and license

The athlete's customized face and scalp geometry was produced by Arrow from the neutral MakeHuman base mesh, using `tools/build-athlete-head.py`. The Arena uses its own derivative geometry, player kit, skin/hair materials, skinned limb construction, animation, racket and surroundings. There are no BGL assets in this repository.

- Source project: [MakeHuman Community](https://github.com/makehumancommunity/makehuman).
- Source pin: [a8bc2d54ff0ac92e78ff71431b1023eda42bf482](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482).
- [Source base mesh](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj).
- [Pinned project license](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md) specifies CC0 1.0 Universal for the base mesh. [CC0 legal code](https://creativecommons.org/publicdomain/zero/1.0/legalcode).
- Extraction retains only head/neck surfaces; the original full base, MakeHuman executable and textures are not shipped. The transform, morph, scalp selection and quantization are Arena-specific.

V30 wrist/hand geometry is a second customized derivative of the same pinned CC0 base. `tools/build-athlete-hand.py` clips and transforms only the left hand/wrist surface, using the base's original wrist/finger joint helper geometry for orientation, then mirrors it for the other hand. No full body, original model, photos, or reference game assets are shipped. Arena designs the racket grip transform, materials, athlete rig and contact animation.

V34 exposed arm and leg geometry is a customized, clipped derivative of the same pinned CC0 neutral base. `tools/build-athlete-limbs.py` extracts only the portions below the original sleeve/short hem, using shoulder, elbow, wrist, hip, knee and ankle landmarks for a softened bent-to-straight rest-frame transform; the game supplies its own two-bone skinning, clothing and animation. No full source model or reference assets are shipped.

## V37 pro athlete candidate (original integration)

- Complete 19,326-triangle textured, skinned athlete from [Mint Male Athlete Character](https://mint.gg/free-3d-models/male-athlete-character), original creator offers the model under CC0 1.0, including textures. Downloaded the site's explicitly free single moving-model GLB (no account or purchase); GLB embeds copyright `CC0 1.0. Character: Mint, mint.gg. Motions: Mesh2Motion.` Source GLB SHA-256: `aaaa7ee31140ae3b23f6a1e3e0db31aee65ed455027168b514f1049687193bf1`. Arena-specific lean-athlete shape generated with `tools/build-pro-athlete.py` (rest mesh, fixed skeleton/weights/textures/clips); shipped derivative SHA-256 `2a75035e39ba219a8d782c82dda75236950584d376a033e493db4f1a5bddeb0e`.
- 17-bone skin and model; the included motion library is [Mesh2Motion](https://mesh2motion.org/) (official [CC0 art license](https://github.com/Mesh2Motion/mesh2motion-app/blob/main/LICENSE-CC0.MD)). Arena uses the idle/walk/jog/sprint rotations, strips root displacement, samples them in absolute rotation space, and combines original world-space badminton pose/leg/arm/contact targets. No claim these generic clips are badminton mocap; Arena shot actions are authored separately.
- No BGL meshes, textures, motion clips, source or music downloaded or shipped. `assets/vendor` uses only Three.js r169 GLTFLoader, BufferGeometryUtils and SkeletonUtils (MIT license copied alongside). The previously authored anatomy remains the invisible simulation/visual proxy in WebGL and the visibly labeled Canvas compatibility renderer, not the new player's visible mesh.
