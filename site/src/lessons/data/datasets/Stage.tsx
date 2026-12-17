import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, PlayButton, Segmented, Toggle, TokenRow, Waveform, concat, fade, noise, normalize, vowel, mix } from '../../../ui'
import { Bars, Scene, Source, Stat, StatRow, fmt, type BarItem } from '../_shared/charts'
import { CV27, DATASETS, GROUP_LABEL, LABEL_KIND, type Commercial, type Dataset, type Group } from './datasets'
import './datasets.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['pairs', 'myth', 'guess', 'hours', 'licences', 'check-labelled', 'explore', 'english', 'indian-cv', 'indian-ai4b', 'check-licence', 'disk', 'recap'] as const
type Scene = (typeof SCENES)[number]

const SR = 16000
// Datasets per page in the explorer, so the chart fits the stage without scrolling.
const PAGE = 6

function utterance() {
  const parts = [vowel({ vowel: 'o', f0: 125, duration: 0.28 }), new Float32Array(1200), vowel({ vowel: 'u', f0: 120, duration: 0.22 }), vowel({ vowel: 'e', f0: 130, duration: 0.3 }), new Float32Array(2400), vowel({ vowel: 'i', f0: 135, duration: 0.25 }), vowel({ vowel: 'a', f0: 118, duration: 0.35 })]
  const voice = concat(parts.map(p => fade(p, SR, 0.02)))
  return normalize(mix(voice, noise({ duration: voice.length / SR, amp: 0.02, seed: 4 })), 0.85)
}

export function DatasetsStage({ stepIndex }: StageProps) {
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

  if (scene === 'pairs') return <Pairs />
  // The myth leans on the big grey bar alone; the guess then asks about the hidden violet one.
  if (scene === 'myth' || scene === 'guess') return <HoursKinds scale={scale} setScale={setScale} hidden />
  if (scene === 'hours' || scene === 'check-labelled') return <HoursKinds scale={scale} setScale={setScale} />
  if (scene === 'licences' || scene === 'check-licence') return <Licences />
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
        <Controls>
          <Segmented label="Languages" value={group} onChange={setGroup} options={[{ value: 'all', label: 'All' }, { value: 'english', label: 'English' }, { value: 'multi', label: 'Multilingual' }, { value: 'indian', label: 'Indian' }]} />
          <Segmented label="Who wrote the labels" value={labels} onChange={setLabels} options={[{ value: 'any', label: 'Any' }, { value: 'human', label: 'People' }, { value: 'machine', label: 'Model or captions' }]} />
          <Segmented label="Hours axis" value={scale} onChange={setScale} options={[{ value: 'log', label: 'Log' }, { value: 'linear', label: 'Linear' }]} />
          <Toggle label="Commercial use allowed" checked={commercialOnly} onChange={setCommercialOnly} />
          {pages > 1 && (
            <div className="ds-pager">
              <button type="button" className="btn btn-small" disabled={at === 0} onClick={() => setPage(at - 1)}>
                Bigger
              </button>
              <button type="button" className="btn btn-small" disabled={at === pages - 1} onClick={() => setPage(at + 1)}>
                Smaller
              </button>
            </div>
          )}
        </Controls>
        <Figure label={`Labelled hours · ${shown.length} datasets · showing ${at * PAGE + 1}–${Math.min(shown.length, (at + 1) * PAGE)} · click a row`}>
          {shown.length ? (
            <div className="ds-tight">
              <Bars items={items} scale={scale} min={5} max={700000} labelWidth={250} onSelect={setSelected} selected={pick.name} label="Bar chart of labelled hours per open speech dataset." />
            </div>
          ) : (
            <p className="kit-hint">No dataset matches every filter. Loosen one.</p>
          )}
        </Figure>
        <DatasetCard d={pick} />
        <Source><Cite bare to={[`datasets:${pick.tag}` as const]} />, checked 2026-12-10</Source>
      </Scene>
    )
  }
  if (scene === 'english') return <English />
  if (scene === 'indian-cv') return <CommonVoiceIndian />
  if (scene === 'indian-ai4b') return <AI4Bharat />
  if (scene === 'disk') return <Disk />
  return <Recap />
}

function Pairs() {
  const sound = useMemo(utterance, [])
  const [pos, setPos] = useState<number | null>(null)
  return (
    <Scene>
      <Figure label="One training example" caption="Audio on top, the words that were said underneath. A dataset is many thousands of these pairs.">
        <Waveform samples={sound} sampleRate={SR} height={130} playhead={pos ?? undefined} label="Waveform of a short spoken phrase." />
        <TokenRow tokens={['go', ' ', 'do', ' ', 'you', ' ', 'hear']} label="The transcript: go do you hear" />
      </Figure>
      <Controls>
        <PlayButton samples={sound} sampleRate={SR} label="Play" onPosition={setPos} />
        <span className="kit-hint">A made-up clip. Real datasets hold hours of real speech.</span>
      </Controls>
      <ul className="dm-cards">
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

function HoursKinds({ scale, setScale, hidden = false }: { scale: 'log' | 'linear'; setScale: (s: 'log' | 'linear') => void; hidden?: boolean }) {
  return (
    <Scene>
      <Figure
        label="VoxPopuli · European Parliament speeches"
        caption={hidden ? 'The grey bar is audio with no transcript. How long is the violet bar for audio with one?' : 'Almost all of it has no transcript. Lesson 4 shows how a model can write the missing labels.'}
      >
        <Bars
          scale={scale}
          min={100}
          max={400000}
          labelWidth={160}
          items={[
            hidden ? { label: 'Labelled', note: '16 languages', value: null, text: '?' } : { label: 'Labelled', note: '16 languages', value: 1800, text: '1.8K h', tone: 'data' },
            { label: 'Unlabelled', note: '23 languages', value: 400000, text: '400K h', tone: 'mute' },
          ]}
          label={hidden ? 'VoxPopuli has 400 thousand unlabelled hours. The labelled bar is hidden.' : 'VoxPopuli has 1.8 thousand labelled hours and 400 thousand unlabelled hours.'}
        />
      </Figure>
      {!hidden && (
        <Controls>
          <Segmented label="Hours axis" value={scale} onChange={setScale} options={[{ value: 'linear', label: 'Linear' }, { value: 'log', label: 'Log' }]} />
          <span className="kit-hint">On a linear axis the labelled bar almost disappears. A log axis gives each power of ten the same width.</span>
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

function Licences() {
  return (
    <Scene>
      <ul className="ds-licences">
        {LICENCE_GROUPS.map(g => (
          <li key={g.title} className={`dm-card${g.tone === 'yes' ? ' is-good' : ' is-bad'}`}>
            <span className="label">{g.title}</span>
            <p>{g.rule}</p>
            <p className="dm-card-text">
              {DATASETS.filter(g.match)
                .map(d => d.name)
                .join(', ') || '—'}
            </p>
          </li>
        ))}
      </ul>
      <p className="kit-hint">
        Two datasets list two different licences in two places: Kathbath and Lahaja. Both licences allow commercial use. This is a reading of the stated licences, not legal advice.
      </p>
      <Source>each dataset’s own licence, linked in the dataset explorer · Kathbath and Lahaja: <Cite bare to={['datasets:D14', 'datasets:D17']} /></Source>
    </Scene>
  )
}

function DatasetCard({ d }: { d: Dataset }) {
  const mark = d.commercial === 'yes' ? 'is-yes' : d.commercial === 'share-alike' ? 'is-check' : 'is-no'
  const text = d.commercial === 'yes' ? 'Yes' : d.commercial === 'share-alike' ? 'Share-alike' : 'Check'
  return (
    <div className="dm-table-wrap" aria-live="polite">
      <table className="dm-table">
        <thead>
          <tr>
            <th>{d.name}</th>
            <th>Languages</th>
            <th>Labels by</th>
            <th>Licence</th>
            <th>Commercial</th>
            <th>Download</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              {d.hoursText}
              {d.unlabelled && <div className="dm-bar-note">{d.unlabelled}</div>}
            </td>
            <td>{d.languages}</td>
            <td>{LABEL_KIND[d.labels]}</td>
            <td>{d.licence}</td>
            <td>
              <span className={`dm-mark ${mark}`}>{text}</span>
              {d.commercialNote && <div className="dm-bar-note">{d.commercialNote}</div>}
            </td>
            <td>{d.size}</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function English() {
  return (
    <Scene>
      <Figure label="LibriSpeech training subsets · read audiobooks" caption="train-clean-100 is the size sfs-tiny needs, and small enough to download in one go.">
        <Bars
          labelWidth={150}
          max={500}
          items={[
            { label: 'train-clean-100', note: '6.3 GB', value: 100, text: '100 h', tone: 'accent' },
            { label: 'train-clean-360', note: '23 GB', value: 360, text: '360 h', tone: 'data' },
            { label: 'train-other-500', note: '30 GB', value: 500, text: '500 h', tone: 'data' },
          ]}
          label="LibriSpeech subsets: clean-100 is 100 hours, clean-360 is 360 hours, other-500 is 500 hours."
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
  return (
    <Scene>
      <Figure label={`Common Voice 27.0 · ${show} hours per language`}>
        <div className="ds-tight">
        <Bars
          scale="log"
          min={0.5}
          max={4000}
          labelWidth={120}
          items={CV27.map(c => ({ key: c.locale, label: c.name, note: c.locale, value: c[show], text: `${fmt(c[show], 1)} h`, tone: c.locale === 'hi' ? 'accent' : c.locale === 'en' ? 'ink' : 'data' }))}
          label="Common Voice hours per language on a log axis. English is far larger than every Indian language."
        />
        </div>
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
      <Figure label="AI4Bharat's labelled Indian-language data" caption="About 19.3K labelled hours in total, before removing duplicates.">
        <Bars
          labelWidth={150}
          max={11200}
          items={[
            { label: 'IndicVoices', note: '22 languages · access form', value: 11200, text: '11.2K h', tone: 'data' },
            { label: 'Shrutilipi', note: '12 languages · radio news', value: 6400, text: '6.4K h', tone: 'data' },
            { label: 'Kathbath', note: '12 languages · read speech', value: 1684, text: '1 684 h', tone: 'data' },
          ]}
          label="IndicVoices 11.2 thousand hours, Shrutilipi 6.4 thousand, Kathbath 1684."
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

function Disk() {
  const [scale, setScale] = useState<'log' | 'linear'>('log')
  return (
    <Scene>
      <Figure label="Size on disk, in GB" caption="Hours cost storage. The large web sets are tens of terabytes.">
        <Bars
          scale={scale}
          min={1}
          max={60300}
          labelWidth={170}
          format={v => (v >= 1000 ? `${fmt(v / 1000, 1)} TB` : `${fmt(v, 1)} GB`)}
          items={[
            { label: 'LibriSpeech clean-100', value: 6.3, tone: 'data' },
            { label: 'MLS English (Opus)', value: 651, tone: 'data' },
            { label: 'Common Voice, all locales', value: 946.8, tone: 'data' },
            { label: 'VoxPopuli 400K h', value: 6400, tone: 'data' },
            { label: 'YODAS v1.1', note: 'HF repo size', value: 34900, tone: 'mute' },
            { label: 'YODAS v2.1', note: 'HF repo size', value: 60300, tone: 'mute' },
          ]}
          label="Download sizes from 6.3 gigabytes for LibriSpeech clean-100 to 60.3 terabytes for YODAS v2.1."
        />
      </Figure>
      <Controls>
        <Segmented label="Axis" value={scale} onChange={setScale} options={[{ value: 'log', label: 'Log' }, { value: 'linear', label: 'Linear' }]} />
        <span className="kit-hint">Grey bars are Hugging Face repo sizes. They count every file and old version, so a single download is smaller.</span>
      </Controls>
      <Source><Cite bare to={['datasets:D1', 'datasets:D4', 'datasets:D2', 'datasets:D5', 'datasets:D6']} /></Source>
    </Scene>
  )
}

function Recap() {
  const rows = [
    ['sfs-tiny', 'LibriSpeech train-clean-100', '100 h', 'CC BY 4.0'],
    ['sfs-indic', 'IndicVoices, Shrutilipi, Kathbath', '~19.3K h', 'CC BY 4.0 or CC0; IndicVoices behind an access form'],
    ['sfs-multilingual', 'Granary labels + source audio', '643K h (v1)', 'CC BY 4.0, CC BY 3.0'],
  ]
  return (
    <Scene>
      <Figure label="Where each course release gets its data" caption="Every row comes from the recommended data mix in datasets.md.">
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
      <Source>the course’s plan for each release, built from the datasets in the explorer</Source>
    </Scene>
  )
}
