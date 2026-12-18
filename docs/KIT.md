# Figure kit: what is in `site/src/ui`

Every part, live and in both themes, is at **`#/kit`** (`site/src/ui/KitGallery.tsx`). Import everything from `ui` (`import { IsoStage, IsoBlock, Packets } from '../../../ui'`). The look and the colour rules are in `docs/DESIGN.md` ("Figures", "Colour").

## Iso scenes

Coordinates are grid units: **x runs down-right, y runs down-left, z runs up**. Moving +x and −y by the same amount moves straight right on screen. SVG has no depth buffer: **draw far things first** (smaller x + y is further back; lower z before higher z). Wires before the blocks they join, packets after their wire.

Tones (`IsoTone`): `green blue violet orange amber red teal pink sand`. The first kit's names still work: `paper` = sand, `accent` = blue, `data` = violet. Each tone gives a fill (top), a shade (sides) and an ink (text). Use the module's tone or the data meanings in DESIGN.md (blue = the signal, violet = the companion, teal = baseline, orange = errors, green = kept or correct).

### Stage and building blocks

| Component | What it draws | Props (defaults) |
|---|---|---|
| `IsoStage` | The SVG, the faded iso paper grid, arrow markers | `label` (required), `width` 640, `height` 360, `unit` 26 (px per grid unit), `origin` [x, y] of grid (0,0,0), `canvas` true (the paper grid; hidden automatically inside the lesson stage card, which has its own), `zoom` 1 (>1 is closer), `fit` false (frame the content's bounds so the scene fills the stage, keeping the stage's shape; text scales with it, so pick `unit` for the text size you want. It frames shapes, and text by its font size rather than a measured width, moves only for a change over 1 %, and re-fits at most twice per paint, so it cannot loop. With an `IsoBounds` in the scene it frames that instead. Alone in a lesson's figure slot, `fit` also uses the slot's height: the SVG fills the slot and the content is framed into the band between the overlays (see "Stage box"), so a diagonal machine grows until it touches either axis, up to 2 px per unit; `width` and `height` then only set the units' scale), `pad` 16, `grid` 0 (dotted floor lines) |
| `IsoBlock` | A rounded box: fill top, shade sides, ink outline, bevel, flat shadow | `x y z` `w d h` (2, 2, 1), `tone` 'paper', `label`, `caption` (2nd line), `icon` (a lucide icon), `face` 'top' \| 'front' (front when there is an icon or caption), `sublabel` (under the block), `active` (lift + glow), `dim`, `glow`, `state` 'busy' \| 'fail' \| 'idle', `shadow` true |
| `IsoBounds` | Nothing visible: a fixed frame for `fit` | `points` (grid points to frame), `pad` 0 (px). With one or more in a `fit` stage, only they are framed, so packets, badges and labels that move near the edge never shift the camera. Use it when a scene animates at its edges or when several steps must share one framing |
| `IsoBox` | The bare shaded solid under every block-like part; children draw on top | `x y z w d h`, `tone`, `round` (px), `shadow`, `edge` (front corner line), `className` |
| `IsoCylinder` | Datasets, storage | `x y` (centre of base), `z`, `r` 1, `h` 1.4, `tone` 'violet', `rings` 0 (platter seams), `level` 0..1 (how full), `icon`, `label` (a pill), `pill` true, `labelIcon`, `glow`, `dim`, `shadow` |
| `IsoPlatform` | A low tray that holds things | `x y z w d` (4 × 3), `h` 0.32, `tone` 'sand', `children` |
| `IsoPerson` | One person (head, body with shoulders), feet at the point | `x y z`, `tone` 'blue', `size` 1, `dim`, `gesture` (a raised arm) |
| `IsoCrowd` | Rows of people, optionally on a platform | `x y z`, `rows` 3, `cols` 5, `count`, `gap` 0.7, `tones`, `size` 0.9, `platform` false |
| `IsoWire` | A wire with arrowheads, straight or one rounded elbow | `from to` (Point3), `elbow` 'x' \| 'y' (which axis first), or `points` (every corner), `arrow` 'end' \| 'start' \| 'both' \| 'none', `tone` (stroke in that ink), `dashed`, `active` (moving dashes), `dim`, `label` (pill at the middle) |
| `Packets` | Dots or squares travelling along a wire's route | same route props as `IsoWire`, `count` 3, `tone` 'orange', `shape` 'dot' \| 'square', `size` 4.5 px, `progress` 0..1 (you drive it: a train leaves at 0, all gone at 1) **or** loop with `playing` true, `stepKey` (restart per step), `duration` 2400 ms, `reverse` |
| `IsoBadge` | A value in a bordered pill with the pop shadow, pinned to a 3D point | `at`, `dx dy` (px offset), `value`, `icon`, `tone` (tinted pill), `leader` (line from the point), `size` 12 |
| `IsoGauge` | A bar in a pill: load, fullness, progress | `at`, `dx dy`, `value` 0..1, `tone` (default green < 60 %, amber < 85 %, red above), `icon`, `text` (default the percentage) |
| `IsoArrow`, `IsoLabel` | The first kit's arrow and caption, restyled | unchanged |
| `IsoPipeline` | A row of stations, the first kit's pipeline | unchanged; station `tone` now takes any `IsoTone` |

Helpers for custom parts: `useIso()` (gives `project` and `unit`), `boxFaces`, `isoCircle` (a circle in a grid plane), `toneClass(tone)` (class names that set `--t-fill/--t-shade/--t-ink/--t-dot`), `wireRoute`, `boxAnchor`, and `Pill` (the bordered caption pill with the pop shadow, at a screen point).

**Anchors: wires that meet their objects.** `IsoBlock`, `IsoCylinder` and every speech object have a static `anchor(props, side)` that returns the grid point where a wire meets them. Sides: `in` (the face toward the viewer's left, y + d), `out` (toward the viewer's right, x + w), `top`, and the hidden `back-in` / `back-out`. A row that reads left to right on screen runs +x and −y, so leave from `out`, enter at `in`, and route with `elbow="x"` (the target must sit at a larger x and a smaller y). Draw the objects first, then the wires and packets on top. Some objects pick a sensible height: the microphone's `in` is its grille and `out` the cable at the base; the talker's `out` is the mouth; the model's `in` is the bottom layer and `out` the top one.

```tsx
const mic = { x: 2.8, y: -0.6 }
const ribbon = { x: 4.4, y: -3.4, length: 3.2 }
const route = { from: IsoMicrophone.anchor(mic, 'out'), to: IsoWaveRibbon.anchor(ribbon, 'in'), elbow: 'x' as const }
<IsoMicrophone {...mic} label="microphone" labelIcon={Mic} />
<IsoWaveRibbon {...ribbon} progress={t} label="waveform" />
<IsoWire {...route} />
<Packets {...route} tone="blue" playing={playing} stepKey={step} />
```

**Motion.** Looping packets come from `usePlayhead({ key, playing, loop: true })`. Under reduced motion the playhead sits at 1, so looping packets freeze evenly spaced along the wire and `progress` packets show whatever you pass. Sound rings, busy pulses and blinking lights stop under reduced motion (CSS). Pass the lesson's `playing` and the step index (`stepKey`) so Pause and Replay work.

### Stage box: keeping a figure clear of the overlays

In a lesson, the readout chips and Replay/Pause float over the top of the stage card and the legend over its bottom-left. The figure slot (`.stage-figure`) spans the whole card, so a figure must leave those two bands clear.

```tsx
const { width, height, insetTop, insetBottom } = useStageBox()  // CSS px of the slot; all 0 outside a lesson
// clear area: y from insetTop to height - insetBottom
```

- The same insets are CSS variables on the stage card, `--stage-inset-top` and `--stage-inset-bottom`. The engine already pads `.stage-figure` by them, so HTML and chart figures stay clear with no work.
- A figure that wants the whole slot (a machine that should grow) must be a single `IsoStage` with `fit` and no sibling elements or positioned wrappers between it and the slot. It then fills the slot and frames itself into the clear band. Prefer `IsoBounds` so the frame does not move with packets and badges. A figure with a caption or controls next to the machine keeps the old behaviour: the machine takes the slot's width and its own aspect ratio.
- To frame something else yourself, use `frameViewIn(bounds, width, height, pad, insetTop, insetBottom)` from `ui/isoFit.ts`.
- Under 861 px wide or 640 px tall the overlays are back in normal flow and the insets are 0.

### Speech objects

All take `x y z`, `size` (scale, 1 = default), `tone`, `label` (the caption under the object, a bordered pill with the pop shadow), `pill` (true; false for plain text), `labelIcon` (a lucide icon in the pill), have a static `anchor(props, side)`, and draw a flat shadow.

| Component | Extra props |
|---|---|
| `IsoMicrophone` | `live` (sound rings) |
| `IsoSpeaker` | `playing` (rings from the woofer) |
| `IsoTalker` (a person speaking, hand raised) | `speaking` (rings pulse), default tone orange |
| `IsoLaptop` | `wave` (waveform on the screen), tone = screen colour |
| `IsoPhone` | tone = screen colour |
| `IsoGpu` | `busy` (glow + blinking), `spin` 0..1 (fan angle; drive it from a playhead) |
| `IsoServer` | `units` 5, `busy` (lights blink) |
| `IsoDocument` (transcript sheet) | `lines` 6, `highlight` (line indexes drawn in the tone's ink), `pages` 1 |
| `IsoWaveRibbon` (a waveform printed on a strip's top face, as symmetric bars like an audio editor) | `length` 4, `depth` 1, `samples` (−1..1; each bar is the loudest sample in its slice), `progress` 0..1 (bars fill in the tone from left to right) |
| `IsoSpecTile` (heat map on a slab) | `w` 3.2, `d` 1.8, `data` [time][frequency] 0..1, `progress` (columns after it fade) |
| `IsoTokenTray` | `tokens` (string[], required), `active` (lifted, green, glowing), `dimFrom` |
| `IsoModel` (layers as slabs) | `layers` 4, `w d` 2.4, `layerH` 0.34, `gap` 0.16, `active` (layer index, 0 = bottom), `names` (small pills beside each layer; they step sideways when layers are too close for them) |

### A minimal scene

```tsx
<IsoStage width={680} height={300} unit={30} origin={[120, 90]} label="A speaker's voice reaches the microphone and becomes a waveform.">
  <IsoTalker x={0} y={2} speaking={playing} label="you" />
  <IsoWire from={[1, 2, 0.6]} to={[3.4, 2, 0.6]} />
  <Packets from={[1, 2, 0.6]} to={[3.4, 2, 0.6]} tone="amber" playing={playing} stepKey={step} />
  <IsoMicrophone x={4} y={2} live={playing} label="microphone" />
  <IsoWaveRibbon x={5.4} y={0.5} length={3.4} progress={t} label="waveform" />
  <IsoBadge at={[7, 0.5, 1.6]} dy={-18} value="16 000 samples/s" />
</IsoStage>
```

## 2D kit (restyled, props unchanged)

`Waveform`, `Spectrogram`, `Spectrum`, `LinePlot` + `Legend`, `Bars`, `StackBar`, `Stat`/`StatRow`/`Estimate`, `Matrix`, `CellGrid`, `FeatureColumns`, `FrameStrip`, `TokenRow`, `Lattice`, `AlignView`/`DiffText`, `EditGrid`, `DecisionMap`, `Table`, `Verdicts`, `Mono`, `PipelineRecap`, `Callout`, `CodePanel`, `Figure`, `Scene`/`Source`, `Slider`/`Toggle`/`Segmented`/`Controls`, `.kit-btn`.

What changed in the look, so lesson text that names a colour or shape still matches:
- Axes and outlines are ink (`--stroke`), 1.5 px. Fills under curves, bands, bars and stack parts are the pastel fills (`--data-1-fill` blue for `accent`, `--data-2-fill` violet for `data`, sand for `ink`/`mute`); the curve lines keep their ink colours.
- Chart labels (band, marker, hline, spectrum peaks, the waveform's window label) are small bordered pills.
- Highlighted things (active token, frame, edit cell, recap station, selected bar, stat tiles, verdicts) get an ink border and the pop shadow. Path cells and the "on" controls are green.
- `TokenRow`: `accent` tokens are blue-filled, `data` pink, `error` orange with a strike.
- Sliders are a bordered track filled green up to the thumb; toggles and pressed buttons are green with the pop shadow.
- `SvgPill` (new): a bordered label pill for your own SVG charts (`x y text anchor size color`). Its default size is 11, and it never renders under 11 px.

## Readable text at any scale (`textScale.ts`)

Figure text never renders under 11 px (`MIN_TEXT_PX`), however far the SVG is scaled down. IsoStage, LinePlot, CellGrid and Lattice provide the SVG's rendered scale through the `TextScale` context and the `--svg-k` CSS variable, and the kit's label classes use `max(base, 11px / --svg-k)`.

- `useTextScale(ref)`: the rendered scale of your own SVG (rendered size over viewBox), updated on resize.
- `readable(size, k)`: a font size in viewBox units that renders at `size` or at 11 px, whichever is larger.
- `labelStride(positions, room)`: label every nth tick so labels never touch.

Labels can grow when a figure is drawn below full size, so re-check overlaps after changing a figure's size.

The 11 px floor covers the kit's HTML figure text too: captions (`.kit-fig-label`), slider and segment labels, slider values, `Cite` links, `TokenRow` index numbers, table headers and `AlignView` operation letters. A lesson's own HTML labels in the stage follow the same floor. In `LinePlot`, an x label at the origin moves right to clear a y label on the bottom line.

## Colours in lesson code

Only variables. In a figure use `toneClass('blue')` on a `<g>` and paint with `var(--t-fill)`, `var(--t-shade)`, `var(--t-ink)`, or `var(--t-dot)` for a small mark that must show on both canvases.
