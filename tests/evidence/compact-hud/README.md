# Compact HUD regression (V41 exact baseline 36d5852)
Actual Chromium 143 software WebGL ready, real normal/manual 21-point doubles,
emulated touch. No engine edits. First serve via touch, rotate, then wider control.

Before 320×568: scoreboard right 275 overlapped telemetry left 242 by 33px;
flight meter bottom 220 overlapped callout top 213 by 7px.
Before 568×320: shot meter bottom 175 overlapped shot-heading row.

After:
- 320×568: scoreboard right 216.9, telemetry left 242.2 (25.3px gap);
  meter bottom 194.5, callout top 219 (24.5px gap).
- 568×320: scoreboard right 355.5, telemetry left 376.2 (20.7px gap);
  meter bottom 140.9, shot heading top 155 (14.1px gap).
- 390×844 control: variable point-phase meter bottom 222, callout top 229
  (7px gap); scoreboard and telemetry separated.
- Joystick and all six visible shot-button centers hit correctly during flight,
  existing match ID retained across viewport changes, no page errors. No marker,
  telemetry value, shot control, or game event hidden. Physical phone untested.

Screenshots: [320 portrait](320-flight.png), [568 landscape](568-flight.png),
[390 control](390-control.png). Reproduce with Playwright + installed Chromium:
`CHROMIUM_PATH=/path/to/chromium node tests/compact-hud-browser.cjs`.
