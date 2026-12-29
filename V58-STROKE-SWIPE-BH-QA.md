# V58 actual distinct stroke release QA
Stroke-only verification at exact isolated commit fbd52300953280eadb0b5d40d6e3795e4826af1a, base 3055113.
Native 16/16 strict census EXIT0, max racket contact error 3.793mm, all recovered. Actual keyboard input, no injected hit or contact.
The following body-relative racket position deltas are sampled at 133ms after true impact. Different physical contact heights are not represented as matched geometry.
| Shot | physical contact y m | racket tip y at 133ms m | lateral delta m | vertical delta m | forward delta m | tip error mm |
|---|---:|---:|---:|---:|---:|---:|
| shortServe | 1.150 | 1.345 | -0.059 | +0.194 | +0.403 | 0.839 |
| flickServe | 1.150 | 1.803 | -0.037 | +0.652 | +0.069 | 1.014 |
| clear | 1.850 | 1.946 | -0.102 | +0.095 | +0.817 | 1.130 |
| smash | 1.918 | 0.801 | -0.488 | -1.118 | +0.727 | 0.376 |
| drop | 2.020 | 1.617 | +0.096 | -0.403 | +0.934 | 0.018 |
| drive | 2.200 | 1.497 | -0.118 | -0.700 | +0.200 | 3.793 |
| net | 1.460 | 1.453 | +0.457 | -0.007 | +0.661 | 0.225 |
| forehand | 2.105 | 1.741 | -0.239 | -0.363 | +0.434 | 1.738 |
| backhand | 2.222 | 1.603 | +0.454 | -0.619 | +0.750 | 0.788 |
| backhandSmash | 2.020 | 1.041 | +0.677 | -0.980 | +0.686 | 1.197 |
| backhandDrop | 2.222 | 1.577 | +0.181 | -0.644 | +0.850 | 0.762 |
| jumpSmash | 2.121 | 1.487 | -0.435 | -0.635 | +0.773 | 1.270 |
| lungeNet | 1.460 | 0.820 | +0.466 | -0.640 | +0.871 | 0.459 |
| diveNet | 1.460 | 0.933 | +0.431 | -0.527 | +0.872 | 0.246 |
| forehandLift | 1.411 | 1.845 | +0.201 | +0.435 | +0.338 | 0.197 |
| backhandLift | 1.411 | 1.795 | +0.296 | +0.382 | +0.302 | 1.461 |

The clear has a raised continuation, smash downward/cross-body, drop checked racket-side, drive transverse, net small vertical change, lifts/flick upward, backhand opposite-side. Exact contact geometry remains authoritative.
Pure same-captured-impact regression validates release distinctions independent of actual shot-target variation. Recorded motion remains an authentic bounded curvature input, not the identity of every overhead.
The comparisons are original game-rendered screenshots and body-relative motion traces.


## Shot input mode
Settings → Controls and Pause → Shot input switch between the normal buttons and a dedicated six-direction swipe pad. Up = clear/forehand, up-right = drop, right = drive, down = smash, left = backhand, up-left = net. Swipe out of the dead zone, hold for power if desired, then release. In service state, upward = flick, left/up-right = short. Other controls retain their saved per-orientation positions. Cancel or interruption cannot release a stroke into a replacement flight.

Isolated Lite browser runs used actual touch/desktop pointer input: portrait, landscape and desktop, six different genuine returns, flick/short service, dead-zone and cancelled gestures, joystick concurrency, no visible button overlap, and retained custom lunge placement. Integrated npm test (including gesture classifier and game BH tests) exited 0.

## Backhand mode
BH OFF/ON is a match-long preference, exposed on touch and in the desktop header (B key; KEYS panel remains available through H or the header). BH ON changes regular forehand/clear, drop, smash to existing BH clear, BH drop and BH smash techniques respectively. Explicit backhand, drive, net and serves retain existing behavior. The preference does not increase legal reach or override shot timing. The pure match gate used 12 same-contact on/off inputs and 4 Expert Auto wide left/right contacts; all genuine legal returns, same physical contact and stamina. V57 one-shot reset eliminated. New match starts OFF. Natural auto-shot J still has access to backhand even when mode is OFF.

No proprietary game assets, no claim of BGL parity. Physical Mac/iPhone performance is not established by software-rendered browser tests.
