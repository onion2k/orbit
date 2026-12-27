# Orbit — motion proof

An interactive browser prototype for exploring rolling-contact pattern generation.

## Run

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. To validate:

```sh
npm run build
npm test
```

## Try it

Choose a preset, then change the fixed path, moving gear, inside/outside contact, and tooth spacing. The mechanism is visible by default. Pause to inspect it; drag a colored pen point to change its position. Mechanism and pen changes restart the drawing. Increasing revolutions continues the existing trace; shortening below the current progress restarts it. Finish renders quickly in cancellable chunks while showing progress. Save PNG downloads the current artwork at 2048 × 2048 without the mechanism overlay.

The proof includes visible meshing tooth outlines, all eight path families, circle and oval moving gears, up to six colored pens, background colors, speed adjustment, and finite drawing durations. It has a desktop panel and a collapsible mobile control panel.

## Layers

Use **Add layer** to choose a preset for a fresh layer. Existing artwork stays in place. Select a row to edit that layer’s mechanism and pens; only its gear overlay and pen handles are shown.

- Duplicate copies settings, pens, visibility, opacity, the existing trace, and current drawing progress. Copies are independent.
- Rename the selected layer with its name field. Change its opacity without rebuilding the pattern.
- Drag rows to reorder them, or use Move up / Move down. The stack is displayed topmost first.
- Hide a layer to remove it from the composite and pause its drawing. Showing it resumes from the same progress when playback is running.
- Delete removes the selected layer and selects a neighbor. At least one layer is retained.
- Mechanism or pen edits restart only that layer. Increasing its duration continues its trace. Restart affects only the selected layer.
- Play and Finish affect unfinished visible layers. Completed layers remain still. Hidden layers are excluded from Finish.
- Save PNG composites the visible stack, including ordering and opacity, over the project background. It excludes gear overlays and pen handles.

The canvas uses one shared coordinate system and fits the visible artwork, so selecting a different layer does not change the view. Hiding or adding a larger outside mechanism can change the fit.

## Controls and full patterns

Every slider has a numeric input. Press Enter or leave the field to apply the value; Escape restores the current setting.

| Control | Range |
| --- | --- |
| Revolutions | Slider 1–250; numeric entry up to 10,000 |
| Gear radius | 8–240 (snapped to a compatible tooth count) |
| Tooth spacing | 4–36 |
| Oval aspect ratio | 0.20–1.00 |
| Corner rounding | 0.02–0.45 |
| Points / petals | 3–16 |
| Playback speed | 0.25×–64× |

**Use full cycle** selects the lap count needed to bring the full mechanism back to its starting pose: gear teeth divided by the greatest common divisor of the two tooth counts. This may be longer than the minimum repeat of a visually symmetric drawing. Completed drawings can be extended by increasing revolutions.

Clearance runs in a background worker. It checks only distinct mechanism configurations, avoiding redundant laps on long drawings. Finish limits tracing work per frame, and can be paused or canceled. The trace backing surface accommodates the wider outside-gear range without cropping it.

## Contact model and limits

The fixed path and moving gear have **rack-generated tooth flanks**. Both pitch curves have integer tooth counts at one shared arc-length pitch. Requested gear size snaps to the closest compatible tooth count (minimum eight teeth); the panel shows the effective radius, counts, and pitch. Tooth spacing adjusts both profiles together.

Tooth profiles are built from the envelope of straight rack flanks at a 30-degree pressure angle. Tooth depth is limited by local curvature, and the opposing profiles have backlash and extra root clearance. Inside motion uses an internal toothed ring; outside motion uses an external toothed path. The half-pitch offset puts moving teeth into fixed gaps. Their phase relationship persists over successive laps because both closed pitch lengths are whole multiples of the shared spacing.

The contact constraint still uses ideal no-slip rolling of pitch curves. Ellipse rotation is computed by integrating its support curvature radius over contact-normal angle. This is a kinematic tooth-meshing model, not a force, friction, or rigid-body dynamics solver. Noncircular pairs use an approximate rack-generated profile and are not guaranteed conjugate gears.

Polygon corners are rounded to maintain a continuous contact path. Sampled clearance checks cover both pitch surfaces and tooth outlines over the requested duration. Detected interference pauses drawing and suggests adjustment. The checks can miss narrow collisions; they are not continuous collision detection. Track and integration discretization introduce small numerical errors.

Mechanism teeth, pitch guides, and pen arms are excluded from PNG export. Changing tooth spacing or gear size restarts the current pattern.

The project intentionally has no editable project files, autosave, or undo yet. Those follow approval of the motion model. The PNG export captures current progress, with a solid background. Preset thumbnails are decorative placeholders.

## Source

- `src/geometry.ts`: arc-length tracks, ellipse contact mapping, pen trajectories, sampled collision checks.
- `src/teeth.ts`: matched pitch, rack-envelope tooth outlines, tooth phasing, and indexed tooth-clearance screening.
- `src/teeth.test.ts`: integer tooth counts, phase continuity, circular tooth engagement, and preset clearance.
- `src/playback.ts`: full-cycle arithmetic, clearance repetition limits, and bounded Finish steps.
- `src/playback.test.ts`: full-cycle pen closure, long-run clearance bounds, and Finish progression.
- `src/contact.worker.ts`: background mechanism clearance checks.
- `src/NumericSlider.tsx`: slider and exact numeric input controls.
- `src/layers.ts`: layer definitions, presets, independent copying, editing, ordering, and removal.
- `src/layers.test.ts`: independent edits and copies, metadata preservation, ordering, and deletion.
- `src/LayerEngine.ts`: per-layer trace caches, contact workers, progress, and compositing.
- `src/LayerPanel.tsx`: layer thumbnails, selection, visibility, names, ordering, and opacity.
- `src/drawMechanism.ts`: selected-layer gear and pen overlays.
- `src/main.tsx`: interactive canvas, controls, animation, pen dragging, and PNG export.
- `src/geometry.test.ts`: perimeter, ellipse contact, no-slip velocity, finite paths, and clearance tests.
