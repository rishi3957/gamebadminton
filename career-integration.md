# Arena Career (local/offline)
Load career.css and career.js alongside the game after the game script. A classic
deferred script or a module script both work. The hub mounts under the document body
and requires the game API `window.Arena`. No remote storage, auth, external art,
network calls, or in-app purchases are involved.

## API
- startMatch({mode, difficulty, target, games, camera, drill, source, opponent})
  begins the underlying real court session; source and opponent are local labels.
- setCosmetics({shirtColor, shoeColor, racketColor}) changes the actual match gear.
- on('matchEnd', callback) must emit one event per completed match; supported
  payload {winner: 0 for home / 1 for away, points:[home,away], gamesWon:[home,away],
  practiceReturns:number}. The module also understands won boolean / 'you' etc.
- on('drillUpdate', callback) may emit returns as a number or via a returns field.
  A drill that has successful returns is credited when returning to menu if it
  did not emit matchEnd already. Idle/abandoned non-practice matches get no reward.
- on('menu', callback) restores hub without assuming abandoned regular matches were completed.
- getStats() is a fallback when matchEnd supplies no result payload.
Events must fire in matchEnd-before-menu order. ArenaCareer.show() and .hide()
are available for integration; ArenaCareer.getState() exposes a cloned state.
Progress is saved locally under onlybadminton.career.v1. The 8-player Cup requires
three actual player matches, with remaining AI-versus-AI bracket slots explicitly
simulated. The rival names label a local CPU opponent; online users aren't implied.
Daily rewards and coin gear purchases are entirely virtual.

## Tests
`node career.test.cjs` verifies local reward, claim, purchase, persistence and
tournament completion/elimination. `career.ui.test.cjs` is a Playwright fixture
test using mock API callbacks (requires installed Chromium). The current environment
has the launcher but not the Chromium executable, so browser test could not run.
Fixture references ../gamebadminton/style.css from backup directory; use style.css
if moved into gamebadminton checkout. Actual court event binding and gear rendering
must be verified after integration with the game engine by the parent agent.
