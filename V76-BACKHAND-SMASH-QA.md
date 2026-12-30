# V76 — rear backhand smash swing
Base: live V75, merge 14974bc2189df858536e16c0ab9fa76554684eef. User asked for a better backhand smash swing and visible body movement, and similar Mixamo animations.

## Motion reference and original authoring
- Mixamo catalog checked December 30, 2026: searches for badminton and tennis returned no results; backhand returned unrelated melee animations. Frisbee Throw and Goalkeeper Overhand Throw are broad body-turn/high-arm references, not badminton shots. Full Mixamo preview could not render (WebGL unavailable in that browser); no Mixamo asset or proprietary motion was imported.
- [Special Olympics badminton coaching guide, overhead backhand smash](https://special-olympics.be/wp-content/uploads/2022/08/specialolympics_badminton-1.pdf#page=25) and [elite-player biomechanical backhand/forehand smash study](https://demo.ojs-romania.ro/efsupit/index.php/jpes/article/view/1935) informed original shoulder/elbow/forearm timing.
- Rear smash has distinct load and lag poses, deeper hip transfer, early opening and compact downward racket release. Clear/drop and low/midcourt visual classifications and physical impact, flight, reach, controls and camera are unchanged.

## Actual native WebGL matched comparison
Same real incoming feed and actual input, contact at 2.322306 m. Old/new racket tip error both 2.106 mm. At 100 ms after impact old wrist moved laterally 42 cm and racket tip was 10.3 cm above wrist; new wrist moved 4 mm laterally and racket tip 29.1 cm below wrist. At 133 ms tip is 38.5 cm below wrist versus 9.7 cm before. Maximum sampled hand step 0.273→0.179 m; racket step 0.369 m below 0.40 m gate. Hip lateral load-to-release travel 58→82 mm; body chest forward pitch at 0.2s 12.6→14.5°. Planted ankle error max 1.00e-10 m. Shoulder load ~123.7°; release at impact 74.48°; recovery verified. Shaft/head joint geometric proximity was checked, not full mesh collision proof.
- Adjacent rear clear 1.775 mm impact error, rear drop 1.808 mm, native strict gate 3/3, no page errors; all recovered. Midcourt compact backhand smash intentionally unchanged and not separately verified.
- Pure stroke numeric and legacy gates passed. Actual mobile touch and integrated suite tracked separately in the release result.
