# Arena Athlete v2 — original athletic avatar

**Current V48 release candidate:** [V48 anatomy provenance](ATHLETE-V48-PROVENANCE.md) supersedes the earlier visible mesh while preserving the rig. **V46 closed-grip release superseded this baseline:** [closed-grip provenance](ATHLETE-GRIP-PROVENANCE.md) documents the updated build scripts and exact final binary hash. The source licenses and original rig/clip history below remain applicable.

This candidate is not sourced from BadmintonGo or any proprietary game. It combines independently retargeted public-domain/CC0 assets and the original Arena 17-bone rig/animation clips.

## Upstream asset licensing

* CharacterCreator generated GLBs and sidecars, CC0-1.0, Kasper Olesen (project release terms): https://github.com/kblood/CharacterCreator/blob/e41b9b4368fe923ea2d83e4e635b898ce233d815/LICENSE-NOTES.md
* Pinned upstream generated asset directory: https://github.com/kblood/CharacterCreator/tree/e41b9b4368fe923ea2d83e4e635b898ce233d815/output
* Pin manifest: https://github.com/kblood/CharacterCreator/blob/e41b9b4368fe923ea2d83e4e635b898ce233d815/output/asset_licenses.json
* MakeHuman Community CC0 Skin Pack 02: https://static.makehumancommunity.org/assets/assetpacks/skins02.html — Margaret Toigo (male bronze diffuse), Mindfront (Aksel normal). CC0 specific download: https://files.makehumancommunity.org/asset_packs/skins02/skins02_cc0.zip
* Original Arena rig inherited from assets/court-athlete.glb, repository revision 4787360e47604e2af8d39c333f6fa3bb78904ea8. Its original Mint/Mesh2Motion attribution and license remain applicable.

The upstream CharacterCreator runtime is GPL-3.0-or-later, but explicitly distinguishes its CC0 generated data from code. No GPL runtime source is included; build scripts here independently process the generated CC0 assets. The output is intended as CC0 where source inputs permit.

## Reproduction and verification

Build scripts are in `tools/athlete-v2/`. Arrange downloaded input GLBs and sidecars in `tools/charactercreator` and extracted CC0 skin assets at the paths used by the build scripts. Restore the original Mint GLB from the pinned original Arena revision as `tools/athlete-v2/mint-original.glb`, or set ARENA_MINT. Run from `tools/athlete-v2`. Use Blender 4.3.2 and Python with numpy and Pillow:
```
blender -b --python build-athlete.py
python merge-rig.py
```
The optional ARENA_CC_SOURCE and ARENA_BUILD variables override source and output folders. Blender freezes the adult male mesh morphs, trims source body-zone coverage underneath separately skinned garments, aligns all source limbs to the exact original rig, combines weights into its 17 joints and preserves UVs. Python rebases shoes by 37.84 mm to a sole baseline of -2 mm, normalizes jersey albedo for tinting, replaces the original jeans-like shorts finish with independently generated weave, compresses textures, and swaps only the new mesh/material payload into the original binary rig. All original 16 animation sampler payloads, rig node transforms and inverse bind data are retained exactly. No gameplay data is changed.

Candidate: 29,910 triangles, 10 material primitives, one shared 17-joint skin, no morph targets, 3,901,720 bytes.

## SHA-256
78ea83dad424174bff8ea9fc58e860cdc386e97e7b3e92adcf603794f4e1e7c2  base_body.glb
47c40fcaeb9f089f0f32ba781e2a0ac7d7a925a47b6db3c46102f0091a53a839  base_body.joints.json
ea483876a6de5d51bf9fef16e1fd1e8957573398eab3321870d93af8c7dbc9a2  clothing_shoes.glb
505d9a6ae140c16a8694d628e65ed7a681dc7410b08631212d6121d4b88d2dfe  clothing_shorts.glb
f77eaea89354ad57bcce48a877bec314e82d71de84700810e7c8290b20886063  clothing_tshirt.glb
eb341c197acf3948dac1f41f7722e9dad31018149541504a13ebcc8b6aa9d5aa  hair_short02.glb
1613f1ef3afca53094511d26620ed7cf1d2dedc29ed3d384d60bdebe250698ae  skins02.zip
5a53213f061bfa97ee0afd6b40650ffbc089a479c144e63f3c39acceca5853c0  skins/toigo_light_skin_male_bronze/young_lightskinned_male_diffuse_Bronze.png
2bf3632a4bfb1631d9ae15568c7de5c7254c780e5168f1546827f32d50f5212d  skins/mindfront_aksel_skin/Aksel_Skin_NRM.png
93e1e3d6cc9a69b479feac666858df43ec870256ea9383acac53728f1db78cf0  mint-original.glb
aff4386e37513267e446aab9e00c7fce99704335ddcd2742e09f8254c7f04c28  arena-athlete-v2.glb

Original rig: [Mint Male Athlete Character](https://mint.gg/free-3d-models/male-athlete-character) is CC0 1.0; original embedded animations are [Mesh2Motion](https://mesh2motion.org/) ([CC0 art license](https://github.com/Mesh2Motion/mesh2motion-app/blob/main/LICENSE-CC0.MD)). Only the rig and animation samplers are used from that avatar, not the old visible body geometry.
