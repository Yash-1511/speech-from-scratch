# Design system: "Workbench paper"

The course looks like a well-kept workbench: warm paper, inked outlines, pastel parts and one machine in the middle of every page that you can watch work. Every page uses the same frame, so a learner only learns the layout once.

This file is the source of truth for colour, type and layout. `site/src/styles/tokens.css` implements it; components read only the variables.

## Principles

1. **The figure is the lesson.** The stage card is the biggest thing on the page and its figure is drawn as objects (a microphone, a waveform ribbon, a model block, a token tray), not as a bare plot, wherever an object helps. Charts still keep their numbers to scale.
2. **Ink and paper.** Panels and figure parts have a 1.5 px ink outline. Things you press, and things that stand on the figure, cast a hard offset shadow (`--pop-shadow`); panels cast only a soft one.
3. **Colour means something.** Each tone has a fill (pastel), a shade (the darker band on an iso block's side) and an ink (text and strokes on that fill). Modules own one tone each. Data colours keep the meanings below in every lesson.
4. **Same frame everywhere.** Top bar, course tree, stage card, step rail box, step card, bottom card. Nothing moves when you step.
5. **Motion explains.** Packets travel along wires, values tick, bars grow: motion shows what the step says, derives from the step index and stops under reduced motion.

## Type

- **Switzer** for text and **Supreme** for titles and headings (`--font-display`: h1-h3, step titles, the logo, at 700), both from Fontshare (ITF Free Font License: free for commercial web use); **Google Sans Code** for code, keys and figure numbers. Body bold is 600. The maintainer chose this pairing on 2026-12-18.
- Sizes (desktop): body 13.5 px / 1.65, step prose 14 px / 1.7, lesson title 30 px / 700, step title 20 px / 700, labels 11 px / 600 (no text anywhere in a figure or its controls renders under 11 px; see docs/KIT.md), uppercase, letter-spacing 0.06em.
- A **key term** in prose (`<b>` in step bodies) gets a marker highlight: `background: linear-gradient(transparent 58%, var(--mark) 58%)`, weight 700.

## Colour

### Surfaces and ink
| Token | Light | Dark |
|---|---|---|
| `--bg` page | `#f4ebe0` | `#0b0c11` |
| `--bg-raised` panel | `#f9f2e8` | `#111318` |
| `--bg-surface` inset, chip | `#f6eee3` | `#171a21` |
| `--bg-surface-hover` | `#efe5d8` | `#1e222b` |
| `--canvas` stage background | `#f7efe4` | `#0e1015` |
| `--canvas-grid` iso grid lines (40×20 hairline cells, faded out from the middle by a soft ellipse) | `rgba(168,145,111,0.34)` | `rgba(255,255,255,0.07)` |
| `--ink` | `#1d1b18` | `#f2f3f5` |
| `--ink-soft` | `#34302b` | `#c9ccd3` |
| `--ink-mute` | `#6f6961` (≥4.5:1 on panel) | `#8f95a1` |
| `--line` panel border | `#ddd3c5` | `#23262d` |
| `--line-strong` control border | `#c6bbac` | `#343844` |
| `--stroke` figure ink outline | `#1d1b18` | `#e8e9ec` |
| `--mark` key-term highlight | `#cfe3b2` | `rgba(98,210,111,0.28)` |

### Tones (fill / shade / ink)
Light values first, dark after the slash. In dark mode fills drop to deep tints and the ink becomes the light colour.

| Tone | fill | shade | ink |
|---|---|---|---|
| green | `#cfe3b2` / `#1f3b1c` | `#a9cf8a` / `#2a5a26` | `#24521c` / `#b6edba` |
| blue | `#c9dcf4` / `#16263d` | `#9dbde6` / `#1f3a5f` | `#1f4f8a` / `#b7d7f8` |
| violet | retired: no purple anywhere (maintainer, 2026-12-18). `--tone-violet-*` are aliases of pink. | | |
| orange | `#fcdcbd` / `#3d2414` | `#f3b98a` / `#5c3520` | `#9a4a1c` / `#ffc8a4` |
| amber | `#fbe5bd` / `#3a2d10` | `#efc77a` / `#5a4516` | `#7a5208` / `#f6d58f` |
| red | `#f6cfc7` / `#3d1716` | `#eaa69a` / `#5e2220` | `#8f2a22` / `#ffb1aa` |
| teal | `#cdeae5` / `#12302d` | `#94d1c7` / `#1d4a45` | `#1d7066` / `#a8e6dc` |
| pink | `#f6d3df` / `#3b1828` | `#e9a9bf` / `#5a2540` | `#a83a58` / `#ffb8cc` |
| sand | `#efe3d0` / `#24211c` | `#dccbb0` / `#34302a` | `#5c564e` / `#d8d2c8` |

Variables: `--tone-<name>-fill`, `--tone-<name>-shade`, `--tone-<name>-ink`.

### Roles
- **Primary action** (Next, active nav, current lesson, current step dot): green fill, ink text, ink border, `--pop-shadow`.
- **Step kind badge** in the step card: problem red, idea green, predict pink, try blue, case teal, myth orange, check amber, recap sand.
- **Data colours** keep their meanings and existing names, so lessons need no rename:
  - `--data-1` the signal or main data: blue ink. `--data-1-fill` blue fill.
  - `--data-2` the companion series: pink (rose) ink. `--data-2-fill` / `--data-2-tint`.
  - `--data-3` a third series or a baseline: teal ink. `--data-3-fill`.
  - `--data-warn` errors, misses, dropped items: orange ink. `--data-warn-fill` / `--data-warn-tint`.
  - `--data-ok` kept, correct, passed: green ink. `--data-ok-fill`.
  - `--heat-0..4` spectrogram ramp: paper → amber → orange → rust → deep brown (light); near-black → deep brown → rust → amber → cream (dark).
- **Accent** (`--accent`, `--accent-solid`, `--accent-tint`, `--accent-text`) stays for links, focus and inline marks: blue ink in light, light blue in dark. Filled primary controls use the green role above.

### Module tones
| # | Module | Tone |
|---|---|---|
| 01 | Sound | amber |
| 02 | Text | teal |
| 03 | How models learn | green |
| 04 | Turning sound into text | orange |
| 05 | Encoders | blue |
| 06 | Data at scale | teal |
| 07 | Training at scale | pink |
| 08 | How the labs did it | red |
| 09 | Build your model | sand |
| 10 | Ship it | green |

The tone shows on the module's folder icon in the course tree, its badge on the home page and its cheatsheet header.

## Shape and depth
- `--radius` 10 px for controls and chips, `--radius-lg` 14 px for panels.
- `--pop-shadow: 1.5px 2.5px 0 var(--pop-ink)` for pressable things and figure badges; `--pop-ink` is the ink in light and `rgba(0,0,0,0.55)` in dark. Pressed: translate(1px, 1.5px) and the shadow halves.
- `--card-shadow`: light `inset 0 1px 0 #ffffffa6, 0 1px 0 #503c230f, 0 10px 22px -16px #503c2359`; dark `inset 0 1px 0 rgba(255,255,255,0.035), 0 18px 40px -30px rgba(0,0,0,0.8)`.
- Outlines: panels 1 px `--line`; controls 1.3 px `--line-strong`; primary controls and figure parts 1.5 px `--stroke`.

## Page frame (every lesson page)

```
┌ top bar: logo · Learn Practice Cheatsheets Blueprints · search ⌘K · theme · GitHub ┐
├ course tree ─────┬ lesson header + stage card ──────────────────┬ step card ───────┤
│ coloured module  │ 01 Sound · 4/5  Title   [15 min][beginner][13 steps] [Quick review]│ STEP 3 / 13 [IDEA]│
│ folders, lesson  │ summary or question, one line      ○─●─○ journey │ title             │
│ list, current    │ ┌ stage card = the figure slot (iso-grid) ─┐ │ body, key terms   │
│ lesson as a      │ │ [readout chips]  fade     Replay  Pause │ │ aside callout     │
│ green pill       │ │                                         │ │ WHAT CHANGED      │
│                  │ │       the figure, framed between        │ │ [Back][Next: …  →]│
│                  │ │       the top and bottom insets         │ │ keys hint         │
│                  │ │ [legend dots]  fade                     │ ├ bottom card ─────┤
│                  │ └─────────────────────────────────────────┘ │ YOU'LL LEARN  or  │
│ PROGRESS 3/46  > │ ┌ IN THIS LESSON 3/13 · step title  ①②③④⑤… ┐ │ PYTHON (tabs)     │
└──────────────────┴─┴─────────────────────────────────────────┴─┴──────────────────┘
```

- **Readout chips**: label (icon optional, uppercase micro) over value (16 px, 700), a 3 px left bar in the readout's tone, the value in that tone's ink when it changed this step.
- **Overlays**: the readout chips and Replay/Pause float over the stage card's top edge and the legend over its bottom-left, each on a soft paper fade (`--canvas` to transparent), so they never sit on ink. The figure slot spans the whole card; the overlays' heights are `--stage-inset-top` and `--stage-inset-bottom` and a figure keeps its content between them. Under 861 px wide or 640 px tall they return to normal flow.
- **Legend**: optional `legend` on the lesson or step (`{ label, tone, shape: 'dot' | 'square' | 'ring' }[]`), drawn bottom-left over the stage card.
- **Step rail box**: its own one-row card under the stage card: "In this lesson" and the current step's title at the left, numbered dots joined by a line at the right, done steps green and joined by a thick ink line, current step bold, check/myth/predict dots keep their small kind marker.
- **Lesson header**: two lines. Crumb, title and chips on the first; the summary or question (one line, full text on hover or focus) and the Journey dots on the second.
- **Bottom card** in the right column: tabs "You'll learn" (the checklist, ticking as steps pass) and "Python" when the step has code. On a code step it opens on Python. It keeps one height across the lesson, so Back and Next never move.
- **Progress** sits at the bottom of the course tree.

## Figures

Use the kit in `site/src/ui/`; draw new shared parts there, never one-off copies in a lesson.

- **Iso parts** (`ui/Iso.tsx` and friends): blocks with a fill top, shade sides and ink outline, an optional lucide icon and label on the front; cylinders (datasets, storage); platforms; people; wires with arrowheads; **packets** (dots that travel along a wire, coloured by the legend); badge pills (a value in a bordered pill with `--pop-shadow`); small gauges (a bar in a pill). All on the `--canvas` with its isometric grid.
- **Charts** (waveforms, spectra, bars, lines): ink axes, pastel fills with ink outlines, hand-placed labels in pills. Minicharts' rule applies: values drawn to scale, every part touchable to read its value.
- **Physical objects** (microphone, speaker, GPU, server, phone) follow Colorfigures: flat light/mid/dark bands, heavy ink silhouette, finer inner lines, a flat cast shadow.
- Skills to use: `isometric-explainer` (pipelines), `motion-figure` (sliders and animation), `atlas-figures` with **Colorfigures** (objects) and **Minicharts** (charts drawn as objects), `course-style` (plain English and layout). `.claude/skills/colorfigures` and `.claude/skills/minicharts` are the full upstream skills. Tinycharts is local reference only: its licence forbids shipping anything drawn with it.

## Accessibility
- Text contrast ≥ 4.5:1 on its surface in both themes; tone ink on tone fill ≥ 4.5:1.
- Every figure keeps its `aria-label` description; colour never carries meaning alone (legend shapes, labels).
- `prefers-reduced-motion`: packets and ticking stop; the final state of each step is shown.
