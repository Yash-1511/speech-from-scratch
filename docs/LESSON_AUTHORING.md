# Lesson authoring

How to add a lesson to the site. The reference lesson is `site/src/lessons/sound/spectrograms/` (m01-l04). Copy its shape.

Read `docs/CONTRACT.md` first. This guide covers the site side only. Notebooks follow the contract.

## Run, build and check

```bash
pnpm -C site install
pnpm -C site dev        # http://localhost:5173/#/sound/spectrograms/1
pnpm -C site build      # type check + production build, must pass before you report done
pnpm -C site test       # vitest: DSP and synth helpers
```

The build is plain static files in `site/dist/`. Routing uses the hash (`#/<module-slug>/<lesson-slug>/<step>`), so it works on Vercel and on GitHub Pages without rewrites.

## Add a lesson

1. Find the lesson in `CURRICULUM.md`. Its module slug and lesson slug give the folder.
2. Create `site/src/lessons/<module-slug>/<lesson-slug>/index.tsx`. It default-exports a `Lesson`.
3. Put the figure in a `Stage.tsx` next to it. Put sounds, data and lesson-only CSS in the same folder.
4. Run `pnpm -C site dev` and open `#/<module-slug>/<lesson-slug>/1`.

The engine finds the folder with `import.meta.glob`. You do not edit any shared file. The course tree, the home grid and ⌘K search pick the lesson up by themselves. A lesson listed in `site/src/engine/course.ts` with no folder shows as "coming soon".

Import paths from a lesson folder:

```ts
import type { Lesson, StageProps } from '../../../engine/types'
import { useReadouts } from '../../../engine/readouts'
import { Waveform, Spectrogram, stft, toDb, sine } from '../../../ui'
```

Do not change `site/src/ui/` or `site/src/engine/` from a lesson task. If the kit lacks something, build it inside your lesson folder and tell the coordinator, so it can move into the kit later.

Before you build a chart, grid or diagram of your own, check the kit below. Line plots, cell grids, stacked bars, horizontal bars, big-number stats, tables, the transducer lattice, edit-distance tables and the pipeline recap all started in lesson folders and now live in the kit.

## The types

From `site/src/engine/types.ts`:

```ts
type StepKind = 'concept' | 'problem' | 'try' | 'case' | 'recap'

interface Step {
  title: string                 // short: it also labels the stepper button
  kind: StepKind                // shown as a tag on the step card
  body: ReactNode               // short prose, one idea
  keyIdea?: ReactNode           // the "Key idea" callout
  code?: { language: 'python' | 'text'; source: string; highlight?: number[]; title?: string }
}

interface StageProps {
  step: Step
  stepIndex: number             // 0-based. Derive all motion from this.
  playing: boolean              // false when paused (Space) or under reduced motion
}

interface Lesson {
  id: string                    // 'm01-l04'
  title: string
  summary: string               // one sentence
  minutes: number
  level: 'beginner' | 'intermediate' | 'advanced'
  youWillLearn: string[]        // 3 to 5 bullets
  steps: Step[]                 // 6 to 12 steps
  Stage: ComponentType<StageProps>
  readouts?: Readout[]          // { id, label, value, unit? } live numbers above the stage
  notebook: string              // 'notebooks/m01-l04-spectrograms.ipynb'
}
```

How the engine uses them:

- **Steps.** ← and → move between steps, R replays, Space pauses. The URL holds the step, so every step has a link.
- **Stage.** It mounts once per lesson and stays mounted across steps, so local state (a slider, a recording) carries from step to step. Replay remounts it.
- **One scene per step.** Keep a `SCENES` array in `Stage.tsx` in the same order as `steps`, and switch on `SCENES[stepIndex]`. The pilot does this.
- **Readouts.** List starting values in `lesson.readouts`. Change them from the Stage by id:

  ```ts
  const setReadouts = useReadouts()
  useEffect(() => setReadouts({ window: winMs, bins: nFft / 2 + 1 }), [winMs, nFft, setReadouts])
  ```

  A number value gets its unit. A string value such as `'—'` shows alone. Readouts go back to the starting values on every step, so set only the ones that mean something on this step and leave the rest. `setReadouts` changes with the step, so always list it in the effect's dependencies; that is what sets the values again after the reset.
- **You will learn.** Bullets tick in even slices as the learner reaches later steps. Order them in the order the steps teach them.
- **Progress.** Visited steps and completed lessons live in localStorage. Nothing for you to do.

## Animation rules

- Derive every moving thing from `stepIndex`, plus local state the learner controls. No free-running timers.
- For motion inside a step, use `usePlayhead({ key: stepIndex, playing, duration, loop })`. It gives 0 → 1, restarts on each step, holds while paused, and returns 1 under reduced motion. The value never leaves [0, 1], so you can index arrays with `Math.floor(t * n)` (with `loop`) without clamping it yourself.
- Under reduced motion, draw one complete, readable frame. Check `useReducedMotion()` when the final frame of the playhead is not the best still picture.
- For a value that should glide, use `useTween(target, ms)`. It snaps under reduced motion.

## The figure kit

Everything below comes from `site/src/ui` (`import { ... } from '../../../ui'`). Each component takes its data as props and has no hidden timers. Colours come from CSS tokens, so both themes work without extra code.

### Audio helpers

All sounds are mono `Float32Array` in [-1, 1]. The default sample rate is 16 000 Hz.

```ts
const a = sine({ freq: 440, duration: 1 })
const b = sumOfSines([{ freq: 220, amp: 0.5 }, { freq: 660, amp: 0.2 }], 1)
const c = chirp({ f0: 200, f1: 4000, duration: 1.5, method: 'exponential' })
const d = noise({ duration: 0.5, amp: 0.3, seed: 7 })      // seeded: same every load
const e = vowel({ vowel: 'a', f0: 120, duration: 0.5 })   // 'a' | 'i' | 'u' | 'e' | 'o'
const f = notes([{ freq: 262, duration: 0.4 }, { freq: 330, duration: 0.4 }])
const g = concat([a, e]); const h = mix(a, d); fade(x, sr, 0.01); normalize(x, 0.9)
```

```ts
const spec = stft(signal, 16000, { nFft: 512, winLength: 400, hop: 160 })  // SpectrogramData: power, data[frame][bin]
const db = toDb(spec, { topDb: 70 })                                         // for display
const mag = spectrum(frame, { nFft: 512 })                                    // one window
const mel = logMel(signal, 16000)    // 25 ms / 10 ms / 80 bands, same defaults as sfs.audio.log_mel
const fb = melFilterbank({ sampleRate: 16000, nFft: 512, nMels: 80 })        // Slaney, like sfs
binFrequency(k, 16000, 512); hzToMel(1000); melToHz(15); frameCount(16000, { nFft: 400, hop: 160 })
```

Real audio, all in the browser:

```ts
const samples = await loadAudioFile(file)              // any format the browser decodes, resampled to 16 kHz
const rec = await recordMic({ seconds: 4 })            // asks for the mic
const recorded = await rec.result                      // or rec.stop() early
const pb = playSamples(samples, 16000)                 // pb.stop(), await pb.ended
const wav = encodeWav(samples, 16000)                  // Blob for a download link
```

### Text helpers

Line-for-line ports of `sfs.text` and `sfs.metrics`, so the site and the notebooks agree.

```ts
normalizeText('Dr. Smith paid $5.')          // 'dr smith paid $5', like sfs.text.normalize_text
removePunctuation(s); collapseSpaces(s); codePoints('नम')   // ['U+0928', 'U+092E']
const ops = align(words(ref), words(hyp))     // EditOp[]: ok / sub / del / ins, sfs tie-breaking
counts(ops)                                   // ErrorCounts: hits, substitutions, deletions, insertions, rate
wer(ref, hyp); cer(ref, hyp); corpusWer([[ref, hyp], ...]); pct(0.125)   // '12.5%'
const bpe = trainBpe(corpus, 200)             // BpeModel: alphabet + merges, words start with BPE_SPACE '▁'
bpeEncode('lowest', bpe, 50)                  // pieces after the first 50 merges
vocabulary(bpe); pairCounts(words); isDevanagari(piece)
```

### Waveform

A canvas waveform. Far out it draws the envelope. Zoomed in, it draws each sample as a dot on a stem.

```tsx
<Waveform samples={sound} sampleRate={16000} height={160} zoomable label="A short tune" />
<Waveform samples={sound} sampleRate={16000} view={[0.2, 0.225]} tone="accent" label="25 ms, zoomed in" />
<Waveform
  samples={sound} sampleRate={16000} label="Drag the window"
  window={{ start, length: 0.025, label: '25 ms' }} onWindowChange={setStart}   // draggable, arrow keys too
  ghosts={[{ start: start + 0.01, length: 0.025 }]} playhead={pos}
/>
```

### Spectrogram

A canvas heatmap with axes and a hover readout of time, frequency and value.

```tsx
<Spectrogram spec={toDb(stft(sound, 16000, { nFft: 512, winLength: 400, hop: 160 }))} fMax={4000} valueUnit="dB" label="..." />
<Spectrogram spec={db} axis="mel" label="..." />                        // FFT bins on a mel-spaced axis
<Spectrogram spec={logMel(sound, 16000)} rows="mel" valueUnit="log" label="..." />  // rows are mel bands
<Spectrogram spec={db} reveal={shown} highlightFrame={shown - 1} label="..." />    // build column by column
```

### Spectrum

Bars of energy per frequency for one window. `peaks` labels the tallest ones.

```tsx
<Spectrum values={spectrum(frame, { nFft: 512 })} sampleRate={16000} nFft={512} fMax={2500} peaks={3} label="..." />
```

### FrameStrip

A row of frames or time steps, for CTC and alignment lessons. `value` (0 to 1) shades a cell.

```tsx
<FrameStrip
  frames={probs.map((p, i) => ({ label: best[i], value: p }))}
  active={t} range={[4, 9]} onSelect={setT} caption="Frames, 40 ms each" label="..."
/>
```

### TokenRow

A row of tokens: letters, subword pieces, CTC output, a transcript. Tones: `default`, `blank`, `muted`, `accent`, `error`, `data`.

```tsx
<TokenRow tokens={['h', { text: '∅', tone: 'blank' }, 'e', 'l', { text: 'l', tone: 'muted' }, 'o']} active={2} showIndex label="CTC output" />
```

### Matrix

A small heatmap table for attention weights, alignment lattices and confusion tables.

```tsx
<Matrix data={weights} rowLabels={queries} colLabels={keys} highlight={{ row: 2 }} showValues format={v => v.toFixed(1)} label="..." />
```

### IsoStage, IsoBlock, IsoArrow, IsoLabel

Isometric boxes and arrows in SVG, for pipelines. Grid units: x runs down-right, y down-left, z up. Moving +x and -y by the same amount moves straight right on screen.

```tsx
<IsoStage width={680} height={200} unit={22} origin={[60, 70]} label="Audio to text">
  <IsoArrow from={[2.4, 0.3, 0.5]} to={[3.5, -0.8, 0.5]} active={step === 1} />
  <IsoBlock x={0} y={0} w={2.4} d={2.4} label="Audio" sublabel="16 kHz" />
  <IsoBlock x={3.2} y={-3.2} w={2.4} d={2.4} label="Encoder" active={step === 1} />
  <IsoLabel at={[1, 1, 2]}>raw samples</IsoLabel>
</IsoStage>
```

Draw arrows before blocks so blocks sit on top. The recap of the pilot lesson is a full example.

### IsoPipeline

A row of isometric stations joined by arrows, for a pipeline or one encoder block. With no `unit`, the row fits a 680 px figure.

```tsx
<IsoPipeline
  stations={[{ label: 'Norm' }, { label: 'Attend', tone: 'accent' }, { label: '+' }]}
  active={1} skips={[[0, 2]]} packet={1.4} label="One Transformer sub-block"
/>
<IsoPipeline stations={stations} sublabels gap={3.2} size={2.4} unit={22} height={190} origin={[62, 70]} label="..." />  // sized to the row
```

`dimFrom` fades the stations not built yet. `packet` is a fractional station index, so a playhead can slide it along.

### PipelineRecap

The recap step of a lesson: the course pipeline lit one station after another, with a line about each underneath. `here` is the station this lesson taught.

```tsx
<PipelineRecap
  stations={[{ label: 'Air', sub: 'pressure', text: 'Lesson 1: sound is a wave.' }, { label: 'Samples', sub: '16 000 / s', text: '...' }]}
  here={1} stepIndex={stepIndex} playing={playing} label="Where this lesson sits" caption="..."
/>
```

### LinePlot, Legend, curve

Curves on two axes. All positions are in data units and you give the ticks. It has two looks:

- Default: a light plot for signals. A baseline, solid grid lines, axis names inside the corners. It fills its container.
- `frame`: a chart with both axes, dashed grid lines, the x name under the axis and the y name up the side. Values outside `y` are pinned to the edge, and each marker rings the point where it crosses each series. Give it a `width` (usually 640) and it scales to fit.

```tsx
<LinePlot
  x={[0, 0.005]} y={[-1.2, 1.2]} height={200} label="A 1000 Hz tone and its samples"
  series={[{ points: curve(t => Math.sin(2 * Math.PI * 1000 * t), 0, 0.005), tone: 'soft', dash: '4 3' }]}
  stems={samples.map((v, i) => ({ x: i / sr, y: v }))}
  xTicks={[0, 0.001, 0.002].map(v => ({ value: v, label: `${v * 1000} ms` }))}
  yTicks={[-1, 0, 1].map(v => ({ value: v, label: String(v) }))}
/>
<LinePlot
  frame width={640} x={[1, 128]} y={[0.01, 10]} logX logY xLabel="GPUs" yLabel="minutes per epoch"
  series={[{ id: 'ideal', points: ideal, tone: 'mute', dash: '6 4' }, { id: 'real', points: real, tone: 'accent' }]}
  markers={[{ x: gpus, label: `${gpus} GPUs` }]}
  hlines={[{ y: 1, label: 'one minute', tone: 'accent', dash: '8 4', width: 1.4 }]}
  xTicks={[1, 8, 64].map(v => ({ value: v, label: String(v) }))} label="..."
/>
<Legend items={[{ label: 'Compute only', tone: 'mute', dashed: true }, { label: 'With averaging', tone: 'accent' }]} />
```

Tones: `ink`, `soft`, `mute`, `accent`, `data`, `rule`. A series can also `fill` down to zero, draw `steps`, or put an `endDot` on its last point. `bands` shade an x range. `curve(f, a, b, n)` samples a function into points. Legend swatches also take `heat`, `pad` and `mask`, to match a CellGrid.

The learning module's `LossChart` (`lessons/learning/_shared/LossChart.tsx`) shows how to wrap LinePlot for one value per training step.

### CellGrid

A grid of small square cells: frames × features, padded batches, masked frames. A cell is shaded on the heat ramp by `value`, or takes a `tone`.

```tsx
<CellGrid
  cells={batch.map(clip => clip.map(s => (s === null ? { tone: 'pad' } : { value: s })))}
  rowLabels={['clip 1', 'clip 2']} labelWidth={50} cellW={14} cellH={14}
  outline={[[0, 4, 2, 3]]}                  // [row, col, rows, cols]
  label="Two clips padded to the same length"
/>
```

Tones: `heat` (the default), `pad`, `mask`, `accent`, `data`, `empty`.

### StackBar, Verdicts

```tsx
<StackBar
  parts={[{ id: 'w', label: 'Weights', value: 2.1, tone: 'ink' }, { id: 'a', label: 'Activations', value: 9, tone: 'accent' }]}
  capacity={24} capacityLabel="24 GB GPU" format={v => `${v.toFixed(1)} GB`} label="Memory per part against the GPU"
/>
<Verdicts items={[{ label: 'Frames', text: '1 500' }, { label: 'Fits?', text: 'No. The scores alone overflow the GPU.' }]} />
```

StackBar draws parts past the capacity as overflow and turns the limit line accent. Verdicts is a row of labelled answers that update as the learner changes something. It announces changes to screen readers.

### Bars

Horizontal bars in plain HTML, so the text stays selectable. Use them to compare one number across models, datasets or settings.

```tsx
<Bars
  items={[{ key: 'v3', label: 'parakeet-tdt-0.6b-v3', note: 'leaderboard v1.18.2', value: 7.04, tone: 'accent' }, { key: 'sc', label: 'Saaras v3', value: null, text: 'not published' }]}
  max={10} labelWidth={200} format={v => v.toFixed(2)} label="English average WER"
/>
<Bars items={hours} scale="log" min={1} onSelect={setKey} selected={key} label="..." />   // each row becomes a button
```

Tones: `ink` (the default), `accent`, `data`, `mute`, `error` (striped, for "over the limit"). A `null` value draws no bar and shows `text` alone. `note` is a second line under the label.

### Stat, StatRow, Estimate

Big numbers with a line under each, in a row that wraps. Estimate is a small badge that marks a number as the course's estimate, not a measurement.

```tsx
<StatRow>
  <Stat value="8 192" label="pieces in Parakeet v3's tokenizer" />
  <Stat value="0" label="Devanagari pieces" tone="accent" />
</StatRow>
<p>sfs-tiny: under $20 of GPU time <Estimate /></p>
```

### Scene, Source

Scene stacks one step's figures in a column with even gaps. Source is the line under a figure that names the research file its numbers come from.

```tsx
<Scene>
  <Figure label="...">...</Figure>
  <Source>docs/research/leaderboard.md, Hindi leaderboard</Source>
</Scene>
```

### Table

A plain table for prices, budgets and milestones. Columns say how to draw each cell. Right-aligned columns use tabular figures. `active` marks one row in the accent colour, and `onSelect` makes rows clickable.

```tsx
<Table
  rows={GPUS} rowKey={g => g.alias} active={picked} onSelect={setPicked} label="RunPod prices per hour"
  columns={[
    { key: 'name', label: 'GPU', cell: g => g.name },
    { key: 'price', label: 'Community', cell: g => `$${g.community.toFixed(2)}`, align: 'right' },
  ]}
/>
```

### Mono

Monospace lines, like a terminal or a file, each with an optional tone: `mute`, `accent` or `data`.

```tsx
<Mono title="Terminal" lines={[{ text: 'python runpod/launch.py create --gpu 4090 --dry-run', tone: 'mute' }, { text: 'Warning: no --max-hours, so nothing stops this pod but you.', tone: 'accent' }]} label="A dry run" />
```

### Lattice

The transducer grid: frames left to right, tokens written so far bottom to top. A move up writes a token (accent), a move right reads a frame. The token is drawn beside its move, and the column past the last frame is marked "end".

```tsx
<Lattice
  T={24} tokens={['the', 'cat', 'sat']} cell={26}
  path={[{ t: 0, u: 0 }, { t: 3, u: 0 }, { t: 7, u: 1 }]} current={{ t: 7, u: 1 }}
  values={probs}                          // optional shading, values[u][t] from 0 to 1
  options={[[from, { t: 9, u: 1 }]]}      // faint dashed moves, e.g. every TDT jump
  label="..."
/>
```

Set `labelMoves={false}` for small side-by-side copies.

### FeatureColumns

Log-mel features drawn one column per frame, lined up over a FrameStrip with the same cell width.

```tsx
<FeatureColumns frames={mel} cellWidth={22} height={84} active={t} label="..." />
<FrameStrip frames={cells} active={t} label="..." />
```

### DecisionMap

A square map of a two-input classifier: each pixel is coloured by the model's answer there, and the training points sit on top.

```tsx
<DecisionMap fn={(x, y) => predict(net, [x, y])} X={points} Y={labels} focus={3} version={step} size={300} label="..." />
```

Bump `version` when the function changes in place, for example after a training step.

### EditGrid, AlignView, DiffText

The edit-distance table, an alignment as columns, and a hypothesis with its errors marked. They take the output of the text helpers below.

```tsx
const r = words(ref), h = words(hyp), D = editTable(r, h), ops = align(r, h, D)
<EditGrid refTokens={r} hypTokens={h} D={D} filled={k} active={[i, j]} label="..." />   // fill cell by cell
<EditGrid refTokens={r} hypTokens={h} D={D} path={ops} label="..." />                    // backtrace marked
<AlignView ops={ops} active={2} label="Reference over hypothesis" />
<DiffText text={hyp} ops={ops} />
```

### Readouts, Slider, Toggle, Segmented, Controls

```tsx
<Readouts items={[{ label: 'Window', value: 25, unit: 'ms' }]} />   // the engine already shows lesson.readouts
<Controls>
  <Slider label="Window length" min={4} max={128} value={ms} onChange={setMs} unit="ms" />
  <Toggle label="Show overtones" checked={on} onChange={setOn} />
  <Segmented label="Axis" value={axis} onChange={setAxis} options={[{ value: 'linear', label: 'Linear' }, { value: 'mel', label: 'Mel' }]} />
</Controls>
```

Sliders are native range inputs. Arrow keys move the slider and do not change the step.

### CodePanel, Callout, Figure, PlayButton, AudioSource

```tsx
<CodePanel source={src} language="python" highlight={[3]} title="Python" />  // steps get this from step.code
<Callout tone="warn">Do not compare WER across different normalisers.</Callout>  // 'key' | 'note' | 'warn'
<Figure label="Waveform · 1.95 s" caption="Up and down is pressure.">{/* any figure */}</Figure>
<PlayButton samples={sound} sampleRate={16000} onPosition={setPos} />        // pos feeds Waveform playhead
<AudioSource samples={[{ id: 'tune', label: 'Notes', make: melody }]} selected={id} onChange={(s, src) => ...} />
```

`AudioSource` gives the built-in samples, a Record button and a file picker. Audio never leaves the browser.

### Hooks

`usePlayhead`, `useTween`, `useReducedMotion`, `useElementSize`, `useCssVars`, `useThemeName`, `prepareCanvas`. Use `useCssVars(['--accent'])` when you draw your own canvas, so it redraws when the theme changes.

## Writing rules

From `docs/CONTRACT.md`, with the house style:

- Plain English for a curious beginner. One idea per step. Short sentences, at most 25 words.
- Define every term the first time it appears. Mark it with `<b>`.
- Numbers and facts about real models, datasets and prices come from `docs/research/`. Name the file. If a fact is not there, do not state it.
- At least one step is `kind: 'try'`: the learner drags, toggles, records or types and the stage reacts.
- No em dashes, en dashes or semicolons in prose. No contractions. Do not write "may". Write "can", or state the condition.
- Do not use words such as "robust", "seamless", "leverage", "crucial", "delve" or "highlight". The full list is in `.claude/skills/course-style/references/plain-english.md`, with a checker script.
- Describe colour so it reads in both themes: "stronger colour", not "darker".
- Write numbers with a non-breaking space for thousands in prose (`16 000`), so they do not wrap.

## Before you report done

- [ ] `pnpm -C site build` and `pnpm -C site test` pass.
- [ ] Step through every step with the keyboard. Replay and Pause work.
- [ ] Switch to dark theme and read every step again.
- [ ] Check a phone width (390 px). The stage sits above the step card.
- [ ] Turn on reduced motion. Every step shows a complete picture.
- [ ] The notebook path in `lesson.notebook` matches the notebook file name.
