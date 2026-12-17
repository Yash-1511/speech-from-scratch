import { useEffect, useState, type ReactNode } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, Segmented, Slider, Toggle, formatNumber, useReducedMotion, usePlayhead, CellGrid, StackBar, Verdicts, type BarPart, type Cell } from '../../../ui'
import { formatParams } from '../../encoders/_shared/params'
import { GPUS, SIZES, fmtGb, gb, memory, type GpuName, type MemSize } from '../_shared/memory'
import '../../encoders/_shared/figures.css'
import './memory.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'weights', 'grads', 'optimizer', 'activations', 'check-biggest', 'try', 'guess', 'bf16', 'code', 'check-bf16', 'recap'] as const
type Scene = (typeof SCENES)[number]

const BUILD: Record<Scene, number> = { problem: 4, myth: 4, weights: 1, grads: 2, optimizer: 3, activations: 4, 'check-biggest': 4, try: 4, guess: 4, bf16: 4, code: 4, 'check-bf16': 4, recap: 4 }
const CLIP_S = 15

function parts(m: ReturnType<typeof memory>, upTo = 4): BarPart[] {
  const all: BarPart[] = [
    { id: 'w', label: 'Weights', value: m.weights, tone: 'ink' },
    { id: 'g', label: 'Gradients', value: m.grads, tone: 'mute' },
    { id: 'o', label: 'AdamW state', value: m.optimizer, tone: 'data' },
    { id: 'a', label: 'Activations', value: m.activations, tone: 'accent' },
  ]
  return all.slice(0, upTo)
}

export function MemoryStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [size, setSize] = useState<MemSize>('base')
  const [gpu, setGpu] = useState<GpuName>('rtx4090')
  const [batchSeconds, setBatchSeconds] = useState(360)
  const [clipSeconds, setClipSeconds] = useState(15)
  const [bf16, setBf16] = useState(false)
  const [started, setStarted] = useState(false)
  const [clips, setClips] = useState(24)

  const building = scene === 'weights' || scene === 'grads' || scene === 'optimizer'
  const input =
    scene === 'try' || scene === 'recap'
      ? { size, batchSeconds, clipSeconds, bf16 }
      : building
        ? { size, batchSeconds: 360, clipSeconds: CLIP_S, bf16: false }
        : scene === 'activations' || scene === 'check-biggest'
          ? { size: 'base' as MemSize, batchSeconds: clips * CLIP_S, clipSeconds: CLIP_S, bf16: false }
          : { size: 'base' as MemSize, batchSeconds: 360, clipSeconds: CLIP_S, bf16: scene === 'bf16' ? bf16 : false }
  const m = memory(input)
  const shown = parts(m, BUILD[scene])
  const total = shown.reduce((s, p) => s + p.value, 0)
  const cap = GPUS[scene === 'try' || scene === 'recap' ? gpu : 'rtx4090'].gb * 1e9
  useEffect(() => setReadouts({ params: formatParams(m.params), total: fmtGb(total), gpu: `${Math.round(gb(cap))} GB` }), [m.params, total, cap, setReadouts])

  const bar = (
    <StackBar parts={shown} capacity={cap} format={fmtGb} capacityLabel={`${Math.round(gb(cap))} GB GPU`} label={`GPU memory: ${shown.map(p => `${p.label} ${fmtGb(p.value)}`).join(', ')}.`} />
  )

  // The myth leans on the out-of-memory bar: a big model must be what overflows.
  if (scene === 'problem' || scene === 'myth') return <Problem bar={bar} total={total} cap={cap} started={started || scene === 'myth'} onStart={() => setStarted(true)} />
  if (building)
    return (
      <Build scene={scene} m={m} bar={bar}>
        <Controls>
          <Segmented label="Model" value={size} onChange={setSize} options={(Object.keys(SIZES) as MemSize[]).map(k => ({ value: k, label: k }))} />
        </Controls>
      </Build>
    )
  if (scene === 'activations' || scene === 'check-biggest' || scene === 'guess')
    return (
      <Activations m={m} bar={bar}>
        {scene !== 'guess' && (
          <Controls>
            <Slider label={`Clips of ${CLIP_S} s in the batch`} min={1} max={40} value={clips} onChange={setClips} />
          </Controls>
        )}
      </Activations>
    )
  if (scene === 'try')
    return (
      <div className="fx-scene">
        <Figure label={`sfs ${size} · ${formatParams(m.params)} parameters · ${m.clips} clips of ${clipSeconds} s · ${bf16 ? 'bf16 mixed precision' : 'fp32'}`}>{bar}</Figure>
        <Verdicts
          items={[
            { label: `Total ${fmtGb(total)}`, text: total > cap ? 'No: out of memory. Shrink something, or try bf16.' : `Fits, with ${fmtGb(cap - total)} to spare.` },
          ]}
        />
        <Controls>
          <Segmented label="Model" value={size} onChange={setSize} options={(Object.keys(SIZES) as MemSize[]).map(k => ({ value: k, label: k }))} />
          <Segmented label="GPU" value={gpu} onChange={setGpu} options={(Object.keys(GPUS) as GpuName[]).map(k => ({ value: k, label: GPUS[k].label }))} />
          <Toggle label="bf16 mixed precision" checked={bf16} onChange={setBf16} />
          <Slider label="Audio per batch" min={30} max={600} step={30} value={batchSeconds} onChange={setBatchSeconds} unit="s" />
          <Slider label="Clip length" min={5} max={30} value={clipSeconds} onChange={setClipSeconds} unit="s" />
        </Controls>
      </div>
    )
  if (scene === 'bf16') return <Bf16 bar={bar} bf16={bf16} setBf16={setBf16} m={m} />
  if (scene === 'code' || scene === 'check-bf16') return <Code />
  return <Recap stepIndex={stepIndex} playing={playing} />
}

function Problem({ bar, total, cap, started, onStart }: { bar: ReactNode; total: number; cap: number; started: boolean; onStart: () => void }) {
  if (!started)
    return (
      <div className="fx-scene">
        <Figure label="Training sfs base · 6 minutes of audio per batch · fp32 · on an RTX 4090" caption="Nothing is on the GPU yet. Start training to load the model and fill the bar.">
          <StackBar parts={[]} capacity={cap} format={fmtGb} capacityLabel={`${Math.round(gb(cap))} GB GPU`} label={`GPU memory: empty, ${fmtGb(cap)} available.`} />
        </Figure>
        <pre className="mem-error is-idle">$ python train.py --model base --batch-seconds 360</pre>
        <Controls>
          <button type="button" className="kit-btn" onClick={onStart}>
            Start training
          </button>
        </Controls>
      </div>
    )
  return (
    <div className="fx-scene">
      <Figure label="Training sfs base · 6 minutes of audio per batch · fp32 · on an RTX 4090" caption="The run stops before the first step with an out-of-memory error.">
        {bar}
      </Figure>
      <pre className="mem-error">torch.OutOfMemoryError: CUDA out of memory.</pre>
      <p className="kit-hint">Needed: {fmtGb(total)}. The GPU has {fmtGb(cap)}.</p>
    </div>
  )
}

const BUILD_TEXT = {
  weights: { title: 'Weights', rule: '4 bytes per parameter in fp32' },
  grads: { title: 'Gradients', rule: 'one per weight: another 4 bytes each' },
  optimizer: { title: 'AdamW state', rule: 'two running averages per weight: 8 more bytes' },
}

function Build({ scene, m, bar, children }: { scene: 'weights' | 'grads' | 'optimizer'; m: ReturnType<typeof memory>; bar: ReactNode; children: ReactNode }) {
  const t = BUILD_TEXT[scene]
  const perParam = scene === 'weights' ? 4 : scene === 'grads' ? 8 : 16
  return (
    <div className="fx-scene">
      <Figure label={`${formatNumber(m.params)} parameters`}>{bar}</Figure>
      {children}
      <Verdicts
        items={[
          { label: t.title, text: t.rule },
          { label: 'Bytes per parameter so far', text: <span className="fx-big">{perParam}</span> },
          { label: 'Total so far', text: <span className="fx-big">{fmtGb(m.params * perParam)}</span> },
        ]}
      />
    </div>
  )
}

function Activations({ m, bar, children }: { m: ReturnType<typeof memory>; bar: ReactNode; children: ReactNode }) {
  const c = SIZES.base
  return (
    <div className="fx-scene">
      <Figure label={`sfs base · ${m.clips} clips of ${CLIP_S} s · fp32`} caption="Activations dwarf everything else. They grow with batch size, clip length and depth.">
        {bar}
      </Figure>
      {children}
      <Verdicts
        items={[
          { label: 'Per clip, per block', text: `51 × ${c.d} values per frame + 7 × ${c.heads} per pair of frames` },
          { label: 'Frames per clip', text: `${m.frames} (15 s at 25 per second)` },
          { label: 'Activations', text: <span className="fx-big is-accent">{fmtGb(m.activations)}</span> },
        ]}
      />
    </div>
  )
}

/** The bits of a float32, and the same number cut to bf16 and fp16. */
function bitsOf(x: number) {
  const f = new Float32Array([x])
  const u = new Uint32Array(f.buffer)[0]
  const fp32 = u.toString(2).padStart(32, '0')
  // bf16 keeps the top 16 bits of fp32, rounded to nearest.
  const bfU = ((u + 0x7fff + ((u >>> 16) & 1)) >>> 16) << 16
  const bf = new Float32Array(new Uint32Array([bfU >>> 0]).buffer)[0]
  return { fp32, bf16: (bfU >>> 16).toString(2).padStart(16, '0'), bfValue: bf, fp32Value: f[0] }
}

const FORMATS = [
  { name: 'fp32', exp: 8, man: 23, max: '3.4 × 10³⁸' },
  { name: 'fp16', exp: 5, man: 10, max: '65 504' },
  { name: 'bf16', exp: 8, man: 7, max: '3.4 × 10³⁸' },
]

function Bf16({ bar, bf16, setBf16, m }: { bar: ReactNode; bf16: boolean; setBf16: (b: boolean) => void; m: ReturnType<typeof memory> }) {
  const b = bitsOf(0.1)
  const row = (f: (typeof FORMATS)[number]): Cell[] => [
    { tone: 'accent', text: 's' },
    ...Array.from({ length: f.exp }, (): Cell => ({ tone: 'data', text: 'e' })),
    ...Array.from({ length: f.man }, (): Cell => ({ value: 0.25, text: '' })),
  ]
  return (
    <div className="fx-scene">
      <Figure label="Bits per number · s = sign · e = exponent (range) · plain = mantissa (precision)">
        <div className="mem-formats">
          {FORMATS.map(f => (
            <div key={f.name} className="mem-format">
              <span className="label">{f.name}</span>
              <CellGrid cells={[row(f)]} cellW={14} cellH={18} label={`${f.name}: 1 sign bit, ${f.exp} exponent bits, ${f.man} mantissa bits.`} />
              <span className="kit-hint">largest {f.max}</span>
            </div>
          ))}
        </div>
      </Figure>
      <p className="kit-hint">
        0.1 in fp32 is {b.fp32Value.toPrecision(9)}. In bf16 it becomes {b.bfValue.toPrecision(6)}: less precise, same range as fp32.
      </p>
      <Figure label={`sfs base · 24 clips of 15 s · ${bf16 ? 'bf16 mixed precision' : 'fp32'}`}>{bar}</Figure>
      <Controls>
        <Toggle label="bf16 mixed precision" checked={bf16} onChange={setBf16} />
        <p className="kit-hint">Activations: {fmtGb(m.activations)}. The weights, gradients and AdamW state stay in fp32.</p>
      </Controls>
    </div>
  )
}

function Code() {
  const rows: { size: MemSize; label: string }[] = [
    { size: 'tiny', label: 'tiny' },
    { size: 'small', label: 'small' },
    { size: 'base', label: 'base' },
    { size: 'large', label: 'large (≈ Parakeet size)' },
  ]
  return (
    <div className="fx-scene">
      <Figure label="2 minutes of audio per batch, 15 s clips · fp32 → bf16 mixed">
        <div className="mem-table">
          {rows.map(r => {
            const a = memory({ size: r.size, batchSeconds: 120, clipSeconds: 15, bf16: false })
            const b = memory({ size: r.size, batchSeconds: 120, clipSeconds: 15, bf16: true })
            const sum = (x: typeof a) => x.weights + x.grads + x.optimizer + x.activations
            return (
              <div key={r.size} className="mem-row">
                <span className="label">{r.label}</span>
                <span className="tabular">{formatParams(a.params)}</span>
                <span className="tabular">{fmtGb(sum(a))}</span>
                <span className="tabular">→ {fmtGb(sum(b))}</span>
              </div>
            )
          })}
        </div>
      </Figure>
      <p className="kit-hint">
        “large” is a bigger Conformer (d_model 1024, 24 blocks) added for comparison; sfs itself only has tiny, small and base. It has about as many parameters as Parakeet v3, which has 600M <Cite to={['models:P1']} />.
      </p>
    </div>
  )
}

function Recap({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const on = reduced ? true : t > 0.5
  const m = memory({ size: 'base', batchSeconds: 360, clipSeconds: 15, bf16: on })
  const p = parts(m)
  return (
    <div className="fx-scene">
      <Figure label={`sfs base · 6 min of audio per batch · ${on ? 'bf16 mixed precision' : 'fp32'}`}>
        <StackBar parts={p} capacity={24e9} format={fmtGb} capacityLabel="24 GB GPU" label="GPU memory with and without bf16." />
      </Figure>
      <ol className="fx-steps">
        <li><span className="label">Weights</span> 4 bytes per parameter.</li>
        <li><span className="label">Gradients</span> 4 more.</li>
        <li><span className="label">AdamW</span> 8 more.</li>
        <li className={on ? 'is-active' : ''}><span className="label">Activations</span> The biggest part. bf16 cuts them by about a third.</li>
      </ol>
    </div>
  )
}
