# Optional cloud locker
Integration instructions, not deployed by this module.

1. Apply `career-cloud.sql` to the dedicated Arena Supabase project using the project's approved administrative access. The migration creates only a private per-user backup table and an optimistic-concurrency RPC; existing multiplayer functions and tables are unchanged.
2. Copy `career-cloud.js`, `career-cloud.css`, `career-cloud.sql`, and optionally this document / test file into root gamebadminton repo. Run `python /path/to/career-cloud.patch.py` in repo root. It patches the Profile page, adds the cloud scripts and exposes local replace/previous-backup methods. The patch is idempotent against the V17/V18 source and fails if integration anchors changed.
3. Use existing `ARENA_SUPABASE_CONFIG` URL and browser publishable/anon key; the account component imports the same pinned SDK version as multiplayer. Do not put service role/secret keys in frontend code.
4. In Supabase Authentication, enable email/password only if desired. For normal confirmation behavior configure the allowed site URL and approved redirect URL. Existing guest multiplayer auth remains separate (different storage key). No real signup or email was sent during module development.

## Data and UX
- Guest play doesn't load authentication or send requests until the optional Cloud Locker opens.
- Email/password sign-up may require email confirmation before sign-in. No password is logged or persisted by the game. Session tokens are managed by the Supabase SDK in a dedicated browser key.
- No automatic sync. Player explicitly reviews both local/cloud XP, coins, wins/titles and revision and confirms upload/restore. Sign-in/sign-out does not switch or merge local progress.
- Upload replaces only the selected last-reviewed cloud revision. Server conflicts return a refresh prompt. Local progress changing since confirmation aborts the operation. Restore refreshes the cloud row before replacing local data. A prior local copy is stored and can be explicitly recovered from the same dialog (one-device rollback, not a multiversion backup system).
- Exactly one cloud backup per registered user. Account ownership is enforced on reads by RLS and on writes by the RPC's auth.uid. Race guard expected owner ID cannot target another account. Anonymous online identities cannot read or write cloud saves. Authenticated roles have direct SELECT only; INSERT/UPDATE/DELETE are not granted.
- Account passwords, purchase/real money, ranking authority, anti-cheat and verified stats are not implemented or implied. Client records remain editable by their owner and must not be used for competitive leaderboards.

## Tests
`node career-cloud.test.cjs` uses no real network and passed (guest rejection, pending signup confirmation, explicit create, local snapshot conflict, cloud revision conflict, restore preserving previous device state, sign-out/account isolation, format checks).
`node --check career-cloud.js` passed. Patch applied twice to copied V18 source and resulting career.js passed syntax check. Actual Supabase migration execution, live account flow and RLS permission tests remain to be performed by the integration owner. Never submit real signup just to test this release. For a later controlled QA use two already-authorized fixture accounts in an approved test project and verify that:
- anonymous identities receive no row and cannot call save RPC;
- registered identity A creates backup, B can't read A's row or pass A as expected owner;
- B starts a separate backup without modifying A;
- A's two devices read revision N; first saves N+1; second attempting N fails with no overwrite;
- direct insert/update/delete are denied to authenticated users; local state remains intact if network failure occurs;
- logout/re-login doesn't silently transfer data, and previous device copy can be recovered after restore.
