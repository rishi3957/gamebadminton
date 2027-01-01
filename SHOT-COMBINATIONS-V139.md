# V139: finer swipe travel and measured service

- Both serves and rally returns use the same continuous distance from the actual shuttle contact: 100% calibrated swipe = 13.40 m. The player's position determines whether that distance falls before the net, in the opponent's court, or out.
- The short end begins at 60% of the earlier sensitivity. A progressive input curve restores full travel at a full swipe, so a small gesture is more precise without making rear-to-rear shots unreachable. The readout shows calibrated length and meters traveled, not raw finger displacement.
- Illustrative raw displacement of 25% previously meant 3.35 m; it now means about 2.09 m. A raw 50% becomes 35% calibrated travel (4.69 m rather than 6.70 m). Full swipe still means 13.40 m.
- On serve, the actual held cork is the origin. Its requested travel is not based on power. Speed instead changes launch impulse/arc, and gesture angle controls lateral diagonal placement and loft. A serve short of the net or short-service line, or beyond the applicable singles/doubles back-service boundary, is a real fault.
- Persistent SWIPE meter shows NET, SHORT (service only), FRONT, MID, REAR, or OUT. The limits of the rail change with the contact position and singles/doubles service box. Host validates measured guest serve travel using the actual serving actor; the guest sees the host-confirmed intent.
- Legacy button, keyboard, AI and old network inputs without measured length keep their original behavior. Extremely long requests are limited by a real physical launch impulse; they remain long faults rather than impossible rocket-speed serves.

Checks: 2,592 representative service trajectories plus extreme overhits, both court ends, parity, singles/doubles, native 3D racket contact, guest-to-host serve input/confirmed HUD and existing rally tests.
