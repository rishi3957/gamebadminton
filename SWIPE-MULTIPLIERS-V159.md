# V159 advanced swipe tuning

**V162 update:** Settings now expose only Length target (0–1×) and Shuttle launch (0–1.5× offline, 0–1× online). The five legacy additional multiplier controls were removed and their values return to 1× on load/save so they cannot affect shots invisibly. All four sensitivity controls remain adjustable. The table below documents the original V159 factors, not the current UI.

Settings, Pause → Swipe sensitivity, and Customize Touch Controls now expose an expandable **Advanced swipe multipliers** panel. All factors start at 1× and save separately from the four 0–1000% sensitivity settings. Save/Cancel/Reset works in the touch editor; the main Settings and Pause controls apply immediately.

| Factor | Effect |
|---|---|
| Length target | Scales the calibrated intended court depth before the accepted 125% overhit bound. |
| Swipe velocity | Scales the calibrated velocity used by shot selection and speed-derived effort. |
| Length → power | Scales the distance component of input effort, independently of the rally target. |
| Velocity → power | Scales the speed bonus without changing technique. |
| Total power | Scales final effort above the minimum 18% valid swipe charge, within stamina limits. |
| Lateral aim | Scales left/right aim, without changing gesture direction or extending court limits. |
| Shuttle launch | Scales actual solved launch velocity and re-integrates gravity/drag at the same angle. This is intentionally not target-corrected after scaling. |

As of V161, Length target accepts 0–1× in 0.01× steps (previously saved higher values are clamped to 1×). The other input factors accept 0–10×. Shuttle launch accepts 0–1.5× offline; the casual room host validates it to 0–1× for fairness. The multiplier applies to a captured swipe on release, including swipe serves, and not to AI, button-only shots or legacy packets. A weak stroke can still hit the net or land short; overhits can still fault.

## Example
The deterministic 108%-length, 58%-power clear from 2.35m at midcourt targets 7.23m beyond the net and goes out. Length 0.90× targets 6.51m (in). Alternatively, actual launch 0.85× at the same original aiming gesture reduces 158km/h to 135km/h and lands around 6.54m (in). These are specific physical contact examples, not guaranteed results for every shot or timing.

A native browser contact regression confirms that a 0.75× launch at the same measured swipe and power changes the actual launch from 116.84km/h to 87.63km/h and lands 2.92m rather than 4.02m. The aim and shot power meters remain unchanged because they represent the input, not the actual aerodynamic outcome. This is a real drag path adjustment, never a post-hoc landing clamp.
