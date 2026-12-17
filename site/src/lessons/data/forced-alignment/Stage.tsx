import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, Matrix, PlayButton, Segmented, Slider, Waveform, usePlayhead } from '../../../ui'
import { Bars, Scene, Source } from '../_shared/charts'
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
        <Figure label={`One recording · ${total.toFixed(1)} s`} caption="Training works best on pieces of about 5 to 20 seconds. Where does each word start?">
          <Waveform samples={rec.samples} sampleRate={SR} height={140} zoomable playhead={pos ?? undefined} label="A recording about 32 seconds long." />
        </Figure>
        <Controls>
          <PlayButton samples={rec.samples} sampleRate={SR} onPosition={setPos} />
          <span className="kit-hint">In this toy language every letter is a short tone. Listen for the pauses between words.</span>
        </Controls>
        <Figure label={`The transcript · ${WORDS.length} words, no times`}>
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
        <Figure label="Drag the 4 s window">
          <Waveform samples={rec.samples} sampleRate={SR} height={80} window={{ start: viewStart, length: 4, label: '4 s' }} onWindowChange={s => setViewStart(Math.max(0, Math.min(total - 4, s)))} label="The recording with a 4 second window you can drag." />
        </Figure>
        <Figure label={`Model output · ${to - from} frames of 20 ms × ${VOCAB.length} symbols`} caption="Each column is one frame. Stronger colour means the model gives that symbol a higher probability. Silence goes to the blank, ∅.">
          <EmissionMap logProbs={logProbs} from={from} to={to} label="Probability of the blank and each letter in every frame of the window." />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'path') return <Trellis logProbs={logProbs} states={aligned.states} ext={aligned.ext} wordEnd={times[0].end} stepIndex={stepIndex} playing={playing} />

  if (scene === 'words' || scene === 'listen') {
    const w = times[picked]
    const view: [number, number] = [Math.max(0, w.start - 0.25), Math.min(total, w.end + 0.25)]
    const slice = rec.samples.subarray(Math.round(w.start * SR), Math.round(w.end * SR))
    return (
      <Scene>
        <Figure label={scene === 'words' ? 'Word boundaries from the aligned path' : `${w.word} · ${w.start.toFixed(2)} to ${w.end.toFixed(2)} s`}>
          <Waveform samples={rec.samples} sampleRate={SR} height={scene === 'words' ? 140 : 110} view={scene === 'listen' ? view : undefined} ghosts={times.map(t => ({ start: t.start, length: t.end - t.start }))} window={scene === 'listen' ? { start: w.start, length: w.end - w.start, label: w.word } : undefined} label="The recording with a box around each aligned word." />
        </Figure>
        <ul className="fa-words" aria-label="Every word with its start time. Choose one to zoom in.">
          {times.map((t, i) => (
            <li key={i}>
              <button type="button" className={i === picked ? 'is-on' : undefined} aria-pressed={i === picked} onClick={() => setPicked(i)}>
                <span>{t.word}</span>
                <span className="fa-time tabular">{t.start.toFixed(2)}</span>
              </button>
            </li>
          ))}
        </ul>
        {scene === 'listen' && (
          <Controls>
            <PlayButton samples={slice} sampleRate={SR} label={`Play “${w.word}”`} />
            <span className="kit-hint">Hidden truth from the synthesiser: {rec.truth[picked][0].toFixed(2)} to {rec.truth[picked][1].toFixed(2)} s.</span>
          </Controls>
        )}
      </Scene>
    )
  }

  // The myth leans on these clean pieces from the correct transcript.
  if (scene === 'cut' || scene === 'check-gaps' || scene === 'length' || scene === 'myth' || scene === 'guess' || scene === 'recap') {
    return (
      <Scene>
        <Figure label={`${segs.length} training pieces · at most ${maxLen} s each`} caption="Each shaded box is one piece. Every cut sits in a quiet gap, so no word is split.">
          <Waveform samples={rec.samples} sampleRate={SR} height={130} ghosts={segs.map(s => ({ start: s.start, length: s.end - s.start }))} label="The recording cut into training pieces at the gaps between words." />
        </Figure>
        {scene === 'length' && (
          <Controls>
            <Slider label="Longest piece" min={5} max={20} step={0.5} value={maxLen} onChange={setMaxLen} format={v => `${v} s`} />
          </Controls>
        )}
        <ol className="dm-listing" aria-label="The training pieces as manifest lines.">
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
        <Figure label="Fit of each piece · how well the audio matches its text" caption="Fit is the typical probability of the aligned symbol per frame (the geometric mean). A wrong transcript forces bad matches, so its piece scores lower.">
          <Bars
            max={1}
            labelWidth={220}
            format={v => `${Math.round(v * 100)}%`}
            items={segs.map((s, i) => {
              const f = fit(s, aligned.frameLogProb)
              return {
                key: String(i),
                label: `${s.start.toFixed(1)} to ${s.end.toFixed(1)} s`,
                note: s.words.slice(0, 7).map(w => w.word).join(' ') + (s.words.length > 7 ? ' …' : ''),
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
    <Scene>
      <Figure label="The first word, “speech” · rows are the transcript with a blank between letters" caption="The outlined cells are the best path. It moves down one row at a time, or skips a blank between two different letters. It cannot skip the blank between the two e's.">
        <Matrix data={data} rowLabels={rows.map(s => VOCAB[s])} colLabels={cols.map(f => (f % 5 === 0 ? String(f) : ''))} range={[0, 1]} highlight={{ cells }} cellSize={15} format={v => v.toFixed(2)} label="Probability grid for the first word with the forced alignment path outlined." />
      </Figure>
    </Scene>
  )
}
