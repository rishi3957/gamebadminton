# Grab3D CC0 racket
Source: https://grab3d.com/models/sports/badminton-racket/
Downloaded official https://grab3d.com/dl/badminton-racket/badminton-racket.glb (918540 bytes, SHA256 3ac1740bb5610bc347d31711f6bcb4f216cc02074b4439903758c91a06e3f2c0), along with the supplied LICENSE.txt and manifest.json.
Source license CC0-1.0. Procedurally authored by Grab3D; original records included beside the derivative.
The source is a combined single mesh. There are zero triangles crossing the 23.4 mm gap between the racket and shuttle; the derivative retains all 4,392 racket triangles and omits 3,488 shuttle triangles. Original UVs retained, baked source PBR maps resampled to 1024px (Lanczos, JPEG 92, full chroma) to reduce shared GPU footprint by 75%; connected frame split out for game cosmetic selection. No external runtime dependency.
The source +X long axis becomes game +Y; racket head/stringbed aligns to existing Y=.63, width .31, length .827, and model scale .86. Offline adapted positions and normals retain the mesh's UVs. Actual gameplay shuttle, contact, rig and physics unchanged. Source extraction reproducible via tools/extract-grab3d-racket.py.
Fallback: the existing procedural racket remains in the proxy and is cloned if the asset fails. The selected female model reuses the same source cached on the actor.
