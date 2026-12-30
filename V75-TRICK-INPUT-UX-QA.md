# Candidate: trick input preference and capability gates

Base: deployed V74 merge addda2f7d2ae6adce3e6bf42d7f4c8626a34563c.

- Confirmed in mobile emulated Chromium (844×390) that V74 overwrote a saved Buttons preference on entry to a 3D trick drill. Now practice uses a transient effective mode, while deliberate settings changes still persist; menu exit restores the actual preferred mode. Reload or tab closure no longer persists the drill override.
- Confirmed a Lite practice incoming flight incorrectly showed TRICK READY during a long hold. Renderer, rig, local match and trick-drill capability now govern manual trick arming, guide and settings help. All ordinary actions and existing 3D trick physical gates remain untouched.
- Mobile native WebGL preference tests: saved Buttons and saved Swipe preserved during training, normal menu exit and hard reload. Real Lite practice touch hold + upward swipe produced ordinary clear with no trick metadata or guide; actual contact +12.1 ms from planned sample, ring distance zero. Four directional 3D gesture routing and cancellation cases passed both 320×568 and 844×390 in the CDP input fixture.
- Dedicated native 3D behind-back drill: real hold/left swipe, wind-up visible before hit, actual behind-back stroke, 0.20 mm contact error, safe 0.093 m clearance, legal landing credited. Complete npm suite passed.
- Real normal Lite singles follow-up did not complete within the timing window on this browser run. The practice incoming-flight regression is verified and shares the capability gate; normal singles natural-rally coverage should be repeated before release.
- No publication in this maintenance pass. Bundle this candidate into the next requested release and verify the final exact version before publishing.
