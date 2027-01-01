# V142 extended swipe sensitivity

Controls → Customize Touch Controls → Swipe sensitivity now supports 20–1000%, with an exact percentage input and 60% reset/default. The previous 20–100% curve is unchanged.

Above 100%, the slider applies a true displacement gain: 200% doubles the normalized swipe length, 500% multiplies it by five, and 1000% multiplies it by ten. A 10% normalized gesture at 1000% requests the full 13.40 m court travel. A 5.5% gesture requests 1.47 m, 3.69 m, or 7.37 m at 200%, 500%, or 1000%, respectively. The meter's high-range preview shows a 10% gesture so even very sensitive settings remain distinguishable.

The existing 125% calibrated-length (16.75 m requested travel) ceiling remains, as do the dead zone, net/line faults, actual launch limits, raw power and active speed measurement. High values do not guarantee legal landings or extend the hit/contact window. Both local and online shot plans receive the same calibrated length; the host does not apply its own preference again.
