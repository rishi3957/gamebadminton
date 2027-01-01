# V158 athlete motion verification

All four selectable Locker rigs remain: Blender male, Blender female, uploaded female and Mixamo. No new downloaded model/assets, bone positions/scales, physics, scoring, input rules, asset cache files or animations supplied by third parties changed. Existing procedural motion curves and the uploaded Mixamo Walking/Running quaternion clips remain in use; improvements are visual fitting, weight/pose layering, court contact, and wrist continuity.

## Changes

- Fit source thigh and shin rotations around a common anatomical knee-hinge axis rather than independently shortest-arc aiming. Respect each skeleton's own bind axes and fixed segment lengths. Shoes still follow the original action/footwork guides.
- Sample signed sole clearance on actual skinned shoe geometry (bounded cached heel/toe probes). Correct planted and low airborne shoe height using rotation-only leg IK, without changing the gameplay root.
- Layer existing reach-action and jump/landing guides into Mixamo rather than leaving its source mesh standing while the motion clock advanced. Native free movement retains its authored quaternion clips.
- Carry forward the previous wrist orientation toward the racket's current axis instead of restarting from the bind orientation at every frame. The existing contact solve remains authoritative. Retargeted Locker grip/finger customization only applies to the local athlete rather than changing every rival.

## Native browser audit

`tests/v158-athlete-motion-browser.cjs` enters the actual game, selects every model through Locker, and renders each in real native Three.js/Chromium (software-backed WebGL on the test machine). It samples ready, running, keyboard split/lunge/dive/jump/landing and two explicit contact poses (smash and net) using the production visual contact method. These isolated contact-pose samples are NOT claims of actual successful gameplay hits. A test-only fixed clock and transient close-up view enable reproducible checks; production state and render code are not instrumented.

Three source/reretargeted rigs:
| Rig | Worst knee-axis cosine, before → after (1 = aligned) | Worst sampled sole height before → after | Max bind-link length error after | Contact error after |
|---|---:|---:|---:|---:|
| Blender male | .837 → .99999999 | -13.6 → +3.4 mm | 1.6 μm | <0.001 mm |
| Blender female | .859 → .99999972 | -14.2 → +1.6 mm | 1.8 μm | <0.001 mm |
| Uploaded female | .825 → .99999887 | +7.1 → +5.0 mm | 8.5 μm | <0.001 mm |

Ready soles of all three now sit around 4–5.5 mm above the court rather than uploaded female ~14 mm. Horizontal planted-foot residual vs driver targets is sampled at ≤46 mm (previously ≤18 mm; floor correction and leg reach clamps trade some horizontal accuracy in extreme poses). No assertion of removing all foot sliding: native Mixamo movement is still the existing authored gait and its feet are not locked to the canonical retarget driver. The screenshots are generated locally, not bundled or used as final graphics. Native testing does not measure physical-device FPS, every stroke variation, or artist-grade deformation/skin weighting with long-term play.

Mixamo candidate passed: ready and fitted action hinge alignment near 1, native free-running measured minimum .98286 (authored running rotations preserved). Worst sampled sole height improved from -46.4 mm to +4.0 mm; source bind link error 1.25 μm. Overhead and net contact error respectively 1.88 mm and 0.25 mm, unchanged. Before/after close-up inspection confirms lunge is now a wide, planted reach; dive lowers the torso instead of standing, jump raises the racket and non-racket arm with scissored knees, and landing returns toward ready stance. This is a visual action guide, not a replacement mocap library.

### Follow-up: measure actual support-foot drift in Mixamo

The .392m residual reported by the generic audit is not actual planted-foot slide: at that exact sample, the Mixamo foot is ~201mm in the air, despite the separate canonical driver's planted flag. Instead, a native source-only test follows the **same skinned outsole vertex** between successive frames while both samples remain within 20mm of the court. At 60 Hz straight-line movement across three steady speeds, the following source clip cadence correction improves actual support slip:

| Speed | Mean horizontal movement per grounded frame, before → after | p95 before → after |
|---|---:|---:|
| 1.2 m/s | 2.95 → 2.59 mm | 13.88 → 9.99 mm |
| 3.5 m/s | 11.32 → 7.26 mm | 26.04 → 15.87 mm |
| 5.6 m/s | 16.89 → 9.75 mm | 40.74 → 27.08 mm |

The adjusted distance-driven native gait uses 1.67m walking and 3.45m running cycles (previously 1.46m / 3.0m). Original quaternions and movement remain untouched, and worst sampled sole clearance remains +4mm. This reduces physically measured sliding, not a claim of complete elimination. Native directional turns and transitions still need a separate contact-phase foot locking system to eliminate remaining slide. The retargeted rigs' 46mm worst residual occurred only in the synthetic overhead contact sample; actual sampled stationary ready, run and landing planted ankles already tracked the driver within 0.008mm. No additional risky overhead extension was attempted, which could break exact racket contact.
