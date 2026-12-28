# Competitive referee roadmap (not a ranked release)

Current multiplayer is browser-hosted. Casual match receipts require matching legal scores from every authenticated participant. Online cups use those receipts to advance a real eight-player bracket. These are useful casual features, **not independent proof of correct physics or an anti-cheat ranking**.

## Implemented groundwork
- Engine browser loop uses fixed 60 Hz simulation steps; remote input expiry follows simulation time, not renderer wall time. An explicit unsigned seed enables reproducible gameplay random choices for replay fixtures.
- `tests/deterministic-replay.mjs` plays two independent engine instances through a complete seeded match with identical inputs and compares quantized world state every tick. Different seed diverges.
- `server/match-ledger.mjs` canonicalizes input events using trusted accepted tick and authenticated slot, rejects invalid bounds/sequences/rates, serializes in deterministic order and hashes via SHA-256. It is not connected to an authority yet. Accepting browser-supplied ticks or slots would defeat the security model.

## Required for real competitive ranking
1. Extract a renderer-independent simulation from the current engine. It must share the same movement, contact, shuttle path, fault, rotation and score rules as the playable browser game. Golden replay fixtures compare state at each tick; no second, easier physics implementation for verification.
2. Provide a trusted match runner. It owns the seed, clock, slots and canonical input ingestion. Its accepted inputs must be bound to authenticated participants and bounded server receive windows. It publishes the authoritative state, not a browser host.
3. Reconnect resumes authoritative state; inactive players have explicit bounded handling. Client prediction may smooth the view but cannot set score, random choices, or authoritative positions.
4. Store accepted event ledger and authoritative result atomically. Replaying the ledger produces the same exact result/digest; reject impossible contacts, movement, altered/dropped/reordered inputs, mismatched rules and incomplete matches. Rate and quota tests with realistic small rooms, not abusive testing on the free project.
5. Only a trusted verified match can update a transactional rating, and only registered durable player identities can enter ranked. Two browsers agreeing is insufficient; collusion and tampered browser host remain possible. No rating credits on casual receipts.
6. Support tournament competition through the same referee when server validation exists. Current private cups remain explicitly casual and unranked.

No paid service is needed for the current casual flow. A deployable long-running authority or server-side replay architecture must be measured against available free-tier limits; do not claim it's enabled merely because deterministic local fixtures pass.

`server/shuttle-physics.js` is the first shared numeric extraction: the actual browser calls these exact flight, sampling, net and landing functions. It has no browser/renderer dependencies and preserves deterministic fixtures. Movement, shot selection/contact, point clock and match rules are still in the core and must also be extracted before an independent server referee exists.

## V26 proof and next deployment gates
`match-rules.js` shares the playable game's numeric shot/movement/contact/rule functions. `authoritative-match.mjs` is a renderer-free manual-only prototype with trusted ticks/input slots and independent replay. `local-referee-gateway.mjs` is loopback only; it uses opaque dev tokens, server-owned clock and state, bounded input validation, pause/reconnect timeout and independent replay. `referee-browser-client.js` connects the actual rendering client as a guest (including slot zero). Full network engine tests passed; the initial real WebGL browser match synchronized its loss but got no returns, so manual responsiveness is still a gate.

The compact checkpoint can resume after stateless requests; prior canonical input events must be loaded from trusted append-only storage for final digest. `migration-referee-storage.sql` is staged and PGlite-tested, not applied to Supabase. It limits state and input writes to service_role, uses CAS versions, rejects stale writes and stores verified non-ranked outputs only. Next: implement a Supabase Edge Function verifying bearer JWT and room membership, assigning server ticks, performing CAS retries and independent replay using these exact modules. Measure real latency and quota on dedicated development rooms; don't connect a ranked UI or rating transaction until independently tested. No public tokens or credentials in source.
