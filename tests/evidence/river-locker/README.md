# Locker UI contract (post-V41, staged V42)
This branch is stacked on River PR #2; it does not edit core game or model code.

- Free palette choices for skin tone, hair color and shorts; optional null restores
  original texture. Existing virtual-coin gear plus two shoe colors and one racket
  color. No body scaling, alternate hairstyle, gameplay boost, or paid action.
- Dynamic renderer capability gating. Unsupported appearance choices are hidden;
  unsupported paid gear choices are disabled (no charging for unsupported visuals).
  Previously stored selections survive capability loss. New controls reapply after
  model ready.
- Real renderer preview contract: getCosmeticCapabilities() includes previewOrbit
  only when ready, drawAvatarPreview(canvas,{yawDegrees,zoom}); ranges −180 to 180°
  and 0.8–1.4, persisted locally with reset. UI redraws at most once per frame.
- Existing cloud backup shape remains compatible: omitted optional fields compare
  equal to null/original, validated palette choices round-trip; no SQL migration.

## Tests
Full npm test passed, including legacy defaults, allowed palettes, invalid values,
free selection, reload, bounds, cloud same()/validState() migration and V40
regression suite.
Actual Chromium 143 emulated 390×844 touch **UI contract fixture** passed selection,
persist/reload, rotate/zoom API forwarding (90°, 1.25×), reset, capability removal
and reappearance and no unexpected page errors. Screenshots deliberately label
the mocked renderer; these are NOT evidence of real skin/hair/shorts materials.

- [Mock UI preview](fixture-preview.png)
- [Mock UI palette](fixture-appearance.png)

Run the test with:
```sh
CHROMIUM_PATH=/path/to/chromium node tests/locker-browser.cjs
# Once Arrow integrates the V42 real renderer API/material masks:
ARENA_REAL=1 CHROMIUM_PATH=/path/to/chromium node tests/locker-browser.cjs
```
The real mode requires all negotiated capabilities, captures original/customized
avatar and menu screenshots and checks the UI state. Arrow must additionally
verify mask-specific visual changes, gameplay cosmetics and unaffected contact
geometry. Existing V41 release remains unchanged. No main merge from River.
