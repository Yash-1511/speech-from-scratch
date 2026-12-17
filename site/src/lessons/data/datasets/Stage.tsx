import { useEffect, useMemo, useState } from 'react'
import { BadgeCheck, Scale } from 'lucide-react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, PlayButton, Segmented, Toggle, concat, fade, noise, normalize, vowel, mix, type IsoTone } from '../../../ui'
import { Bars, Scene, Source, Stat, StatRow, fmt, type BarItem } from '../_shared/charts'
import { DatasetShelf, StationLine, peaks, type LineStation } from '../_shared/machines'
import { CV27, DATASETS, GROUP_LABEL, LABEL_KIND, type Commercial, type Dataset, type Group } from './datasets'
import './datasets.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['pairs', 'myth', 'guess', 'hours', 'licences', 'check-labelled', 'explore', 'english', 'indian-cv', 'indian-ai4b', 'check-licence', 'disk', 'recap'] as const
type Scene = (typeof SCENES)[number]

const SR = 16000
// Datasets per page in the explorer, so the chart fits the stage without scrolling.
const PAGE = 5

function utterance() {
  const parts = [vowel({ vowel: 'o', f0: 125, duration: 0.28 }), new Float32Array(1200), vowel({ vowel: 'u', f0: 120, duration: 0.22 }), vowel({ vowel: 'e', f0: 130, duration: 0.3 }), new Float32Array(2400), vowel({ vowel: 'i', f0: 135, duration: 0.25 }), vowel({ vowel: 'a', f0: 118, duration: 0.35 })]
  const voice = concat(parts.map(p => fade(p, SR, 0.02)))
  return normalize(mix(voice, noise({ duration: voice.length / SR, amp: 0.02, seed: 4 })), 0.85)
}

export function DatasetsStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'pairs'
  const setReadouts = useReadouts()
  const [group, setGroup] = useState<'all' | Group>('all')
  const [labels, setLabels] = useState<'any' | 'human' | 'machine'>('any')
  const [commercialOnly, setCommercialOnly] = useState(false)
  const [scale, setScale] = useState<'log' | 'linear'>('log')
  const [selected, setSelected] = useState('LibriSpeech')
  const [page, setPage] = useState(0)

  const shown = useMemo(
    () =>
      DATASETS.filter(d => group === 'all' || d.group === group)
        .filter(d => labels === 'any' || (labels === 'human' ? d.labels === 'human' : d.labels !== 'human'))
        .filter(d => !commercialOnly || d.commercial === 'yes')
        .sort((a, b) => (b.hours ?? -1) - (a.hours ?? -1)),
    [group, labels, commercialOnly],
  )

  useEffect(() => {
    if (scene === 'explore') {
      const largest = shown.find(d => d.hours !== null)
      setReadouts({ count: shown.length, hours: largest?.hours ?? '—' })
    } else setReadouts({ count: '—', hours: '—' })
  }, [scene, shown, setReadouts])

  const live = { playing, stepKey: stepIndex }

  if (scene === 'pairs') return <Pairs {...live} />
  // The myth leans on the big grey bar alone; the guess then asks about the hidden pink one.
  if (scene === 'myth' || scene === 'guess') return <HoursKinds scale={scale} setScale={setScale} hidden {...live} />
  if (scene === 'hours' || scene === 'check-labelled') return <HoursKinds scale={scale} setScale={setScale} {...live} />
  if (scene === 'licences' || scene === 'check-licence') return <Licences {...live} />
  if (scene === 'explore') {
    const pick = DATASETS.find(d => d.name === selected) ?? DATASETS[0]
    const pages = Math.max(1, Math.ceil(shown.length / PAGE))
    const at = Math.min(page, pages - 1)
    const items: BarItem[] = shown.slice(at * PAGE, (at + 1) * PAGE).map(d => ({
      key: d.name,
      label: d.name,
      note: d.languages === GROUP_LABEL[d.group] ? d.languages : `${GROUP_LABEL[d.group]} · ${d.languages}`,
      value: d.hours,
      text: d.hoursText,
      tone: d.commercial === 'yes' ? (d.labels === 'human' ? 'data' : 'accent') : 'mute',
    }))
    return (
      <Scene>
        <div className="ds-explore">
          <div className="ds-explore-object">
            <Feed name={pick.name} hours={pick.hoursText} licence={pick.licence} commercial={pick.commercial} human={pick.labels === 'human'} height={150} {...live} />
            <p className="kit-hint" aria-live="polite">
              <b>{pick.name}</b> · {pick.languages} · labels by {LABEL_KIND[pick.labels].toLowerCase()} · {pick.licence}{pick.commercialNote ? ` (${pick.commercialNote})` : ''} · {pick.size} · <Cite bare to={[`datasets:${pick.tag}` as const]} />, checked 2026-12-10
            </p>
            <Toggle label="Commercial use allowed" checked={commercialOnly} onChange={setCommercialOnly} />
            <div className="ds-pager">
              {pages > 1 && (
                <>
                  <button type="button" className="kit-btn" disabled={at === 0} onClick={() => setPage(at - 1)}>
                    Bigger
                  </button>
                  <button type="button" className="kit-btn" disabled={at === pages - 1} onClick={() => setPage(at + 1)}>
                    Smaller
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="ds-explore-chart">
            <div className="ds-controls">
              <Segmented label="Languages" value={group} onChange={setGroup} options={[{ value: 'all', label: 'All' }, { value: 'english', label: 'English' }, { value: 'multi', label: 'Multi' }, { value: 'indian', label: 'Indian' }]} />
              <Segmented label="Who wrote the labels" value={labels} onChange={setLabels} options={[{ value: 'any', label: 'Any' }, { value: 'human', label: 'People' }, { value: 'machine', label: 'Model' }]} />
            </div>
            <Figure label={`Labelled hours · ${shown.length} datasets · showing ${at * PAGE + 1}–${Math.min(shown.length, (at + 1) * PAGE)} · click a row`}>
              {shown.length ? (
                <div className="ds-tight">
                  <Bars items={items} scale="log" min={5} max={700000} labelWidth={130} onSelect={setSelected} selected={pick.name} label="Bar chart of labelled hours per open speech dataset." />
                </div>
              ) : (
                <p className="kit-hint">No dataset matches every filter. Loosen one.</p>
              )}
            </Figure>
          </div>
        </div>
      </Scene>
    )
  }
  if (scene === 'english') return <English />
  if (scene === 'indian-cv') return <CommonVoiceIndian />
  if (scene === 'indian-ai4b') return <AI4Bharat />
  if (scene === 'disk') return <Disk />
  return <Recap {...live} />
}

interface Live {
  playing: boolean
  stepKey: unknown
}

const GATE: Record<Commercial, { tone: IsoTone; text: string }> = {
  yes: { tone: 'green', text: 'commercial use ok' },
  'share-alike': { tone: 'amber', text: 'share-alike' },
  check: { tone: 'orange', text: 'check first' },
}

/** A dataset feeding a model through its licence: teal audio, pink or blue labels, and the gate the licence sets. */
function Feed({ name, hours, licence, commercial, human = true, model = 'your model', height = 104, playing, stepKey }: Live & { name: string; hours: string; licence: string; commercial: Commercial; human?: boolean; model?: string; height?: number }) {
  const gate = GATE[commercial]
  const stations: LineStation[] = [
    { kind: 'cylinder', label: name, tone: 'teal', badge: hours, badgeTone: human ? 'pink' : 'blue', h: 1.4 },
    { kind: 'block', label: licence, icon: Scale, tone: gate.tone, badge: gate.text, badgeTone: gate.tone },
    { kind: 'gpu', label: model },
  ]
  return <StationLine compact={height <= 100} stations={stations} links={[{ tone: human ? 'pink' : 'blue', shape: 'square' }, { tone: gate.tone, dashed: commercial !== 'yes' }]} active={2} playing={playing} stepKey={stepKey} height={height} label={`${name}, ${hours}, under ${licence}: ${gate.text}, into ${model}.`} />
}

function Pairs({ playing, stepKey }: Live) {
  const sound = useMemo(utterance, [])
  const [pos, setPos] = useState<number | null>(null)
  const ribbon = useMemo(() => peaks(sound, 48), [sound])
  return (
    <Scene>
      <StationLine
        stations={[
          { kind: 'talker', label: 'speaker' },
          { kind: 'mic', label: 'mic' },
          { kind: 'ribbon', label: '1.6 s of audio', samples: ribbon, level: pos === null ? 1 : pos / (sound.length / SR) },
          { kind: 'doc', label: 'go do you hear', tone: 'pink', badge: '1 pair', badgeTone: 'teal' },
        ]}
        links={[{ tone: 'amber' }, { tone: 'teal' }, { tone: 'pink', shape: 'square' }]}
        playing={playing}
        stepKey={stepKey}
        height={150}
        label="A speaker says four words into a microphone. The audio, printed as a teal waveform, is paired with its transcript: one training pair."
      />
      <Controls>
        <PlayButton samples={sound} sampleRate={SR} label="Play" onPosition={setPos} />
        <span className="kit-hint">A made-up clip. Real datasets hold hours of real speech.</span>
      </Controls>
      <ul className="ds-cards-tight">
        <li className="dm-card">
          <span className="label">1 · How many hours?</span>
          <p>Hours of audio that come with a transcript.</p>
        </li>
        <li className="dm-card">
          <span className="label">2 · Which languages?</span>
          <p>A model only learns the languages it hears.</p>
        </li>
        <li className="dm-card">
          <span className="label">3 · What does the licence allow?</span>
          <p>Some data cannot go into a model you sell.</p>
        </li>
      </ul>
    </Scene>
  )
}

/** Cylinder height for `v` hours: to scale on the chosen axis, 100 h to 400K h. */
const hoursH = (v: number, scale: 'log' | 'linear') => Math.max(0.06, scale === 'log' ? 0.15 + (2.3 * Math.log10(v / 100)) / Math.log10(4000) : (2.45 * v) / 400000)

function HoursKinds({ scale, setScale, hidden = false, playing, stepKey }: Live & { scale: 'log' | 'linear'; setScale: (s: 'log' | 'linear') => void; hidden?: boolean }) {
  return (
    <Scene>
      <Figure label={`VoxPopuli · European Parliament speeches · cylinder heights to scale, ${hidden ? 'log' : scale} axis`}>
        <StationLine
          stations={[
            { kind: 'cylinder', label: 'audio · 23 languages', tone: 'sand', h: hoursH(400000, hidden ? 'log' : scale), badge: '400K h' },
            { kind: 'block', label: 'has words?', icon: BadgeCheck, tone: 'pink' },
            { kind: 'cylinder', label: 'pairs · 16 languages', tone: 'pink', h: hidden ? 0.06 : hoursH(1800, scale), dim: hidden, badge: hidden ? '?' : '1.8K h', badgeTone: 'pink' },
          ]}
          links={[{ tone: 'teal', count: 4 }, { tone: 'pink', shape: 'square', count: 1 }]}
          drop={{ at: 1, label: 'no transcript', count: 3 }}
          playing={playing}
          stepKey={stepKey}
          height={200}
          label={hidden ? 'VoxPopuli: 400 thousand hours of audio pass a check for words. Most falls into the no-transcript bin; the pairs cylinder is hidden.' : `VoxPopuli: 400 thousand hours of audio, and only 1.8 thousand hours of pairs, drawn to scale on a ${scale} axis.`}
        />
      </Figure>
      {!hidden && (
        <Controls>
          <Segmented label="Hours axis" value={scale} onChange={setScale} options={[{ value: 'linear', label: 'Linear' }, { value: 'log', label: 'Log' }]} />
        </Controls>
      )}
      <Source><Cite bare to={['datasets:D5']} /></Source>
    </Scene>
  )
}

const LICENCE_GROUPS: { title: string; rule: string; match: (d: Dataset) => boolean; tone: Commercial }[] = [
  { title: 'CC0', rule: 'No conditions. Use it for anything.', match: d => d.licence.startsWith('CC0'), tone: 'yes' },
  { title: 'CC BY', rule: 'Use it for anything. Credit the source.', match: d => /^CC BY [34]/.test(d.licence) && d.commercial === 'yes', tone: 'yes' },
  { title: 'OpenMDW', rule: 'Use it for anything. Keep the licence text.', match: d => d.licence.startsWith('OpenMDW'), tone: 'yes' },
  { title: 'CC BY-SA', rule: 'Commercial use is allowed. Anything built from it is shared under the same licence.', match: d => d.commercial === 'share-alike', tone: 'share-alike' },
  { title: 'Check first', rule: 'Terms are unclear, or sit behind an access form.', match: d => d.commercial === 'check', tone: 'check' },
]

function Licences({ playing, stepKey }: Live) {
  const [at, setAt] = useState(1)
  const g = LICENCE_GROUPS[at]
  const sets = DATASETS.filter(g.match).map(d => d.name)
  return (
    <Scene>
      <Feed name={sets[0] ?? 'a dataset'} hours={`${sets.length} dataset${sets.length === 1 ? '' : 's'}`} licence={g.title} commercial={g.tone} model="a model you sell" height={96} playing={playing} stepKey={stepKey} />
      <Segmented label="Licence" value={String(at)} onChange={v => setAt(Number(v))} options={LICENCE_GROUPS.map((x, i) => ({ value: String(i), label: x.title }))} />
      <div className={`dm-card${g.tone === 'yes' ? ' is-good' : ' is-bad'}`} aria-live="polite">
        <span className="label">{g.title}</span>
        <p>{g.rule}</p>
        <p className="dm-card-text">{sets.join(', ') || '—'}</p>
      </div>
      <Source>each dataset’s own licence, linked in the explorer · Kathbath and Lahaja each list two licences, both commercial: <Cite bare to={['datasets:D14', 'datasets:D17']} /> · not legal advice</Source>
    </Scene>
  )
}

function English() {
  const [pick, setPick] = useState('train-clean-100')
  return (
    <Scene>
      <Figure label="LibriSpeech training subsets · read audiobooks · heights to scale · click one">
        <DatasetShelf
          items={[
            { name: 'train-clean-100', value: 100, text: '100 h · 6.3 GB', tone: 'blue' },
            { name: 'train-clean-360', value: 360, text: '360 h · 23 GB', tone: 'pink' },
            { name: 'train-other-500', value: 500, text: '500 h · 30 GB', tone: 'pink' },
          ]}
          max={500}
          selected={pick}
          onSelect={setPick}
          height={150}
          label="LibriSpeech subsets as cylinders: clean-100 is 100 hours, clean-360 is 360 hours, other-500 is 500 hours."
        />
      </Figure>
      <StatRow>
        <Stat value="CC BY 4.0" label="Licence. Commercial use allowed with credit." tone="data" />
        <Stat value="~0.3 GB" label="Each of dev-clean, test-clean, test-other: the sets every paper reports." />
      </StatRow>
      <Source><Cite bare to={['datasets:D1']} /> · the mix is the course’s plan for sfs-tiny</Source>
    </Scene>
  )
}

function CommonVoiceIndian() {
  const [show, setShow] = useState<'validated' | 'total'>('validated')
  const [pick, setPick] = useState('Hindi')
  return (
    <Scene>
      <Figure label={`Common Voice 27.0 · ${show} hours per language · log heights · click one`}>
        <DatasetShelf
          items={CV27.map(c => ({ name: c.name, value: c[show], text: `${fmt(c[show], 1)} h`, tone: c.locale === 'hi' ? 'blue' : c.locale === 'en' ? 'sand' : 'pink' }))}
          max={4000}
          min={0.5}
          scale="log"
          selected={pick}
          onSelect={setPick}
          height={200}
          label="Common Voice hours per language as cylinders on a log scale. English is far larger than every Indian language."
        />
      </Figure>
      <Controls>
        <Segmented label="Hours" value={show} onChange={setShow} options={[{ value: 'validated', label: 'Validated' }, { value: 'total', label: 'Recorded' }]} />
        <span className="kit-hint">Validated clips were checked by other volunteers.</span>
      </Controls>
      <Source><Cite bare to={['datasets:D2']} />, Common Voice 27.0</Source>
    </Scene>
  )
}

function AI4Bharat() {
  return (
    <Scene>
      <Figure label="AI4Bharat's labelled Indian-language data · heights to scale" caption="About 19.3K labelled hours in total, before removing duplicates.">
        <DatasetShelf
          items={[
            { name: 'IndicVoices', value: 11200, text: '11.2K h · 22 languages', tone: 'pink' },
            { name: 'Shrutilipi', value: 6400, text: '6.4K h · radio news', tone: 'pink' },
            { name: 'Kathbath', value: 1684, text: '1 684 h · read', tone: 'pink' },
          ]}
          max={11200}
          height={128}
          label="IndicVoices 11.2 thousand hours, Shrutilipi 6.4 thousand, Kathbath 1684, as cylinders to scale."
        />
      </Figure>
      <div className="dm-split">
        <div className="dm-card">
          <span className="label">Train on</span>
          <p>IndicVoices, Shrutilipi, Kathbath, and Common Voice for the languages it has.</p>
        </div>
        <div className="dm-card is-bad">
          <span className="label">Keep for testing only</span>
          <p>Vistaar test sets, FLEURS test, Lahaja for Hindi accents, Svarah for Indian English.</p>
        </div>
      </div>
      <Source><Cite bare to={['datasets:D12', 'datasets:D16', 'datasets:D14']} /> · the split is the course’s plan for sfs-indic</Source>
    </Scene>
  )
}

const DISK: { label: string; gb: number; tone: IsoTone }[] = [
  { label: 'Libri clean-100', gb: 6.3, tone: 'pink' },
  { label: 'MLS English', gb: 651, tone: 'pink' },
  { label: 'Common Voice', gb: 946.8, tone: 'pink' },
  { label: 'VoxPopuli 400K h', gb: 6400, tone: 'pink' },
  { label: 'YODAS v1.1', gb: 34900, tone: 'sand' },
  { label: 'YODAS v2.1', gb: 60300, tone: 'sand' },
]

const fmtSize = (v: number) => (v >= 1000 ? `${fmt(v / 1000, 1)} TB` : `${fmt(v, 1)} GB`)

function Disk() {
  const [scale, setScale] = useState<'log' | 'linear'>('log')
  const [pick, setPick] = useState('VoxPopuli 400K h')
  return (
    <Scene>
      <Figure label={`Size on disk · cylinder height to scale, ${scale} · click one`}>
        <DatasetShelf items={DISK.map(d => ({ name: d.label, value: d.gb, text: fmtSize(d.gb), tone: d.tone }))} max={60300} min={1} scale={scale} selected={pick} onSelect={setPick} height={160} label="Download sizes as cylinders, from 6.3 gigabytes for LibriSpeech clean-100 to 60.3 terabytes for YODAS v2.1." />
      </Figure>
      <Controls>
        <Segmented label="Axis" value={scale} onChange={setScale} options={[{ value: 'log', label: 'Log' }, { value: 'linear', label: 'Linear' }]} />
        <span className="kit-hint">Sand cylinders are Hugging Face repo sizes. They count every file and old version, so a single download is smaller.</span>
      </Controls>
      <Source><Cite bare to={['datasets:D1', 'datasets:D4', 'datasets:D2', 'datasets:D5', 'datasets:D6']} /></Source>
    </Scene>
  )
}

function Recap({ playing, stepKey }: Live) {
  const rows = [
    ['sfs-tiny', 'LibriSpeech train-clean-100', '100 h', 'CC BY 4.0'],
    ['sfs-indic', 'IndicVoices, Shrutilipi, Kathbath', '~19.3K h', 'CC BY 4.0 or CC0; IndicVoices by access form'],
    ['sfs-multilingual', 'Granary labels + source audio', '643K h (v1)', 'CC BY 4.0, CC BY 3.0'],
  ]
  return (
    <Scene>
      <StationLine
        stations={[
          { kind: 'cylinder', label: 'LibriSpeech', tone: 'pink', h: 0.9, badge: '100 h' },
          { kind: 'gpu', label: 'sfs-tiny' },
          { kind: 'cylinder', label: 'AI4Bharat sets', tone: 'pink', h: 1.3, badge: '~19.3K h' },
          { kind: 'gpu', label: 'sfs-indic' },
          { kind: 'cylinder', label: 'Granary', tone: 'blue', h: 1.8, badge: '643K h' },
          { kind: 'gpu', label: 'sfs-multilingual' },
        ]}
        links={[{ tone: 'pink', shape: 'square' }, { tone: 'sand', dashed: true, count: 0 }, { tone: 'pink', shape: 'square' }, { tone: 'sand', dashed: true, count: 0 }, { tone: 'blue', shape: 'square' }]}
        playing={playing}
        stepKey={stepKey}
        height={84}
        label="Three course releases, each fed by its own data: LibriSpeech 100 hours into sfs-tiny, AI4Bharat sets into sfs-indic, Granary into sfs-multilingual."
      />
      <Figure label="Where each course release gets its data · the course’s plan, from the recommended mix in datasets.md">
        <div className="dm-table-wrap">
          <table className="dm-table">
            <thead>
              <tr>
                <th>Release</th>
                <th>Main training data</th>
                <th>Hours</th>
                <th>Licence</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r[0]}>
                  <td>
                    <code>{r[0]}</code>
                  </td>
                  <td>{r[1]}</td>
                  <td className="num">{r[2]}</td>
                  <td>{r[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Figure>
    </Scene>
  )
}
