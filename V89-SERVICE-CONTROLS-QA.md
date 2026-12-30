# V89: match flow and control update

- Default device input is Swipe; explicit preferences persist. Auto Footwork stays assisted by default. Existing swipe gestures and manual controls are unchanged.
- Buttons mode uses three smart rally actions (Attack, Defend, Smash), and Short/Flick service. Shot choice accounts for incoming height, depth, and racket-side contact.
- Service court is based on serving score parity: right for even, left for odd, opposite diagonal receiver. Both designated actors remain inside their legal service courts until release, with foot/body inset. Doubles partners may move within their own halves. The same policy applies to offline and authoritative network/referee play.
- The **game-specific** service-delay rule grants five seconds before a ten-second HUD countdown; timeout awards a single point to the rival. It is not represented as an official BWF time limit.
- Control customization stores screen-pixel sprint radius independently of Move scale, independent button opacity and visibility, with Split hidden by default. Hidden controls remain selectable in the customization editor. Explicit settings persist independently for Swipe/Buttons and both orientations.
- Online Options is a local overlay, not an authority pause. Room Options remains separate; host restart keeps the same room, peers and subscriptions, clears the active match/score, and rejects previous-match packets. Completed-round rematches are casual while the original immutable room receipt is preserved.
- A recoverable reconnect no longer forcibly opens the room lobby. The native context-loss regression also reproduced a shader exception that killed the online animation loop; V89 checks the GPU context on every game frame and suspends GPU render calls while the context is lost, without advancing invisible offline points or stopping connected online authority. It guards other native views during loss. The user's exact physical-device freeze trigger has not been established.

## Automated validation
- Full npm test includes pure service and smart-button matrices, touch/keyboard regressions, normal AI 21-point singles and doubles, multiplayer transport and full-engine matches.
- Actual browser tests cover fresh Swipe and assisted defaults, legacy preference persistence, smart shot input, service clock, the touch editor, replay end hold and native camera switching, and skip/replay/hydration integration.
- Independent real Supabase guest sessions created a private room, synced a rally and mirrored scores, then restarted through the normal options, preserved the room and identities, synced a new match ID/zero score, and played a fresh serve. Test fixture uses controlled local frame pacing; transport and authoritative gameplay are real.
