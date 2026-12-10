import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import {
  Callout,
  CellGrid,
  Controls,
  Figure,
  IsoPipeline,
  LinePlot,
  PipelineRecap,
  Segmented,
  Slider,
  StackBar,
  Toggle,
  TokenRow,
  Verdicts,
  isDevanagari,
  type Cell,
} from '../../../ui'
import { Bars, Estimate, Mono, Scene, Source, Stat, StatRow, Table } from '../_shared/parts'
import { num } from '../_shared/prices'
import { PIECES, type Piece } from './pieces'
import './finetune.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['latin', 'nopieces', 'options', 'merge', 'surgery', 'freeze', 'mix', 'traps', 'smoke', 'cost', 'recap'] as const
type Scene = (typeof SCENES)[number]

const REF = 'कुछ अणुओं में अस्थिर केंद्रक होता है जिसका मतलब यह है कि उनमें थोड़े या बिना किसी झटके से टूटने की प्रवृत्ति होती है'
const PARAKEET = 'Kochi Aruumi Astra Kendra Ghotaya Jiskha Matla, Yahaaki Uma Binakesi ġesed Tutniki Brabatihu tihe.'
const BASE = 8192
const MERGED = 8440

const scriptTone = (w: string) => (isDevanagari(w) ? ('accent' as const) : ('data' as const))

/** Learning rate at a step: linear warmup, then cosine to min_lr (finetune.yaml: 1 000 warmup steps, min 1e-6). */
function lrAt(step: number, peak: number, warmup = 1000, max = 20000, min = 1e-6) {
  if (step < warmup) return (peak * (step + 1)) / warmup
  const p = (step - warmup) / (max - warmup)
  return min + 0.5 * (peak - min) * (1 + Math.cos(Math.PI * p))
}

const SOURCES = [
  { id: 'iv', label: 'IndicVoices', hours: 11200 },
  { id: 'sh', label: 'Shrutilipi', hours: 6400 },
  { id: 'kb', label: 'Kathbath', hours: 1684 },
  { id: 'fl', label: 'FLEURS Indic', hours: 130 },
]

/** Weights flattened with a temperature: w^T, normalised. T = 1 keeps hours, T = 0 makes all equal. */
function flatten(hours: number[], temp: number) {
  const w = hours.map(h => h ** temp)
  const s = w.reduce((a, b) => a + b, 0)
  return w.map(v => v / s)
}

const pieceToken = (p: Piece) => ({ text: p.unk ? `<unk> ${p.piece}` : p.piece, tone: p.unk ? ('error' as const) : p.id >= BASE ? ('accent' as const) : ('default' as const) })

/** The vocabulary as a strip of ids: the base pieces, then the appended ones. */
function IdStrip({ pieces, merged }: { pieces: Piece[]; merged: boolean }) {
  const size = merged ? MERGED : BASE
  return (
    <div className="ft-ids" aria-label={`Vocabulary ids 0 to ${size - 1}. Marks show the ids this sentence uses.`} role="img">
      <div className="ft-ids-track">
        <span className="ft-ids-base" style={{ width: `${(BASE / MERGED) * 100}%` }}>
          base 0 to 8 191
        </span>
        {merged && <span className="ft-ids-new" style={{ left: `${(BASE / MERGED) * 100}%`, width: `${((MERGED - BASE) / MERGED) * 100}%` }} />}
        {pieces.map((p, i) => (
          <span key={i} className={`ft-ids-mark${p.unk ? ' is-unk' : p.id >= BASE ? ' is-new' : ''}`} style={{ left: `${(p.id / MERGED) * 100}%` }} />
        ))}
      </div>
      <div className="ft-ids-axis">
        <span>0</span>
        <span>{merged ? '8 192 to 8 439: new' : '8 191'}</span>
      </div>
    </div>
  )
}

/** Output rows of the joint, before and after the vocabulary grows: [tokens, blank, durations]. */
function rows(merged: boolean): Cell[][] {
  const old: Cell[] = Array.from({ length: 12 }, () => ({ tone: 'heat', value: 0.55 }))
  const fresh: Cell[] = merged ? Array.from({ length: 4 }, () => ({ tone: 'accent' })) : []
  const tail: Cell[] = [{ tone: 'data' }, ...Array.from({ length: 5 }, () => ({ tone: 'pad' as const }))]
  return [[...old, ...fresh, ...tail]]
}

export function FinetuneStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'latin'
  const setReadouts = useReadouts()
  const [option, setOption] = useState<'swap' | 'agg' | 'merge'>('merge')
  const [row, setRow] = useState(2)
  const [after, setAfter] = useState(true)
  const [init, setInit] = useState<'unk' | 'zero'>('unk')
  const [step, setStep] = useState(1000)
  const [replay, setReplay] = useState(15)
  const [temp, setTemp] = useState(0.5)

  useEffect(() => {
    if (scene === 'merge') setReadouts({ vocab: after ? MERGED : BASE, pieces: PIECES[row][after ? 'after' : 'before'].length, unk: PIECES[row][after ? 'after' : 'before'].filter(p => p.unk).length })
    else if (scene === 'nopieces') setReadouts({ vocab: BASE, pieces: PIECES[2].before.length, unk: PIECES[2].before.filter(p => p.unk).length })
    else setReadouts({ vocab: scene === 'latin' ? BASE : MERGED, pieces: '—', unk: '—' })
  }, [scene, row, after, setReadouts])

  if (scene === 'latin') {
    return (
      <Scene>
        <Figure label="FLEURS Hindi test clip · reference" caption="Coloured by script: Devanagari in the accent colour, Latin letters in the data colour.">
          <TokenRow tokens={REF.split(' ').map(w => ({ text: w, tone: scriptTone(w) }))} label="The reference transcript, in Devanagari." />
        </Figure>
        <Figure label="parakeet-tdt-0.6b-v3 · its transcript">
          <TokenRow tokens={PARAKEET.split(' ').map(w => ({ text: w, tone: scriptTone(w) }))} label="Parakeet's transcript: the sounds of the Hindi words written in Latin letters." />
        </Figure>
        <p className="kit-hint">Read the Latin aloud: “Kochi Aruumi Astra Kendra” is close to “kuchh anuon asthir kendrak”. The model hears Hindi. It cannot write it.</p>
        <Source>recipes/parakeet-indic/README.md, section 6</Source>
      </Scene>
    )
  }

  if (scene === 'nopieces') {
    const p = PIECES[2]
    return (
      <Scene>
        <StatRow>
          <Stat value="8 192" label="pieces in Parakeet v3's tokenizer" />
          <Stat value="0" label="Devanagari pieces, or any other Indian script" tone="accent" />
        </StatRow>
        <Figure label={`“${p.text}” · Parakeet's tokenizer`} caption="Each Hindi word becomes a space marker ▁ and one <unk>, the unknown token. The text is lost before the model sees it.">
          <TokenRow tokens={p.before.map(pieceToken)} showIndex label="The Hindi sentence in Parakeet's pieces: a space marker and an unknown token for every word." />
        </Figure>
        <Source>docs/research/models.md · runs/sfs-indic-cpu/tokenizer/report.json (14 pieces, 7 unknown)</Source>
      </Scene>
    )
  }

  if (scene === 'options') {
    const info = {
      swap: { title: 'Swap', how: 'Train an Indic tokenizer and replace Parakeet’s.', eu: 'Lost. The decoder and joint restart from random weights.', tone: 'error' as const },
      agg: { title: 'Aggregate', how: 'One tokenizer per language, each with its own id range.', eu: 'All 25 share one made-up language key. Rows must still be copied back by hand.', tone: 'mute' as const },
      merge: { title: 'Merge', how: 'Append the new Indic pieces after id 8 191.', eu: 'Kept. Ids 0 to 8 191 and their trained rows stay where they were.', tone: 'accent' as const },
    }[option]
    return (
      <Scene>
        <Controls>
          <Segmented
            label="Way to add tokens"
            value={option}
            onChange={setOption}
            options={[
              { value: 'swap', label: 'Swap' },
              { value: 'agg', label: 'Aggregate' },
              { value: 'merge', label: 'Merge' },
            ]}
          />
        </Controls>
        <Figure label={`${info.title} · the vocabulary`}>
          <div className={`ft-opt ft-opt-${option}`} role="img" aria-label={`${info.title}: ${info.how} European languages: ${info.eu}`}>
            {option === 'swap' && <span className="ft-seg is-new" style={{ flex: 1 }}>Indic pieces only</span>}
            {option === 'agg' && (
              <>
                <span className="ft-seg" style={{ flex: 8192 }}>“eu”: 8 192</span>
                {['hi', 'bn', 'ta', '…'].map(l => (
                  <span key={l} className="ft-seg is-new" style={{ flex: 900 }}>
                    {l}
                  </span>
                ))}
              </>
            )}
            {option === 'merge' && (
              <>
                <span className="ft-seg" style={{ flex: 8192 }}>0 to 8 191: Parakeet’s pieces, unchanged</span>
                <span className="ft-seg is-new" style={{ flex: 2400 }}>new</span>
              </>
            )}
          </div>
        </Figure>
        <Verdicts
          items={[
            { label: 'How', text: info.how },
            { label: '25 European languages', text: info.eu },
          ]}
        />
        <Source>recipes/parakeet-indic/README.md, section 2</Source>
      </Scene>
    )
  }

  if (scene === 'merge') {
    const p = PIECES[row]
    const pieces = after ? p.after : p.before
    const same = p.before.length === p.after.length && p.before.every((b, i) => b.id === p.after[i].id)
    return (
      <Scene>
        <Controls>
          <Segmented label="Sentence" value={String(row)} onChange={v => setRow(Number(v))} options={PIECES.map((r, i) => ({ value: String(i), label: i === 3 ? 'Hindi 2' : r.lang }))} />
          <Toggle label="After the merge" checked={after} onChange={setAfter} />
        </Controls>
        <Figure label={`“${p.text}” · ${after ? `merged tokenizer, ${num(MERGED)} pieces` : `Parakeet v3, ${num(BASE)} pieces`}`}>
          <TokenRow tokens={pieces.map(pieceToken)} label={`The sentence in ${pieces.length} pieces. Unknown pieces in the error colour, new pieces in the accent colour.`} />
          <div className="ft-idlist" aria-hidden="true">
            {pieces.map((x, i) => (
              <span key={i} className={x.id >= BASE ? 'is-new' : x.unk ? 'is-unk' : undefined}>
                {x.id}
              </span>
            ))}
          </div>
        </Figure>
        <Figure label="Where the ids sit in the vocabulary">
          <IdStrip pieces={pieces} merged={after} />
        </Figure>
        <Verdicts
          items={[
            { label: 'Pieces', text: `${p.before.length} before, ${p.after.length} after` },
            { label: 'Unknown', text: `${p.before.filter(x => x.unk).length} before, ${p.after.filter(x => x.unk).length} after` },
            { label: 'Same ids as before?', text: same ? 'Yes. This text tokenises exactly as it did.' : 'No. It now uses the new pieces.' },
          ]}
        />
        <Source>Encoded with the tokenizer from the CPU smoke run (runs/sfs-indic-cpu/tokenizer), 248 new pieces</Source>
      </Scene>
    )
  }

  if (scene === 'surgery') {
    return (
      <Scene>
        <Figure label="The joint's output rows · one row per possible output" caption="Old token rows, the blank and the 5 duration rows are copied to their new places. New rows go in between.">
          <div className="ft-rows">
            <span className="label">before · 8 192 + blank + 5</span>
            <CellGrid cells={rows(false)} cellW={22} cellH={22} label="Before: token rows, then the blank row, then five duration rows." />
            <span className="label">after · 8 440 + blank + 5</span>
            <CellGrid cells={rows(true)} cellW={22} cellH={22} label="After: the same token rows, four new rows in the accent colour, then the blank and duration rows." />
          </div>
        </Figure>
        <Controls>
          <Segmented
            label="New rows start as"
            value={init}
            onChange={setInit}
            options={[
              { value: 'unk', label: 'Copy of <unk>, 2 lower' },
              { value: 'zero', label: 'Zeros plus a bias' },
            ]}
          />
        </Controls>
        <Figure label="One frame of an English clip · made-up scores" caption="An illustration, not logged values. The model picks the highest score.">
          <Bars
            items={[
              { label: '▁the', note: 'the right token', value: 3.1, tone: 'ink' },
              { label: 'blank', value: 2.6, tone: 'mute' },
              { label: 'a new Hindi piece', note: init === 'unk' ? '<unk> was never emitted, then 2 lower' : 'the same constant at every frame', value: init === 'unk' ? 0.4 : 3.4, tone: init === 'unk' ? 'accent' : 'error' },
            ]}
            format={v => v.toFixed(1)}
            labelWidth={150}
            max={4}
            label="Scores for one frame. With zero rows and a constant bias the new piece wins. As a lowered copy of the unknown token it loses."
          />
        </Figure>
        <Verdicts items={[{ label: 'Surgery check', text: init === 'unk' ? 'The English clip transcribes the same before and after.' : 'Failed. English decodes as a string of new pieces.' }]} />
      </Scene>
    )
  }

  if (scene === 'freeze') {
    const xs = Array.from({ length: 201 }, (_, i) => i * 100)
    const head = xs.map((s): [number, number] => [s, lrAt(s, 1e-4) * 1e5])
    const enc = xs.map((s): [number, number] => [s, s < 2000 ? 0 : lrAt(s, 3e-5) * 1e5])
    const frozen = step < 2000
    return (
      <Scene>
        <Controls>
          <Slider label="Training step" min={0} max={20000} step={100} value={step} onChange={setStep} format={v => num(v)} />
        </Controls>
        <Figure label={frozen ? 'Stage A · encoder frozen' : 'Stage B · everything trains'}>
          <IsoPipeline
            stations={[
              { label: 'Encoder', sub: frozen ? 'frozen' : `lr ${(lrAt(step, 3e-5) * 1e5).toFixed(2)}e-5` },
              { label: 'Decoder', sub: `lr ${(lrAt(step, 1e-4) * 1e5).toFixed(2)}e-5`, tone: 'accent' },
              { label: 'Joint', sub: `lr ${(lrAt(step, 1e-4) * 1e5).toFixed(2)}e-5`, tone: 'accent' },
            ]}
            sublabels
            active={frozen ? 1 : 0}
            height={170}
            label={frozen ? 'Stage A: only the decoder and joint train.' : 'Stage B: the encoder trains too, at a third of the rate.'}
          />
        </Figure>
        <Figure label="Learning rate (× 10⁻⁵) over 20 000 steps" caption="Computed from finetune.yaml: 1 000 warmup steps, then a cosine down to 1e-6.">
          <LinePlot
            frame
            width={640}
            height={180}
            x={[0, 20000]}
            y={[0, 10.5]}
            series={[
              { id: 'head', points: head, tone: 'accent', width: 2 },
              { id: 'enc', points: enc, tone: 'data', width: 2, dash: '5 4' },
            ]}
            bands={[{ from: 0, to: 2000, tone: 'rule', label: 'stage A' }]}
            markers={[{ x: step, label: num(step) }]}
            xTicks={[0, 5000, 10000, 15000, 20000].map(v => ({ value: v, label: num(v) }))}
            yTicks={[0, 3, 10].map(v => ({ value: v, label: String(v) }))}
            xLabel="step"
            yLabel="lr × 10⁻⁵"
            label="Learning rates: decoder and joint peak at 1e-4, the encoder is frozen for 2 000 steps and then follows at 3e-5."
          />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'mix') {
    const inner = flatten(SOURCES.map(s => s.hours), temp)
    const indic = (100 - replay) / 100
    const parts = [
      ...SOURCES.map((s, i) => ({ id: s.id, label: s.label, value: inner[i] * indic * 100, tone: (['accent', 'data', 'ink', 'mute'] as const)[i] })),
      { id: 'eu', label: 'European replay', value: replay, tone: 'heat' as const },
    ]
    return (
      <Scene>
        <Controls>
          <Slider label="European replay" min={0} max={50} value={replay} onChange={setReplay} unit="%" hint="finetune.yaml: 15%" />
          <Slider label="Temperature" min={0} max={1} step={0.05} value={temp} onChange={setTemp} format={v => v.toFixed(2)} hint="finetune.yaml: 0.5" />
        </Controls>
        <Figure label="Share of training clips from each source">
          <StackBar parts={parts} capacity={100} capacityLabel="100%" format={v => `${v.toFixed(1)}%`} label="Sampling share of each source after the replay split and the temperature." />
        </Figure>
        <Table
          label="Hours against sampling share inside the Indian-language group"
          rows={SOURCES.map((s, i) => ({ ...s, share: inner[i] }))}
          rowKey={r => r.id}
          columns={[
            { key: 'l', label: 'Source', cell: r => r.label },
            { key: 'h', label: 'Hours', align: 'right', cell: r => num(r.hours) },
            { key: 'hs', label: 'Share of hours', align: 'right', cell: r => `${((r.hours / 19414) * 100).toFixed(1)}%` },
            { key: 's', label: 'Share sampled', align: 'right', cell: r => `${(r.share * 100).toFixed(1)}%` },
          ]}
        />
        <p className="kit-hint">Temperature 1 keeps each source at its share of hours. Temperature 0 gives every source the same share.</p>
      </Scene>
    )
  }

  if (scene === 'traps') {
    return (
      <Scene>
        <div className="bd-two">
          <Figure label="Trap 1 · the TDT loss needs CUDA">
            <Mono
              label="The two errors NeMo's TDT losses raise on a CPU."
              lines={[
                { text: 'loss_name: tdt', tone: 'mute' },
                { text: 'TDT is not yet implemented for non CUDA computation', tone: 'accent' },
                { text: '' },
                { text: 'loss_name: tdt_pytorch', tone: 'mute' },
                { text: 'Torch not compiled with CUDA enabled', tone: 'accent' },
              ]}
            />
            <p className="kit-hint">Fix for the laptop check only: cpu_tdt_loss.py, the same recursion on any device. It matches NeMo's reference to 2e-7.</p>
          </Figure>
          <Figure label="Trap 2 · change_vocabulary resets the loss">
            <IsoPipeline
              stations={[
                { label: 'TDT loss', sub: 'from __init__', tone: 'accent' },
                { label: 'change_vocab', sub: 'NeMo 3.0.0' },
                { label: 'RNN-T loss', sub: 'wrong' },
              ]}
              sublabels
              active={2}
              gap={3.4}
              size={2.2}
              height={150}
              label="change_vocabulary rebuilds the loss as plain RNN-T, without the duration outputs."
            />
            <p className="kit-hint">Fix: finetune.py builds the TDT loss again after the swap. Without it the run trains with the wrong loss and reports no error.</p>
          </Figure>
        </div>
        <Source>recipes/parakeet-indic/README.md, sections 2 and 6</Source>
      </Scene>
    )
  }

  if (scene === 'smoke') {
    const runs = [
      { what: 'uv sync, NeMo 3.0.0', result: 'Ran', time: '~14 min' },
      { what: 'Load Parakeet v3, transcribe one clip', result: '627 008 134 parameters', time: '30 to 106 s load' },
      { what: 'extend_tokenizer.py, 12 Hindi transcripts', result: '8 192 → 8 440, base ids unchanged', time: '29 s' },
      { what: 'finetune.py, 4 steps of 2 clips', result: 'Ran, with cpu_tdt_loss.py', time: '1 087 s' },
      { what: 'evaluate.py, 3 English + 3 Hindi clips', result: 'Ran for 2 of 4 models', time: 'a few minutes' },
    ]
    return (
      <Scene>
        <Table
          label="The CPU smoke run on an Apple M4"
          rows={runs}
          rowKey={r => r.what}
          columns={[
            { key: 'w', label: 'Step', cell: r => r.what },
            { key: 'r', label: 'Result', cell: r => r.result },
            { key: 't', label: 'Time', align: 'right', cell: r => r.time },
          ]}
        />
        <Figure label="Train loss over the 4 steps">
          <Bars
            items={[8.75, 12.52, 12.51, 12.71].map((v, i) => ({ label: `step ${i + 1}`, note: i < 3 ? 'encoder frozen' : 'everything trains', value: v, tone: i < 3 ? 'ink' : 'accent' }))}
            format={v => v.toFixed(2)}
            labelWidth={130}
            max={14}
            label="Train loss for the four smoke steps: 8.75, 12.52, 12.51 and 12.71."
          />
        </Figure>
        <Callout tone="note">Four steps teach a 0.6B model nothing. Validation WER on Hindi stayed at 1.00. The run proves that every piece connects.</Callout>
        <Source>recipes/parakeet-indic/README.md, section 6</Source>
      </Scene>
    )
  }

  if (scene === 'cost') {
    return (
      <Scene>
        <Table
          label="Estimated A100 time and cost for sfs-indic"
          rows={[
            { run: 'Hindi pilot, 2 000 h × 5 epochs', h: '14 to 50', c: '$20 to $70', s: '$31 to $110' },
            { run: 'finetune.yaml, 20 000 steps on 8 GPUs', h: '38 to 133', c: '$53 to $185', s: '$83 to $292' },
            { run: 'All 19 300 h × 10 epochs', h: 'up to 965', c: 'up to $1 341', s: 'up to $2 113' },
          ]}
          rowKey={r => r.run}
          columns={[
            { key: 'r', label: 'Run', cell: r => r.run },
            { key: 'h', label: 'A100-hours', align: 'right', cell: r => r.h },
            { key: 'c', label: 'Community', align: 'right', cell: r => r.c },
            { key: 's', label: 'Secure', align: 'right', cell: r => r.s },
          ]}
        />
        <p className="kit-hint">
          All estimates <Estimate />. Throughput is compute.md's assumed 200 to 700 audio-hours per A100-hour. Nobody has timed this recipe on a GPU yet.
        </p>
        <Figure label="Who sfs-indic must be measured against · Hindi">
          <Bars
            items={[
              { label: 'IndicConformer-600M', note: 'MIT, best open model on the Hindi tab', value: 8.78, tone: 'ink' },
              { label: 'nemotron-3.5-asr-streaming', note: 'OpenMDW', value: 14.18, tone: 'ink' },
              { label: 'sfs-indic', note: 'not trained yet', value: null, text: 'TBD' },
            ]}
            format={v => `${v.toFixed(2)} WER`}
            labelWidth={190}
            max={16}
            label="Open ASR Leaderboard v1.18.2, Hindi WER: IndicConformer 8.78, nemotron 14.18. sfs-indic has no number yet."
          />
        </Figure>
        <Source>recipes/parakeet-indic/README.md, section 5 · docs/research/leaderboard.md, Hindi leaderboard</Source>
      </Scene>
    )
  }

  return (
    <PipelineRecap
      stations={[
        { label: 'Merge', sub: '8 192 → +new', text: 'Append Indic pieces. Old ids stay put.' },
        { label: 'Surgery', sub: 'copy rows', text: 'Copy old rows back. New rows start as a lowered <unk>.' },
        { label: 'Loss', sub: 'TDT again', text: 'Rebuild the TDT loss after the vocabulary swap.' },
        { label: 'Freeze', sub: '2 000 steps', text: 'Decoder and joint first, then the encoder at a third of the rate.' },
        { label: 'Replay', sub: '15%', text: 'Keep feeding European speech so it is not forgotten.' },
      ]}
      here={0}
      stepIndex={stepIndex}
      playing={playing}
      label="Teaching Parakeet new languages"
      caption="Every station ran on a laptop CPU. The real run needs A100s and must report its WER, win or lose."
    />
  )
}
