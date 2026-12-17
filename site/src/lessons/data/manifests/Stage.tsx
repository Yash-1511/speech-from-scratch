import { Fragment, useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, PlayButton, Segmented, Slider, Spectrogram, TokenRow, Waveform, logMel, normalizeText } from '../../../ui'
import { Scene, fmt } from '../_shared/charts'
import { SR, babble } from '../_shared/sounds'
import { charVocab, encode } from '../_shared/text'
import './manifests.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['folder', 'line', 'build', 'jsonl', 'load', 'check-fields', 'myth', 'guess', 'filter', 'check-filter', 'offset', 'recap'] as const
type Scene = (typeof SCENES)[number]

const FILES = [
  { name: 'spk01_0001.wav', raw: 'Go, do you hear?', words: 4, seed: 11 },
  { name: 'spk01_0002.wav', raw: 'A fine day for a long walk.', words: 7, seed: 12 },
  { name: 'spk02_0001.wav', raw: 'Turn LEFT at the old mill!', words: 6, seed: 13 },
  { name: 'spk02_0002.wav', raw: 'Seven green apples, please.', words: 4, seed: 14 },
  { name: 'spk03_0001.wav', raw: 'Where does the river go? Nobody knows.', words: 7, seed: 15 },
  { name: 'spk03_0002.wav', raw: 'Stop.', words: 1, seed: 16 },
  { name: 'spk03_0003.wav', raw: 'We counted the stars until the sky turned grey and the birds woke up.', words: 14, seed: 17 },
]

interface Entry {
  audio_filepath: string
  duration: number
  text: string
  lang: string
  offset?: number
}

function useClips() {
  return useMemo(
    () =>
      FILES.map(f => {
        const samples = babble(f.words, f.seed)
        const entry: Entry = { audio_filepath: `wavs/${f.name}`, duration: Math.round((samples.length / SR) * 1000) / 1000, text: normalizeText(f.raw), lang: 'en' }
        return { ...f, samples, entry }
      }),
    [],
  )
}

/** One manifest line with JSON colours. Mirrors json.dumps(entry, ensure_ascii=False). */
function JsonLine({ e }: { e: Entry }) {
  const keys = Object.keys(e) as (keyof Entry)[]
  return (
    <>
      {'{'}
      {keys.map((k, i) => {
        const v = e[k]
        return (
          <Fragment key={k}>
            <span className="dm-k">"{k}"</span>: {typeof v === 'number' ? <span className="dm-n">{v}</span> : <span className="dm-s">"{v}"</span>}
            {i < keys.length - 1 ? ', ' : ''}
          </Fragment>
        )
      })}
      {'}'}
    </>
  )
}

export function ManifestsStage({ stepIndex }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'folder'
  const setReadouts = useReadouts()
  const clips = useClips()
  const [built, setBuilt] = useState(0)
  const [selected, setSelected] = useState(0)
  const [minDur, setMinDur] = useState(0)
  const [maxDur, setMaxDur] = useState(20)

  const entries = scene === 'build' ? clips.slice(0, built).map(c => c.entry) : clips.map(c => c.entry)
  const kept = scene === 'filter' || scene === 'check-filter' ? entries.filter(e => e.duration >= minDur && e.duration <= maxDur) : entries

  useEffect(() => {
    if (scene === 'folder' || scene === 'line' || scene === 'offset') {
      setReadouts({ lines: '—', total: '—', longest: '—' })
      return
    }
    const total = kept.reduce((s, e) => s + e.duration, 0)
    setReadouts({ lines: kept.length, total: Math.round(total * 10) / 10, longest: kept.length ? Math.max(...kept.map(e => e.duration)) : '—' })
  }, [scene, kept, setReadouts])

  if (scene === 'folder') return <Folder clips={clips} />
  if (scene === 'line' || scene === 'check-fields') return <Anatomy e={clips[0].entry} />
  if (scene === 'build') {
    const last = built > 0 ? clips[built - 1] : null
    return (
      <Scene>
        <Controls>
          <button type="button" className="kit-btn" disabled={built >= clips.length} onClick={() => setBuilt(b => b + 1)}>
            Read the next file
          </button>
          <button type="button" className="kit-btn" disabled={built >= clips.length} onClick={() => setBuilt(clips.length)}>
            Read them all
          </button>
          <button type="button" className="kit-btn" disabled={built === 0} onClick={() => setBuilt(0)}>
            Start again
          </button>
        </Controls>
        {last ? (
          <div className="mf-work" aria-live="polite">
            <p>
              <span className="label">File</span> <code>{last.name}</code>
            </p>
            <p>
              <span className="label">Duration</span> {fmt(last.samples.length)} samples ÷ 16 000 = <b>{last.entry.duration} s</b>
            </p>
            <p>
              <span className="label">Text</span> <code>{last.raw}</code> → <code>{last.entry.text}</code>
            </p>
          </div>
        ) : (
          <p className="kit-hint">The manifest is empty. Press the button to read the first file.</p>
        )}
        <Figure label={`train.jsonl · ${built} of ${clips.length} lines`}>
          <ol className="dm-listing" aria-label="The manifest file, one JSON line per audio file.">
            {entries.map((e, i) => (
              <li key={e.audio_filepath} className={i === built - 1 ? 'is-new' : undefined}>
                <span>
                  <JsonLine e={e} />
                </span>
              </li>
            ))}
          </ol>
        </Figure>
      </Scene>
    )
  }
  if (scene === 'jsonl') {
    return (
      <Scene>
        <Figure label="train.jsonl · the whole file · one line, one utterance">
          <ol className="dm-listing" aria-label="The finished manifest.">
            {entries.map(e => (
              <li key={e.audio_filepath}>
                <span>
                  <JsonLine e={e} />
                </span>
              </li>
            ))}
          </ol>
        </Figure>
        <div className="mf-terminal" aria-label="Shell commands that work on a JSON Lines file">
          <p>
            <span className="mf-prompt">$</span> wc -l train.jsonl
          </p>
          <p className="mf-out">{entries.length} train.jsonl</p>
          <p>
            <span className="mf-prompt">$</span> grep '"lang": "en"' train.jsonl | wc -l
          </p>
          <p className="mf-out">{entries.filter(e => e.lang === 'en').length}</p>
        </div>
      </Scene>
    )
  }
  if (scene === 'load') return <Load clips={clips} selected={selected} setSelected={setSelected} />
  // The myth and the guess show the full manifest with no sliders yet; the check shows the filter it asks about.
  if (scene === 'filter' || scene === 'guess' || scene === 'myth' || scene === 'check-filter') {
    const guess = scene === 'guess' || scene === 'myth'
    return (
      <Scene>
        {!guess && (
          <Controls>
            <Slider label="min_duration" min={0} max={5} step={0.1} value={minDur} onChange={v => setMinDur(Math.min(v, maxDur))} format={v => `${v.toFixed(1)} s`} />
            <Slider label="max_duration" min={1} max={20} step={0.1} value={maxDur} onChange={v => setMaxDur(Math.max(v, minDur))} format={v => `${v.toFixed(1)} s`} />
          </Controls>
        )}
        <Figure
          label={`read_manifest(..., min_duration=${minDur.toFixed(1)}, max_duration=${maxDur.toFixed(1)})`}
          caption={scene === 'myth' ? 'Seven clips, each with its own length.' : guess ? 'Every line has a duration. How many audio files must the loader open to skip the short ones?' : `${kept.length} of ${entries.length} lines kept. Struck-out lines are skipped, and the files stay on disk.`}
        >
          <ol className="dm-listing" aria-label="The manifest with lines outside the duration range struck out.">
            {entries.map(e => {
              const drop = e.duration < minDur || e.duration > maxDur
              return (
                <li key={e.audio_filepath} className={drop ? 'is-dropped' : undefined}>
                  <span>
                    <JsonLine e={e} />
                  </span>
                </li>
              )
            })}
          </ol>
        </Figure>
        <DurationStrip entries={entries} min={minDur} max={maxDur} />
      </Scene>
    )
  }
  if (scene === 'offset') return <Offsets />
  return <Recap />
}

function Folder({ clips }: { clips: ReturnType<typeof useClips> }) {
  return (
    <Scene>
      <div className="dm-split">
        <Figure label="wavs/ · a folder of audio">
          <ul className="mf-files" aria-label="Audio files with their sizes">
            {clips.map(c => (
              <li key={c.name}>
                <code>{c.name}</code>
                <span className="tabular">{fmt(Math.round((44 + c.samples.length * 2) / 1024))} KB</span>
              </li>
            ))}
          </ul>
        </Figure>
        <Figure label="notes.txt · the transcripts">
          <pre className="mf-notes">
            {clips.map((c, i) => `${i % 3 === 0 ? c.name.replace('.wav', '') + ' ' : i % 3 === 1 ? c.name.replace('.wav', '').toUpperCase() + ': ' : ''}${c.raw}`).join('\n')}
          </pre>
        </Figure>
      </div>
      <ul className="dm-cards">
        <li className="dm-card is-bad">
          <span className="label">Which text goes with which file?</span>
          <p>Some lines name a file, some do not.</p>
        </li>
        <li className="dm-card is-bad">
          <span className="label">How long is each clip?</span>
          <p>You must open every file to find out.</p>
        </li>
        <li className="dm-card is-bad">
          <span className="label">Which written form?</span>
          <p>Capitals and punctuation differ from line to line.</p>
        </li>
      </ul>
    </Scene>
  )
}

const FIELDS: { key: keyof Entry; what: string }[] = [
  { key: 'audio_filepath', what: 'Where the audio is, relative to the manifest file.' },
  { key: 'duration', what: 'Length in seconds. Read once, so the loader can sort and filter without opening the audio.' },
  { key: 'text', what: 'The transcript, already normalised to one written form (module 2).' },
  { key: 'lang', what: 'The language code. Multilingual training uses it to balance languages (lesson 6).' },
]

function Anatomy({ e }: { e: Entry }) {
  const [on, setOn] = useState<keyof Entry>('audio_filepath')
  return (
    <Scene>
      <Figure label="One manifest line · click a field">
        <p className="mf-anatomy">
          {'{'}
          {FIELDS.map((f, i) => (
            <Fragment key={f.key}>
              <button type="button" className={`mf-field${on === f.key ? ' is-on' : ''}`} aria-pressed={on === f.key} onClick={() => setOn(f.key)}>
                <span className="dm-k">"{f.key}"</span>: {typeof e[f.key] === 'number' ? <span className="dm-n">{e[f.key]}</span> : <span className="dm-s">"{e[f.key]}"</span>}
              </button>
              {i < FIELDS.length - 1 ? ', ' : ''}
            </Fragment>
          ))}
          {'}'}
        </p>
      </Figure>
      <ul className="dm-cards">
        {FIELDS.map(f => (
          <li key={f.key} className={`dm-card${on === f.key ? ' is-active' : ''}`}>
            <span className="label">{f.key}</span>
            <p>{f.what}</p>
          </li>
        ))}
      </ul>
    </Scene>
  )
}

function Load({ clips, selected, setSelected }: { clips: ReturnType<typeof useClips>; selected: number; setSelected: (i: number) => void }) {
  const clip = clips[selected]
  const vocab = useMemo(() => charVocab(clips.map(c => c.entry.text)), [clips])
  const mel = useMemo(() => logMel(clip.samples, SR), [clip])
  const ids = encode(vocab, clip.entry.text)
  const [pos, setPos] = useState<number | null>(null)
  return (
    <Scene>
      <Controls>
        <Segmented label="Line of train.jsonl" value={String(selected)} onChange={v => setSelected(Number(v))} options={clips.map((_, i) => ({ value: String(i), label: String(i + 1) }))} />
        <PlayButton samples={clip.samples} sampleRate={SR} onPosition={setPos} />
      </Controls>
      <Figure label={`train.jsonl · line ${selected + 1}`}>
        <ol className="dm-listing" aria-label="The chosen manifest line.">
          <li className="is-active">
            <span>
              <JsonLine e={clip.entry} />
            </span>
          </li>
        </ol>
      </Figure>
      <div className="mf-pipe">
        <Figure label={`1 · load ${clip.name} · ${clip.entry.duration} s`}>
          <Waveform samples={clip.samples} sampleRate={SR} height={80} playhead={pos ?? undefined} label={`Waveform of ${clip.name}.`} />
        </Figure>
        <Figure label={`2 · features · ${mel.nFrames} frames × 80`}>
          <Spectrogram spec={mel} rows="mel" height={110} valueUnit="log" label="Log-mel features of the chosen clip." />
        </Figure>
      </div>
      <Figure label={`3 · tokens · ${ids.length} ids · id 0 is kept for the CTC blank`}>
        <TokenRow tokens={ids.slice(0, 26).map(String)} label="Token ids of the transcript" />
        <TokenRow tokens={[...clip.entry.text].slice(0, 26)} label="The characters those ids stand for" />
      </Figure>
    </Scene>
  )
}

function DurationStrip({ entries, min, max }: { entries: Entry[]; min: number; max: number }) {
  const top = 20
  return (
    <div className="mf-durs" role="img" aria-label="Each clip as a dot on a line from 0 to 20 seconds, with the kept range shaded.">
      <span className="mf-durs-band" style={{ left: `${(min / top) * 100}%`, width: `${((Math.min(max, top) - min) / top) * 100}%` }} />
      {entries.map(e => (
        <span key={e.audio_filepath} className={`mf-durs-dot${e.duration < min || e.duration > max ? ' is-out' : ''}`} style={{ left: `${(e.duration / top) * 100}%` }} title={`${e.duration} s`} />
      ))}
      <span className="mf-durs-axis">
        <span>0 s</span>
        <span>10 s</span>
        <span>20 s</span>
      </span>
    </div>
  )
}

/** Quiet gaps of at least 80 ms, found from the energy of 20 ms frames. Returns segment [start, end] times. */
function segmentAtGaps(x: Float32Array, target: number) {
  const hop = SR / 50
  const quiet: boolean[] = []
  for (let i = 0; i + hop <= x.length; i += hop) {
    let s = 0
    for (let j = 0; j < hop; j++) s += x[i + j] * x[i + j]
    quiet.push(Math.sqrt(s / hop) < 0.03)
  }
  const gaps: number[] = []
  let run = 0
  quiet.forEach((q, i) => {
    run = q ? run + 1 : 0
    if (run === 4) gaps.push((i - 1) * 0.02)
  })
  const segs: [number, number][] = []
  let start = 0
  for (const g of gaps) {
    if (g - start >= target) {
      segs.push([start, g])
      start = g
    }
  }
  segs.push([start, x.length / SR])
  return segs
}

function Offsets() {
  const long = useMemo(() => babble(36, 77), [])
  const segs = useMemo(() => segmentAtGaps(long, 3), [long])
  return (
    <Scene>
      <Figure label={`lecture.wav · ${(long.length / SR).toFixed(1)} s · ${segs.length} lines point into it`}>
        <Waveform samples={long} sampleRate={SR} height={120} ghosts={segs.map(([a, b]) => ({ start: a, length: b - a }))} label="One long recording with several segments marked on it." />
      </Figure>
      <ol className="dm-listing" aria-label="Manifest lines that share one audio file and use offset.">
        {segs.map(([a, b]) => (
          <li key={a}>
            <span>
              <JsonLine e={{ audio_filepath: 'long/lecture.wav', offset: Math.round(a * 100) / 100, duration: Math.round((b - a) * 100) / 100, text: '…', lang: 'en' }} />
            </span>
          </li>
        ))}
      </ol>
      <p className="kit-hint">The text of each piece comes from forced alignment, the next lesson.</p>
    </Scene>
  )
}

function Recap() {
  const steps = [
    ['Files', 'Audio on disk, one clip per utterance.'],
    ['manifest_entry', 'Read the duration, normalise the text.'],
    ['write_manifest', 'One JSON line per clip.'],
    ['read_manifest', 'Filter by duration while reading.'],
    ['ASRDataset', 'Line → audio → features and tokens.'],
  ]
  return (
    <Scene>
      <ol className="dm-stations">
        {steps.map(([a, b]) => (
          <li key={a}>
            <span className="label">{a}</span>
            {b}
          </li>
        ))}
      </ol>
      <Figure label="The same line in every tool">
        <ol className="dm-listing" aria-label="A manifest line">
          <li>
            <span>
              <JsonLine e={{ audio_filepath: 'wavs/spk01_0001.wav', duration: 1.58, text: 'go do you hear', lang: 'en' }} />
            </span>
          </li>
        </ol>
      </Figure>
    </Scene>
  )
}
