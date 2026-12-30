# V102 Exact Motion and Reference Match

Two independent, opt-in comparisons are provided without modifying the saved
Arena career, multiplayer protocol, or the old models:

* **Locker → PlayerNew · Exact Motion**: the original reference character
  joint extraction, motion controller and secondary joint flow drive the
  character in Arena. Arena continues to own its normal scoring and
  trajectory. Its existing exact-contact solver makes a small correction at
  actual impact, and Arena-only special actions use their existing fallback.
* **Home → Exact Match · Original Rules** (or `/reference-match.html?v=102`):
  a separate local singles/doubles match. The original reference simulation
  class (Ot), its scoring, serve timer, stamina, AI movement, collisions,
  shuttle drag/flight/strike, and original character renderer C are used
  directly. The exact rules bundle is SHA-256 checked against the
  user-provided source in the test suite. The original visual arena is used
  with local stadium assets and OnlyBadminton signage. The supplied static
  PlayerNew scan is used for all comparison actors, recolored by the original
  renderer.

Reference rules: 15 points, win by two, cap 21, 12-second service clock,
one game or best-of-three (original defaults). Controls map desktop inputs
and touch swipe/three buttons into the original input contract. Auto
footwork is an optional movement-input aid only; it does not teleport a
character or decide a hit. Last-point/full-match/winning-point replays use
actual original-engine snapshots. Replay pause/seek is separate from the
running simulation; archive decimation preserves bounded memory.

The reference mode is local AI, not a connection to another game's account,
server, payments or ranking ecosystem. Online multiplayer remains in Arena.
No analytics or reference music are loaded. All GLBs are sourced from the
existing content-addressed Arena model cache. See [vendor provenance](assets/reference-engine/PROVENANCE.md).
