# V72 — readable special-shot animation

Rishi reported that both trick-shot animations were not clear enough in V71. We rendered the existing V71 native 3D impact and six following frames at the normal game camera and a diagnostic side/rear camera. The V71 racket was already back near the ordinary ready pose around 0.2–0.3s; the tweener crouch disappeared quickly. The contact itself was correct, but the user-visible motion was too short and the label did not distinguish the two shots.

## Changes

- Behind-back and tweener visual follow-through lengthened from .55/.52s to .79/.80s, with distinct actual-contact-anchored carrier poses, upward rear-side wrist flick or low between-leg flick, then a deliberate outside-body withdrawal and relaxed ready recovery. Both retain exact captured impact endpoints and use the existing collision-aware anatomical chain. This is continuous animation, not a simulation pause or hit-stop.
- Tweener keeps the deep crouched, hinged torso and visible low shaft corridor through the flick, then rises with a smooth ease. Behind-back retains the left-side rear racket and shoulder counterbalance before unwinding.
- Visual-only contextual preview can prepare up to .34s early, without broadening actual shot acceptance or physical reach. Preserve V71 gameplay swing timing for fatigue and movement; ordinary shot profiles are unchanged.
- Larger two-line gold above-player cue names `BEHIND THE BACK` or `BETWEEN THE LEGS`. Normal camera tracking remains unchanged, with no zoom-out, shake or hit-stop added.

## Actual native checks

- Before/after images of both controlled native WebGL return fixtures reviewed at normal camera and diagnostic side/rear angle. Updated poses remain recognizable during the flick and return independently to ready. Native rendered impact uses real incoming shuttle sample and accepted input, not a manually positioned fake racket.
- Six manual/automatic human/AI cases: all genuinely accepted. At ~0.18s the behind-back head is left of body centre (~-.40m) and behind (~+.30m), while tweener racket remains low (~.66-.67m) and to rear (~+.52m). At ~0.27s tweener pelvis remains crouched, torso visibly hinged; at ~0.70s both return ahead. All complete 47–48 frame transitions check conservative arm/shaft body capsules and oriented racket perimeter with nonnegative tolerances; minimum observed chain clearance in male manual tweener about 0.04mm (conservative model, not a guarantee for every vertex). Actual visible stringbed contact remains under 1mm in controlled cases. AI probability boundary and stamina assertions retained.
- QA: `npm test`, `NODE_PATH=/opt/codex/cua_node/lib/node_modules node tests/browser-v71-trick-returns.cjs`, repeat with `ARENA_VARIANT=female`. `tests/browser-v72-trick-frames.cjs` saves normal and diagnostic side/rear screenshots locally for both types. Physical phone and unrestricted natural-rally visual parity not claimed.
