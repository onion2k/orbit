# Orbit — GPU material studio

An interactive browser prototype for rolling-contact patterns rendered as ink or raked Zen Garden sand.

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

Choose a preset, then change the fixed path, moving gear, inside/outside contact, and tooth spacing. The mechanism is visible by default. Pause to inspect it; drag a colored pen point to change its position. Mechanism and pen changes restart the drawing. Increasing revolutions continues the existing trace; shortening below the current progress restarts it. Finish renders quickly in cancellable chunks while showing progress. Save PNG renders the current material scene at 2048 × 2048, including the selected drawing style and sand texture, without the mechanism overlay.

The proof includes a WebGPU canvas with automatic WebGL2 fallback, live ink and raked sand, visible meshing tooth outlines, all eight path families, circle and oval moving gears, up to six colored pens, background colors, speed adjustment, and finite drawing durations. It has a desktop sidebar and a canvas-first phone layout with a bottom toolbar for Layers, Pattern, Pens, and Project. Phone settings open in compact, expandable panels without resizing the canvas; playback remains on the drawing screen.

## GPU rendering and materials

The studio uses Three.js WebGPURenderer, which prefers WebGPU and automatically falls back to WebGL2. Both backends use the same scene, materials, lighting, gear overlays, layer stack, and PNG export. See the [renderer documentation](https://threejs.org/docs/pages/WebGPURenderer.html).

**Ink is the default** on first load and for new layers. Choose **Zen Garden** or **Ink** independently for each layer. Zen Garden rakes shaded channels with raised sand banks into a textured surface. Rake width and groove depth are adjustable per layer; Sand color applies to the whole garden. The garden surface appears while any sand layer is visible; hiding all sand layers restores paper. Each rake stroke has five parallel furrows. Switching styles and changing rake controls preserve sampled paths and drawing progress. Older single-groove gardens migrate to the wider rake automatically. Older wire projects load as Ink with their paths and positions intact.

The canvas uses an overhead orthographic view, with draggable pen handles. Only the selected mechanism is shown. Cogs use translucent blue and amber plastic with bevelled edges, a visible fixed-track rim, a moulded hub, and pen rims. Editing handles and tooth outlines share one overlay pass so translucent bodies do not obscure them.

Zen Garden adapts the five-tine height profile from `clockwork/src/finishes.ts`. Flat, slightly overlapping rake marks use directional relief shading and cavity shadows; newer marks level older furrows at crossings. Fine grain and soft mottling stay aligned to the surface and use mipmaps. Ink and sand share explicit painter ordering, so layer order and opacity work consistently. This is a visual relief effect rather than a granular physics simulation.

Under **Graphics compatibility**, choose WebGL2 explicitly when needed. `?renderer=webgl` also forces that backend for testing. Backend changes preserve paths and progress. A readable error and retry action appear if graphics initialization fails. A WebGPU device failure also attempts WebGL2 fallback.

The live canvas uses the device pixel density up to 4×, with an eight-million-pixel budget to bound display buffers. Ink has a minimum screen width of 1.25 CSS pixels when zoomed out; a vertex-shader adjustment changes stroke coverage without changing sampled paths or rebuilding geometry. Ink and sand use unlit color with no tone mapping or cast shadows; groove shading is part of the sand material.

The rendering library is loaded lazily. Lighting uses a generated room environment, with no external image assets. Export uses an isolated GPU renderer, an offscreen target, and asynchronous pixel readback, including backend-specific row orientation, then encodes a PNG. Export render passes never alter the live canvas state. It does not export a screenshot of the interface or the thumbnail canvases.

## Layers

Use **Add layer** to choose a preset or a **Blank layer**. New layers are placed at the current view center, with snapping applied when enabled. A blank layer shows its mechanism but stays empty until **Draw layer** is pressed, even while other layers play or finish. Existing artwork stays in place. Select a row to edit that layer’s mechanism and pens; only its gear overlay and pen handles are shown.

- Duplicate copies settings, pens, visibility, opacity, the existing trace, and current drawing progress. Copies are independent.
- Rename the selected layer with its name field. Change its opacity without rebuilding the pattern.
- Drag rows to reorder them, or use Move up / Move down. The stack is displayed topmost first.
- Hide a layer to remove it from the composite and pause its drawing. Showing it resumes from the same progress when playback is running.
- Delete removes the selected layer and selects a neighbor. At least one layer is retained.
- Mechanism or pen edits restart only that layer. Increasing its duration continues its trace. Restart affects only the selected layer.
- Play and Finish affect unfinished visible layers. Completed layers remain still. Hidden layers are excluded from Finish.
- Save PNG composites the visible stack, including ordering and opacity, over the project background. It excludes gear overlays and pen handles.

## Canvas movement and placement

The canvas view and each layer’s ring position are independent. A layer stores a world-space X/Y position; its sampled paths remain in local coordinates. Repositioning moves the existing artwork and mechanism together without clearing progress or restarting other layers.

- Drag empty canvas in **Pan canvas** mode to move the view. Wheel zoom and the zoom buttons change magnification.
- Drag the blue fixed ring directly to reposition the selected layer, or choose **Move ring** and drag anywhere on the canvas.
- Dragging colored pen handles still edits the pens. Hold **Space** while dragging, or use the middle mouse button, to pan temporarily.
- Use the selected layer’s **Ring position** X/Y fields for exact coordinates. **Center ring in view** places it at the current working view center.
- **Show grid** displays a world-aligned guide. **Snap to grid** aligns ring placement and numeric edits at 10, 25, 50, or 100-unit intervals. Panning never moves the grid relative to artwork.
- **Fit all** frames the visible layer mechanisms. The view no longer automatically recenters when layers change.
- PNG export fits all visible artwork, independent of live pan and zoom. Empty blank layers, grid guides, and mechanisms are excluded from export framing and image output.

Changing a blank layer’s preset or mechanism keeps it blank until Draw layer is pressed. Duplicates copy their position independently along with the artwork and progress.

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

Clearance runs in a background worker. It checks only distinct mechanism configurations, avoiding redundant laps on long drawings. Finish limits tracing work per frame, and can be paused or canceled. The camera fits the visible mechanisms, including the wider outside-gear range.

## Contact model and limits

The fixed path and moving gear have **rack-generated tooth flanks**. Both pitch curves have integer tooth counts at one shared arc-length pitch. Requested gear size snaps to the closest compatible tooth count (minimum eight teeth); the panel shows the effective radius, counts, and pitch. Tooth spacing adjusts both profiles together.

Tooth profiles are built from the envelope of straight rack flanks at a 30-degree pressure angle. Tooth depth is limited by local curvature, and the opposing profiles have backlash and extra root clearance. Inside motion uses an internal toothed ring; outside motion uses an external toothed path. The half-pitch offset puts moving teeth into fixed gaps. Their phase relationship persists over successive laps because both closed pitch lengths are whole multiples of the shared spacing.

The contact constraint still uses ideal no-slip rolling of pitch curves. Ellipse rotation is computed by integrating its support curvature radius over contact-normal angle. This is a kinematic tooth-meshing model, not a force, friction, or rigid-body dynamics solver. Noncircular pairs use an approximate rack-generated profile and are not guaranteed conjugate gears.

Polygon corners are rounded to maintain a continuous contact path. Sampled clearance checks cover both pitch surfaces and tooth outlines over the requested duration. Detected interference pauses drawing and suggests adjustment. The checks can miss narrow collisions; they are not continuous collision detection. Track and integration discretization introduce small numerical errors.

Mechanism teeth, pitch guides, and pen arms are excluded from PNG export. Changing tooth spacing or gear size restarts the current pattern.

Save project downloads a versioned `.orbit` JSON file. Open project restores every layer (including blank/hidden layers), order, positions, pens, materials, opacity, drawing progress, background, grid, and canvas position/zoom. Restored projects start paused. Autosave writes locally every second and when the tab is hidden or closed; it restores on reload. Storage errors are shown with a reminder to save a portable file. Recovery retains the project from before the last successful file open. Invalid or unsupported files leave the current work untouched. Undo and redo cover the last 100 edits in this session. Use Ctrl or Command + Z to undo and add Shift to redo. Restoring an edit pauses drawing. Opening a project or refreshing clears history.

Project files store deterministic mechanism settings and traced distances instead of GPU buffers; paths regenerate after contact checks. Autosave belongs to this browser and origin, so use project files for transfers or durable backups. The PNG export captures current progress and the overhead view, with a solid background. Preset thumbnails are decorative placeholders.

## Source

- `src/geometry.ts`: arc-length tracks, ellipse contact mapping, pen trajectories, sampled collision checks.
- `src/teeth.ts`: matched pitch, rack-envelope tooth outlines, tooth phasing, and indexed tooth-clearance screening.
- `src/teeth.test.ts`: integer tooth counts, phase continuity, circular tooth engagement, and preset clearance.
- `src/playback.ts`: full-cycle arithmetic, clearance repetition limits, and bounded Finish steps.
- `src/playback.test.ts`: full-cycle pen closure, long-run clearance bounds, and Finish progression.
- `src/contact.worker.ts`: background mechanism clearance checks.
- `src/NumericSlider.tsx`: slider and exact numeric input controls.
- `src/layers.ts`: layer definitions, presets, blank-layer state, placement, independent copying, editing, ordering, and removal.
- `src/layers.test.ts`: independent edits and copies, metadata preservation, ordering, and deletion.
- `src/LayerEngine.ts`: renderer-independent sampled paths, per-layer contact workers, and drawing progress.
- `src/LayerPanel.tsx`: layer thumbnails, selection, visibility, names, ordering, and opacity.
- `src/pathSampling.ts`: deterministic incremental sampling and tube ring frames.
- `src/TubeStream.ts`: append-only tube buffers with shared boundaries between chunks.
- `src/CogMechanism.ts`: tinted plastic cog bodies, fixed-track rims, moulded details, and consistently ordered editing handles.
- `src/CogMechanism.test.ts`: plastic properties, ring openings, handle ordering, and mirrored rolling-contact alignment.
- `src/StudioRenderer.ts`: dual-backend GPU scene, lighting, material paths, gear overlays, camera projection, picking, and PNG readback.
- `src/appearance.ts`: ink and sand style settings and stacking heights.
- `src/sandProfile.ts`: Clockwork-derived five-tine height profile and reference shading checks.
- `src/SandMaterial.ts`, `src/SandStream.ts`, and `src/SandStream.test.ts`: five-tine relief shading, overlapping rake marks, bounded incremental geometry, and continuity checks.
- `src/InkMaterial.ts`, `src/renderQuality.ts`, and `src/renderQuality.test.ts`: native-density display rendering, bounded buffers, and readable ink without resampling artwork.
- `src/placement.ts` and `src/placement.test.ts`: snapping, placement, world bounds, fit, grid density, zoom, and blank-layer regression checks.
- `src/LayerPosition.tsx`: exact ring coordinates and placement in the current view.
- `src/renderModel.test.ts`, `src/pathSampling.test.ts`, and `src/TubeStream.test.ts`: path preservation, bounded geometry, tube frames, and incremental buffer joins.
- `src/main.tsx`: controls, playback, renderer lifecycle, pointer editing, and export actions.
- `src/project.ts` and `src/project.test.ts`: versioned project schema, validation, autosave recovery, and trace restoration checks.
- `src/geometry.test.ts`: perimeter, ellipse contact, no-slip velocity, finite paths, and clearance tests.

## Sampling limits

Paths are sampled independently of rendering frames, with a base pitch-travel step of 1.25 units. Very long unique cycles use a coarser step to bound each pen to approximately 100,000 samples. Exact duplicate consecutive points are omitted. The renderer appends tube rings in fixed-size buffer chunks instead of rebuilding the full path each frame.

Identical complete cycles reuse the existing path geometry. Repeated laps continue moving the mechanism but do not redraw an identical trajectory. Finish can skip these redundant repetitions once the unique cycle is rendered. This also bounds storage for 10,000-lap drawings.

## GitHub Pages

Live app: https://onion2k.github.io/orbit/

Pushes to `main` run tests, build, and deploy through `.github/workflows/deploy.yml`. The production Vite base is `/orbit/`; the development server remains at `/`. To preview the production build locally, run `npm run build` followed by `npx vite preview` and open `http://localhost:4173/orbit/`.

Autosave is local to each browser and origin. Use Save project and Open project to move a study from localhost to the hosted app or between desktop and mobile.

## Mobile studio

Phone controls start closed to maximize drawing space. Use the bottom toolbar to open Layers (including positions, grid, and mechanism visibility), Pattern (materials and mechanism), Pens (pens, paper, and graphics options), or Project (save/open/recovery). Settings panels scroll independently; the expand button reveals more controls, and the close button returns to drawing. Portrait, landscape, browser viewport changes, and device safe areas are supported.

One finger follows the selected Pan canvas / Move ring tool or edits a pen handle. Two fingers always pan and pinch zoom the view without moving a layer. Lifting one finger waits until the gesture ends, so it cannot accidentally drag a ring or pen. Tapping a pen selects it without restarting; dragging it restarts only its layer.

## Interface

The UI uses the platform system font, white and grey surfaces, and blue selections and actions. Header actions, playback, navigation, and layer tools use a shared SVG icon set. Settings are grouped into cards with consistent labels, numeric fields, color controls, and spacing. Mobile panels remain compact and expandable; the desktop uses the same controls in a scrolling sidebar.
