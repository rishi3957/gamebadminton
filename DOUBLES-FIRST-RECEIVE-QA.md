# Doubles diagonal first-receiver gate — V42 candidate

Source rule: BWF Laws of Badminton v5.0 (26 April 2025), sections 11.1.4, 11.2 and 13.2.3. On standard doubles service, the player diagonally opposite the server alone receives; either partner may hit on following rally shots. A wrong receiver's partner hitting the serve is a fault. Source: https://extranet.bwf.sport/docs/document-system/81/1466/1470/Section%204.1%20-%20Laws%20of%20Badminton%20-%2026%20April%202025%20V5.0%20(2)%20.pdf

Base exact V42 candidate 854c92c8663373dd6114778c680033453ae9d8aa. Previously receiving selection ranked proximity and could hand the first serve to the wrong partner; claim-shot could also replace the receiver. The fix captures the designated slot from serving-score parity and the receiving team's current right-court identity at launch, not player coordinates. The first flight remains locked through actual contact. Central return-launch gate awards serving side only when wrong partner has eligible physical contact; dry/no-contact input does not award a point. New rally flight clears designation; ordinary partner coverage remains unchanged. Marker and guest message indicate partner receives serve. Server slot rotation, service placement, trajectory, clock, camera and render paths unchanged.

## Reproducible engine evidence

Run `node tests/doubles-first-receive.mjs` (also included in `npm test`). For baseline, copy the same diagnostic file into a separate exact 854c92c checkout and run with `--observe-baseline`. Fixture seed442 uses controlled synthetic score/parity and positions to reproduce the error; actual game module launch, time-step, local/host inputs at physical contact window, and independent referee accepted-input step evaluate outcome. Browser DOM mocked; not online network transport or actual renderer.

| Serving side | Initial score | Designated slot | Closer wrong slot | Before: wrong assigned/returned, score | After: assigned, wrong-contact score |
| --- | --- | --- | --- | --- | --- |
| 0 | 0–0 | 1 | 3 | 3 / yes, 0–0 | 1 / 1–0 |
| 0 | 1–0 | 3 | 1 | 1 / yes, 1–0 | 3 / 2–0 |
| 1 | 0–0 | 0 | 2 | 2 / yes, 0–0 | 0 / 0–1 |
| 1 | 0–1 | 2 | 0 | 0 / yes, 0–1 | 2 / 0–2 |

Same four outcomes reproduced in independent authoritative referee; legacy accepted wrong contact with one hit; corrected path emits WRONG SERVICE RECEIVER, no accepted hit. Correct designated receiver returns without a point in all four cases. Real subsequent rally contact works for either original serving-side partner, and explicit non-serve controls work both sides. Wrong human early/dry swing and wrong referee non-contact input do not immediately award a point. Snapshot + checkpoint retain identity on active service; legal returned flight clears it.

Full npm test covers singles/service rules, normal manual 21-point engine matches, deterministic replay and independent referee. No live ranked/server deployment. Published main untouched.
