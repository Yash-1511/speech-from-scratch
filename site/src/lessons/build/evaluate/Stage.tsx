import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { AlignView, Callout, Cite, Controls, Figure, Segmented, Toggle, Verdicts, align, counts, corpusWer, normalizeText, usePlayhead, useReducedMotion, words } from '../../../ui'
import { LabMachine, RecapCards, type LabMachineProps } from '../_shared/machines'
import { Bars, Scene, Source, Stat, StatRow, Table } from '../_shared/parts'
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
        <Callout tone="note">A WER is a property of a model, a test set, a normaliser and a formula together. Change one and the number changes.</Callout>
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
        {machine({ set: 'FLEURS en clip 0', model: 'parakeet v3', norm: clipNorm ? 'normalize_text' : undefined, score: `WER ${pct2(k.rate)}`, scoreTone: clipNorm ? 'blue' : 'orange', height: 160, label: clipNorm ? `Both sides go through normalize_text: WER ${pct2(k.rate)}, real word errors only.` : `Raw text, no normaliser: commas and full stops count, WER ${pct2(k.rate)}.` })}
        <Figure label="FLEURS English test clip 0 · Parakeet v3" caption="Reference on top, model below, errors in orange. From the laptop check in the recipe.">
          <AlignView ops={ops} label="The reference and Parakeet's transcript, word by word." />
        </Figure>
        <Verdicts
          items={[
            {
              label: `${k.errors} of ${k.refLength} words wrong · WER ${pct2(k.rate)}`,
              text: clipNorm ? '“to” dropped and “year” → “years”. Real word differences.' : 'Commas, a full stop and “25-30” count as wrong words.',
            },
          ]}
        />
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
        <StatRow>
          <Stat value={pct2(mean ? avg : corpus)} label={mean ? 'mean of the three clip WERs' : 'corpus WER: all errors ÷ all words'} tone="accent" />
          <Stat value={pct2(mean ? corpus : avg)} label={mean ? 'corpus WER' : 'mean of clip WERs'} />
        </StatRow>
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
        <Table
          label="The two test suites"
          rows={[
            { set: 'FLEURS test', langs: 'all 36', note: 'about 12 h of read speech per language, open' },
            { set: 'IndicVoices valid', langs: '11 Indian', note: 'no public test split, so nothing trains on valid' },
          ]}
          rowKey={r => r.set}
          columns={[
            { key: 's', label: 'Test set', cell: r => <b>{r.set}</b> },
            { key: 'l', label: 'Languages', cell: r => r.langs },
            { key: 'n', label: 'Note', cell: r => r.note },
          ]}
        />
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
        {machine({ set: '3 FLEURS en clips', model: ranked[0].label, modelTone: 'blue', norm: scene === 'predict' || norm === 'none' ? undefined : NORMS.find(n => n.value === norm)!.label, score: `winner: ${ranked[0].label}`, height: 150, label: `With this normaliser the winner is ${ranked[0].label}.` })}
        <Figure label="Corpus WER on 3 FLEURS English clips · lower is better">
          <Bars
            items={ranked.map((m, i) => ({ key: m.id, label: `${i + 1}. ${m.label}`, note: m.note, value: m.wer * 100, tone: i === 0 ? 'accent' : m.real ? 'ink' : 'data' }))}
            format={v => `${v.toFixed(2)}%`}
            labelWidth={190}
            max={20}
            label={`Ranking with this normaliser: ${ranked.map(m => `${m.label} ${pct2(m.wer)}`).join(', ')}.`}
          />
        </Figure>
        <p className="kit-hint">Model C is made up for this lesson: lower case, no punctuation, two real word errors. The other two transcripts are real.</p>
      </Scene>
    )
  }

  if (scene === 'fair') {
    const rows = [
      { what: 'IndicConformer-600M, Hindi', value: '8.78', set: 'Voice Arena Monsoon + Private', norm: 'leaderboard’s', ok: 'No: other test set' },
      { what: 'nemotron-3.5-asr-streaming, Hindi', value: '8.13 to 6.81', set: 'FLEURS Hindi', norm: 'not stated', ok: 'No: unknown normaliser' },
      { what: 'IndicConformer-600M, Hindi', value: '13.2', set: 'Vaani Hindi', norm: 'not stated', ok: 'No: other test set' },
      { what: 'evaluate.py, every model', value: 'TBD', set: 'FLEURS test + IndicVoices valid', norm: 'normalize_text', ok: 'Yes: same clips, same rules' },
    ]
    return (
      <Scene>
        {machine({ set: 'same clips', model: 'every model', modelTone: 'blue', norm: 'same rules', score: 'comparable WERs', height: 140, label: 'A fair comparison: every model runs on the same clips through the same normaliser.' })}
        <Table
          label="Published Hindi numbers against the recipe's own evaluation"
          rows={rows}
          rowKey={r => r.what + r.value}
          active={3}
          columns={[
            { key: 'w', label: 'Number', cell: r => r.what },
            { key: 'v', label: 'WER', align: 'right', cell: r => r.value },
            { key: 's', label: 'Test set', cell: r => r.set },
            { key: 'n', label: 'Normaliser', cell: r => r.norm },
            { key: 'o', label: 'Comparable with sfs-indic?', cell: r => <b>{r.ok}</b> },
          ]}
        />
        <Callout tone="key">Run every model yourself on the same clips with the same normaliser. Print published numbers underneath, labelled as context.</Callout>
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
