# Colour Grading for Safelight

The Develop **Colour Grading** panel: four colour wheels and two blend ranges.

- **Wheels:** Shadows, Midtones, Highlights and Global. Drag on a wheel to
  set its hue and saturation (hold Shift for fine control), type them in the
  fields under it, or step them with the arrow keys while the wheel has the
  focus. Double-click a wheel to clear its colour. The slider under each
  wheel lifts or lowers that range's brightness.
- **Shadow Range** and **Highlight Range** set how far into the midtones the
  shadows and highlights wheels reach. They're labelled **Shadows** and
  **Highlights** so they fit beside the other sliders; Preferences ▸ Colour
  Grading can show their full names instead.

The tint never shifts brightness on its own: only the luma sliders do. Each
gesture is one Undo step. Right-click the panel's header and choose
**Reset to defaults** to clear all of it as one step.

From 3.2.0 the wheels are Safelight's own colour wheels (Safelight 3.2.10 or
newer), so they follow the theme and your slider style. Grading made with
earlier releases is unchanged.

Until Safelight 3.2.0 this panel was built in. It keeps the built-in panel's
id (`core.color-grading`), so layouts saved before then keep it where it was,
and photos keep their grading. While the extension is off or uninstalled,
those photos show without it; Develop says so and offers to bring it back.

## Languages

From 3.3.0, on Safelight 3.2.11 or newer, the panel and Preferences ▸ Colour Grading follow Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text. Undo's step names stay in English, because they are saved with the edit.

## Resting block

From 3.1.0, on Safelight 3.2.1 or newer, the live view leaves the Colour Grading block out of the develop shader while the wheels are neutral (no colour offset and no luma lift), on lines 2 and 3 (line 1 grades every pixel and clips). The picture is the same either way, and thumbnails and exports always run it.

## Release lines

A release's major version is its line: the process version its grading was
written for. Line 1 runs on every pixel and clips the result to the
displayable range, as Safelight's first process version did. Lines 2 and 3
skip neutral wheels, so a photo with no grading passes through untouched. The
installed release draws every photo with its line, so picking a 1.x release
in the Extensions store brings back the first look for all photos.

To build another line, set `version` in both `safelight.json` and
`package.json` to that major version; `vite.config.ts` reads the line from it.

## Development

```bash
npm install
npm run typecheck
npm run build    # dist/index.js, the file Safelight loads
npm test         # vitest; the bundle checks read dist/, so build first
npm run check    # all three, in that order
```

`test/stages.test.ts` pins each line's stage text with the same hashes as
Safelight's own copy (`src/rendering/webgl/essential-stages.test.ts` in the
app). Change both together.
