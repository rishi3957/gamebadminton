# V145 — V136 rollback with continuous targeting
The runtime is restored to the V136 release (566da94), with only the requested swipe-distance and meter updates. Later self-court and adjustable sensitivity changes are removed. Git history preserves those releases for future recovery.

The rally's normalized swipe length maps linearly to the **opponent court**: 0% = net, 100% = 6.70m baseline, 125% = 8.375m (out risk). The same gesture from different own-court locations requests the same opposite-court target. Forehand/backhand, variation, arc, velocity and timing are still distinct. The real drag solver tries the requested target within physical limits; timing, fatigue and extreme input can still cause faults. V136 service controls remain unchanged.
The swipe ruler remains visible beside power in Swipe mode throughout the match; it retains the last committed target, cancels without losing it, and resets for a new match. It respects explicit HUD visibility preferences.
