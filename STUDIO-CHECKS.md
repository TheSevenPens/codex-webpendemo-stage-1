# Pen Studio verification · 13 December 2026

[Pen Studio](paint.html) is the Part 2 continuation of [Pen Check](index.html), a small browser painter with a fixed 4000 × 3000 document. All, Draw and Paint checks apply. The original tester and its [stage 1 results](CHECKS.md) remain separate. The two apps share contact, position and angle helpers. The painter extends the round-brush rasterizer and tile model with transparent layers, document coordinates and history.

## Workspace follow-up for [#78](https://github.com/TheSevenPens/devnotes/issues/78) and [#79](https://github.com/TheSevenPens/devnotes/issues/79)

The seven-scale run passed with the workspace changes, 16 negative controls per scale and the 1× corpus workload. The workflow imports a sketch, lowers opacity, locks it, draws above it, reorders layers, hides the sketch and decodes a transparent PNG. Tests cover 20% crossing opacity, 36% on a second stroke, independent duplicate edits, alpha lock, thumbnails, dedicated and temporary erasing, and undo. A separate 4000 × 3000 JPEG used 2,961 tiles (46.3 MiB of tile payload) and undid in one step within the history budget.

Use `$env:LIVE=1` with the server running at http://127.0.0.1:5500/ to repeat the browser run over HTTP. Pen Studio passed at 225% and Pen Check at 100%. The pressure test used two panel widths, dragged the endpoints by pen and mouse to 10% and 80%, and checked painted diameters of 0, 16 and 32 pixels at 5%, 45% and 80% input. The editor uses the same rasterizer on private tiles. See the README for recording credit.

Visible Chrome at 225% recorded the following p95 synchronous work for three moves per frame. All eight sweeps had zero frame intervals over 25 ms. Thumbnails update after commit. The sweep excludes the deferred thumbnail work and is not a measure of pen-to-screen latency.

| Brush | Fit (ms) | 200% (ms) |
| --- | ---: | ---: |
| Round | 4.2 | 2.9 |
| Round with thumbnails disabled | 3.5 | 3.9 |
| Pencil | 4.1 | 3.1 |
| Airbrush | 6.0 | 2.3 |

The original #75 results below describe the earlier build. The live pressure history now belongs to Pen Check. The painter adds stroke opacity and an undoable layer clear. Hardware eraser switching still needs verification with a tablet.

## Reproduce

From this folder, use a fresh PowerShell session with Node 24 and Chrome installed. No dependencies. The runner opens a temporary profile per real Chrome scale. Set CHROME for a different executable. Use the local checkout of [Stroke Corpus](https://github.com/TheSevenPens/StrokeCorpus) described in the README, or omit CORPUS to skip those specific checks.

```powershell
$env:STUDIO=1
$env:MUTATE=1
$env:CORPUS='C:\path\to\StrokeCorpus'
node check.mjs 1,1.25,1.5,1.75,2,2.25,3
```

For timing, in a fresh shell set STUDIO and VISIBLE to 1 and run `node check.mjs 2.25,3`. For Windows pen injection also set INJECT to 1 and use `node check.mjs 2.25` with PowerShell 7 and a visible foreground test window. See [README](README.md) for precautions. Timing is logged separately from correctness.

## Outcomes

Windows Chrome 159 passed the seven-scale run, including all 16 negative controls at each scale. The runner uses scripted events, an injected clock, trusted CDP pen events and a screenshot of a known patch. The optional Windows run at 225% delivered 31 trusted pen events with pressure, tilt X 30°, twist 225° and up to 15 grouped readings. Inverted eraser input arrived as tip again. Eraser bit 32 is tested with scripted events. Pen Check regression runs also passed at 1× and 2.25× with 15 mutations each.

| [Guide checklist](https://docs.sevenpens.com/devnotes/build-a-pen-web-app/checklist) | Finding and evidence |
| --- | --- |
| M0 | Pass for shared input foundation and synthetic input. Physical painter pending. |
| M1 | Pass. view.js observes the device pixel box. The 100% screenshot patch matched at all seven scales. Live cross-monitor change pending. |
| M2 | Pass. paint.js handle reads current geometry, pen.js uses independent width/height ratios, view.js applies the inverse. |
| M3 | Pass by inspection. Floating positions to rasterization, half-pixel centres. Integer snapping applies to view translation at whole zoom and quarter turns. |
| M4 | Pass. No precision claims or position rounding in the input path. |
| M5 | Pass. studio-input.js checks a coalesced L with blank diagonal midpoint. |
| M6 | Pass. Touch and right mouse ignored. A second pointer cannot interrupt. |
| M7 | Pass. Barrel-only hover and two pressure contacts with one down/up pair. |
| M8 | Pass. Trusted release beyond last contact leaves no tail. Positive pen release handled in paint.js. |
| M9 | Pass. Cancel and capture loss restore pre-stroke tiles. |
| M10 | Pass. Both tested for cleared stroke state. |
| M11 | N/A. No Clear operation. Undo and layer edits guarded during contact. |
| M12 | Pass by inspection. Leave, blur and cancellation hide the CSS outline. |
| M13 | Pass by inspection. Context menu blocked on pad. |
| M14 | Pass by inspection. studio.css disables touch gestures over pad. |
| M15 | N/A. No hardware rate readout. |
| M16 | N/A. Brushes use tilt, no twist-based painting. |
| M16b | Scripted pass. layer-tests.js checks transparency and lower-layer colour. |
| M16c | Pass by inspection. Contact is decided from bits and pressure. Brush and erase mode are chosen once on contact. |
| M17 | Pass by inspection. Round and pencil retain maximum coverage per stroke. Air intentionally builds up. |
| M18 | Pass by inspection. paint.js carries the remaining distance from the previous dab, using the short radius. |
| M19 | Pass by inspection. Only airbrush uses time. Per-sample exponential smoothing. |
| M20 | Pass by inspection. One owner and mapped input loop for all three brushes. |
| M21 | N/A. No recording writer. |
| M22 | Fixed document by design. Resize retains the document point at the viewport centre. |
| M23 | Pass. Native Chrome scale flag. |
| M24 | Partial. studio-faults.js caught all 16 in-memory faults including broken mapping, smoothing, erasure, history, clock, texture and export. Not every individual assertion has a mutation. |
| M25 | Pass. Only a private transfer tile uses frequent reads. No canvas readback in the interactive drawing path. |
| M26 | Partial. See timings below, including airbrush budget misses. |
| M27 | Pass for baseline round commit. History swaps touched tiles. Optional taper recomputes affected tail tiles and searches earlier dabs for crossings, so very long tapered strokes can cost more. |
| M28 | Partial. Geometry read before writes in each event. No forced-layout trace across events. |
| M29 | Pass. studio-tests.mjs V1–V3 and V7 check inverse, anchor and pen landing through rotated/flipped view. |
| M30 | Pass. V4, V5 and V9 test a quarter turn, crisp enlarged squares, smooth reduction and actual 300 × 200 screenshot pixels. At 100% choose 0° or a quarter turn for exact alignment. Other angles below 200% use smooth sampling. |
| M31 | Pass. V6 and tool-tests.js V8 check transformed direction and a tilted mark through 90°. The preview stays oriented in screen coordinates. |
| M32 | Pass. L1–L2 test half opacity on white and erasure over blue before and after lift. |
| M33 | Pass. L3 compares the stationary airbrush centre before and after commit at 70% layer opacity. No separate stroke-opacity control. |
| M34 | Pass. L4–L6 and long-session comparison below. |
| M35 | Pass. pressure-tests.js Q1–Q6 test curve, both smoothers, last-contact recovery, taper and minimum, zero ink inside dead zone. |
| M36 | Pass. T1 steps the clock by 100 ms with no moves. Darkening at the centre rose from 43 to 137 levels. T2–T4 also check pencil stretch, document grain, sampling without painting and a decoded full-size PNG pixel. |

## Recorded input and memory

At 1×, studio-corpus.js used 130 strokes from 17 recordings (48,565 rows with associated hover lists). Each produced a history entry with position and pressure smoothing at 72% and 63%. The driver paths are placed and fit to a 300-pixel span, pressure rounded to the Windows grid, and contact membership comes from the file. Host arrival times are retained in milliseconds. Playback is accelerated, air lists delimit strokes, and round smoothing ignores elapsed time. This is a brush test, separate from the DOM tests. TheSevenPens, Stroke Corpus, CC BY 4.0. Only the preview pressure samples described in the README are bundled.

A second workload repeated the first 50 strokes four times across three layers with different offsets and opacity changes. Compared every stored tile byte, visibility, order and opacity after 50 undos and 50 redos. A 60 px mark cost 49,152 history bytes. Default budget 192 MiB or 1,000 entries, whichever binds first. The stage 5 workload fit without eviction. The final stress test temporarily used 12 MiB to force eviction. History including test setup after each set held 68, 119, 166 and 157 entries, with 64 total evictions and 12,468,480 accounted bytes at the end. These are payload estimates, excluding JS object and GPU memory. Large edits can evict more history. No fixed undo depth is guaranteed for arbitrary paintings.

## Speed log

Visible Chrome on Windows. Each cell lists Fit / 200% zoom, in ms. studio-bench.js uses three scripted moves per frame over a diagonal wave, 90 measured frames after six warm-up frames. Work covers synchronous event handling and submission. It excludes asynchronous graph rendering, stationary spray ticks, GPU completion and hardware latency. Long intervals are requestAnimationFrame gaps over 25 ms. Runs below had zero such gaps. Fit was about 44% at 225% scaling, 59% at 300%.

| Stage | Display | Median work | p95 work | p95 single dispatch | Lift |
| --- | --- | --- | --- | --- | --- |
| 4 view | 225% | 1.9 / 0.7 | 3.7 / 2.0 | 1.2 / 0.7 | 0.1 / 0.4 |
| 5 layers | 225% | 2.3 / 0.8 | 4.5 / 2.2 | 1.5 / 0.8 | 0.6 / 0.3 |
| 6 pressure | 225% | 1.8 / 1.2 | 3.5 / 2.5 | 1.2 / 0.9 | 0.3 / 0.1 |
| 7 round | 225% | 1.0 / 0.8 | 4.5 / 1.3 | 1.5 / 0.5 | 0.2 / 0.1 |
| 7 pencil | 225% | 1.3 / 1.6 | 4.5 / 3.6 | 1.5 / 1.2 | 0.9 / 0.5 |
| 7 airbrush | 225% | 1.8 / 0.8 | 5.2 / 2.0 | 1.8 / 1.4 | 0.5 / 0.7 |
| 7 round | 300% | 2.1 / 0.9 | 3.6 / 2.7 | 1.3 / 0.9 | 0.3 / 0.1 |
| 7 pencil | 300% | 1.8 / 0.9 | 4.9 / 3.1 | 2.0 / 1.1 | 0.2 / 0.1 |
| 7 airbrush | 300% | 2.2 / 1.0 | 5.1 / 2.1 | 1.9 / 1.0 | 0.4 / 0.6 |

Airbrush exceeded the 5 ms target at Fit. PF6 at 225% took 0.36 ms for 16 repeated 64² CPU tile compositions and 0.2 ms to finalize history after a long diagonal. PF7 with forced readback after each redraw took 34.5 / 35.2 ms for clipped / full display at 225%, 60.4 / 62.3 ms at 300%. This test showed little clipping benefit. The app avoids those synchronous reads.

## Physical acceptance pending

The real-pen result from #73 applies to the tester only. For this painter, run [Part 1 P1–P13](https://docs.sevenpens.com/devnotes/build-a-pen-web-app/6-live-input#real-pen-acceptance-test-required) where applicable, expecting actual erasure and no twist brush. Run [Part 2 RP1–RP10](https://docs.sevenpens.com/devnotes/build-a-pen-web-app/painter/4-brushes-and-tools#real-pen-test-required).

Check cursor zoom, tilted pencil at 90°, tip alignment after rotation and flip, strong smoothing, 10% dead zone, two seconds of stationary spray, erasing through two layers, ten undo/redo operations, fast long strokes at Fit and zoomed in, and opening the exported PNG. Physical tablets, monitor transitions and macOS remain unverified for the painter.
