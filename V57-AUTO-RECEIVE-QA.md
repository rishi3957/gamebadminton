# V57 local Auto wide receive QA
Exact V56 base: ffcf841f08a00694c244b8902cb831e58b3cdd27. Candidate source freeze: 3c74fb18c5b296ac7866c6ab567a7a686bba8ea3.
Original deterministic engine runs through actual local normal matches, no actor coordinate injection. 208 complete seeded games per variant (26 seeds × 4 difficulty × 2 modes); legal incoming flights only, ordinary .58 clear queued at −.12s; first 10 rally shots intentionally returned, then point can finish. Wide = planned marker |x| > 1.8m. Improved intercepts and score progression change denominators.

| Mode | Difficulty | V56 wide left | V57 wide left | V56 wide right | V57 wide right |
|---|---|---:|---:|---:|---:|---:|
| singles | Easy | 133/133 | 138/138 | 134/134 | 129/129 |
| singles | Medium | 254/254 | 254/254 | 213/213 | 213/213 |
| singles | Hard | 145/203 | 222/222 | 126/200 | 215/215 |
| singles | Expert | 4/76 | 177/177 | 6/66 | 176/176 |
| doubles | Easy | 93/93 | 83/83 | 105/105 | 90/90 |
| doubles | Medium | 182/182 | 190/190 | 127/127 | 123/123 |
| doubles | Hard | 105/106 | 95/95 | 160/160 | 146/146 |
| doubles | Expert | 96/107 | 86/86 | 82/85 | 129/131 |

Root cause: Hard/Expert assisted move speed 4.65/3.8 m/s and .19/.24s delay, below normal manual 5.6 m/s. Expert wide left example seed3 starts 99.44% energy, plan slack −0.98m, still 1.05m from marker at best observed distance; no valid contact. The patch restores local normal Auto minimum 5.6m/s, reaction .07s, uses actual physical marker/reach intersection and safer lower overhead contact samples. No contact window/ring/shoulder radius/trajectory or online/practice/manual changes.
Expert doubles remaining two misses are physically impossible under current gates (negative slack −.18/−.36m, shuttle below legal .42m by time feet reach); deliberately retained.
Low energy fixture 25%: actual speed 5.002m/s, ends21.59%, seeded Hard wide left legal return; no double physical step.
Full npm passed; prior core/AI physical gates untouched, except stress timeout allowance 375→900 simulated seconds due longer rallies. 18-game AI zero path/velocity errors, 857/884 legal returns, 4/92080 deep overlap.
Native WebGL pending renderer reservation. Existing exact V56 keyboard and actual Lite/CDP touch baseline prove buttons work with genuine contact; user clarification established Auto wide BOTH as primary issue.

Final isolated actual WebGL matched same four seeded wide Hard/Expert cases both directions: V56 0/4 (all shuttle lands in), V57 4/4, actual physical marker distances .532/.593/.518/.500m, contact times -.024/-.025/-.016/-.071s. Actual mobile touch Expert backhand-left and drive-right 2/2 with native touchstart/end, no manual movement. Independent V56 Hard seed42 observed four no-green/no-contact misses despite early buffers and ample stamina, 0.646s incoming flights. Corrected Auto footwork speed/reaction is the primary issue; no blanket left-button lock was established.

The female body refit is separately documented in assets/ATHLETE-V57-FEMALE-BODY-PROVENANCE.md. Native three-angle actual ready/smash comparison, strict six-shot anatomy (21 actual poses, 3.7 million weighted triangle samples, zero grip penetration), true soles and cosmetics passed. Existing extreme overhead sleeve fold remains. No exact BGL parity or physical phone FPS claim.
