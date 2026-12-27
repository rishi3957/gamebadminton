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
