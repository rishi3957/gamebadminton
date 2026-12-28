# V48 independently authored anatomy upgrade

Exact input V47 tree 0124a6891ec0481487f4f880de2e4ab776f2e1dc; prior asset 7f7dea3177549316be06f4191203bc7c0812ee5e537ee06f5fc690211f284ca3. No BGL assets, code, branding, recordings or proprietary sources used.

## Public-domain original data
* Blender Studio, **Human Base Meshes v1.4.1**, CC0-1.0: official [Demo Files](https://www.blender.org/download/demo-files/), [source license documentation](https://projects.blender.org/blender/blender/commit/4c4293010c2e21122b54681cd22556b727efbb11). Download official alternative https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip. Original GEO-body_male_realistic and its two anatomical eyeball meshes extracted at multires level 1. Recentered, upper head separated, alignment/collar fitting, native eye/ear/lip/nose geometry preserved, hidden scalp removed, controlled head decimation.
* CharacterCreator generated core data (CC0) pinned e41b9b4368fe923ea2d83e4e635b898ce233d815, original source URLs and per-file checksums in [the pinned V2 provenance](ATHLETE-V2-PROVENANCE.md). Actual original source human digits, nail/knuckle topology, body, sports garments and shoes derived using 53-joint source weights, retargeted to exact existing 17-joint skeleton. MakeHuman CC0 skin textures by Margaret Toigo and Mindfront Aksel as previously documented.
* Mint original CC0 model skeleton and Mesh2Motion CC0 clips, as existing Arena. All original joint transforms, inverse bind matrices and 16 original animation sampler payloads remain byte-for-byte equal. No new external motion clips.

## Independently authored geometry and material detail
Native source digits posed with measured phalanx lengths around existing shaft; actual source knuckles, fingertips/nails and free-hand index/thumb pinch retained. Distorted original palm web only replaced with smooth anatomical palm/thenar/hypothenar and wrist junction. Original iris/pupil spherical cap procedural brown radial texture; eyebrows surface-fit; original scalp-matched swept short hair with 1,200 tapered strand cards; head skin color sampled from licensed bronze atlas, optical red ring removed, subtle original pore normal; collar fit and raised original shoe laces. Laces receive exact same sole shift as shoe geometry.

Right grip rest frame glTF local columns: X=[-.004664,-.941518,.33693], Y=[.356337,.313252,.880283], Z=[-.934346,.124166,.334036]. LeftHand pinch midpoint local [-.083279,-.081122,.045800]m; right hand canonical wrist/joint remains unchanged. Separate ArenaSkinHead/ArenaSkinPalm tint slots preserve skin cosmetics. Runtime material slots and native grip frame are integrated in assets/pro-athlete.js; native wrist-chain and pinch alignment preserve contact targets.

## Reproduction
Extract official CC0 Blender archive under ../upstream, run ../upstream/extract-realistic.py using Blender 4.3.2. Use pinned CharacterCreator/MakeHuman sources as documented in [the pinned V2 provenance](ATHLETE-V2-PROVENANCE.md), set ARENA_CC_SOURCE to their directory, original Mint rig GLB as mint-original.glb or set ARENA_MINT. Run blender -b --python build-athlete.py, python merge-rig.py, python check-grip.py, python check-palm.py.

Current candidate 49,165 triangles, 11 material primitives, 17 joints, 16 original animation clips, 3,899,612 bytes. Static native digit grip check: 2,723 triangles/239,468 sampled triangle points, zero >1mm penetration, min 3.08mm. Palm web separately: 2,246 triangles/104,125 sampled points, zero >1mm penetration, min 4.07mm.

## SHA-256
811f43accbb31a88266d932f8f5563b2d13586fca0ba2693aad1f5fe582b3515  tools/athlete-v48/upstream/human-base-meshes-v1.4.1.zip
0e1ed9b89cbdc9954ccfafb88a78e0081fac3b76d28039301c098edecc492f53  tools/athlete-v48/upstream/blender-realistic-male.blend
f51af231896a78d9faf1eb0c37c0e8a1dd20602d77cf122a60b747b70dfbfa30  assets/court-athlete.glb

## Pinned original source links and checksums
CharacterCreator generated asset release terms: https://github.com/kblood/CharacterCreator/blob/e41b9b4368fe923ea2d83e4e635b898ce233d815/LICENSE-NOTES.md
Pinned generated directory: https://github.com/kblood/CharacterCreator/tree/e41b9b4368fe923ea2d83e4e635b898ce233d815/output
Pinned asset manifest: https://github.com/kblood/CharacterCreator/blob/e41b9b4368fe923ea2d83e4e635b898ce233d815/output/asset_licenses.json
MakeHuman Community CC0 Skin Pack 02: https://static.makehumancommunity.org/assets/assetpacks/skins02.html ; CC0 specific archive https://files.makehumancommunity.org/asset_packs/skins02/skins02_cc0.zip
Mint original rig: https://mint.gg/free-3d-models/male-athlete-character ; Mesh2Motion CC0 motion license https://github.com/Mesh2Motion/mesh2motion-app/blob/main/LICENSE-CC0.MD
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
6c8bc4a8ad92173dea52f9a502317b446bab0b7e5318388d5a49c88821a693b6  v48-cosmetic-grip.patch
dcda486dc4131b04862980e77ae79bd9b61e62de06390605685c06921d3c6645  build-athlete.py
8cd7adac0f5cf63dfdbe23749aebe18248bcc57a9d4d0dd994b08ace027e5ea0  merge-rig.py
a55e1d493ce636e3d9fff29686ef0e01d60ab542819c965a9d03d319c805f673  tools/athlete-v48/upstream/extract-realistic.py
