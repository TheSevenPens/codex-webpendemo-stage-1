# Pen Check

Open [index.html](index.html) in Chrome or serve this directory as a static site. For GitHub Pages, use the root of main. No build, packages, server or account required.

Hover and draw. Try all five brushes, then flip the pen to test the eraser (red ink). The left mouse button draws at fixed width. Touch only updates diagnostics. The graph holds the last four seconds ending at the latest sample. Samples/s counts delivered move readings, including coalesced samples. It depends on browser and page load. A still pen can send nothing.

If you see mouse or constant 0.5 pressure, check the driver and Windows Ink settings. A barrel button mapped to a click may draw in the air. Zero twist alone cannot establish support. Windows Chromium before 157 may repeat 0–179° twice per turn.

## Checks

Use Node 24 and installed Chrome. Set `CHROME` to the executable path outside the default Windows installation. Run from this directory.

- `node check.mjs` runs scripted events and trusted CDP pen tests at six real browser scales. Pass a comma-separated subset like `1,2` to shorten the run.
- `$env:MUTATE=1; node check.mjs 1` also breaks one behavior at a time in the test tab.
- `$env:CORPUS='C:\path\to\StrokeCorpus'; node check.mjs 1` adds the [Stroke Corpus](https://github.com/TheSevenPens/StrokeCorpus) replay. Recordings by TheSevenPens, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Tests fit each path, quantize pressure for Windows and use host timestamps. No recordings bundled.
- `$env:VISIBLE=1; node check.mjs 2,3` measures visible Chrome. Add `$env:LONG=1` for an extra 610-frame sweep.
- In a fresh PowerShell 7 session on 64-bit Windows, `$env:VISIBLE=1; $env:INJECT=1; node check.mjs 2.25` injects two OS pen strokes. Leave the test window visible and in focus. The helper checks its process, title and target area.

Use separate shells for optional settings. See [verification notes](CHECKS.md) for results and remaining physical-tablet acceptance.
