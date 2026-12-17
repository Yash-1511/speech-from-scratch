import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, Segmented, Slider, Toggle } from '../../../ui'
import { Bars, Scene, Source, Stat, StatRow, fmt } from '../_shared/charts'
import { ClipCard } from '../_shared/ClipCard'
import { GRANARY_STATIONS, Machine } from '../_shared/machine'
import { DEFAULT_FILTERS, makePool, poolStats, rejectReason, type FilterSettings } from '../_shared/pool'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['scarce', 'teacher', 'machine', 'two-pass', 'run', 'check-passes', 'myth', 'guess', 'granary-v1', 'check-drop', 'worth-it', 'v2', 'recap'] as const
type Scene = (typeof SCENES)[number]

const STATION_TEXT = [
  'Audio from YouTube videos under Creative Commons (YODAS, YouTube-Commons) and parliament and audiobook audio (MOSEL).',
  'Convert to 16 kHz mono. Silero VAD finds speech and pads it by 400 ms. Segments are capped at 40 s.',
  'FasterWhisper large-v3 listens once and names the language.',
  'Whisper listens again with that language fixed and writes the transcript. Beam size 5, batch 16.',
  'Drop wrong-language clips, hallucinations, odd character rates and characters outside the allowed set.',
  'What survives becomes manifest lines with machine-written text.',
]

export function PseudoLabellingStage({ stepIndex }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'scarce'
  const setReadouts = useReadouts()
  const pool = useMemo(() => makePool(), [])
  const [filters, setFilters] = useState<FilterSettings>(DEFAULT_FILTERS)
  const [station, setStation] = useState(2)
  const [batch, setBatch] = useState(0)
  const [scale, setScale] = useState<'log' | 'linear'>('log')
  const stats = useMemo(() => poolStats(pool, filters), [pool, filters])

  useEffect(() => {
    if (scene === 'run' || scene === 'two-pass') {
      setReadouts({ kept: Math.round((stats.keptSeconds / stats.totalSeconds) * 1000) / 10, wer: Math.round(stats.keptWer * 1000) / 10 })
    } else setReadouts({ kept: '—', wer: '—' })
  }, [scene, stats, setReadouts])

  if (scene === 'scarce') {
    return (
      <Scene>
        <Figure label="Labelled hours · people versus a model" caption="The largest open labelled set was written by a model, not by people.">
          <Bars
            scale={scale}
            min={100}
            max={700000}
            labelWidth={190}
            items={[
              { label: 'LibriSpeech', note: 'read by people, text from the books', value: 1000, text: '~1 000 h', tone: 'data' },
              { label: 'Common Voice 27.0', note: 'validated by volunteers', value: 29295, text: '29 295 h', tone: 'data' },
              { label: "People's Speech", note: 'English', value: 30000, text: '30 000+ h', tone: 'data' },
              { label: 'Granary v1', note: 'labels written by Whisper', value: 643238, text: '643 238 h', tone: 'accent' },
            ]}
            label="Granary v1 has 643 thousand hours of machine labels, far more than human-labelled sets."
          />
        </Figure>
        <Controls>
          <Segmented label="Hours axis" value={scale} onChange={setScale} options={[{ value: 'log', label: 'Log' }, { value: 'linear', label: 'Linear' }]} />
        </Controls>
        <Source><Cite bare to={['datasets:D1', 'datasets:D2', 'datasets:D8', 'datasets:D10']} /></Source>
      </Scene>
    )
  }

  if (scene === 'teacher') {
    const shown = pool.filter(c => c.issue === 'clean' || c.issue === 'noisy' || c.issue === 'hallucination').slice(batch * 2, batch * 2 + 2)
    return (
      <Scene>
        <Controls>
          <button type="button" className="kit-btn" onClick={() => setBatch(b => (b + 1) % 16)}>
            Show two more clips
          </button>
          <span className="kit-hint">Underlined words are wrong. Struck-out words were missed. These clips are made up for the lesson.</span>
        </Controls>
        <ul className="dm-cards">
          {shown.map(c => (
            <ClipCard key={c.id} clip={c} />
          ))}
        </ul>
      </Scene>
    )
  }

  if (scene === 'machine' || scene === 'check-passes') {
    return (
      <Scene>
        <Figure label="Granary v1 · pick a station" caption="Each station does one job. Only two of them run a speech model.">
          <Machine stations={GRANARY_STATIONS} active={station} onSelect={setStation} label="Granary's pipeline: sources, segment, pass 1 language ID, pass 2 transcribe, filters, kept." />
        </Figure>
        <Controls>
          <Segmented label="Station" value={String(station)} onChange={v => setStation(Number(v))} options={GRANARY_STATIONS.map((s, i) => ({ value: String(i), label: s.label }))} />
        </Controls>
        <p className="dm-card is-active" aria-live="polite">
          <span className="label">{GRANARY_STATIONS[station].label}</span>
          {STATION_TEXT[station]}
        </p>
        <Source><Cite bare to={['granary:G1', 'granary:G3']} /></Source>
      </Scene>
    )
  }

  if (scene === 'two-pass') {
    const sample = pool.slice(0, 14)
    return (
      <Scene>
        <Controls>
          <Slider label="Drop a clip if language-ID probability is below" min={0.5} max={0.99} step={0.01} value={filters.langProb} onChange={v => setFilters(f => ({ ...f, langProb: v }))} format={v => v.toFixed(2)} />
        </Controls>
        <div className="pl-split">
          {[sample.slice(0, 7), sample.slice(7)].map((half, h) => (
            <div key={h} className="dm-table-wrap">
              <table className="dm-table">
                <thead>
                  <tr>
                    <th>Clip</th>
                    <th>Pass 1 says</th>
                    <th>Probability</th>
                    <th>Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {half.map(c => {
                    const ok = c.langPred === 'en' && c.langProb >= filters.langProb
                    return (
                      <tr key={c.id}>
                        <td className="num">{c.id}</td>
                        <td>{c.langPred}</td>
                        <td className="num">{c.langProb.toFixed(2)}</td>
                        <td>
                          <span className={`dm-mark ${ok ? 'is-yes' : 'is-no'}`}>{ok ? 'keep' : 'drop'}</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>
        <p className="kit-hint">Every clip is expected to be English (en). The readouts above count the whole pool of {pool.length} clips with every filter on.</p>
      </Scene>
    )
  }

  if (scene === 'run') return <Run pool={pool} filters={filters} setFilters={setFilters} stats={stats} />

  // The myth leans on the big grey bars of hours in; the guess hides the hours kept.
  if (scene === 'granary-v1' || scene === 'guess' || scene === 'myth' || scene === 'check-drop') {
    const hidden = scene === 'guess' || scene === 'myth'
    const rows = [
      { label: 'YODAS', before: 363549, after: 192172, kept: '52.86%' },
      { label: 'YouTube-Commons', before: 255334, after: 122475, kept: '47.9%' },
      { label: 'MOSEL', before: 440713, after: 328591, kept: '74.56%' },
    ]
    return (
      <Scene>
        <Figure label="Granary v1 · hours before and after filtering" caption={hidden ? 'Grey bar: hours in. How long will the blue bar for hours kept be?' : 'Grey bar: hours in. Blue bar: hours kept. Parliament audio (MOSEL) kept the most.'}>
          <div className="pl-pairs">
            {rows.map(r => (
              <div key={r.label}>
                <Bars
                  max={440713}
                  labelWidth={150}
                  items={[
                    { label: r.label, note: 'before', value: r.before, tone: 'mute' },
                    hidden ? { label: '', note: 'after', value: null, text: '?' } : { label: '', note: `after · kept ${r.kept}`, value: r.after, tone: 'accent' },
                  ]}
                  label={hidden ? `${r.label}: ${r.before} hours before filtering.` : `${r.label}: ${r.before} hours before filtering, ${r.after} after.`}
                />
              </div>
            ))}
          </div>
        </Figure>
        <StatRow>
          <Stat value="1 059 596 h" label="audio in" />
          <Stat value={hidden ? '?' : '643 238 h'} label="kept after filtering" tone="accent" />
          <Stat value={hidden ? '?' : '60.7%'} label="share kept" tone="data" />
        </StatRow>
        <Source>Table 1 of <Cite bare to={['granary:G1']} />. The paper's prose gives 638 144 h instead of 643 238 h.</Source>
      </Scene>
    )
  }

  if (scene === 'worth-it') {
    return (
      <Scene>
        <div className="dm-split">
          <Figure label="English training hours">
            <Bars
              max={23500}
              labelWidth={130}
              items={[
                { label: 'Granary', note: 'filtered', value: 14000, text: '14k h', tone: 'accent' },
                { label: 'MOSEL', note: 'unfiltered labels', value: 23500, text: '23.5k h', tone: 'mute' },
              ]}
              label="Granary 14 thousand hours, MOSEL 23.5 thousand hours."
            />
          </Figure>
          <Figure label="WER after training · lower is better">
            <Bars
              max={22}
              labelWidth={130}
              format={v => v.toFixed(2)}
              items={[
                { label: 'Open ASR avg', note: 'Granary', value: 12.57, tone: 'accent' },
                { label: '', note: 'MOSEL', value: 12.68, tone: 'mute' },
                { label: 'FLEURS', note: 'Granary', value: 19.63, tone: 'accent' },
                { label: '', note: 'MOSEL', value: 21.72, tone: 'mute' },
              ]}
              label="Granary-trained model 12.57 and 19.63 WER, MOSEL-trained 12.68 and 21.72."
            />
          </Figure>
        </div>
        <p className="kit-hint">Both models are FastConformer-L, 120M parameters, trained for 80k steps on 64 A100 GPUs.</p>
        <Source><Cite bare to={['granary:G1']} /></Source>
      </Scene>
    )
  }

  if (scene === 'v2') {
    const groups = [
      ['A', 'Qwen3-Omni', 'Qwen3-ASR', '15'],
      ['B', 'Qwen3-ASR', 'Whisper', '3'],
      ['C', 'Parakeet v3', 'Whisper', '8'],
      ['D', 'Whisper', 'Parakeet v3', '9'],
      ['E', 'Hebrew-tuned Whisper', 'Whisper', '1'],
      ['F · Indic except Hindi', 'Indic-Transcribe-core', 'IndicConformer', '11'],
      ['G · Hindi', 'Indic-Transcribe-core', 'internal Hindi Parakeet', '1'],
    ]
    return (
      <Scene>
        <Figure label="Granary v2 · one labelling model per language group" caption="If the first model's output fails the checks, the second model tries. If both fail but agree exactly, the first is kept.">
          <div className="dm-table-wrap">
            <table className="dm-table">
              <thead>
                <tr>
                  <th>Group</th>
                  <th>First model</th>
                  <th>Second model</th>
                  <th>Languages</th>
                </tr>
              </thead>
              <tbody>
                {groups.map(g => (
                  <tr key={g[0]} className={g[0].length > 1 ? 'is-active' : undefined}>
                    <td>{g[0]}</td>
                    <td>{g[1]}</td>
                    <td>{g[2]}</td>
                    <td className="num">{g[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Figure>
        <Source><Cite bare to={['granary:G5', 'granary:G6']} /></Source>
      </Scene>
    )
  }

  return (
    <Scene>
      <Figure label="Pseudo-labelling in one picture">
        <Machine stations={GRANARY_STATIONS} active={5} label="The pseudo-labelling pipeline from sources to kept labels." />
      </Figure>
      <StatRow>
        <Stat value="60.7%" label="Granary v1 audio kept" tone="accent" />
        <Stat value="14k vs 23.5k h" label="filtered data matched more unfiltered data" tone="data" />
      </StatRow>
    </Scene>
  )
}

const FILTER_TOGGLES: { key: 'lang' | 'hallucination' | 'charRate' | 'charset'; label: string }[] = [
  { key: 'lang', label: 'Language' },
  { key: 'hallucination', label: 'Hallucination' },
  { key: 'charRate', label: 'Character rate' },
  { key: 'charset', label: 'Character set' },
]

function Run({ pool, filters, setFilters, stats }: { pool: ReturnType<typeof makePool>; filters: FilterSettings; setFilters: (f: FilterSettings) => void; stats: ReturnType<typeof poolStats> }) {
  const reasons = new Map<string, number>()
  const dropped = pool.flatMap(c => {
    const r = rejectReason(c, filters)
    if (!r) return []
    reasons.set(r, (reasons.get(r) ?? 0) + c.duration)
    return [{ c, r }]
  })
  const leaked = stats.kept.filter(c => c.wer > 0.3)
  return (
    <Scene>
      <StatRow>
        <Stat value={`${Math.round((stats.keptSeconds / stats.totalSeconds) * 100)}%`} label={`audio kept · ${fmt(stats.keptSeconds / 60, 1)} of ${fmt(stats.totalSeconds / 60, 1)} min`} tone="accent" />
        <Stat value={`${(stats.keptWer * 100).toFixed(1)}%`} label={`average clip WER of what you keep · ${(stats.allWer * 100).toFixed(1)}% with no filter`} tone="data" />
      </StatRow>
      <div className="dm-split">
        <Figure label="Minutes dropped by each check">
          <Controls>
            {FILTER_TOGGLES.map(f => (
              <Toggle key={f.key} label={f.label} checked={filters[f.key]} onChange={v => setFilters({ ...filters, [f.key]: v })} />
            ))}
          </Controls>
          <div className="pl-tight">
            <Bars
              labelWidth={100}
              max={stats.totalSeconds / 60}
              format={v => `${fmt(v, 1)} min`}
              items={['language', 'hallucination', 'character rate', 'character set'].map(r => ({ label: r, value: (reasons.get(r) ?? 0) / 60, tone: 'accent' as const }))}
              label="Minutes of audio each filter dropped."
            />
          </div>
        </Figure>
        <Figure label={leaked.length ? `Bad labels that got through · ${leaked.length} above 30% WER` : 'One of the clips dropped'}>
          <ul className="dm-cards">
            {(leaked.length ? leaked.slice(0, 1).map(c => ({ c, r: null as string | null })) : dropped.slice(0, 1)).map(({ c, r }) => (
              <ClipCard key={c.id} clip={c} reason={r} />
            ))}
          </ul>
        </Figure>
      </div>
    </Scene>
  )
}
