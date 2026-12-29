# V54 customizable mobile thumb layout

Original, device-local control customization. No copies of third-party graphics, input/physics changes, network requests, or account storage. Existing native pointer/touch handlers remain on the original controls; the editor has independent preview buttons.

## Player workflow

- On touch devices, Settings → Controls → **Customize Touch Controls**. The same entry is available in the paused offline match.
- Drag individual controls or swap two in the same thumb zone. Arrow keys move focused controls in 4 px increments.
- The center court lane, viewport edges, existing controls, HUD and right-hand heading clearance constrain moves. Unsafe drops leave the last valid position.
- Save persists the selected orientation locally; portrait and landscape are separate. Cancel discards changes. Reset + Save restores defaults.
- No editing in an active unpaused match. No underlying match touches are attached to the editor's preview controls.

## Default ergonomics

Separate shot pads with 8–9 CSS px spacing; larger action targets than V53, larger smash pad, largest joystick, wider landscape shots on larger displays. The smallest landscape height has slightly shorter controls to keep the HUD visible. Forehand and short/flick serve retain their physical locations through the serve→rally transition. No full-width click-capturing panels.

## Actual Chromium Lite regression

Committed test: `tests/v54-custom-touch-browser.cjs`. Actual game page in Chromium with mobile touch context, CDP touchStart/Move/End for dragging, swapping and simultaneous joystick + charged serve. No synthetic game events. Latest full four-size run (source through 2535e13, test b82deeb):

| Viewport | Visible serve targets | Visible rally targets | Lunge drag |
| --- | ---: | ---: | --- |
| 320×568 | 8 | 14 | y361→349 |
| 390×844 | 8 | 14 | y624→612 |
| 568×320 | 8 | 14 | y137→125 |
| 844×390 | 8 | 14 | y188→176 |

All four passed hit-testing and nonoverlap, persisted layout/reload, separate orientation selection, unsafe center-drop rejection, same-thumb Drop/Net swap and live swapped positions, unchanged forehand position across serve/rally, true simultaneous touch charge/release into rally, and visible Split active feedback. Actual screenshots in the QA artifact directory. Compact 568 landscape callout was subsequently shifted into the center lane after visual inspection identified clipped serve text; the assertion for HUD clearance and live default-reset restoration was added.

Browser emulator validates behavior and geometry, not physical iPhone/Android hardware or total BGL visual parity. Native WebGL final combined release gate required separately.

## Final actual WebGL acceptance

Frozen integrated V54 base `b2519d341e8055f62873a284fbd621a5e952702b` plus isolated control click-through correction `9b630b7`: **4/4 PASS, EXIT 0**. Real Chromium WebGL/SwiftShader loaded the actual athlete model and used native CDP touches. All four dimensions reproduced the measured 8/14 touch-target counts with no overlaps; exact custom positions appeared in match, the serve prompt was unobstructed, simultaneous joystick/charge/release worked, Split showed active feedback, and defaults restored after reset.

The initial native gate caught a click-through race: pointer-up could close the editor before the browser's later synthesized click, unintentionally hitting Resume beneath. Click-only handling also missed some touch taps after dragging. The verified fix keeps the editor above the court while waiting for click, uses a 450 ms fallback only if click is omitted, and suppresses a late same-location synthetic click until another deliberate pointer-down. All native Reset, Save, and Cancel checks left the match paused, then an explicit Resume restored live default controls.

**Known behavior:** save the current orientation's draft before rotating. Saved portrait and landscape layouts are independent; unsaved edits in a different orientation can be discarded on rotating during editing. Physical-device Safari/Android hardware play and overall BGL parity are separate release considerations.
