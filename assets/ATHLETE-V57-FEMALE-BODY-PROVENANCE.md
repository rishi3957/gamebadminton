# V57 natural athletic female body and performance kit silhouette

Exact V56 main base `ffcf841f08a00694c244b8902cb831e58b3cdd27` (tree `d2d0b41a222104041e47323d5dcd733744d766cd`). No newly sourced model or proprietary assets. Original adult female body/jersey/shorts retain prior CC0 MakeHuman/CharacterCreator geometry and materials (ATHLETE-V48-PROVENANCE.md and ATHLETE-V50-FEMALE-PROVENANCE.md). Existing MIT Rocketbox female face and tied hair, CC0 lower neck and inner collar lining remain byte-exact (ATHLETE-V54-FEMALE-PROVENANCE.md). Exact canonical V56 17-joint skeleton, inverse binds, 16 animation clips, all original hand pressures and physics remain unchanged.

The old female model retained nearly the same broad upper-shirt silhouette as the male. V57 uses an original smooth shared skin-and-garment coordinate refit around the unchanged canonical bones: softer narrower shoulder crest/upper arm, a natural athletic chest-to-waist transition, fuller but restrained hips/upper thighs and slightly tapered calves. The existing short-sleeve performance jersey and shorts remain, with identical original UVs, materials and coverage (no exposure or clothing-length changes). Neck opening/inner collar inner textile facing exact; original skin around the entire neck/face unchanged, no new donor skin.

Actual rest-pose plane sections measured directly on original garment triangle surfaces (width × depth cm):
- Shoulder crest y=1.43m: 38.08×19.45 → 32.98×18.96
- Upper shoulders y=1.38m: 47.05×22.73 → 44.01×21.25
- Sleeve span y=1.29m: 53.19×26.86 → 50.35×25.94
- Waist y=1.10m: 28.73×23.39 → 27.42×23.24
- Hips y=.92m: 36.54×24.09 → 40.64×24.60
- Lower hips y=.87m: 36.38×22.95 → 41.20×23.79
- Upper thighs y=.72m: 35.04×18.47 → 36.06×19.87

671/5,190 original skin vertices move ≤17.584mm, 805/902 primary jersey vertices move ≤26.268mm, 413/503 shorts vertices move ≤25.033mm. 4,266 skin vertices protected exactly including geometrically identified fingers and entire lower forearms, native grip/palm/hand and foot-influenced geometry, plus 89 original collar vertices; inner textile facing primitive exact. All source triangle indices, UV/weight/skin buffers, original other primitives and old GLB raw buffers preserved; same 23,493 visible triangles. No rest triangle flips/collapse. Original neck seam remains manifold at both exact 183/48-edge rings. Native hand morph generator output is byte-identical; static continuous grip clearance and 1,818 native contact-chain sweep passed.

Final female asset SHA256 `676fd4e4140f3abb3c9a79916a567c1c912d23f4bedb505057211aced7182742`. Male unchanged. Reproduce with `tools/athlete-v57/refit-female-body.py OLD NEW`; `tools/athlete-v57/audit-female-body.py OLD NEW` verifies exact contracted geometry, silhouette dimensions and rest triangle orientation. Existing native exact gates remain separate from geometric proof; `tests/browser-v57-female-body-compare.cjs` renders the same actual baseline ready and real smash event in three native full-body views, including normal actual-game camera. No BGL-level or physical mobile FPS claim.

## Actual native validation
Actual V56 baseline smash event was recorded from real game input, then replayed on the candidate in front/profile/back diagnostic full-body cameras (1280×720 High, native scale 1). Actual ready profile/back and normal playable practice camera also captured, with Locker selection through the real user interface. Narrower shoulder/waist and fuller athletic hips are visible in matched motion. Original raised-arm angular sleeve wrinkle remains; the exact profile comparison shows the same inherited fold, not a new major clothing hole. Initial ready-front diagnostic showed a stale transform; fixed test-only warmup and recaptured that baseline front frame; use the three-angle smash pair as the primary exact visual proof.

Unchanged full six-shot anatomy/hand-phase gate: 21 actual poses, 3,702,405 weighted triangle clearance samples, zero penetrations, min 1.606mm; actual short serve / smash / backhand / net / lunge / dive contact error .910 / .014 / 1.073 / .225 / .744 / .107mm. Actual sole motion jump 33 samples min +1.659mm, lunge 31 min +1.026mm, dive 59 min -1.338mm (inside unchanged 5mm tolerance). Female cosmetics native and Lite passed all slots with exact reset and pose restoration.
