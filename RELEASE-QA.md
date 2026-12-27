# V17 beta QA — 28 December 2026 (IST)
## Verified
- GitHub Pages public after owner approval; main contains gameplay, career, training, and online lobby.
- Dedicated Supabase Free project in Singapore; anonymous auth, RLS-protected tables, private-only Realtime channels, schema migration succeeded.
- Core regression: independent touch inputs, release/cancel, reach-window contact, 4 training feeds, authorized remote serve, mirrored state and stale snapshot rejection.
- Career: daily reward, virtual cosmetics shop, progression, knockout completion/elimination, browser-local persistence.
- Mocked integration: 2-player and 4-player lobby and message routing.
- Real Cloud Supabase: two independent anonymous browser sessions created/joined a private room, both ready and started.
- Real Cloud Supabase, Node SDK: host and guest exchanged shot command and score snapshot. Actual independent game engines sent player controls and synchronized the score 0–1 / 1–0; 96 sampled synchronized flight frames; zero send errors.
- Four independent authenticated network clients: doubles room start and slots 1, 2, 3 routed independently; all guests received host score snapshot.
## Blocked / not released as production-ready
- Browser cloud WebGL unavailable; compatibility canvas was used. Full 3D rendering/performance on phones and exact BGL parity not proven. Player assets and code are original.
- Switching browser tabs interrupted WebSockets and in-browser state messages. Reconnect recovery and transient send handling improved in V17; prolonged multi-device real gameplay, four-player match, phone/background/recovery, and latency still require physical-client QA.
- Bob/River were asked in Slack to test; no verified teammate match result at this checkpoint.
- Ranked matchmaking, anti-cheat, production quotas/cost, server-side validated results, account cloud sync, full replay and asset parity are not implemented/verified. Career local CPU event; simulated AI-only bracket matches clearly labeled.
## Repeatable checks
```sh
node tests/core-regression.mjs
node career.test.cjs
node --test multiplayer.test.cjs
# Optional live tests: creates a few anonymous test accounts/rooms, then closes rooms.
# Do not run against production or loop (free-tier quota).
npm install --no-save @supabase/supabase-js@2.49.4
node tests/live-engine-smoke.mjs
node tests/live-doubles-transport.cjs
```

## V18 additions (under verification)
- Recorded last-rally tactical view (timeline, half/quarter speed) and stamina-limited sprint/split-step.
- Existing automated regression suite passed after integration. Actual phone/3D visual comparison, long multiplayer match, and replay browser UI need verification.
- V18 browser compatibility-renderer playtest: completed a real local 7-point singles match (1–7), hit 4 shots and longest rally 5 shots. Pause, tactical replay and timeline playback advanced; main menu Profile recorded the score and awarded +25 XP/+5 coins exactly once. This is actual UI play, not proof of WebGL or BGL parity.

## V19–20 verification and remaining work
- V19 Pages deployment built; dedicated live project migrations for cloud career and room liveness applied successfully, exact Pages auth redirect configured.
- Cloud career RLS SQL rollback test passed: synthetic registered claims for two existing anonymous QA identities tested owner isolation, stale revision conflict and direct writes denied; anonymous writes denied. Email signup/delivery and account-device sync remain unverified (no real email sent).
- Post-migration live two-engine match smoke produced 0–1 / 1–0 mirrored score, 95 synchronized sampled flight frames, zero errors. Actual four independent authenticated clients started doubles; three guests received the host score and host got all three input slots. These are automated clients, not a full 4-device match.
- V20 refined tapered model meshes, directional movement, instanced net and dynamic scoreboard; existing core tests pass. Actual WebGL visual QA remains blocked in Arrow's cloud. A physical WebGL-enabled reference/playtest is required before exact reference parity can be claimed.
- V20 published HTTP 200 and browser observed version V20. Forced portrait/landscape mobile previews both showed working court-overlay control layout, including sprint/split and short/flick serve; short serve launched actual doubles flight. This is desktop cloud layout simulation, not a physical touchscreen.
- V20 Cloud Locker UI opens from Profile and Continue as guest preserves local play. No real signup submitted.
- Expanded core regression proves reachable doubles receiver is YOU; human return succeeds (65 frames), AI partner hit count 0; stamina costs/cooldowns and host-flight pause/restart on local transport reconnect pass.
