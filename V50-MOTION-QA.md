# V50 original stroke motion QA

## Source and scope
- Isolated source commit: `d215a2c43ec0d7b85caca0a57d9455844923fbe2`, parent V49 `c01ca782137420279d08807d37a19106766284ef`.
- Original renderer-only two-heel-tuck and recovery accents. No changes to physical jump, scoring, shot eligibility, hit timing, racket contact solver, bone lengths, foot locks, or gameplay authority. No external game animation assets used.
- Full pure `npm test` exit 0.

## Actual isolated jump A/B
Exact V49 archived live fixed samples vs isolated V50 actual manual jump smash:

| Metric | V49 | V50 |
|---|---:|---:|
| Early tuck samples | 6 | 6 |
| Both heels behind pelvis, signed max | -0.119 m | +0.349 m |
| Both heels relative root elevation | 0.225 m | 0.353 m |
| Both toe pitch at tuck | not recorded | 0.520 rad |
| Scissor forward / reverse separation | 0.728 / 0.615 m | 0.720 / 0.620 m |
| Root apex / at real impact | 0.570 / 0.277 m | 0.570 / 0.277 m |
| Genuine impact error | 1.580 mm | 1.810 mm |
| Non-racket pointing hand above shoulder | 0.427 m | 0.435 m |

V50 strict actual gate exit 0, 37 airborne samples, knee flex ~103.36°, both ankles apex 0.870m, final prep-to-impact racket gap 0.045m. Actual frame captures and full JSON were retained during isolated testing.

Recovery accents are authored and numerically verified; their real integrated behavior remains pending. V49 baseline average free-hand depth relative to shoulder over 0.12–0.28s post-contact: net −0.045m, forehand lift −0.031m, rear-court backhand +0.145m, backhand smash +0.134m, backhand drop +0.086m. Do not label these pending accents visually verified until the integrated test runs.

## Exact final integrated test commands
Run from the final tracked-clean integrated checkout. Verify the expected tree first. Use the actual game entry point and no injected hits.

```sh
EXPECTED_TREE='<root-approved-final-tree>'
test "$(git rev-parse HEAD^{tree})" = "$EXPECTED_TREE" && git diff --quiet
export ARENA_CHROMIUM=/tmp/chromium
ARENA_STRICT_REAR=1 ARENA_STRICT_SERVE=1 \
ARENA_STRICT_SCISSOR=1 ARENA_STRICT_COUNTERBALANCE=1 ARENA_STRICT_HEEL_TUCK=1 \
ARENA_SERVE_HOLD_MS=350 ARENA_ARTIFACTS=/tmp/arena-v50-final-exact-census \
node tests/browser-shot-animation-census.cjs >/tmp/arena-v50-final-exact-census.log 2>&1
# Only after the 16-case census exits 0:
ARENA_EXPECT_OVERHEAD=1 ARENA_ARTIFACTS=/tmp/arena-v50-final-exact-highclear \
node tests/browser-high-forehand-clear.cjs >/tmp/arena-v50-final-exact-highclear.log 2>&1
ARENA_EXPECT_OVERHEAD=0 ARENA_CLEAR_DRILL=defense ARENA_ARTIFACTS=/tmp/arena-v50-final-exact-frontclear \
node tests/browser-high-forehand-clear.cjs >/tmp/arena-v50-final-exact-frontclear.log 2>&1
```

The 16-case census includes a real CPU practice clear feed; two supplemental human clear cases verify high rear-court clear and front-court negative control. This is an 18-case actual visual census, not a claim of external-game parity. Female model gate is separately documented.
