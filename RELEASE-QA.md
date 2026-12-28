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

## V21 multiplayer full-match, browser WebGL, and performance QA
- Equalized online guest footwork, charge/timing error, individual stamina/cooldowns, contact pose, and receiver/point HUD. Host snapshot carries per-slot hit/smash counts and match metadata, mirrored for each guest. Tested stale input rejection.
- Independent engine regression ran complete 7-point singles **3–7**, return shots 19/20, longest rally 5, result event once for each client. Doubles **3–7**, all four players served; return shots 7/4/12/16, longest rally 5, one result per client.
- Real dedicated Supabase, independent QA clients: complete actual engine singles match **3–7**, 19/20 returns, 5-shot rally, 75.8s; doubles **3–7**, 7/4/12/16 returns, 5-shot rally, 77.2s. Every peer's final score and personal shot totals matched, and each received one match-end event. Test rooms closed on completion. These were real network connections and complete game logic, driven by automated clients, not four physical humans/devices.
- Found an alternative local headless Chromium with software WebGL. Actual 3D view rendered; a complete match played using original UI and keyboard controls before static batching: **7–5**, sixteen returns, five-shot longest rally, result displayed. Using software rendering, FPS varied (9 FPS at final); physical GPU/device performance not proven.
- Static arena and racket strings batched by material and physics stepped at <=1/60 s within a frame; core/transport/full-engine tests pass, post-batch 3D view renders successfully. Repeat full UI match on next published build.
- Original BGL home loaded through the alternative browser, using system trust store and media blocking. Interactive reference comparison remains in progress; no exact visual/feel parity claim. BGL's 3D model/sport UI, official 21-point rules, ranked and online competition remain distinct verification gates.

Repeat:
```sh
node tests/full-match-regression.mjs
# optional one full match per mode: test backend only, no loop/load testing
npm install --no-save --no-package-lock @supabase/supabase-js@2.49.4
node tests/live-full-match.mjs singles
node tests/live-full-match.mjs doubles
# optional installed Playwright and Chromium
node tests/browser-3d-smoke.cjs
```

## V22 reference-led controls and camera
- Alternate Chromium loaded BGL guest Quick Play and entered the actual 3D singles arena. Observable reference features: player-close rear camera, dark spectator stands, LMB short/RMB long serve, diagonal green target, 21-point setup. Tested Space and directional keys; match-wide reference movement/shot timing parity remains unproven.
- Original V22 adds closer default rear and action perspectives (high/broadcast/free remain selectable), translucent legal diagonal service zone, click short/long serve and mouse forehand/backhand separate from drag-to-look. Mobile controls unchanged.
- Local software WebGL verified the closer court, short serve via real mouse click launched flight. Core and full engine regressions pass. HUD repositioned to avoid player obstruction and crowd lighting toned down; final full physical-device and reference comparison still outstanding.

- Actual BGL guest live rally verified: LMB short serve, rightward key movement, second mouse shot; reference HUD reported LIVE, rally 2, shuttle 125 km/h, stamina 99%. Reference active controls LMB backhand, RMB forehand, LMB+RMB smash, Q drop, E net, C lunge, Z dive. Arena mapped the mouse controls accordingly. Reference full 21-point match and graphical/animation parity not yet verified.

## V23 athlete rig, immersive desktop, 21-point rules, and mobile emulation
- Original athletes now use continuous two-bone skin meshes for the upper/lower arm and leg, blended joint weights, sculpted elliptical head/torso geometry, individual face details, fabric patterns, sleeves, shorts, socks and shoes. Existing racket contact and game-engine tests still pass; directional footwork uses body/hip lean, lateral shuffle, jump/lunge and split-step motion data in snapshots. Reference still uses more realistic models/motion; exact visual parity not claimed.
- Original night stadium now includes steel/lights, event-panel graphics and an off-court umpire chair. Closer rear/action camera, compact desktop HUD with movement speed/timer; clickable controls available from KEYS/B. Manual footwork and assisted mode selectable; quick match defaults to standard 21 points and manual play, training defaults assisted.
- Synthetic score tests: 20–20 continues; 22–20 wins first game, 30–29 cap wins second, 21–0 decides third, one interval per game and recorded game scores. Interval uses a shortened arcade pause; ends are tracked but camera remains player-relative, not an official tournament simulation.
- Full 21-point independent-engine matches: singles 10–21, returns 61/62, five-shot rally; doubles 10–21, returns 20/10/41/52, all slots served, five-shot rally. Exactly one result per client and mirrored final score. No additional live backend load.
- Actual browser software-WebGL mobile emulation: 390×844 portrait and 844×390 landscape, actual start doubles via UI, two touch pointers, short serve flight, joystick release reset, no page errors. Core regression separately verifies release of shot thumb while joystick remains held. Physical iOS/Android touch/GPU and mobile background/reconnect not verified.
- Prior browser 3D complete 7–5 result and V22 published deployment verified. V23 full 21-point browser gameplay in progress; verify latest final revision and mouse chord.
- Full actual software-WebGL desktop 21-point game via keyboard and visible UI (assisted footwork): **21–19 victory**, 60 returns, longest rally 5, result screen visible; 319.5 seconds wall time, software 13 FPS at final. This was a pre-final V23 snapshot before final stadium dress and manual default. Actual desktop LMB short serve launched, simultaneous L+R mouse chord selected smash (dry swing), and KEYS opened clickable controls on final source.
- Guest actor/shuttle visual interpolation now eases between snapshots while exact authoritative coordinates and score remain unchanged; server contact/phase transitions snap to avoid delayed hit animations. Core smoothing fixture passed.
- Repeat tests: `ARENA_TARGET=21 node tests/full-match-regression.mjs`, optional `ARENA_TARGET=21 node tests/browser-3d-smoke.cjs`, `node tests/browser-mobile-3d.cjs`, `node tests/browser-desktop-chord.cjs` (Playwright with a WebGL-capable Chromium required).
- Final V23 actual desktop software-WebGL manual footwork match using keyboard W/A/S/D to reach contact zones and real shot inputs, no auto-footwork: **8–6 victory** (7-point deuce), 22 returns, six-shot longest rally, visible result, 105.9 seconds wall time. This is a completed playable manual-control match, not proof of reference animation parity or consumer GPU performance.

## V24 customized athlete face, rendered hub, and casual result agreement
- Added original customized derivative head/neck geometry based on MakeHuman's CC0 neutral anatomical base (pinned source and license in `assets/PROVENANCE.md`; only derived head geometry shipped). Original Arena kit, skinned limbs, racket, animations, analytic haircut and materials. Close front/side/rear developer renders checked; neck clipping/hairline/eye geometry corrected. No BGL assets used.
- Quick Play desktop navigation and separate Online tab, real rendered player and kit previews in Quick Play and Locker; original stadium scene restored before gameplay. Actual software-WebGL browser verified both avatar previews, Online tab and Start Match. Final portrait/landscape real browser emulation again passed two-touch doubles serve and release.
- Additive `migration-match-receipts.sql`: server verifies legal game score sequences, active immutable roster and matching receipts from every authenticated participant. Agreed, disputed, pending and closed-unconfirmed statuses; no ratings issued. Direct table access denied by RLS/revokes; no one can edit a submitted claim or submit for a different room member.
- Actual embedded PostgreSQL test (PGlite) passed singles and doubles agreement, game score validation, nonmember rejection, idempotency, conflict/closure and direct-access denial. Dedicated free Supabase migration successfully applied in SQL Editor. Real two-engine full match over live Supabase ended **3–7**, hits 19/20, longest rally 5, 77.8s; both independently submitted canonical score [[3,7]], both retrieved agreed receipt, count=2, ranked=false. Test room closed. No broad load tests.
- UI shows consensus progress/result, feature enabled only after live test. This is participant score agreement, **not independent anti-cheat or ranked verification**; no leaderboard or paid/prize result settlement. Real server-authoritative replay and tournament orchestration are next.
- Repeat: `node --test multiplayer.test.cjs`, install `@electric-sql/pglite` locally then `node tests/match-receipt-sql.mjs`; optional one live match `ARENA_RECEIPT=1 node tests/live-full-match.mjs singles` or doubles against dedicated QA only.
- V24 updated-avatar software-WebGL desktop manual-footwork match completed via actual W/A/S/D plus shot controls: **7–4 victory**, nine returns, three-shot longest rally, result screen shown; 70.3 seconds wall time, 15 FPS final on software rendering. Still no physical-device GPU or exact BGL model/animation parity.

## V25 real online cups and deterministic referee groundwork
- Dedicated Supabase migration-online-cups.sql applied successfully. Eight-member private singles cup, organizer-only start, actual seeded quarterfinal/semifinal/final bracket, isolated assigned two-player rooms, agreed casual receipts advance exactly one winner and release completed room. Unconfirmed/disputed results never advance. No bots, fabricated draws/results, rating, prizes or entry fees. Host order correctly converted into bracket orientation.
- Embedded PostgreSQL full cup fixture: eight distinct synthetic participant identities, all seven bracket positions, exact room roster and participant-only room code, legal score receipt agreement, complete champion, organizer cancel/lobby leave and direct table access denied. This is a SQL fixture, not seven human games.
- Actual software-WebGL browser UI creates a real private cup on dedicated backend; displayed 1/8 and correct 7-point setting, test cup cancelled. Online Cup is in Circuit, join via six-digit code; lobby refresh only while visible. Copy code and disabled-start feedback added.
- Fixed 60 Hz engine accumulator, seeded gameplay random choices for explicit replay fixtures, simulation-clock movement input expiry. Full deterministic replay: 3158 matching world-state comparisons, complete game 1–7 with 15 returns; a different seed diverges. Canonical trusted-input ledger tests pass for server-assigned slot/tick, sequence, action limits, bounds, SHA-256 digest. Independent authoritative server runner and ranked connection do not exist yet; see server/COMPETITIVE.md.
- Real browser mobile dialog fixture 390×844 (synthetic roster, explicitly mocked RPC): eight entries, seven bracket cards, no horizontal overflow, assigned room handoff verified. Live backend separately tested. Fixed clock comparison: 30 Hz and 120 Hz renderer cadences produced identical seeded state after 60 simulation ticks.
- V25 actual software-WebGL manual 7-point browser game (fixed-step first build): completed deuce **10–11**, thirty returns, longest rally six, visible result; 155.6 seconds wall time, 10 FPS on software at final. Real game result, not claimed win or physical-device test.
- Extracted the identical numeric shuttle trajectory, net crossing, touch-duration solver and legal landing into `server/shuttle-physics.js`; both browser and future referee share this implementation. Full engine and seeded replay regressions unchanged.
- **Live 8-client casual cup completed** on dedicated Supabase: eight independent authenticated QA game-engine sessions, all four quarterfinals, two semifinals and final (seven sequential actual engine matches through real Realtime). Each match ended 11–10 (7-point quick format cap), each side recorded 26 returns, two mutually agreed receipts, and correct bracket advancement. Match wall times 56–58 seconds (accelerated simulation test, not physical-human play); backend declared finished champion Cup QA 0. All result receipts remained ranked=false and game rooms closed. This verifies real 8-client cup orchestration, not physical players, competitive fairness, or BGL fidelity.
- After extracting shared flight solver, actual local WebGL short serve launched successfully and deterministic/core regressions still passed.

## V26 independent referee prototype and reference play
- Shared numeric browser/referee functions now include movement bounds, interception plan, contact window, timing quality, shot placement/charge/stamina and game-winning rule alongside flight solver. Browser enforces correct diagonal service court parity/standing (practice exempt); guest human camera tilt no longer alters a remote player's drop shot. Core/full engine and deterministic replay regressions pass; actual local WebGL short serve still launched.
- Renderer-free `server/authoritative-match.mjs` runs fixed ticks, both sides' manual movement, bounded shot inputs and authoritative scoring independent of any browser host. Local complete singles/doubles 3–7, 19/20 and 5/6/14/14 returns, independent replay digest matched; rejects invalid/forged control, wrong server, wrong service court and assisted movement. These are prototype fixtures, not deployed ranked.
- Actual loopback trusted WebSocket service with server-issued opaque slot tokens, denied invalid authentication, server-owned tick/state, fully replay-verified 2-client singles and 4-client doubles both 3–7, 1503/2953 accepted canonical input events, no rejected valid inputs. Accelerated local test, not a hosted authority. Experimental browser adapter connected actual software-WebGL UI through that service: complete server-verified 0–7, browser result synchronized, **zero browser returns** in this trial. This is network/UI integration, not proof of responsive competitive gameplay.
- Compact trusted checkpoint restored at mid-match with separately stored event prefix, complete digest matched. Staged `migration-referee-storage.sql` executed in embedded PostgreSQL only: service-role isolation/member lookup, 37 compare-and-swap checkpoint transitions, 1495 append-only events, independent full replay and verified non-ranked result. Fixed canonical JSON hashing to sort object keys so PostgreSQL JSONB does not change digest. Not applied to live Supabase; no browser access to referee state, no ratings.
- Longer actual BGL guest match observation underway in software-WebGL: score progressed 1–12 versus AI, rallies up to 2, visible stamina/shuttle speed/HUD and manual serve/movement. Reference is very slow in software rendering (1–12 after >8 minutes wall time) and still qualitatively different in close low camera, anatomy and stroke motion. Full 21-point reference finish and physical device experience not yet established. No readiness call.

## V27 manual referee contact fix, stadium detail, staged HTTP authority
- Corrected optional shot technique serialization (normal keyboard shots sent null, rejected by trusted ledger); manual contact now succeeds using actual WebGL browser vs independent local referee peer. Measured movement 5.60 m/s, within 0.132m of contact ring, one confirmed real return; trusted snapshot now includes contact-window countdown. Second longer actual browser play reached 6–7, with 23 confirmed returns on both sides, before 150-second wall limit; no terminal result in this trial. No public ranked mode.
- Original stadium crowd now has seated body/arm/leg silhouettes, more individual colors and posture variation, roof and bracing, refined jersey folds and compact non-opaque player labels. Actual software-WebGL screenshot visually inspected and mouse short serve launched. Core and deterministic replay regressions pass; no copied reference material or claim of exact parity.
- Added staged stateless HTTP referee handler, exact shared module bundling and Supabase Edge runtime entry point. Real embedded Postgres fixture verifies server-resolved member identity, experimental-only room restriction, rejection of forged/invalid input, trusted database clock, simulated CAS conflict retry, complete 7–0 game and independently replay-verified digest persisted/retrieved. Fixture auth/clock are injected, not actual live Edge authentication/latency. Storage replay fixture still passes 37 CAS transitions, 1495 events, 3–7. Neither storage nor edge function deployed. Public casual unchanged; no ratings.
- Full BGL guest reference attempt ended on time limit, actual score 1–14 after 724 seconds wall, longest rally 2. Full game not complete, no parity claim. Smaller legitimate viewport reference play trial underway with prior screenshot/HUD-only controls, no media extraction. Physical device and visual/animation parity still outstanding.
