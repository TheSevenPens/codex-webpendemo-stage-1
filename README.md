# Pen Studio and Pen Check

Open [Pen Studio](paint.html) in Chrome to paint on a 4000 × 3000 document. The original [Pen Check](index.html) tester is still at the root. Both pages work locally and on static hosting with no build step.

## Pen Studio

Choose Round, Pencil, Airbrush or Eraser. Open **Brush settings** to preview a mark. Drag the bottom handle right to ignore light contact and the top handle left to reach full pressure sooner. Bend adjusts the response between them. Each brush remembers its own curve, smoothing, size, opacity, hardness, spacing and supported dynamics during the session. Colours and view are shared. Click an underlined value to enter a number.

- **Ink a sketch.** Import, drop or paste a PNG or JPEG. It goes above the active layer, centred at original size or scaled down to fit. Lower its opacity, lock it, add a layer above it and draw. Hide the sketch before exporting transparent ink.
- **Layers.** Drag the grip to reorder. Double-click the name to rename. Duplicate, clear and reorder each take one undo step. Alpha lock lets you recolour existing pixels while keeping their coverage. Full lock protects the layer from painting and erasing.
- **Erase.** Toggle erase mode for the current brush's texture or press E for the dedicated eraser. The pen's eraser end temporarily uses the dedicated eraser and then restores the previous tool and mode. B returns to the previous paint brush. Shift + drag or brackets adjust size.
- **Navigate.** Space + drag or middle drag pans. Wheel zooms at the cursor. Click the zoom percentage for presets. **100%** uses physical display pixels. Click the degree readout to reset rotation. Use Tab from the canvas to hide or restore panels.
- Alt + click samples the composite. X swaps colours and D resets them. Ctrl+Z undoes. Ctrl+Shift+Z or Ctrl+Y redoes.
- **Export PNG before closing or reloading.** Choose white paper or transparency. Layers and history live in memory only. The browser may still warn after export because a flattened PNG cannot recover the editable document.

The brush preview uses pressure from [Stroke Corpus by TheSevenPens](https://github.com/TheSevenPens/StrokeCorpus/blob/80fc94d266694e9a35f3e14d1f1343b0be839155/traces/smooth-pressure-change-intuosprolarge-2025-20261008-210456.json), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It takes every tenth pressure sample from the first stroke, rescales to 0–1024 and applies it along a synthetic curve using the painting engine.

See [painter verification and real-pen checklist](STUDIO-CHECKS.md). For a quick test in PowerShell, run `$env:STUDIO=1; node check.mjs 1,2.25`. The optional CORPUS, MUTATE, VISIBLE and INJECT settings below also work in painter mode. Use a fresh shell to return to tester checks.

## Pen Check

Open [index.html](index.html) in Chrome or serve this directory as a static site. For GitHub Pages, use the root of main. No build, packages, server or account required.

Hover and draw. Try all five brushes, then flip the pen to test the eraser (red ink). The left mouse button draws at fixed width. Touch only updates diagnostics. The graph holds the last four seconds ending at the latest sample. Samples/s counts delivered move readings, including coalesced samples. It depends on browser and page load. A still pen can send nothing.

If you see mouse or constant 0.5 pressure, check the driver and Windows Ink settings. A barrel button mapped to a click may draw in the air. Zero twist alone cannot establish support. Windows Chromium before 157 may repeat 0–179° twice per turn.

## Running checks

Use Node 24 and installed Chrome. Set `CHROME` to the executable path outside the default Windows installation. Run from this directory.

- `node check.mjs` runs scripted events and trusted CDP pen tests at six real browser scales. Pass a comma-separated subset like `1,2` to shorten the run.
- `$env:MUTATE=1; node check.mjs 1` also breaks one behavior at a time in the test tab.
- `$env:CORPUS='C:\path\to\StrokeCorpus'; node check.mjs 1` adds the [Stroke Corpus](https://github.com/TheSevenPens/StrokeCorpus) replay. Recordings by TheSevenPens, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Tests fit each path, quantize pressure for Windows and use host timestamps. The full replay files are external.
- `$env:VISIBLE=1; node check.mjs 2,3` measures visible Chrome. Add `$env:LONG=1` for an extra 610-frame sweep.
- In a fresh PowerShell 7 session on 64-bit Windows, `$env:VISIBLE=1; $env:INJECT=1; node check.mjs 2.25` injects two OS pen strokes. Leave the test window visible and in focus. The helper checks its process, title and target area.

Use separate shells for optional settings. See [verification notes](CHECKS.md) for results and remaining physical-tablet acceptance.
