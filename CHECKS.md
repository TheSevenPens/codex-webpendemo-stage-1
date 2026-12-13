# Verification · 13 December 2026

Pen Check tests what a browser receives from a tablet and how that input draws. The [evaluation checklist](https://docs.sevenpens.com/devnotes/build-a-pen-web-app/checklist) applies under All and Draw. Paint-only features and saving recordings are outside this tester.

## Evidence

On Windows with Chrome 159 and Node 24, ran `node check.mjs` with CORPUS and MUTATE set. All six scales passed (1, 1.25, 1.5, 1.75, 2, 3). The runner uses stock Chrome through a DevTools pipe, both script-created and trusted events. Results below distinguish code inspection from exercised paths.

| Item | Result and evidence |
| --- | --- |
| M0 | Simulated pass. Stage 1 trusted pressure, hover and contact before drawing. Physical pen pending. |
| M1 | Pass. surface.js observes device-pixel content size. Tested dimensions, resize and CDP screenshot checker patch at all six scales. Moving an open window across monitors is pending. |
| M2 | Pass. input.js handle reads the current rectangle once per event. surface.js point uses independent width and height ratios. Both corners and an interior fraction checked. |
| M3 | Pass. Floating positions through stamp. tests.js lines measured coverage centroids within 0.1 physical pixel at 12 angles including 44°, 45°, 46°. |
| M4 | Pass by inspection. Sidebar labels CSS position and display scaling. |
| M5 | Pass. Coalesced corner, empty-list fallback and Windows batches. |
| M6 | Pass. Touch reports only, right mouse ignored for drawing, competing pointer excluded, resting mouse then trusted pen tested. |
| M7 | Pass. Script and CDP barrel hover, contact without tip, lift and retouch. |
| M8 | Pass. Pixel probes exclude zero-pressure tails and include positive-pressure releases. |
| M9 | Pass. Cancel and unexpected capture loss discard active tile changes, no new position. |
| M10 | Pass. Both interruption tests check owner release and subsequent drawing. |
| M11 | Pass. Mid-stroke Clear suppresses following moves until lift. |
| M12 | Pass. Hover leaves ink PNG identical, leave hides outline. |
| M13 | Pass. Synthetic context menu cancelled. OS feedback with real hardware pending. |
| M14 | Pass. Computed touch-action checked on input surface. |
| M15 | Pass. One delivered move ages to zero after idle. Sidebar explains workload. |
| M16 | Pass by inspection. input.js warns for Windows Chromium below 157. Only 159 exercised. |
| M16b | Scripted pass. Button mask 32 shows eraser and red pixels. Physical eraser needed. |
| M16c | Pass. Barrel-held stroke across a buttons change has continuous ink. |
| M17 | Pass. 20% self-overlap and 36% after separate strokes within byte tolerance. |
| M18 | Pass. Same pressure ramp split 1 vs 100 gives identical pixels. Zero length cannot advance the distance loop. |
| M19 | Pass by inspection. brush.js has no clock input. Replay uses arrived. No separate delayed-second-point pixel comparison. |
| M20 | Pass by inspection. All modes consume the same sample loop. |
| M21 | N/A. No recording writer. |
| M22 | Pass. Expanded layout by 80 CSS pixels and drew in new space. Tiles are anchored to device pixels and retained when cropped. |
| M23 | Pass. Chrome launch flag sets real scale, no viewport emulation. |
| M24 | Partial. faults.js caught all 15 injected failures at every scale. This covers input, geometry, opacity, interpolation, eraser and graph, not every assertion. |
| M25 | Pass by inspection. Only the private 64×64 transfer canvas requests frequent reads. |
| M26 | Partial. Visible runs below. No measurement of physical display latency, GPU activity or every intermediate stage. |
| M27 | Pass. Commit releases rollback data and stamps at most the endpoint. Visible lift work under 1 ms on the short sweeps. |
| M28 | Partial. Geometry read before writes per event and ResizeObserver sizes canvas. A previous event can have pending CSS changes. No forced-layout trace captured. |
| M29–M34 | N/A. No document transforms, destructive erasing, user layers or undo. |
| M35 | N/A. No smoothing. finish stamps the last contact when needed. |
| M36 | N/A. No airbrush. |

## Other layer checks

- Surface and rendering. Pixel centres at +0.5, distance or gradient coverage, maximum alpha over saved opaque RGB and whole touched tiles including antialias bounds. No rectangle primitive. The screen checker verifies an inset patch, not every pixel. No independent full-frame recomposition oracle.
- Input. Capture attempted on down, no predicted samples, one readout refresh per animation frame, immediate ink and outline. The CDP sequence checks the first point, pressure, leaving and returning with capture, mouse hover, barrel-only and recontact. The OS helper targets a foreground test window only. At 225% subtracting the virtual desktop origin (0, −314) corrected a 314-device-pixel offset. Received trusted pressure, 30° tilt X, 225° twist and coalescing. Both tip and inverted eraser produced tip bit 1.
- Brush. Pixel probes test light taps, increasing diameter and axis direction. At 1×, all 130 recorded strokes from 17 files produced one connected region at half coverage. 48,565 rows include associated approach and departure lists. Driver coordinates are placed or converted to mm then fit to a 300 px span. Pressure rounds to the Windows 1/1024 grid. One stroke was paced in wall time, others accelerated with arrived timestamps. Only position, pressure, contact membership and timing are replayed. No claim about unmeasured channels or exact driver behavior.
- Recordings. The app has no recording or replay UI. Test replay is external. No app-level save comparison.

## Physical acceptance remains open

Follow [Layer 6, real-pen acceptance test](https://docs.sevenpens.com/devnotes/build-a-pen-web-app/6-live-input#real-pen-acceptance-test-required), P1–P13. Skip P14 because saving is out of scope. Try the resting mouse, slow diagonals and fast flicks, hover and leave, barrel before and during contact, light pressure, palm, edge and return, red eraser, twist and changing display scale. Also cross a faint opacity stroke, lean in different directions, lower the pen, rotate without leaning and check the graph for flat spots, steps and jitter. Report tablet, driver, OS, Chrome version and scale.

## Performance log

Visible Chrome 159 on Windows. bench.js sends three scripted moves per animation frame on a diagonal wave. Work includes synchronous dispatch, drawing submission and readout work. Delay is dispatch through return, excluding hardware, OS, compositor and scanout. A long interval exceeds 1.5 times the median rAF interval (16.7 ms). This proxy cannot detect every missed presentation. Timing is diagnostic and does not gate the functional PASS output.

| Build or brush | Scale | Work median / p95 ms | Dispatch median / p95 ms | Long intervals |
| --- | --- | --- | --- | --- |
| Surface only | 1–3 | 0.009–0.010 per tile headless | — | — |
| Pressure width before preview | 2 | 3.2 / 4.6 | 0.2 / 3.5 | 0 |
| Round preview, direct upload | 3 | 6.1 / 11.4 | 0.3 / 8.6 | 3 |
| Round preview, staged upload | 3 | 1.1 / 2.2 | 0.3 / 1.1 | 3 |
| Final width | 2 | 1.4 / 2.1 | 0.2 / 1.0 | 0 |
| Final opacity | 2 | 1.6 / 3.0 | 0.2 / 1.4 | 0 |
| Final direction | 2 | 1.6 / 4.8 | 0.3 / 1.0 | 0 |
| Final amount | 2 | 1.5 / 3.0 | 0.2 / 1.0 | 0 |
| Final twist | 2 | 1.7 / 2.3 | 0.4 / 1.0 | 0 |
| Final width | 3 | 1.3 / 1.8 | 0.2 / 0.8 | 0 |
| Final opacity | 3 | 1.5 / 1.8 | 0.2 / 0.8 | 0 |
| Final direction | 3 | 1.8 / 2.4 | 0.4 / 1.1 | 0 |
| Final amount | 3 | 1.6 / 2.2 | 0.3 / 1.0 | 0 |
| Final twist | 3 | 2.1 / 3.2 | 0.5 / 1.1 | 0 |

Final rows are isolated 90-frame repeats. At 3×, 200 rotating hover events averaged 0.023 ms each. A separate run overlapping other checks had 6.1 ms p95 for direction at 2× and 1/8 long intervals for width/opacity at 3×. The longest corpus contact lasted 7.16 seconds. In place of a 10-second recorded stroke, synthetic 610-frame width sweeps at 2× and 3× had work p99 of 5.2 and 4.5 ms, dispatch p99 of 1.3 and 1.7 ms and 1 and 18 long intervals respectively. Smoothness under load still needs real-pen assessment.
