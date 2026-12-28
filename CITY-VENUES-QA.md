# Local Circuit venue themes
 
Based on public V43 main `6600155`. These are original fictional local cup
dressings, not recreations of real-world venues.
 
- Delhi / Riverfront Open: sandstone panels, amber and river-teal trim.
- Jakarta / Equator Classic: rainforest green, jade and gold.
- Seoul / Skyline Invitational: steel-blue, ice-cyan and violet.
- Tokyo / Pacific Rally Masters: indigo, rose and warm ivory.
 
The existing material instances, court-side fascia, LED signage and scoreboard
textures are updated together **only** when the chosen local Cup city changes.
No new geometry, texture allocation, light, scene traversal per frame, reference
assets or external network call. The playing mat, line/net dimensions, player,
shuttle, contact ring and physics are unchanged. Restart retains the selected
cup venue; menu, Quick Match, training, unknown/legacy cup and online modes
return to the original Centre Court. The saved career cup remains the source
of truth; no new persistence schema or online protocol.
 
Lite retains the original simplified court and displays the selected city and
cup title on its signage (and in the canvas accessibility label). It does not
pretend that a full 3D themed stadium is rendered.
 
Run normal WebGL / Lite browser regressions on a localhost server:
 
```sh
ARENA_CHROMIUM=/path/to/chromium node tests/browser-city-venues.cjs
ARENA_LITE=1 ARENA_CHROMIUM=/path/to/chromium node tests/browser-city-venues.cjs
npm test
```
 
The browser gate enters actual local cups, holds the original saved draw,
starts real matches, verifies 21-point best-of-three format, restarts via
the pause UI, serves in the selected venue, and confirms menu/Quick Match
reset. Tokyo includes reload of the saved cup before entering the match.
The fixed-step core regression compares 120 samples per deterministic
trace, with all four themes and identical centre-court gameplay.
 
See [browser evidence](tests/evidence/city-venues/) for screenshots and raw
snapshots. Desktop checks use Chromium/SwiftShader, 1160×760, 70% render scale;
Lite checks use 390×844 touch emulation. These are cloud software-rendering
checks, not physical GPU/device FPS certification or a networked match.
 
## Recorded result
 
All four real WebGL city starts, restarts and serves passed. Tokyo's saved
draw survived reload; every restart/quit preserved the current draw without
advancing a round. Quick Match after all four returned to original Centre
Court signage/colors. The five resting scenes (four cities and Centre Court)
each measured exactly **95 draw calls and 71,806 triangles** at 70% scale.
Short software-rendering median frame intervals varied (city 83–183 ms,
centre 150/200 ms before/after); no added geometry cost or city-specific
slowdown was observed in this noisy cloud sample. This is not a device FPS
benchmark. Actual court lines, player silhouettes and signage were inspected
in all four screenshots. The portrait Lite Tokyo restart/serve/Quick reset
also passed with the visible city and cup title. Zero browser page errors.
All npm test suites, including 120 matching fixed-step trace samples per
city, passed.
