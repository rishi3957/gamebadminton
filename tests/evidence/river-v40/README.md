# River V40 career/UI regression — 2026-12-28

Baseline: e7eb794 (V40), separate River branch; no core physics/rig/network changes.

## Reproduced and fixed
- Core's generic PLAY AGAIN skipped the career session wrapper after matchEnd, so
  a genuine rematch did not earn XP/history. Now the Quick Play rematch starts
  through Career; the cup result CTA returns to its bracket instead of repeating
  an already credited round. Results are matched by match ID, and recent-history
  duplicates are idempotent.
- Restart uses original settings and resets session ID and drill counters (including
  guided lesson settings), without reusing previous-session returns.
- Practice now has manual/assisted selection and per-drill recent records.
  A resolved zero-return attempt is recorded without idle/fault farming XP.
- Cup withdrawal is explicit/cancelable; the existing draw survives cancel/reload
  and a confirmed withdrawal is archived exactly once.
- Device-local validated preferences survive reload. Mobile portrait and short
  landscape have sticky navigation above scrollable content.

## Actual local browser evidence
Chromium 143 software renderer, emulated touch 390 x 844 portrait and 844 x 390
landscape, serving the actual game locally. No mocked engine, no account, no room,
no paid or production actions. Compatibility/Lite selected for court runs.
- Tokyo World Class cup creates real 21-point best-of-three hard CPU court;
  quitting before completion does not advance the draw or grant rewards.
  Cancel withdrawal, reload, confirm and reload retain the exact archived bracket.
- Net Craft manually controlled: real feed 1, return 0, fault 1. Restart
  produced a new match ID with counters reset. Menu saved one zero-XP record.
- Two completed **actual** 7-point singles (deliberately missed returns for
  accounting verification): final run 0–7, 0–7; separate match IDs,
  two history rows, +25 XP/+5 coins per result. Earlier run 0–7 then 1–7.
  Interrupted match granted nothing.
- Locker: insufficient balance prevented purchase; daily grant +30 coins.
  Separate synthetic local 250-coin QA wallet: Glacier kit price 100, 150
  remaining, re-equip without charge; selected state persisted after reload.
- Desktop 1280x720 separate actual software WebGL run: Arena reported
  webgl=true, modelStatus=ready, no fallback, rendered athlete locker preview.
  Not a claim about physical-device performance or full 3D playability.

Screenshots:
- [Withdrawal confirmation](02-withdraw-confirm.png)
- [Training records](05-training-record.png)
- [Landscape equipped gear](08-landscape-equipped.png)
- [Profile rematch accounting](09-profile-history.png)
- [Loaded full-3D locker](10-full3d-locker.png)

`npm test` passed, including preference validation, deduplicating repeated IDs,
actual engine full-match regression, cup win/lose/archive, and cloud format tests.
The optional browser regression `tests/career-browser.cjs` passed.
Run with Playwright and installed Chromium: `CHROMIUM_PATH=/path/to/chromium node tests/career-browser.cjs`.
Physical devices, full competitive 21-point 3D matches, multiplayer accounts and
complete live cup match progression are outside this browser result; separate
unit/engine checks cover cup advancement. No deployment or main merge by River.
