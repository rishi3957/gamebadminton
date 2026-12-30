# Stadium reference assets

These binary glTF assets were supplied by the user by direct downloadable
URLs, inspected as GLB 2.0 files, and integrated as presentation geometry only.
No BadmintonGO JavaScript, rules, shader code, textures outside the supplied
GLB containers, or site UI were copied.

## Polyfork props — CC BY 4.0

The following files retain their original embedded `asset.copyright`,
`asset.extras.source`, and `asset.extras.licenseUrl` credit/license fields.
All licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)
(the embedded alternative Polyfork license was not relied on).

| Local model | Creator/source | User-supplied binary |
|---|---|---|
| water_crate.glb | Polyfork, [Water Bottle Crate](https://polyfork.dev/asset/water-bottle-crate-78c8db) | [download](https://badmintongo.live/models/stadium/water_crate.glb?v=2) |
| camp_cooler.glb | Polyfork, [Camp Cooler](https://polyfork.dev/asset/camp-cooler-8ba941) | [download](https://badmintongo.live/models/stadium/camp_cooler.glb?v=2) |
| kit_bag.glb | Polyfork, [Kit Bag](https://polyfork.dev/asset/kit-bag-7d617f) | [download](https://badmintongo.live/models/stadium/kit_bag.glb?v=2) |
| meeting_chair.glb | Polyfork, [Meeting Chair](https://polyfork.dev/asset/meeting-chair-731ce0) | [download](https://badmintongo.live/models/stadium/meeting_chair.glb?v=2) |
| hoarding.glb | Polyfork, [Advertising Hoarding Run](https://polyfork.dev/asset/advertising-hoarding-run-efe4bc) | [download](https://badmintongo.live/models/stadium/hoarding.glb?v=2) |
| laptop.glb | Polyfork, [Laptop](https://polyfork.dev/asset/laptop-e775ba) | [download](https://badmintongo.live/models/stadium/laptop.glb?v=2) |

Original files are stored unchanged in `assets/stadium-reference/`. Runtime
changes are scale, placement, material roughness and diffuse-light tuning;
the chair/kit bag use the existing Arena animation transforms. Original
OnlyBadminton branding remains on the functional venue fascia. Hoarding
is only the physical backing.

## Officials — Rocketbox (MIT)

- [official_service.glb](https://badmintongo.live/models/stadium/official_service.glb?v=3)
- [official_judge_f.glb](https://badmintongo.live/models/stadium/official_judge_f.glb?v=3)

The embedded generator is `BadmintonGO Rocketbox Official Optimizer (MIT)`.
The optimized GLBs retain the original Microsoft Rocketbox rig and textures
(MIT; see [Rocketbox license and Microsoft copyright](ROCKETBOX-LICENSE.md)).
The two newly seated referee models are original visual-only poses authored
in `assets/stadium-reference.mjs` using the supplied joint hierarchy. They do
not replace the existing high-chair umpire and do not affect any scoring,
service, player, shuttle or line-call authority.

All original model bytes are included in the content-addressed public model
manifest, and the existing fallback dressing remains if a load fails.
