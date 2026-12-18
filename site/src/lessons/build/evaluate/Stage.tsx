import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { AlignView, Cite, Controls, Figure, Segmented, Toggle, align, counts, corpusWer, normalizeText, usePlayhead, useReducedMotion, words } from '../../../ui'
import { LabMachine, RecapCards, type LabMachineProps } from '../_shared/machines'
import { FairScene } from './scenes'
import { Bars, Scene, Source, Table } from '../_shared/parts'
import { CLIPS, MODELS, type ModelId } from './clips'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'normalise', 'corpus', 'languages', 'check-corpus', 'myth', 'predict', 'ranking', 'check-normaliser', 'small', 'fair', 'check-clips', 'recap'] as const
type Scene = (typeof SCENES)[number]

type Norm = 'none' | 'lower' | 'punct' | 'full'
const NORMS: { value: Norm; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'lower', label: 'Lowercase' },
  { value: 'punct', label: 'Punctuation' },
  { value: 'full', label: 'normalize_text' },
]
const normaliser = (n: Norm) => (s: string) => normalizeText(s, { lowercase: n === 'lower' || n === 'full', punctuation: n === 'punct' || n === 'full' })
const pct2 = (r: number) => `${(r * 100).toFixed(2)}%`

function scores(n: Norm) {
  const f = normaliser(n)
  return MODELS.map(m => ({ ...m, wer: corpusWer(CLIPS.map(c => [f(c.ref), f(c.hyp[m.id])] as [string, string])) })).sort((a, b) => a.wer - b.wer)
}

const LANGS = ['hi', 'bn', 'ta', 'ur', '…', 'en', 'de', 'fr', '…']
const COVER: { model: string; langs: (l: string) => boolean }[] = [
  { model: 'sfs-indic', langs: () => true },
  { model: 'parakeet-tdt-0.6b-v3', langs: l => ['en', 'de', 'fr', '…'].includes(l) },
  { model: 'IndicConformer-600M', langs: l => ['hi', 'bn', 'ta', 'ur'].includes(l) },
  { model: 'nemotron-3.5-asr-streaming', langs: l => l === 'hi' },
]

export function EvaluateStage({ stepIndex, playing }: StageProps) {
  const named: Scene = SCENES[stepIndex] ?? 'problem'
  // The myth sees the raw ranking, as the predict step does. A check shows the figure it asks about once it is answered.
  const scene = named === 'myth' ? 'predict' : named === 'check-corpus' ? 'corpus' : named === 'check-normaliser' ? 'ranking' : named === 'check-clips' ? 'small' : named
  const setReadouts = useReadouts()
  const [norm, setNorm] = useState<Norm>('full')
  const [clipNorm, setClipNorm] = useState(false)
  const [model, setModel] = useState<ModelId>('parakeet')
  const [mean, setMean] = useState(false)
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const machine = (props: Omit<LabMachineProps, 'playing' | 'stepKey'>) => <LabMachine playing={playing} stepKey={stepIndex} {...props} />

  useEffect(() => {
    if (scene === 'ranking') setReadouts({ normaliser: NORMS.find(n => n.value === norm)!.label, best: scores(norm)[0].label, wer: pct2(scores(norm)[0].wer) })
    else if (scene === 'predict') setReadouts({ normaliser: 'None', best: scores('none')[0].label, wer: pct2(scores('none')[0].wer) })
    else if (scene === 'normalise') {
      const f = normaliser(clipNorm ? 'full' : 'none')
      setReadouts({ normaliser: clipNorm ? 'normalize_text' : 'None', best: '—', wer: pct2(counts(align(words(f(CLIPS[0].ref)), words(f(CLIPS[0].hyp.parakeet)))).rate) })
    } else if (scene === 'corpus') {
      const f = normaliser('full')
      setReadouts({ normaliser: 'normalize_text', best: '—', wer: pct2(corpusWer(CLIPS.map(c => [f(c.ref), f(c.hyp[model])] as [string, string]))) })
    } else setReadouts({ normaliser: '—', best: '—', wer: '—' })
  }, [scene, norm, clipNorm, model, setReadouts])

  if (scene === 'problem') {
    return (
      <Scene>
        {machine({ set: 'English test sets', model: 'parakeet v3', norm: 'leaderboard rules', score: 'WER 6.34 or 7.04?', scoreTone: 'orange', label: 'One model, two scores: the same Parakeet v3 weights get 6.34 on its model card and 7.04 on the leaderboard, because the test sets changed.' })}
        <Figure label="parakeet-tdt-0.6b-v3 · English average WER" caption="Same model, same weights. The leaderboard changed its English test sets after the model card was written.">
          <Bars
            items={[
              { label: 'Its model card', note: 'older leaderboard test sets', value: 6.34, tone: 'ink' },
              { label: 'Open ASR Leaderboard v1.18.2', note: 'nine sets, LibriSpeech dropped', value: 7.04, tone: 'accent' },
            ]}
            format={v => v.toFixed(2)}
            labelWidth={200}
            max={8}
            label="Parakeet v3 English average WER: 6.34 on its model card, 7.04 on leaderboard v1.18.2."
          />
        </Figure>
        <Source><Cite bare to={['leaderboard:L1']} /></Source>
      </Scene>
    )
  }

  if (scene === 'normalise') {
    const c = CLIPS[0]
    const f = normaliser(clipNorm ? 'full' : 'none')
    const ops = align(words(f(c.ref)), words(f(c.hyp.parakeet)))
    const k = counts(ops)
    return (
      <Scene>
        <Controls>
          <Toggle label="Normalise both sides" checked={clipNorm} onChange={setClipNorm} />
        </Controls>
        {machine({ set: 'FLEURS en clip 0', model: 'parakeet v3', modelTone: 'blue', norm: clipNorm ? 'normalize_text' : undefined, score: `${k.errors} of ${k.refLength} words wrong`, height: 200, label: `Parakeet v3 on one clip: ${k.errors} of ${k.refLength} words wrong ${clipNorm ? 'after' : 'without'} normalising both sides.` })}
        <Figure label={`FLEURS English test clip 0 · Parakeet v3 · ${k.errors} of ${k.refLength} words wrong · reference on top`}>
          <AlignView ops={ops} label="The reference and Parakeet's transcript, word by word." />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'corpus') {
    const f = normaliser('full')
    const per = CLIPS.map(c => counts(align(words(f(c.ref)), words(f(c.hyp[model])))))
    const corpus = per.reduce((s, k) => s + k.errors, 0) / per.reduce((s, k) => s + k.refLength, 0)
    const avg = per.reduce((s, k) => s + k.rate, 0) / per.length
    return (
      <Scene>
        <Controls>
          <Segmented label="Model" value={model} onChange={setModel} options={MODELS.filter(m => m.real).map(m => ({ value: m.id, label: m.label }))} />
          <Toggle label="Average the clip WERs instead" checked={mean} onChange={setMean} />
        </Controls>
        {machine({ set: '3 FLEURS en clips', model: MODELS.find(m => m.id === model)!.label, modelTone: 'blue', norm: 'normalize_text', score: mean ? `mean ${pct2(avg)}` : `corpus ${pct2(corpus)}`, height: 150, label: `${MODELS.find(m => m.id === model)!.label} on three clips: corpus WER ${pct2(corpus)}, mean of clip WERs ${pct2(avg)}.` })}
        <Table
          label="Errors and reference words per clip, after normalize_text · averaging clips gives a short clip as much weight as a long one, so sfs.metrics.wer and the recipe use corpus WER"
          rows={per.map((k, i) => ({ i, ...k }))}
          rowKey={r => String(r.i)}
          columns={[
            { key: 'c', label: 'Clip', cell: r => `FLEURS en test ${r.i}` },
            { key: 'e', label: 'Errors', align: 'right', cell: r => r.errors },
            { key: 'n', label: 'Words', align: 'right', cell: r => r.refLength },
            { key: 'w', label: 'Clip WER', align: 'right', cell: r => pct2(r.rate) },
          ]}
        />
      </Scene>
    )
  }

  if (scene === 'languages') {
    return (
      <Scene>
        {machine({ set: 'FLEURS + IndicVoices', model: 'each model', norm: 'normalize_text', score: 'WER per language', height: 140, label: 'evaluate.py runs every model on FLEURS test and IndicVoices valid, normalises both sides and writes one WER per language.' })}
        <Figure label="Which model is scored on which language" caption="evaluate.py scores each model only on languages it supports. Columns are a sample of the 36.">
          <div className="bd-table-wrap">
            <table className="bd-table" aria-label="Models against languages. A filled dot means the model is scored on that language.">
              <thead>
                <tr>
                  <th scope="col">Model</th>
                  {LANGS.map((l, i) => (
                    <th key={i} scope="col" className="is-num">
                      {l}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COVER.map(r => (
                  <tr key={r.model} className={r.model === 'sfs-indic' ? 'is-active' : undefined}>
                    <td>{r.model}</td>
                    {LANGS.map((l, i) => (
                      <td key={i} className="is-num">
                        {r.langs(l) ? '●' : '·'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Figure>
        <Source>recipes/parakeet-indic/README.md, sections 1 and 4</Source>
      </Scene>
    )
  }

  if (scene === 'ranking' || scene === 'predict') {
    const ranked = scores(scene === 'predict' ? 'none' : norm)
    return (
      <Scene>
        {scene === 'ranking' && (
          <Controls>
            <Segmented label="Normaliser on both sides" value={norm} onChange={setNorm} options={NORMS} />
          </Controls>
        )}
        {machine({ set: '3 FLEURS en clips', model: ranked[0].label, modelTone: 'blue', norm: scene === 'predict' || norm === 'none' ? undefined : NORMS.find(n => n.value === norm)!.label, score: `winner: ${ranked[0].label}`, height: 210, label: `With this normaliser the winner is ${ranked[0].label}.` })}
        <Figure label="Corpus WER on 3 FLEURS English clips · lower is better">
          <Bars
            items={ranked.map((m, i) => ({ key: m.id, label: `${i + 1}. ${m.label}`, note: m.note, value: m.wer * 100, tone: i === 0 ? 'accent' : m.real ? 'ink' : 'data' }))}
            format={v => `${v.toFixed(2)}%`}
            labelWidth={190}
            max={20}
            label={`Ranking with this normaliser: ${ranked.map(m => `${m.label} ${pct2(m.wer)}`).join(', ')}.`}
          />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'fair') {
    const rows = [
      { what: 'IndicConformer · Arena', value: '8.78', why: 'other test set', ok: false, wer: 8.78 },
      { what: 'nemotron · FLEURS hi', value: '8.13–6.81', why: 'normaliser unknown', ok: false, wer: [6.81, 8.13] as [number, number] },
      { what: 'IndicConformer · Vaani', value: '13.2', why: 'other test set', ok: false, wer: 13.2 },
      { what: 'evaluate.py', value: 'TBD', why: 'same clips, same rules', ok: true, wer: null },
    ]
    return (
      <Scene>
        <Figure label="Published Hindi WERs against the recipe's own evaluation · comparable with sfs-indic?" caption="Voice Arena is Monsoon + Private; IndicConformer's leaderboard row uses the leaderboard's normaliser. evaluate.py runs FLEURS test and IndicVoices valid through normalize_text.">
          <FairScene
            rows={rows}
            label={`Four Hindi numbers. ${rows.map(r => `${r.what}, WER ${r.value}: ${r.ok ? 'comparable' : 'not comparable'}, ${r.why}`).join('; ')}.`}
          />
        </Figure>
        <Source><Cite bare to={['leaderboard:L1']} /> · recipes/parakeet-indic/README.md, section 4</Source>
      </Scene>
    )
  }

  if (scene === 'small') {
    return (
      <Scene>
        {machine({ set: '3 clips · 73 words', model: 'after 4 CPU steps', modelTone: 'blue', norm: 'normalize_text', score: '4 / 73 = 5.48%', height: 150, label: 'The laptop evaluation: 73 words, so one word is 1.37 points of WER.' })}
        <Figure label="The laptop evaluation · 3 English clips, 73 words" caption="With 73 words, one word is 1.37 points of WER.">
          <Bars
            items={[
              { label: 'parakeet-v3', note: '3 errors', value: 4.11, tone: 'ink' },
              { label: 'after 4 CPU steps', note: '4 errors', value: 5.48, tone: 'accent' },
            ]}
            format={v => `${v.toFixed(2)}%`}
            labelWidth={160}
            max={8}
            label="English WER: Parakeet v3 4.11, the 4-step model 5.48. The gap is one word."
          />
        </Figure>
        <p className="kit-hint">The extra error: the 4-step model dropped “and” in clip 2. Three clips can show that a script runs. They cannot rank models.</p>
        <Source>recipes/parakeet-indic/README.md, section 6 (evaluation)</Source>
      </Scene>
    )
  }

  const at = reduced ? 1 : Math.floor(t * RECAP.length)
  return (
    <Scene>
      <Figure label="Evaluate like a lab" caption="Every model goes through the same five stations, or the numbers do not compare.">
        {machine({ set: 'same clips', model: 'any model', norm: 'normalize_text', score: at >= 3 ? 'Σ errors ÷ Σ words' : 'corpus WER', height: 170, label: 'Evaluate like a lab: the same test set, the same normaliser on both sides, alignment, corpus WER, and a report win or lose.' })}
      </Figure>
      <RecapCards items={RECAP} active={at} />
    </Scene>
  )
}

const RECAP = [
  { label: 'Test set', text: 'FLEURS test and IndicVoices valid, per language.' },
  { label: 'Normalise', text: 'Same rules on reference and hypothesis.' },
  { label: 'Align', text: 'Count substitutions, deletions, insertions.' },
  { label: 'Corpus WER', text: 'Σ errors ÷ Σ words, not the mean of clip WERs.' },
  { label: 'Report', text: 'Baselines on the same clips. Published numbers as context.' },
]
