# Arena athlete head source and license

The athlete's customized face and scalp geometry was produced by Arrow from the neutral MakeHuman base mesh, using `tools/build-athlete-head.py`. The Arena uses its own derivative geometry, player kit, skin/hair materials, skinned limb construction, animation, racket and surroundings. There are no BGL assets in this repository.

- Source project: [MakeHuman Community](https://github.com/makehumancommunity/makehuman).
- Source pin: [a8bc2d54ff0ac92e78ff71431b1023eda42bf482](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482).
- [Source base mesh](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj).
- [Pinned project license](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md) specifies CC0 1.0 Universal for the base mesh. [CC0 legal code](https://creativecommons.org/publicdomain/zero/1.0/legalcode).
- Extraction retains only head/neck surfaces; the original full base, MakeHuman executable and textures are not shipped. The transform, morph, scalp selection and quantization are Arena-specific.

V30 wrist/hand geometry is a second customized derivative of the same pinned CC0 base. `tools/build-athlete-hand.py` clips and transforms only the left hand/wrist surface, using the base's original wrist/finger joint helper geometry for orientation, then mirrors it for the other hand. No full body, original model, photos, or reference game assets are shipped. Arena designs the racket grip transform, materials, athlete rig and contact animation.

V34 exposed arm and leg geometry is a customized, clipped derivative of the same pinned CC0 neutral base. `tools/build-athlete-limbs.py` extracts only the portions below the original sleeve/short hem, using shoulder, elbow, wrist, hip, knee and ankle landmarks for a softened bent-to-straight rest-frame transform; the game supplies its own two-bone skinning, clothing and animation. No full source model or reference assets are shipped.
