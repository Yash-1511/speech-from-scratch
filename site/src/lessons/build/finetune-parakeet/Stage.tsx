import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import {
  CellGrid,
  Cite,
  Controls,
  Figure,
  LinePlot,
  Segmented,
  Slider,
  StackBar,
  Toggle,
  TokenRow,
  Verdicts,
  isDevanagari,
  usePlayhead,
  useReducedMotion,
  type Cell,
} from '../../../ui'
import { MixMachine, ParakeetMachine, RecapCards, type ParakeetMachineProps } from '../_shared/machines'
import { Bars, Scene, Source, Table } from '../_shared/parts'
import { num } from '../_shared/prices'
import { PIECES, type Piece } from './pieces'
import './finetune.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['latin', 'nopieces', 'options', 'merge', 'check-merge', 'myth', 'predict', 'surgery', 'check-copy', 'freeze', 'mix', 'smoke', 'cost', 'recap'] as const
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
  const named: Scene = SCENES[stepIndex] ?? 'latin'
  // The myth sees the output rows, as the predict step does. A check shows the figure it asks about once it is answered.
  const scene = named === 'myth' ? 'predict' : named === 'check-merge' ? 'merge' : named === 'check-copy' ? 'surgery' : named
  const setReadouts = useReadouts()
  const [option, setOption] = useState<'swap' | 'agg' | 'merge'>('merge')
  const [row, setRow] = useState(2)
  const [after, setAfter] = useState(true)
  const [init, setInit] = useState<'unk' | 'zero'>('zero')
  const [step, setStep] = useState(1000)
  const [replay, setReplay] = useState(15)
  const [temp, setTemp] = useState(0.5)
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })

  useEffect(() => {
    if (scene === 'merge') setReadouts({ vocab: after ? MERGED : BASE, pieces: PIECES[row][after ? 'after' : 'before'].length, unk: PIECES[row][after ? 'after' : 'before'].filter(p => p.unk).length })
    else if (scene === 'nopieces') setReadouts({ vocab: BASE, pieces: PIECES[2].before.length, unk: PIECES[2].before.filter(p => p.unk).length })
    else setReadouts({ vocab: scene === 'latin' ? BASE : MERGED, pieces: '—', unk: '—' })
  }, [scene, row, after, setReadouts])

  const machine = (props: Omit<ParakeetMachineProps, 'playing' | 'stepKey'>) => <ParakeetMachine playing={playing} stepKey={stepIndex} {...props} />

  if (scene === 'latin') {
    return (
      <Scene>
        {machine({ values: { joint: '8 192 pieces', out: 'Kochi Aruumi Astra…' }, height: 190, label: 'Parakeet as a machine: Hindi speech goes up the encoder, the decoder and joint pick from 8 192 pieces, and the transcript comes out in Latin letters.' })}
        <Figure label="FLEURS Hindi test clip · reference, the first words" caption="Coloured by script: Devanagari in blue, Latin letters in pink. Read the Latin aloud: “Kochi Aruumi Astra Kendra” is close to “kuchh anuon asthir kendrak”.">
          <TokenRow tokens={[...REF.split(' ').slice(0, 9), '…'].map(w => ({ text: w, tone: scriptTone(w) }))} label="The reference transcript, in Devanagari." />
        </Figure>
        <Figure label="parakeet-tdt-0.6b-v3 · its transcript">
          <TokenRow tokens={[...PARAKEET.split(' ').slice(0, 7), '…'].map(w => ({ text: w, tone: scriptTone(w) }))} label="Parakeet's transcript: the sounds of the Hindi words written in Latin letters." />
        </Figure>
        <Source>recipes/parakeet-indic/README.md, section 6</Source>
      </Scene>
    )
  }

  if (scene === 'nopieces') {
    const p = PIECES[2]
    return (
      <Scene>
        {machine({ values: { joint: '8 192 pieces · 0 Indian', out: '▁ <unk> ▁ <unk>' }, outTone: 'orange', height: 190, label: "Parakeet's 8 192 pieces hold no Indian script, so every Hindi word reaches the transcript as a space marker and an unknown token." })}
        <Figure label={`“${p.text}” · Parakeet's tokenizer`} caption="Each Hindi word becomes a space marker ▁ and one <unk>, the unknown token. The text is lost before the model sees it.">
          <TokenRow tokens={p.before.map(pieceToken)} showIndex label="The Hindi sentence in Parakeet's pieces: a space marker and an unknown token for every word." />
        </Figure>
        <Source><Cite bare to={['models:P1']} /> · the course’s laptop tokenizer run (14 pieces, 7 unknown)</Source>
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
        {machine({ jointTone: option === 'swap' ? 'orange' : 'blue', values: { joint: option === 'swap' ? 'Indic pieces only' : option === 'agg' ? 'one range per language' : '8 192 + new pieces', out: option === 'swap' ? 'European lost' : 'European kept' }, outTone: option === 'swap' ? 'orange' : 'blue', height: 160, label: `${info.title}: ${info.how} European languages: ${info.eu}` })}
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
        return (
      <Scene>
        <Controls>
          <Segmented label="Sentence" value={String(row)} onChange={v => setRow(Number(v))} options={PIECES.map((r, i) => ({ value: String(i), label: i === 3 ? 'Hindi 2' : r.lang }))} />
          <Toggle label="After the merge" checked={after} onChange={setAfter} />
        </Controls>
        {machine({ jointTone: after ? 'blue' : 'sand', values: { joint: after ? `${num(MERGED)} pieces` : `${num(BASE)} pieces`, out: `${pieces.length} pieces · ${pieces.filter(x => x.unk).length} unknown` }, outTone: pieces.some(x => x.unk) ? 'orange' : 'blue', height: 145, label: `The merged tokenizer: “${p.text}” comes out as ${pieces.length} pieces, ${pieces.filter(x => x.unk).length} of them unknown.` })}
        <Figure
          label={`“${p.text}” · ${after ? `merged tokenizer, ${num(MERGED)} pieces` : `Parakeet v3, ${num(BASE)} pieces`}`}
          caption="Encoded with the tokenizer from the CPU smoke run (runs/sfs-indic-cpu/tokenizer), 248 new pieces."
        >
          <TokenRow tokens={pieces.map(pieceToken)} label={`The sentence in ${pieces.length} pieces. Unknown pieces in amber, new pieces in blue.`} />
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
      </Scene>
    )
  }

  if (scene === 'surgery' || scene === 'predict') {
    const grid = (
      <Figure label="The joint's output rows · one row per possible output" caption="Old token rows, the blank and the 5 duration rows are copied to their new places. New rows go in between.">
        <div className="ft-rows">
          <span className="label">before · 8 192 + blank + 5</span>
          <CellGrid cells={rows(false)} cellW={16} cellH={16} label="Before: token rows, then the blank row, then five duration rows." />
          <span className="label">after · 8 440 + blank + 5</span>
          <CellGrid cells={rows(true)} cellW={16} cellH={16} label="After: the same token rows, four new rows in blue, then the blank and duration rows." />
        </div>
      </Figure>
    )
    if (scene === 'predict') return <Scene>{machine({ jointTone: 'blue', values: { joint: '+248 new rows', out: 'English clip → ?' }, height: 170, label: 'The joint now has 248 new output rows. What does it write for an English clip?' })}{grid}</Scene>
    return (
      <Scene>
        {machine({ jointTone: init === 'unk' ? 'blue' : 'orange', values: { voice: 'an English clip', joint: init === 'unk' ? 'new rows: lowered <unk>' : 'new rows: zeros + bias', out: init === 'unk' ? '▁the …' : 'Hindi pieces only' }, outTone: init === 'unk' ? 'blue' : 'orange', height: 140, label: init === 'unk' ? 'With the new rows a lowered copy of the unknown row, the English clip still transcribes as English.' : 'With zero rows plus a bias, a new Hindi piece wins every frame and English comes out as Hindi pieces.' })}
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
          {machine({ encoder: frozen ? 'frozen' : 'train', jointTone: 'blue', values: { encoder: frozen ? 'frozen' : `lr ${(lrAt(step, 3e-5) * 1e5).toFixed(2)}e-5`, joint: `lr ${(lrAt(step, 1e-4) * 1e5).toFixed(2)}e-5` }, outTone: 'blue', height: 140, label: frozen ? 'Stage A: the encoder is frozen; only the decoder and joint train.' : 'Stage B: the encoder trains too, at a third of the rate.' })}
        </Figure>
        <Figure label="Learning rate (× 10⁻⁵) over 20 000 steps" caption="Computed from finetune.yaml: 1 000 warmup steps, then a cosine down to 1e-6.">
          <LinePlot
            frame
            height={130}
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
        <Figure label="Where the training clips come from" caption="Indian drums are sized by their hours, the European one by its share. Each pill is the share of clips drawn from it.">
          <MixMachine
            sources={[...SOURCES.map((s, i) => ({ label: s.label, hours: s.hours, share: inner[i] * indic, tone: (['blue', 'pink', 'sand', 'sand'] as const)[i] })), { label: 'European', share: replay / 100, tone: 'orange' as const }]}
            playing={playing}
            stepKey={stepIndex}
            height={190}
            label={`Five drums feed one conveyor into Parakeet: the four Indian sources share ${100 - replay}% of the clips after the temperature, and European replay gives ${replay}%.`}
          />
        </Figure>
        <Figure label="Share of training clips from each source">
          <StackBar parts={parts} capacity={100} capacityLabel="100%" format={v => `${v.toFixed(1)}%`} label="Sampling share of each source after the replay split and the temperature." />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'smoke') {
    const runs = [
      { what: 'Load Parakeet v3, transcribe one clip', result: '627 008 134 parameters', time: '30 to 106 s load' },
      { what: 'extend_tokenizer.py, 12 Hindi transcripts', result: '8 192 → 8 440, base ids unchanged', time: '29 s' },
      { what: 'finetune.py, 4 steps of 2 clips', result: 'Ran, with cpu_tdt_loss.py', time: '1 087 s' },
      { what: 'evaluate.py, 3 English + 3 Hindi clips', result: 'Ran for 2 of 4 models', time: 'a few minutes' },
    ]
    return (
      <Scene>
        {machine({ jointTone: 'blue', values: { voice: '2 clips a step', encoder: 'Apple M4 CPU', joint: '4 steps · 1 087 s', out: 'Hindi WER 1.00' }, outTone: 'orange', height: 150, label: 'The laptop smoke run: every piece connects on an Apple M4 CPU, but after 4 steps the Hindi WER is still 1.00.' })}
        <Table
          label="The CPU smoke run on an Apple M4 · README sections 2 and 6"
          rows={runs}
          rowKey={r => r.what}
          columns={[
            { key: 'w', label: 'Step', cell: r => r.what },
            { key: 'r', label: 'Result', cell: r => r.result },
            { key: 't', label: 'Time', align: 'right', cell: r => r.time },
          ]}
        />
        <Verdicts
          items={[
            { label: 'Trap 1', text: 'NeMo’s TDT losses raise “not yet implemented for non CUDA computation”. Fix for the laptop: cpu_tdt_loss.py, which matches NeMo’s reference to 2e-7.' },
            { label: 'Trap 2', text: 'change_vocabulary rebuilds the loss as plain RNN-T. Fix: finetune.py builds the TDT loss again.' },
          ]}
        />
      </Scene>
    )
  }

  if (scene === 'cost') {
    return (
      <Scene>
        {machine({ jointTone: 'blue', values: { encoder: '8 × A100', joint: '$53 to $185', out: 'Hindi WER: TBD' }, outTone: 'blue', height: 140, label: 'The full recipe on 8 A100s is estimated at $53 to $185. Its Hindi WER is not known yet.' })}
        <Table
          label="Estimated A100 time and cost for sfs-indic · all estimates: compute.md assumes 200 to 700 audio-hours per A100-hour, and nobody has timed this recipe on a GPU yet"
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
        <Source>recipes/parakeet-indic/README.md, section 5 · <Cite bare to={['leaderboard:L1']} />, Hindi tab</Source>
      </Scene>
    )
  }

  const at = reduced ? 0 : Math.floor(t * RECAP.length)
  const recap = [
    { jointTone: 'blue' as const, values: { joint: '8 192 → 8 440 pieces' } },
    { jointTone: 'blue' as const, values: { joint: 'old rows copied back' } },
    { jointTone: 'blue' as const, values: { joint: 'TDT loss rebuilt' } },
    { encoder: 'frozen' as const, jointTone: 'blue' as const, values: { encoder: '2 000 steps' } },
    { jointTone: 'blue' as const, values: { voice: '15% European replay' } },
  ][at]
  return (
    <Scene>
      <Figure label="Teaching Parakeet new languages" caption="Every station ran on a laptop CPU. The real run needs A100s and must report its WER, win or lose.">
        {machine({ ...recap, outTone: 'blue', height: 180, label: 'Teaching Parakeet new languages: merge the tokenizer, copy the old rows, rebuild the TDT loss, freeze the encoder first, and keep replaying European speech.' })}
      </Figure>
      <RecapCards items={RECAP} active={at} />
    </Scene>
  )
}

const RECAP = [
  { label: 'Merge', text: 'Append Indic pieces. Old ids stay put.' },
  { label: 'Surgery', text: 'Copy old rows back. New rows start as a lowered <unk>.' },
  { label: 'Loss', text: 'Rebuild the TDT loss after the vocabulary swap.' },
  { label: 'Freeze', text: 'Decoder and joint first, then the encoder at a third of the rate.' },
  { label: 'Replay', text: 'Keep feeding European speech so it is not forgotten.' },
]
