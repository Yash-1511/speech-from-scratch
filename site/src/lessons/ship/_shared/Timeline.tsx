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
const Y_AUDIO = 22
const Y_WIN = 78
const Y_TEXT = 128
const H = 196

/**
 * Audio arriving over time, the window the encoder reads at each step, and
 * the text each step writes, placed at the moment it appeared. A thin line
 * runs from where the text's audio ends back to when it appeared: the delay.
 */
export function Timeline({ seconds, letters, steps, now, chunkMs, window, label }: TimelineProps) {
  const x = (t: number) => PAD_L + (Math.min(t, seconds) / seconds) * (W - PAD_L - PAD_R)
  const shown = steps.filter(s => s[0] <= now + 1e-6)
  const running = window ? steps.find(s => s[0] > now + 1e-6) ?? null : null
  const ticks = Array.from({ length: Math.floor(seconds / 0.2) + 1 }, (_, i) => i * 0.2)
  const bounds = chunkMs ? Array.from({ length: Math.floor((seconds * 1000) / chunkMs) }, (_, i) => ((i + 1) * chunkMs) / 1000) : []

  let win = null
  if (window && running) {
    const end = running[1]
    const start = Math.max(0, end - window.chunkMs / 1000)
    const left = Math.max(0, start - window.leftMs / 1000)
    const ahead = Math.min(seconds, end + window.lookaheadMs / 1000)
    win = { left, start, end, ahead }
  }

  return (
    <svg className="sh-timeline" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <text className="sh-row-label" x={0} y={Y_AUDIO + 22}>audio</text>
      <text className="sh-row-label" x={0} y={Y_WIN + 14}>window</text>
      <text className="sh-row-label" x={0} y={Y_TEXT + 22}>text</text>

      {bounds.map(b => (
        <line key={b} className="sh-chunk-line" x1={x(b)} x2={x(b)} y1={Y_AUDIO - 6} y2={Y_TEXT + 40} />
      ))}

      {letters.map((l, i) => {
        const arrived = l.end <= now
        const partly = !arrived && l.start < now
        return (
          <g key={i} className={arrived ? 'sh-letter' : partly ? 'sh-letter is-partial' : 'sh-letter is-future'}>
            <rect x={x(l.start)} y={Y_AUDIO} width={Math.max(2, x(l.end) - x(l.start))} height={34} rx={3} />
            <text x={(x(l.start) + x(l.end)) / 2} y={Y_AUDIO + 22}>{l.letter}</text>
          </g>
        )
      })}
      <rect className="sh-not-yet" x={x(now)} y={Y_AUDIO - 4} width={Math.max(0, x(seconds) - x(now))} height={42} />
      <line className="sh-now" x1={x(now)} x2={x(now)} y1={Y_AUDIO - 8} y2={Y_TEXT + 44} />

      {win && (
        <g>
          <rect className="sh-win-left" x={x(win.left)} y={Y_WIN} width={x(win.start) - x(win.left)} height={20} />
          <rect className="sh-win-chunk" x={x(win.start)} y={Y_WIN} width={x(win.end) - x(win.start)} height={20} />
          <rect className="sh-win-ahead" x={x(win.end)} y={Y_WIN} width={Math.max(0, x(win.ahead) - x(win.end))} height={20} />
          {x(win.start) - x(win.left) > 40 && <text className="sh-win-text" x={(x(win.left) + x(win.start)) / 2} y={Y_WIN + 14}>left</text>}
          {x(win.end) - x(win.start) > 34 && <text className="sh-win-text is-strong" x={(x(win.start) + x(win.end)) / 2} y={Y_WIN + 14}>chunk</text>}
          {x(win.ahead) - x(win.end) > 34 && <text className="sh-win-text" x={(x(win.end) + x(win.ahead)) / 2} y={Y_WIN + 14}>ahead</text>}
        </g>
      )}

      {shown.map(([at, upTo, text], i) => (
        <g key={i} className="sh-emit">
          <line className="sh-delay" x1={x(upTo)} x2={x(at)} y1={Y_TEXT + 4} y2={Y_TEXT + 4} />
          <circle cx={x(at)} cy={Y_TEXT + 4} r={3} />
          <text x={x(at)} y={Y_TEXT + 26}>{text || '∅'}</text>
        </g>
      ))}

      <line className="sh-axis" x1={PAD_L} x2={W - PAD_R} y1={H - 20} y2={H - 20} />
      {ticks.map(t => (
        <g key={t}>
          <line className="sh-axis" x1={x(t)} x2={x(t)} y1={H - 20} y2={H - 16} />
          <text className="sh-tick" x={x(t)} y={H - 4}>{`${t.toFixed(1)} s`}</text>
        </g>
      ))}
    </svg>
  )
}
