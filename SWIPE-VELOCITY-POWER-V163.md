# V163: Velocity → power now reaches the shuttle

The previous charge meter correctly reported zero velocity bonus, but the precise-depth inverse solver could still select exactly the same launch speed for 0%, 50% and 100% gain. A reproducible browser contact had 32% / 43% / 54% input power and 116.84 km/h in all cases.

Measured rally swipes now additionally attenuate the actual solved launch by a bounded 0.75–1.00 response based on the real marginal velocity power relative to the normal full-speed contribution. At 0% there is no velocity bonus, at normal full-speed gain the response is unchanged, and further gain can still increase the existing power effort up to its ceiling. The independent Shuttle Launch multiplier composes with this response; the existing online host validation caps the combined multiplier at 1.0. The response is applied to physical velocity and integrated with drag/gravity, not a visual animation or landing snap. A weaker swipe can land short. Serve depth and height already respond to power directly and are unchanged; requested trick-shot launches retain their prior response.

Identical real touch gestures and contact fixture, 60% length:
| Velocity gain | Input power | Initial speed | Landing depth |
| --- | --- | --- | --- |
| 0% | 32% | 87.63 km/h | 2.92 m |
| 50% | 43% | 102.23 km/h | 3.50 m |
| 100% | 54% | 116.84 km/h | 4.02 m |
| 200% | 75% | 122.14 km/h | 4.02 m |

The length meter remains the intended target, not a guarantee of the landing. Speed-based shot selection remains independent of gain.
