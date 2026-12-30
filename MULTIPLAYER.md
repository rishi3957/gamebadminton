# OnlyBadminton Arena multiplayer integration

This module uses actual Supabase Auth, PostgreSQL RPC and Realtime Broadcast. It does not replace unavailable opponents with bots or claim an offline match is online.

## Deploy
1. Create a **dedicated free-tier Supabase project** (not the existing OnlyBadminton production database). Enable anonymous sign-in in Authentication > Sign In / Providers. A CAPTCHA requirement may necessitate extending guest sign-in with a CAPTCHA token.
2. In its SQL editor, apply `schema.sql` once. Use a fresh project, not another project's existing Realtime authorization policies (broader policies can override channel isolation). Set Realtime to private-only if available.
3. Copy `arena-network-config.example.js` to `arena-network-config.js`; fill in project HTTPS URL and **publishable or anon** API key. Never use the service-role, secret, password, or personal access token. Include this script before transport.
4. Add to the existing game:
   ```html
   <link rel="stylesheet" href="multiplayer.css">
   <!-- end of body, after game core / before opening multiplayer -->
   <script src="arena-network-config.js"></script>
   <script src="multiplayer.js"></script>
   <script src="multiplayer-ui.js"></script>
   <button data-arena-online>Play online</button>
   ```
   Or call `window.ArenaMultiplayer.open({mode:'singles',target:15,games:1})` with the supported game's options. Call `ArenaMultiplayer.leave()` on game exit. Keep a button available during matches to open the room panel/disconnect.
5. Game must expose `window.Arena.connectNetwork({role,localSlot,remoteSlots,sendInput,sendSnapshot})`, `startMatch(options)`, `receiveInput(slot,payload)`, `applySnapshot(snapshot)`, `disconnectNetwork()`. Host simulates physics, score and game rules; guest receives authoritative snapshots and sends local controls. Slots 0,2 are near side, 1,3 far side. Guest input routing is derived from its authenticated topic, not payload slot claims. Host must validate schemas, rates, movement limits, sequence numbers and match state; never trust payload contents.
6. Test on two browsers with different anonymous sessions (private windows/profiles or separate devices). Create a private singles room and share the **Copy invite link** or **Copy code** control. The link opens the online dialog with the room code prefilled, without silently signing in or joining. Each player chooses a name and taps Join (or Create for the host), both tap Ready, then the host starts. The lobby shows connected and ready counts. The native athlete must finish loading before Ready/Start; Lite mode is supported. Verify inputs and scores on both. For doubles repeat with four separate sessions. Public match searches for compatible lobby or creates one; players must still ready/start.

## Test status
`node --test multiplayer.test.cjs` covers isolated transport routing for singles/doubles through mocked channels, readiness, reconnection, queue bounds, receipt normalization, invite-link validation, and native-engine startup gating.

For a real two-browser test against the current live Supabase project, run:
```sh
ARENA_LIVE_TEST=1 ARENA_CHROMIUM=/path/to/chromium node tests/live-online-rooms-browser.cjs
```
The opt-in script serves this checkout locally, opens two isolated browser contexts (Lite mode), uses the existing publishable configuration, creates one temporary private room, joins through the real invite link, authenticates both independent guests, and tests lobby/real match actions and mirrored scores. It always attempts to leave the temporary room. To test a published deployment instead, set `ARENA_URL` to that game's HTTPS URL. This is a casual interoperability smoke test, not a latency benchmark or production load test. The local test schedules the real game tick in controlled batches (six 60 Hz simulation substeps at a time) and skips only the Lite framebuffer draw to avoid background/headless rendering throttling. The host's production snapshot queue, guest's input queue, authenticated Supabase channels and actual game rules remain unchanged. No simulated score, shuttle/contact or actor state is injected.

**Live result (2026-12-30): PASS.** Two distinct anonymous sessions created and joined a real private room via the copied invite link, both subscribed to private channels and readied. The guest received the host-generated match ID and live flight snapshot, guest keyboard movement updated the host's actual actor by 2.35 m, the host served, the guest's return was accepted by host physics, and the same scored point displayed as 0–1 for the host and 1–0 for the guest. No page errors; the temporary room was left. An additional unmodified browser-clock probe received and applied real host snapshots but the shared headless renderer became heavily throttled, hence the controlled clock in the repeatable smoke test. Physical-device latency, long-session quotas and four-player live performance still need validation.

## Notes and limitations
- Private (code-based) rooms are not strong invitations; a six-digit code can be guessed. Do not expose private information; rate-limit join traffic and restrict abuse through authenticated Edge Functions/CAPTCHA before public launch.
- Host is trusted and can cheat. A ranked competitive game needs an authoritative server that independently validates inputs, physics, score and disconnects. This is suitable for casual guest matches, not trusted competitive ladders.
- Guest snapshots are sent via realtime; core should send around 10–20 Hz, inputs on changes + periodic heartbeat, use buffering/interpolation and acknowledgements with timeout. Free-tier message and connection limits, latency and mobile performance must be measured. Snapshot delivery is not durable; no replay.
- Lobby status is polled every 1.2s and an authenticated heartbeat tracks connection state. A host or any player leaving a live game closes it. The client retries interrupted Realtime subscriptions; it never silently invents an opponent or score. Rooms expire after prolonged disconnection when the liveness migration is installed. Keep authenticated abuse controls and do not treat the lobby as a ranked service.
- Anonymous guest sessions persist in session storage, scoped to each browser tab (reload retains a session; creating a new independent tab starts a new guest). Test separate devices for genuine latency.
- The CDN is pinned to an SDK version; self-host bundled dependencies for predictable offline caching, review updates and CSP. Off-line vs AI does not need the network module.

## V24 casual match receipts
Apply `migration-match-receipts.sql` additively after the room-liveness migration. Enable `resultReceipts:true` in deployment configuration only after the database migration exists. Each client submits its own result once; far-side clients reverse per-game scores into canonical near/far order. Server checks membership, active room, legal first winning point, best-of format and immutable individual claims; all 2/4 matching claims produce one receipt. Conflicting claims and closed incomplete rooms do not get a confirmed result. A receipt is consensus, not anti-cheat validation. Ratings remain disabled. No direct write/read privileges for claim/receipt tables.
