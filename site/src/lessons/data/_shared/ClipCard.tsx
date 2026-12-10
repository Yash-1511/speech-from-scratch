import type { Clip } from './pool'
import { diffWords } from './text'

/** One pseudo-labelled clip: the label coloured against the hidden truth, and why it was dropped. */
export function ClipCard({ clip, reason, showTruth = true }: { clip: Clip; reason?: string | null; showTruth?: boolean }) {
  const words = clip.truth ? diffWords(clip.truth, clip.label) : clip.label.split(' ').map(text => ({ text, tone: 'ins' as const }))
  const bad = reason !== undefined && reason !== null
  return (
    <li className={`dm-card${bad ? ' is-bad' : reason === null ? ' is-good' : ''}`}>
      <span className="label">
        {clip.source} · {clip.duration.toFixed(1)} s · lang {clip.langPred} {clip.langProb.toFixed(2)}
      </span>
      <p className="dm-diff">
        {words.map((w, i) => (
          <span key={i} className={`is-${w.tone}`}>
            {w.text}{' '}
          </span>
        ))}
      </p>
      {showTruth && <p className="dm-bar-note">Truth: {clip.truth || '(no speech)'}</p>}
      <p className="dm-bar-note">
        WER {Math.round(clip.wer * 100)}%{reason !== undefined && <> · {bad ? `dropped: ${reason}` : 'kept'}</>}
      </p>
    </li>
  )
}
