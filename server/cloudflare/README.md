# Optional free-tier referee pilot — staged, not deployed

The public game remains on Rishi's existing GitHub Pages URL. Existing dedicated Supabase Auth, room tables and casual Realtime remain unchanged. This adapter uses a separate long-lived WebSocket Durable Object for trusted simulation only; PostgreSQL remains the authoritative persistence/verification store. No Cloudflare account, namespace, hosted endpoint or paid subscription has been created.

## Local evidence

- `npm install` and `npm run test:worker` run a real workerd/Miniflare SQLite Durable Object and two independent WebSockets, with fixture Supabase Auth/RPC backed by embedded PostgreSQL.
- `npm run test:storage` verifies service-only permits, storage/replay, HTTP and Node push, and a separately disabled ranked pilot transaction.
- `npm test` includes a browser client regression for pinned origin, fresh token reconnect and pre-auth input rejection.

## Pilot prerequisites (operator approval required)

1. Confirm a separate **Workers Free** account/project and available daily free quotas; do not alter existing production OnlyBadminton Cloudflare settings or enable Workers Paid. Review [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) and [limits](https://developers.cloudflare.com/durable-objects/platform/limits/).
2. On the dedicated Arena Supabase project only, review/apply staged `migration-referee-storage.sql` then `migration-referee-push.sql`. Keep ranking policy disabled. The ranked pilot migration is also staged; apply only if explicitly approved after verifying real hosted transport and registered identity.
3. Configure `wrangler.arena.experimental.toml` in the approved test account. Keep service-role key and independent random pilot signing secret in deployment secret storage, never repo, browser, query parameters or logs. Set the fixed Allowed-Origin to the exact approved Pages origin. No deployment command is run automatically.
4. Use one private opt-in room with complete roster, `refereeExperimental:true`, `refereeTransport:"push"`. Trusted operator calls `arena_referee_admit(code,"push",minutes)` once within the approved pilot window (1–30 minutes). User-controlled room flags alone cannot admit.
5. Issue a short-lived HMAC room routing ticket using `mintPilotTicket` in trusted operator tooling. It is **not** player authentication: the host slot must open first, then every participant presents their real Supabase JWT in the first secure WSS frame. Tickets are bound to code/time and do not contain a JWT. Do not log or publicly share tickets. Pin the approved `wss://…` origin in the released browser config (no runtime/user URL substitution) and use the staged HostedRefereeClient only for authorized room.
6. Perform real hosted 1v1 and 2v2, 21-point games across independent physical clients; measure latency/jitter, authentic reconnection, missed inputs, final replay, expiry/revocation, runtime eviction, free quota and cleanup. On any failure, leave ranking disabled. Existing pilot deliberately aborts instead of replaying a lost worker's older state, never overwrites a visible score.

## Capacity estimate, not a load claim

The provider currently lists **100,000 requests/day** and **13,000 GB-s/day** for SQLite-backed Free Durable Objects, memory allocation 128 MB; incoming messages count in aggregates of 20, outgoing messages are free. A 180-second singles match at ten incoming messages/sec/player is ~3600 inbound messages (~180 metered requests plus socket startup etc.), 22.5 GB-s active time. Idealized upper bounds are roughly 550 matches/day before additional traffic/quotas; real resources, latency and Supabase persistence constraints can be lower. Do not advertise this as tested capacity or use paid tiers. See [official pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).

Standard WebSockets keep a live match awake. The shared worker closes sockets after verified or aborted result. Runtime eviction has no auto-restart from old snapshots; an existing session/worker claim prevents duplicate authority. Durable identity, consent and safe rating promotion remain separate release gates.
