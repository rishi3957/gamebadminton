# V89 Replay transport and additional native angles

A completed local replay remains in the replay dialog, paused on its actual last recorded frame with the timeline at 100%. The match's broadcast lock remains active. Play again restarts at the first frame and plays; Restart returns to the first frame paused. Seek, playback speed and view selection work while paused at the end. Exit or Escape releases the exact prior pause state. Hidden tabs pause playback rather than discarding the replay.

Seven native cameras are available: original broadcast/side-net/follow shuttle, full-court overhead 3D with ceiling cutaway, player-side baseline, impact close-up that fits shuttle and near-striker, and opposite-side reverse broadcast. Tactical remains a usable 2D fallback in Lite. Camera shell visibility changes are render-only and restored with the recorded bone visual and renderer viewport.

`tests/browser-v83-replay.cjs` now verifies the held end beyond the previous auto-close interval, playback restart, end scrubbing, speed controls, every native camera's distinct actual rendered court, exact live pose/score/shuttle restore and paused/live exit, plus the Lite tactical fallback.
