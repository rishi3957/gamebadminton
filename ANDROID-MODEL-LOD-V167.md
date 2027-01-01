# V167 Android model detail

Android selects content-addressed compact copies of seven GLBs once per document.
No mid-match model switching or physics changes. All original assets, Locker
choices, materials and rig names remain; desktop uses originals. An Android user
can explicitly request original meshes with `?modelDetail=full` for comparison.
If the compact asset is missing or cannot parse, the original remains the fallback.

The offline builder uses meshoptimizer 1.3.0, attribute-aware reduction with
normal, UV and bone-influence error, locked finger/palm vertices and extremal
sole points. Every retained vertex's position, normal, UV, joint and weight
values are copied from the original. Node transforms, inverse bind matrices and
animation samples are byte-identical. Canonical court rig geometry is preserved
because it has authored geometry contracts; its embedded textures are resized.
Mobile texture maps are capped at 512 px, with PNG for alpha/normal-sensitive
maps and JPEG for opaque diffuse maps. Procedural rackets maintain the same
dimensions, string layout, grip pivot and contact, with lower tessellation.

| Model | Full triangles | Compact triangles | Original bytes | Compact bytes |
|---|---:|---:|---:|---:|
| Blender male | 37,072 | 13,702 | 7,182,000 | 1,226,156 |
| Blender female | 42,928 | 16,161 | 8,970,776 | 1,533,196 |
| Mixamo | 75,754 | 31,816 | 11,463,980 | 4,148,112 |
| Uploaded female | 51,022 | 21,428 | 6,856,684 | 2,214,672 |
| Procedural racket | 17,632 | 3,776 | procedural | procedural |

Same Android-emulated native WebGL centre-court singles fixture, V166 vs V167:
player + racket triangles 109,412 → 34,960 (-68%); full rendered scene
211,222 → 136,770 (-35%). Draw calls 202, 18 real active skinned meshes;
same 30 Hz presentation target, same fixed 60 Hz simulation. Default startup
three athlete GLBs 22.23 MB → 4.48 MB (-80%). Physical handset FPS is not measured.

Verification: original/compact asset byte and rig contracts, native Android
Blender male/female, uploaded female and Mixamo ready/run/split/lunge/dive/jump/
landing/smash/net contacts, native scene and intro/quality lock checks, and
existing full regression suite. Screenshots of compact athletes inspected.

Rebuild: use Node and Pillow, install `meshoptimizer@1.3.0` in a separate build
directory, then run
`MESHOPT_MODULE=/absolute/path/node_modules/meshoptimizer/index.js node tools/build-mobile-models.mjs`
and `npm run models:manifest`. No runtime decoder dependency.
