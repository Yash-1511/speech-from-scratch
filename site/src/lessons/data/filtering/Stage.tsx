import { useEffect, useMemo, useState } from 'react'
import { CaseSensitive, Ghost, Languages, Ruler, Users } from 'lucide-react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, Segmented, Slider, Toggle, cer, normalizeText, usePlayhead, useReducedMotion } from '../../../ui'
import { Bars, Scene, Source, Stat, StatRow } from '../_shared/charts'
import { StationLine, type LineStation } from '../_shared/machines'
import { LabelDiff } from '../_shared/ClipCard'
import { DEFAULT_FILTERS, agreement, badChars, charRate, knownPhrase, longWord, makePool, poolStats, rejectReason, repeatedNgram, type FilterSettings, type Issue } from '../_shared/pool'
import { Frontier, RateScatter } from './Plots'
import './filtering.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['bad', 'rate', 'yours', 'charset', 'check-rate', 'agreement', 'all', 'check-agree', 'llm', 'myth', 'guess', 'evidence', 'check-less', 'recap'] as const
type Scene = (typeof SCENES)[number]

const OFF: FilterSettings = { ...DEFAULT_FILTERS, lang: false, hallucination: false, charRate: false, charset: false, agreement: false }
const ISSUE_NAME: Partial<Record<Issue, string>> = {
  hallucination: 'Invented text for silence',
  loop: 'A loop of repeated words',
  'wrong-language': 'Wrong language',
  charset: 'Odd characters',
  'too-long': 'Too much text for the audio',
  noisy: 'Many small errors',
}

const GATES: { key: 'lang' | 'hallucination' | 'charRate' | 'charset' | 'agreement'; label: string; icon: typeof Ruler }[] = [
  { key: 'lang', label: 'language', icon: Languages },
  { key: 'hallucination', label: 'invented', icon: Ghost },
  { key: 'charRate', label: 'rate', icon: Ruler },
  { key: 'charset', label: 'charset', icon: CaseSensitive },
  { key: 'agreement', label: 'agree', icon: Users },
]

/**
 * The filter bank: pseudo-labels (pink squares) run through five gates. A gate
 * that is on is amber and drops bad labels into the bin in front of it; a gate
 * that is off is dimmed and lets everything through.
 */
function FilterLine({ on, active = -1, kept, bin = true, playing, stepKey, height = 70 }: { on: Partial<Record<(typeof GATES)[number]['key'], boolean>>; active?: number; kept?: string; bin?: boolean; playing: boolean; stepKey: unknown; height?: number }) {
  const stations: LineStation[] = [
    { kind: 'cylinder', label: 'pseudo-labels', tone: 'pink', h: 1.2 },
    ...GATES.map(g => ({ kind: 'block' as const, label: g.label, icon: g.icon, tone: on[g.key] ? ('amber' as const) : ('sand' as const), dim: !on[g.key] })),
    { kind: 'cylinder', label: 'kept', tone: 'green', h: 1, badge: kept, badgeTone: 'green' },
  ]
  const dropAt = active >= 0 ? active + 1 : GATES.findIndex(g => on[g.key]) + 1
  return (
    <StationLine
      compact
      stations={stations}
      links={stations.slice(1).map(() => ({ tone: 'pink' as const, shape: 'square' as const, count: 2 }))}
      active={active >= 0 ? active + 1 : -1}
      drop={bin && dropAt > 0 ? { at: dropAt, label: 'dropped', count: 2 } : undefined}
      gap={0.6}
      playing={playing}
      stepKey={stepKey}
      height={height}
      label={`Pseudo-labels pass through five checks: ${GATES.map(g => `${g.label} ${on[g.key] ? 'on' : 'off'}`).join(', ')}.`}
    />
  )
}

export function FilteringStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'bad'
  const setReadouts = useReadouts()
  const pool = useMemo(() => makePool(), [])
  const [rate, setRate] = useState<[number, number]>([4, 30])
  const [filters, setFilters] = useState<FilterSettings>(DEFAULT_FILTERS)
  const [maxCer, setMaxCer] = useState(0.05)

  const active = useMemo<FilterSettings | null>(() => {
    if (scene === 'rate') return { ...OFF, charRate: true, rateLo: rate[0], rateHi: rate[1] }
    if (scene === 'agreement') return { ...OFF, agreement: true, maxCer }
    return scene === 'all' || scene === 'check-agree' ? filters : null
  }, [scene, rate, maxCer, filters])
  const stats = useMemo(() => (active ? poolStats(pool, active) : null), [pool, active])

  const live = { playing, stepKey: stepIndex }
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing: playing && scene === 'recap', duration: 7500, loop: true })
  const recapAt = reduced ? -1 : Math.min(4, Math.floor(t * 5))
  const keptText = stats ? `${Math.round((stats.keptSeconds / stats.totalSeconds) * 100)}% kept` : undefined

  useEffect(() => {
    if (stats) setReadouts({ kept: Math.round((stats.keptSeconds / stats.totalSeconds) * 1000) / 10, wer: Math.round(stats.keptWer * 1000) / 10 })
    else setReadouts({ kept: '—', wer: '—' })
  }, [stats, setReadouts])

  if (scene === 'bad') {
    const issues: Issue[] = ['hallucination', 'loop', 'wrong-language', 'charset', 'too-long', 'noisy']
    return (
      <Scene>
        <FilterLine on={{}} bin={false} kept="all of it" {...live} />
        <ul className="fl-bad">
          {issues.map(issue => {
            const c = pool.find(p => p.issue === issue)
            if (!c) return null
            return (
              <li key={issue} className="dm-card is-bad">
                <span className="label">{ISSUE_NAME[issue]}</span>
                <LabelDiff clip={c} />
              </li>
            )
          })}
        </ul>
        <p className="kit-hint">Made-up clips. Underlined: wrong. Struck out: missed.</p>
      </Scene>
    )
  }

  if (scene === 'rate' && stats) {
    return (
      <Scene>
        <FilterLine on={{ charRate: true }} active={2} kept={keptText} {...live} height={80} />
        <Figure label="Every clip · duration against label length · dots outside the band are dropped">
          <RateScatter clips={pool} lo={rate[0]} hi={rate[1]} kept={c => charRate(c) >= rate[0] && charRate(c) <= rate[1]} />
        </Figure>
        <Controls>
          <Slider label="Fewest characters per second" min={0} max={15} step={0.5} value={rate[0]} onChange={v => setRate([Math.min(v, rate[1] - 1), rate[1]])} />
          <Slider label="Most characters per second" min={10} max={60} step={1} value={rate[1]} onChange={v => setRate([rate[0], Math.max(v, rate[0] + 1)])} />
        </Controls>
      </Scene>
    )
  }

  if (scene === 'yours' || scene === 'check-rate') return <Yours {...live} />
  if (scene === 'charset') return <Charset {...live} />

  if (scene === 'agreement' && stats) {
    const sample = pool.filter(c => c.issue === 'clean' || c.issue === 'noisy' || c.issue === 'hallucination').slice(0, 7)
    return (
      <Scene>
        <FilterLine on={{ agreement: true }} active={4} kept={keptText} {...live} height={64} />
        <Controls>
          <Slider label="Keep if the two labels differ by at most" min={0} max={0.5} step={0.01} value={maxCer} onChange={setMaxCer} format={v => `${Math.round(v * 100)}% CER`} />
        </Controls>
        <div className="dm-table-wrap">
          <table className="dm-table fl-agree">
            <thead>
              <tr>
                <th>Model A</th>
                <th>Model B</th>
                <th>CER</th>
                <th>Verdict</th>
              </tr>
            </thead>
            <tbody>
              {sample.map(c => {
                const d = agreement(c)
                return (
                  <tr key={c.id}>
                    <td className="dm-card-text" title={c.label}>{c.label || '(nothing)'}</td>
                    <td className="dm-card-text" title={c.second}>{c.second || '(nothing)'}</td>
                    <td className="num">{Math.round(d * 100)}%</td>
                    <td>
                      <span className={`dm-mark ${d <= maxCer ? 'is-yes' : 'is-no'}`}>{d <= maxCer ? 'keep' : 'drop'}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Scene>
    )
  }

  if ((scene === 'all' || scene === 'check-agree') && stats) return <All pool={pool} filters={filters} setFilters={setFilters} stats={stats} />
  if (scene === 'llm') return <Punctuation {...live} />

  // The myth leans on the long grey bar of all the hours; the guess hides the WER.
  if (scene === 'guess' || scene === 'evidence' || scene === 'myth' || scene === 'check-less') {
    const hidden = scene === 'guess' || scene === 'myth'
    return (
      <Scene>
        <FilterLine on={{ lang: true, hallucination: true, charRate: true, charset: true, agreement: true }} kept="162 846 h · 46.91%" {...live} height={64} />
        <div className="dm-split">
          <Figure label="Granary v2 · training hours">
            <Bars
              max={347179}
              labelWidth={120}
              items={[
                { label: 'All data', value: 347179, text: '347 179 h', tone: 'mute' },
                { label: 'High quality', note: '46.91%', value: 162846, text: '162 846 h', tone: 'accent' },
              ]}
              label="All data 347 thousand hours, high-quality subset 163 thousand hours."
            />
          </Figure>
          <Figure label="Mean WER over 9 benchmarks · lower is better">
            <Bars
              max={5}
              labelWidth={120}
              format={v => v.toFixed(2)}
              items={
                hidden
                  ? [
                      { label: 'All data', value: null, text: '?' },
                      { label: 'High quality', value: null, text: '?' },
                    ]
                  : [
                      { label: 'All data', value: 4.91, tone: 'mute' },
                      { label: 'High quality', value: 4.67, tone: 'accent' },
                    ]
              }
              label={hidden ? 'WER bars hidden until you guess.' : 'All data 4.91 WER, high quality 4.67 WER.'}
            />
          </Figure>
        </div>
        <ul className="dm-cards fl-rules">
          <li className="dm-card">
            <span className="label">Character rate</span>
            <p>4 to 30 characters per second. The low end is 1.5 for Chinese, Japanese, Korean and Cantonese.</p>
          </li>
          <li className="dm-card">
            <span className="label">Start-of-text phrases</span>
            <p>Drop transcripts that begin with known invented phrases.</p>
          </li>
          <li className="dm-card">
            <span className="label">Digits in the spoken form</span>
            <p>The spoken-form text must contain no numerals.</p>
          </li>
          <li className="dm-card">
            <span className="label">Agreement</span>
            <p>CER at most 0.05 between the two models' outputs.</p>
          </li>
        </ul>
        <Source><Cite bare to={['granary:G5']} /></Source>
      </Scene>
    )
  }

  return (
    <Scene>
      <FilterLine on={{ lang: true, hallucination: true, charRate: true, charset: true, agreement: true }} active={recapAt} kept="46.91% high quality" {...live} height={90} />
      <ol className="dm-stations">
        {[
          ['Language ID', 'Audio and text in the expected language.'],
          ['Hallucination', 'Known phrases, repeated n-grams, giant words.'],
          ['Character rate', 'Plausible characters per second.'],
          ['Character set', 'Only letters the language uses.'],
          ['Agreement', 'Two models write the same thing.'],
        ].map(([a, b], i) => (
          <li key={a} className={i === recapAt ? 'is-active' : undefined}>
            <span className="label">{a}</span>
            {b}
          </li>
        ))}
      </ol>
      <StatRow>
        <Stat value="46.91%" label="of Granary v2 was rated high quality" tone="accent" />
        <Stat value="4.67 vs 4.91" label="WER: high quality only versus all data" tone="data" />
      </StatRow>
    </Scene>
  )
}

interface Live {
  playing: boolean
  stepKey: unknown
}

/** Which gate of the filter bank each of the checks below belongs to. */
const GATE_OF_CHECK = [1, 1, 1, 2, 3]

function Yours({ playing, stepKey }: Live) {
  const [text, setText] = useState('thank you very much')
  const [duration, setDuration] = useState(8)
  const norm = normalizeText(text)
  const rate = norm.length / duration
  const checks = [
    { name: 'Known invented phrase', hit: knownPhrase(norm), detail: (h: string) => `contains "${h}"` },
    { name: 'Repeated 3-word phrase', hit: repeatedNgram(norm), detail: (h: string) => `"${h}" appears 3 times` },
    { name: 'Word over 20 letters', hit: longWord(norm), detail: (h: string) => `"${h}"` },
    { name: 'Character rate outside 4 to 30 per second', hit: rate < 4 || rate > 30 ? rate.toFixed(1) : null, detail: (h: string) => `${h} characters per second` },
    { name: 'Character outside a to z, space and apostrophe', hit: badChars(norm).join(' ') || null, detail: (h: string) => h },
  ]
  const failed = checks.filter(c => c.hit).length
  return (
    <Scene>
      <FilterLine on={{ hallucination: true, charRate: true, charset: true }} active={failed ? GATE_OF_CHECK[checks.findIndex(c => c.hit)] : -1} kept={failed ? `dropped · ${failed} failed` : 'kept · all pass'} bin={failed > 0} playing={playing} stepKey={stepKey} height={58} />
      <label className="fl-input">
        <span className="kit-control-label">
          Pseudo-label text · normalised: {norm.length} characters in {duration} s
        </span>
        <textarea value={text} onChange={e => setText(e.target.value)} rows={2} spellCheck={false} />
      </label>
      <Controls>
        <Slider label="Clip duration" min={0.5} max={30} step={0.5} value={duration} onChange={setDuration} unit="s" />
        <button type="button" className="kit-btn" onClick={() => setText('the committee will vote on the proposal tomorrow morning')}>
          A good label
        </button>
        <button type="button" className="kit-btn" onClick={() => setText('so we we so we we so we we so we we')}>
          A loop
        </button>
        <button type="button" className="kit-btn" onClick={() => setText('♪ ♪ gracias por su atención')}>
          Music and Spanish
        </button>
      </Controls>
      <ul className="fl-checks" aria-live="polite">
        {checks.map(c => (
          <li key={c.name} className={c.hit ? 'is-hit' : undefined}>
            <span className={`dm-mark ${c.hit ? 'is-no' : 'is-yes'}`}>{c.hit ? 'fails' : 'passes'}</span>
            <span>
              {c.name}
              {c.hit && <span className="dm-bar-note">{c.detail(c.hit)}</span>}
            </span>
          </li>
        ))}
      </ul>
    </Scene>
  )
}

const DEVANAGARI = (ch: string) => ch === ' ' || (ch >= 'ऀ' && ch <= 'ॿ')
const LATIN = (ch: string) => "abcdefghijklmnopqrstuvwxyz' ".includes(ch)

function Charset({ playing, stepKey }: Live) {
  const [lang, setLang] = useState<'en' | 'hi'>('en')
  const allowed = lang === 'en' ? LATIN : DEVANAGARI
  const samples = ['the report was published last week', '♪ ♪ the report was published', 'the repört was published', 'नमस्ते आप कैसे हैं', 'मेरा laptop धीमा है', 'тест the report']
  return (
    <Scene>
      <FilterLine on={{ charset: true }} active={3} playing={playing} stepKey={stepKey} height={76} />
      <Controls>
        <Segmented label="Expected language" value={lang} onChange={setLang} options={[{ value: 'en', label: 'English: a to z' }, { value: 'hi', label: 'Hindi: Devanagari block' }]} />
      </Controls>
      <ul className="fl-charset">
        {samples.map(s => {
          const bad = [...s].filter(ch => !allowed(ch))
          return (
            <li key={s} className={bad.length ? 'is-bad' : 'is-good'}>
              <p className="dm-card-text">
                {[...s].map((ch, i) => (
                  <span key={i} className={allowed(ch) ? undefined : 'fl-badch'}>
                    {ch}
                  </span>
                ))}
              </p>
              <span className={`dm-mark ${bad.length ? 'is-no' : 'is-yes'}`}>{bad.length ? `${bad.length} outside` : 'keep'}</span>
            </li>
          )
        })}
      </ul>
      <p className="kit-hint">
        Granary v1 used a list of more than 300 allowed characters across its 25 languages <Cite to={['granary:G1', 'granary:G3']} />. Notice the Hindi sentence with an English word in it: a strict character set would drop real code-switched speech.
      </p>
    </Scene>
  )
}

const TOGGLES: { key: 'lang' | 'hallucination' | 'charRate' | 'charset' | 'agreement'; label: string; reason: string }[] = [
  { key: 'lang', label: 'Language', reason: 'language' },
  { key: 'hallucination', label: 'Hallucination', reason: 'hallucination' },
  { key: 'charRate', label: 'Rate', reason: 'character rate' },
  { key: 'charset', label: 'Charset', reason: 'character set' },
  { key: 'agreement', label: 'Agreement', reason: 'agreement' },
]

function All({ pool, filters, setFilters, stats }: { pool: ReturnType<typeof makePool>; filters: FilterSettings; setFilters: (f: FilterSettings) => void; stats: ReturnType<typeof poolStats> }) {
  const points = useMemo(
    () =>
      Array.from({ length: 32 }, (_, mask) => {
        const f: FilterSettings = { ...filters }
        TOGGLES.forEach((t, i) => (f[t.key] = Boolean(mask & (1 << i))))
        const s = poolStats(pool, f)
        return { kept: s.keptSeconds / s.totalSeconds, wer: s.keptWer, label: TOGGLES.filter((_, i) => mask & (1 << i)).map(t => t.label).join(' + ') || 'no filter' }
      }),
    [pool, filters],
  )
  const reasons = new Map<string, number>()
  for (const c of pool) {
    const r = rejectReason(c, filters)
    if (r) reasons.set(r, (reasons.get(r) ?? 0) + 1)
  }
  return (
    <Scene>
      <Figure>
        <div className="fl-front">
          <Frontier points={points} current={{ kept: stats.keptSeconds / stats.totalSeconds, wer: stats.keptWer }} />
        </div>
      </Figure>
      <div className="fl-toggles">
        {TOGGLES.map(t => (
          <Toggle key={t.key} label={`${t.label} −${reasons.get(t.reason) ?? 0}`} checked={filters[t.key]} onChange={v => setFilters({ ...filters, [t.key]: v })} />
        ))}
      </div>
      <div className="fl-sliders">
        <Slider label="Agreement: max CER" min={0} max={0.5} step={0.01} value={filters.maxCer} onChange={v => setFilters({ ...filters, maxCer: v })} format={v => `${Math.round(v * 100)}%`} />
        <Slider label="Language ID: min probability" min={0.5} max={0.99} step={0.01} value={filters.langProb} onChange={v => setFilters({ ...filters, langProb: v })} format={v => v.toFixed(2)} />
      </div>
    </Scene>
  )
}

const RESTORE = [
  { original: 'the minister will answer questions after lunch', restored: 'The minister will answer questions after lunch.' },
  { original: 'prices rose again in the second quarter', restored: 'Prices rose again in the second quarter of the year.' },
  { original: 'so uh we cannot accept this amendment', restored: 'So, uh, we cannot accept this amendment.' },
  { original: 'turn the dial slowly until you hear a click', restored: 'Slowly turn the dial until you hear it click.' },
]

function Punctuation({ playing, stepKey }: Live) {
  return (
    <Scene>
      <FilterLine on={{ lang: true, hallucination: true, charRate: true, charset: true, agreement: true }} kept="+ punctuation" bin={false} playing={playing} stepKey={stepKey} height={60} />
      <Figure label="An LLM adds punctuation and capitals · keep it only if the words barely change (CER after lowercasing and removing punctuation, at most 5%)">
        <div className="dm-table-wrap">
          <table className="dm-table fl-tight">
            <thead>
              <tr>
                <th>Pseudo-label</th>
                <th>LLM output</th>
                <th>Word change</th>
                <th>Use</th>
              </tr>
            </thead>
            <tbody>
              {RESTORE.map(r => {
                const d = cer(r.original, normalizeText(r.restored))
                return (
                  <tr key={r.original}>
                    <td className="dm-card-text">{r.original}</td>
                    <td className="dm-card-text">{r.restored}</td>
                    <td className="num">{(d * 100).toFixed(1)}% CER</td>
                    <td>
                      <span className={`dm-mark ${d <= 0.05 ? 'is-yes' : 'is-no'}`}>{d <= 0.05 ? 'LLM text' : 'original'}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Figure>
      <Source><Cite bare to={['granary:G1']} />: Qwen2.5-7B-Instruct with a 5% CER guard</Source>
    </Scene>
  )
}
