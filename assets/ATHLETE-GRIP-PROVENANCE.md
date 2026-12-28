# Arena athlete v2 — original closed grip variant

This is an isolated derivative of the independently authored CC0 Arena athlete, itself documented in ATHLETE-V2-PROVENANCE.md (all upstream body, skin, garments and rig sources). No proprietary badminton game assets, recordings or code are used.

The new grip is independently generated geometry: four handle-concentric curved digits plus opposing thumb, rounded sculpted palm and connected soft wrist transition. It replaces only the distal right-hand geometry of the baseline. Original forearm, other body garments, skin and all canonical joint origins remain intact; the existing CC0 skin material is used with a neutral bronze/normal UV patch. Source build-athlete.py generates the grip and joins it into the original skin mesh; merge-rig.py packages the exact 17-joint skeleton and byte-for-byte original 16 animation tracks.

The corresponding five-line change in `assets/pro-athlete.js` adds only a right-hand bone rotation at its unchanged pivot to match the existing actual racket quaternion. It does not modify the racket dimensions, world origin, contact tip, solver, pose targets, movement, collision, shots or gameplay. The authored grip wraps the existing handle cylinder (unscaled .024m butt → .018m top; racket scale .86; handle begins .04m ahead of wrist along shaft).

Use the existing baseline materials patch and provenance if the independent athlete is not already integrated. Do NOT include the scratch QA debug API in production: only the GLB plus the right-hand rotation in `assets/pro-athlete.js` are needed for grip.

Run from `tools/athlete-v2/` and build from pinned upstream source files, with original Mint rig input as documented in ATHLETE-V2-PROVENANCE.md:
```
blender -b --python build-athlete.py
python merge-rig.py
```

The exporter placed the sculpted grip's marker UV in TEXCOORD_1 while ArenaSkin samples TEXCOORD_0. The final repack corrects only the 3,341 grip vertices to the verified uniform bronze/neutral normal UV patch in TEXCOORD_0. All position, joint and animation data remain unchanged.
7f7dea3177549316be06f4191203bc7c0812ee5e537ee06f5fc690211f284ca3  arena-athlete-v2.glb
