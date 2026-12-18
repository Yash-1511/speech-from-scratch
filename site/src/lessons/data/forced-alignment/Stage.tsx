import { useEffect, useMemo, useState } from 'react'
import { Cpu, Route } from 'lucide-react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, Matrix, PlayButton, Segmented, Slider, Waveform, usePlayhead } from '../../../ui'
import { Bars, Scene, Source } from '../_shared/charts'
import { StationLine, peaks } from '../_shared/machines'
import { EmissionMap } from './EmissionMap'
import { FRAME_S, SR, VOCAB, WORDS, cutSegments, emissions, encodeLetters, segmentScore, speak, viterbiAlignment, wordTimes, type Segment } from './align'
import './forced-alignment.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['long', 'emissions', 'path', 'words', 'listen', 'cut', 'check-gaps', 'length', 'myth', 'guess', 'wrong', 'check-wrong', 'real', 'recap'] as const
type Scene = (typeof SCENES)[number]

type Variant = 'correct' | 'missing' | 'extra'
const VARIANT_WORDS: Record<Variant, string[]> = {
  correct: WORDS,
  missing: WORDS.filter(w => w !== 'pressure'),
  extra: WORDS.flatMap(w => (w === 'sound' ? ['loud', w] : [w])),
}

const fit = (seg: Segment, frameLogProb: number[]) => Math.exp(segmentScore(seg, frameLogProb))

interface AlignLineProps {
  ribbon: number[]
  /** 0 the recording, 1 the CTC model, 2 the aligner, 3 the pieces. */
  active: number
  words?: string
  pieces?: string
  dropped?: number
  playing: boolean
  stepKey: unknown
  height?: number
}

/** The recording, the CTC model that scores each frame, the aligner that places the words, and the pieces it cuts. */
function AlignLine({ ribbon, active, words, pieces, dropped, playing, stepKey, height = 64 }: AlignLineProps) {
  return (
    <StationLine
      compact
      stations={[
        { kind: 'ribbon', label: 'recording', samples: ribbon, tone: 'teal' },
        { kind: 'block', label: 'CTC model', icon: Cpu, tone: 'blue', badge: active === 1 ? '20 ms frames' : undefined, badgeTone: 'blue' },
        { kind: 'block', label: 'align', icon: Route, tone: 'amber', badge: words, badgeTone: 'pink' },
        { kind: 'cylinder', label: 'pieces', tone: 'green', h: 1.1, badge: pieces, badgeTone: 'green' },
      ]}
      links={[{ tone: 'teal' }, { tone: 'blue', shape: 'square' }, { tone: 'pink', shape: 'square' }]}
      active={active}
      drop={dropped !== undefined ? { at: 2, label: 'dropped', count: Math.min(3, dropped), badge: `${dropped} pieces` } : undefined}
      playing={playing}
      stepKey={stepKey}
      height={height}
      label={`The recording goes through a CTC model, which scores every 20 ms frame, then the aligner places the transcript's words${words ? ` (${words})` : ''} and cuts the audio into pieces${pieces ? ` (${pieces})` : ''}.`}
    />
  )
}

export function ForcedAlignmentStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'long'
  const setReadouts = useReadouts()
  const rec = useMemo(speak, [])
  const total = rec.samples.length / SR
  const logProbs = useMemo(() => emissions(rec.samples), [rec])
  const [variant, setVariant] = useState<Variant>('correct')
  const [maxLen, setMaxLen] = useState(10)
  const [viewStart, setViewStart] = useState(0.3)
  const [picked, setPicked] = useState(4)
  const [threshold, setThreshold] = useState(70)
  const [pos, setPos] = useState<number | null>(null)

  const wrong = scene === 'wrong' || scene === 'check-wrong'
  const words = wrong ? VARIANT_WORDS[variant] : WORDS
  const aligned = useMemo(() => viterbiAlignment(logProbs, encodeLetters(words)), [logProbs, words])
  const times = useMemo(() => wordTimes(words, aligned.symbols), [words, aligned])
  const segs = useMemo(() => cutSegments(times, wrong ? 10 : maxLen, total), [times, maxLen, total, wrong])

  useEffect(() => setPos(null), [scene])
  const ribbon = useMemo(() => peaks(rec.samples, 64), [rec])
  const line = { ribbon, playing, stepKey: stepIndex }
  useEffect(() => {
    const hasSegs = ['cut', 'check-gaps', 'length', 'myth', 'guess', 'wrong', 'check-wrong', 'recap'].includes(scene)
    setReadouts({
      frames: scene === 'long' ? '—' : logProbs.length,
      words: scene === 'long' || scene === 'emissions' ? '—' : times.length,
      segments: hasSegs ? segs.length : '—',
      longest: hasSegs ? Math.round(Math.max(...segs.map(s => s.end - s.start)) * 10) / 10 : '—',
    })
  }, [scene, logProbs.length, times.length, segs, setReadouts])

  if (scene === 'long') {
    return (
      <Scene>
        <AlignLine {...line} active={0} words={`${WORDS.length} words, no times`} />
        <Figure label={`One recording · ${total.toFixed(1)} s · where does each word start?`}>
          <Waveform samples={rec.samples} sampleRate={SR} height={54} zoomable playhead={pos ?? undefined} label="A recording about 32 seconds long." />
        </Figure>
        <Controls>
          <PlayButton samples={rec.samples} sampleRate={SR} onPosition={setPos} />
        </Controls>
        <Figure>
          <p className="fa-script">{WORDS.join(' ')}</p>
        </Figure>
      </Scene>
    )
  }

  if (scene === 'emissions') {
    const from = Math.round(viewStart / FRAME_S)
    const to = Math.min(logProbs.length, from + Math.round(4 / FRAME_S))
    return (
      <Scene>
        <AlignLine {...line} active={1} />
        <Figure>
          <Waveform samples={rec.samples} sampleRate={SR} height={56} window={{ start: viewStart, length: 4, label: '4 s' }} onWindowChange={s => setViewStart(Math.max(0, Math.min(total - 4, s)))} label="The recording with a 4 second window you can drag." />
        </Figure>
        <Figure label={`Drag the window · ${to - from} frames × ${VOCAB.length} symbols · silence goes to ∅`} >
          <EmissionMap logProbs={logProbs} from={from} to={to} label="Probability of the blank and each letter in every frame of the window." />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'path')
    return (
      <Scene>
        <AlignLine {...line} active={2} words="1st word" height={62} />
        <Trellis logProbs={logProbs} states={aligned.states} ext={aligned.ext} wordEnd={times[0].end} stepIndex={stepIndex} playing={playing} />
      </Scene>
    )

  if (scene === 'words' || scene === 'listen') {
    const w = times[picked]
    const view: [number, number] = [Math.max(0, w.start - 0.25), Math.min(total, w.end + 0.25)]
    const slice = rec.samples.subarray(Math.round(w.start * SR), Math.round(w.end * SR))
    return (
      <Scene>
        <AlignLine {...line} active={2} words={`${times.length} words placed`} height={scene === 'words' ? 62 : 56} />
        <Figure label={scene === 'words' ? 'Word boundaries from the aligned path' : `${w.word} · ${w.start.toFixed(2)} to ${w.end.toFixed(2)} s`}>
          <Waveform samples={rec.samples} sampleRate={SR} height={scene === 'words' ? 72 : 26} view={scene === 'listen' ? view : undefined} ghosts={times.map(t => ({ start: t.start, length: t.end - t.start }))} window={scene === 'listen' ? { start: w.start, length: w.end - w.start, label: w.word } : undefined} label="The recording with a box around each aligned word." />
        </Figure>
        <ul className="fa-words" aria-label="Every word. Choose one to see its start time and zoom in.">
          {times.map((t, i) => (
            <li key={i}>
              <button type="button" className={i === picked ? 'is-on' : undefined} aria-pressed={i === picked} aria-label={`${t.word}, starts at ${t.start.toFixed(2)} s`} title={`starts at ${t.start.toFixed(2)} s`} onClick={() => setPicked(i)}>
                <span>{t.word}</span>
                {i === picked && <span className="fa-time tabular">{t.start.toFixed(2)} s</span>}
              </button>
            </li>
          ))}
        </ul>
        {scene === 'listen' && (
          <Controls>
            <PlayButton samples={slice} sampleRate={SR} label={`Play “${w.word}”`} />
            <span className="kit-hint">True time, from the synthesiser: {rec.truth[picked][0].toFixed(2)} to {rec.truth[picked][1].toFixed(2)} s</span>
          </Controls>
        )}
      </Scene>
    )
  }

  // The myth leans on these clean pieces from the correct transcript.
  if (scene === 'cut' || scene === 'check-gaps' || scene === 'length' || scene === 'myth' || scene === 'guess' || scene === 'recap') {
    return (
      <Scene>
        <AlignLine {...line} active={3} words={`${times.length} words`} pieces={`${segs.length} pieces`} />
        <Figure label={`${segs.length} training pieces · at most ${maxLen} s each · every cut in a quiet gap`}>
          <Waveform samples={rec.samples} sampleRate={SR} height={58} ghosts={segs.map(s => ({ start: s.start, length: s.end - s.start }))} label="The recording cut into training pieces at the gaps between words." />
        </Figure>
        {scene === 'length' && (
          <Controls>
            <Slider label="Longest piece" min={5} max={20} step={0.5} value={maxLen} onChange={setMaxLen} format={v => `${v} s`} />
          </Controls>
        )}
        <ol className="dm-listing fa-tight" aria-label="The training pieces as manifest lines.">
          {segs.map(s => (
            <li key={s.start}>
              <span>
                <span className="dm-k">offset</span> <span className="dm-n">{s.start.toFixed(2)}</span> <span className="dm-k">duration</span> <span className="dm-n">{(s.end - s.start).toFixed(2)}</span> <span className="dm-s">"{s.words.map(w => w.word).join(' ')}"</span>
              </span>
            </li>
          ))}
        </ol>
      </Scene>
    )
  }

  if (wrong) {
    return (
      <Scene>
        <AlignLine {...line} active={2} words={`${words.length} words`} pieces={`${segs.filter(sg => fit(sg, aligned.frameLogProb) * 100 >= threshold).length} kept`} dropped={segs.filter(sg => fit(sg, aligned.frameLogProb) * 100 < threshold).length} />
        <Controls>
          <Segmented
            label="Transcript"
            value={variant}
            onChange={setVariant}
            options={[
              { value: 'correct', label: 'Correct' },
              { value: 'missing', label: 'Misses “pressure”' },
              { value: 'extra', label: 'Adds “loud”' },
            ]}
          />
          <Slider label="Keep a piece if its fit is at least" min={50} max={90} value={threshold} onChange={setThreshold} unit="%" />
        </Controls>
        <Figure label="Fit of each piece · the typical probability per frame along its path (geometric mean)">
          <Bars
            max={1}
            labelWidth={220}
            format={v => `${Math.round(v * 100)}%`}
            items={segs.map((s, i) => {
              const f = fit(s, aligned.frameLogProb)
              return {
                key: String(i),
                label: `${s.start.toFixed(1)} to ${s.end.toFixed(1)} s`,
                note: s.words.slice(0, 4).map(w => w.word).join(' ') + (s.words.length > 4 ? ' …' : ''),
                value: f,
                tone: f * 100 >= threshold ? 'data' : 'error',
                text: `${Math.round(f * 100)}% ${f * 100 >= threshold ? 'keep' : 'drop'}`,
              }
            })}
            label="Fit score of each training piece. Pieces under the threshold are dropped."
          />
        </Figure>
      </Scene>
    )
  }

  return (
    <Scene>
      <AlignLine {...line} active={3} pieces="≤ 40 s each" height={120} />
      <ul className="dm-cards">
        <li className="dm-card">
          <span className="label">Granary v1 · YODAS and YouTube-Commons</span>
          <p>Segmented with Whisper timestamps.</p>
        </li>
        <li className="dm-card">
          <span className="label">Granary v1 · LibriLight</span>
          <p>Segmented with timestamps from Parakeet tdt_ctc-110m, a model with a CTC head.</p>
        </li>
        <li className="dm-card">
          <span className="label">All sources</span>
          <p>Converted to 16 kHz mono and capped at 40 s per segment.</p>
        </li>
      </ul>
      <Source><Cite bare to={['granary:G1', 'granary:G3']} /></Source>
    </Scene>
  )
}

function Trellis({ logProbs, states, ext, wordEnd, stepIndex, playing }: { logProbs: number[][]; states: number[]; ext: number[]; wordEnd: number; stepIndex: number; playing: boolean }) {
  const t = usePlayhead({ key: stepIndex, playing, duration: 4000 })
  const rows = ext.slice(0, 13)
  const nFrames = Math.min(logProbs.length, Math.round(wordEnd / FRAME_S) + 4)
  const first = Math.max(0, Math.round(0.3 / FRAME_S))
  const cols = Array.from({ length: nFrames - first }, (_, i) => first + i)
  const data = rows.map(sym => cols.map(f => Math.exp(logProbs[f][sym])))
  const reveal = Math.ceil(t * cols.length)
  const cells: [number, number][] = cols.flatMap((f, j) => (j < reveal && states[f] < rows.length ? [[states[f], j] as [number, number]] : []))
  return (
    <>
      <Figure label="The first word, “speech” · rows: its letters with a blank between" caption="Outlined: the best path. It moves down a row, or skips a blank between two different letters, never the one between the two e's.">
        <div className="fa-small">
        <Matrix data={data} rowLabels={rows.map(s => VOCAB[s])} colLabels={cols.map(f => (f % 5 === 0 ? String(f) : ''))} range={[0, 1]} highlight={{ cells }} cellSize={12} format={v => v.toFixed(2)} label="Probability grid for the first word with the forced alignment path outlined." />
        </div>
      </Figure>
    </>
  )
}
