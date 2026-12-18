import { useRef } from 'react'
import { labelStride, readable, useTextScale } from '../../../ui'
import './ship.css'

export interface Letter {
  letter: string
  start: number
  end: number
}

/** One decoding step: [audio received (s), text final up to (s), text it added]. */
export type StepOut = readonly [number, number, string]

export interface TimelineProps {
  seconds: number
  letters: readonly Letter[]
  steps: readonly StepOut[]
  /** Seconds of audio that have arrived. Audio and text after this are not drawn yet. */
  now: number
  chunkMs?: number
  /** Draw the encoder window of the step that is running at `now`. */
  window?: { leftMs: number; chunkMs: number; lookaheadMs: number }
  label: string
}

const W = 680
const PAD_L = 62
const PAD_R = 14
const Y_AUDIO = 14
const Y_WIN = 90
const Y_TEXT = 142
const LANE = 26
const LETTER_H = 46
const WIN_H = 28

/**
 * Audio arriving over time, the window the encoder reads at each step, and
 * the text each step writes, placed at the moment it appeared. A thin line
 * runs from where the text's audio ends back to when it appeared: the delay.
 */
export function Timeline({ seconds, letters, steps, now, chunkMs, window, label }: TimelineProps) {
  const ref = useRef<SVGSVGElement>(null)
  const k = useTextScale(ref)
  const x = (t: number) => PAD_L + (Math.min(t, seconds) / seconds) * (W - PAD_L - PAD_R)
  const shown = steps.filter(s => s[0] <= now + 1e-6)
  // Once the audio has all arrived, and under reduced motion, the window rests on a chunk in the middle so its three parts stay in view.
  const running = window ? (steps.find(s => s[0] > now + 1e-6) ?? steps[Math.floor(steps.length / 2)] ?? null) : null
  const allTicks = Array.from({ length: Math.floor(seconds / 0.2) + 1 }, (_, i) => i * 0.2)
  const tickSize = readable(11.5, k)
  const stride = labelStride(allTicks.map(x), tickSize * 4)
  const bounds = chunkMs ? Array.from({ length: Math.floor((seconds * 1000) / chunkMs) }, (_, i) => ((i + 1) * chunkMs) / 1000) : []

  let win = null
  if (window && running) {
    const end = running[1]
    const start = Math.max(0, end - window.chunkMs / 1000)
    const left = Math.max(0, start - window.leftMs / 1000)
    const ahead = Math.min(seconds, end + window.lookaheadMs / 1000)
    win = { left, start, end, ahead }
  }

  // Each piece of text sits in a pill; a pill that would touch the one before it drops to a second lane.
  const textSize = readable(13, k)
  const lastRight = [-Infinity, -Infinity]
  const pills = shown.map(([at, upTo, text]) => {
    const word = text || '∅'
    const w = word.length * textSize * 0.62 + 12
    const cx = Math.max(PAD_L + w / 2, Math.min(x(at), W - PAD_R - w / 2))
    const lane = cx - w / 2 >= lastRight[0] + 4 ? 0 : 1
    lastRight[lane] = cx + w / 2
    return { at, upTo, word, w, cx, lane }
  })
  const lanes = pills.some(p => p.lane === 1) ? 2 : 1
  const yAxis = Y_TEXT + 12 + lanes * LANE + 16
  const H = yAxis + 20
  const winSize = readable(11.5, k)

  return (
    <div className="sh-timeline-wrap">
      <svg ref={ref} className="sh-timeline" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <rect className="sh-lane" x={0} y={Y_AUDIO - 8} width={W} height={LETTER_H + 16} rx={8} />
        <rect className="sh-lane" x={0} y={Y_WIN - 8} width={W} height={WIN_H + 16} rx={8} />
        <rect className="sh-lane" x={0} y={Y_TEXT - 8} width={W} height={lanes * LANE + 28} rx={8} />
        <text className="sh-row-label" x={8} y={Y_AUDIO + LETTER_H / 2 + 4} fontSize={readable(12, k)}>audio</text>
        <text className="sh-row-label" x={8} y={Y_WIN + WIN_H / 2 + 4} fontSize={readable(12, k)}>window</text>
        <text className="sh-row-label" x={8} y={Y_TEXT + 22} fontSize={readable(12, k)}>text</text>

        {bounds.map(b => (
          <line key={b} className="sh-chunk-line" x1={x(b)} x2={x(b)} y1={Y_AUDIO - 8} y2={Y_WIN + WIN_H + 8} />
        ))}

        {letters.map((l, i) => {
          const arrived = l.end <= now
          const partly = !arrived && l.start < now
          return (
            <g key={i} className={arrived ? 'sh-letter' : partly ? 'sh-letter is-partial' : 'sh-letter is-future'}>
              <rect x={x(l.start)} y={Y_AUDIO} width={Math.max(2, x(l.end) - x(l.start))} height={LETTER_H} rx={4} />
              <text x={(x(l.start) + x(l.end)) / 2} y={Y_AUDIO + LETTER_H / 2 + 6} fontSize={readable(17, k)}>{l.letter}</text>
            </g>
          )
        })}
        <rect className="sh-not-yet" x={x(now)} y={Y_AUDIO - 4} width={Math.max(0, x(seconds) - x(now))} height={LETTER_H + 8} />
        <line className="sh-now" x1={x(now)} x2={x(now)} y1={Y_AUDIO - 8} y2={Y_WIN + WIN_H + 8} />

        {win && (
          <g>
            <rect className="sh-win-left" x={x(win.left)} y={Y_WIN} width={x(win.start) - x(win.left)} height={WIN_H} />
            <rect className="sh-win-chunk" x={x(win.start)} y={Y_WIN} width={x(win.end) - x(win.start)} height={WIN_H} />
            <rect className="sh-win-ahead" x={x(win.end)} y={Y_WIN} width={Math.max(0, x(win.ahead) - x(win.end))} height={WIN_H} />
            {x(win.start) - x(win.left) > winSize * 3.4 && <text className="sh-win-text" x={(x(win.left) + x(win.start)) / 2} y={Y_WIN + WIN_H / 2 + 4} fontSize={winSize}>left</text>}
            {x(win.end) - x(win.start) > winSize * 3.4 && <text className="sh-win-text is-strong" x={(x(win.start) + x(win.end)) / 2} y={Y_WIN + WIN_H / 2 + 4} fontSize={winSize}>chunk</text>}
            {x(win.ahead) - x(win.end) > winSize * 3.4 && <text className="sh-win-text" x={(x(win.end) + x(win.ahead)) / 2} y={Y_WIN + WIN_H / 2 + 4} fontSize={winSize}>ahead</text>}
          </g>
        )}

        {pills.map((p, i) => {
          const y = Y_TEXT + 12 + p.lane * LANE
          return (
            <g key={i} className="sh-emit">
              <line className="sh-delay" x1={x(p.upTo)} x2={x(p.at)} y1={Y_TEXT + 4} y2={Y_TEXT + 4} />
              {p.lane === 1 && <line className="sh-emit-leader" x1={x(p.at)} x2={x(p.at)} y1={Y_TEXT + 4} y2={y} />}
              <circle cx={x(p.at)} cy={Y_TEXT + 4} r={3} />
              <rect x={p.cx - p.w / 2} y={y} width={p.w} height={textSize + 8} rx={5} />
              <text x={p.cx} y={y + textSize + 1} fontSize={textSize}>{p.word}</text>
            </g>
          )
        })}

        <line className="sh-axis" x1={PAD_L} x2={W - PAD_R} y1={yAxis} y2={yAxis} />
        {allTicks.map((t, i) => (
          <g key={t}>
            <line className="sh-axis" x1={x(t)} x2={x(t)} y1={yAxis} y2={yAxis + 4} />
            {i % stride === 0 && <text className="sh-tick" x={x(t)} y={H - 2} fontSize={tickSize}>{`${t.toFixed(1)} s`}</text>}
          </g>
        ))}
      </svg>
    </div>
  )
}
