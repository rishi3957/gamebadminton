# Arena athlete head source and license

The athlete's customized face and scalp geometry was produced by Arrow from the neutral MakeHuman base mesh, using `tools/build-athlete-head.py`. The Arena uses its own derivative geometry, player kit, skin/hair materials, skinned limb construction, animation, racket and surroundings. There are no BGL assets in this repository.

- Source project: [MakeHuman Community](https://github.com/makehumancommunity/makehuman).
- Source pin: [a8bc2d54ff0ac92e78ff71431b1023eda42bf482](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482).
- [Source base mesh](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj).
- [Pinned project license](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md) specifies CC0 1.0 Universal for the base mesh. [CC0 legal code](https://creativecommons.org/publicdomain/zero/1.0/legalcode).
- Extraction retains only head/neck surfaces; the original full base, MakeHuman executable and textures are not shipped. The transform, morph, scalp selection and quantization are Arena-specific.
