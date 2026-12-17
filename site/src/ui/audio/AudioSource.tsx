import { Mic, Square, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Icon } from '../Icon'
import { loadAudioFile, recordMic, type Recording } from './io'

export interface AudioSample {
  id: string
  label: string
  /** Builds the samples. Called when the learner picks this sample. */
  make: () => Float32Array
}

export interface AudioSourceProps {
  samples: AudioSample[]
  /** Id of the sample currently shown, or 'mic' / 'file' for the learner's own audio. */
  selected: string
  onChange: (samples: Float32Array, source: { id: string; label: string }) => void
  sampleRate?: number
  /** Longest recording in seconds. */
  maxSeconds?: number
  /** Text of the record button when idle, such as "Record again". */
  recordLabel?: string
}

/**
 * Lets the learner choose what to analyse: a built-in sample, a recording
 * from their microphone, or a file from their computer. Audio never leaves the browser.
 */
export function AudioSource({ samples, selected, onChange, sampleRate = 16000, maxSeconds = 4, recordLabel = 'Record' }: AudioSourceProps) {
  const [status, setStatus] = useState<'idle' | 'recording' | 'decoding'>('idle')
  const [error, setError] = useState<string | null>(null)
  const rec = useRef<Recording | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const startRecording = async () => {
    if (rec.current) {
      rec.current.stop()
      return
    }
    setError(null)
    try {
      const r = await recordMic({ seconds: maxSeconds, sampleRate })
      rec.current = r
      setStatus('recording')
      const out = await r.result
      onChange(out, { id: 'mic', label: 'Your recording' })
    } catch (e) {
      setError(e instanceof DOMException && e.name === 'NotAllowedError' ? 'Microphone access was refused. Pick a sample or a file instead.' : 'Could not record from the microphone.')
    } finally {
      rec.current = null
      setStatus('idle')
    }
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setStatus('decoding')
    try {
      const out = await loadAudioFile(file, sampleRate)
      onChange(out.slice(0, Math.round(maxSeconds * 2 * sampleRate)), { id: 'file', label: file.name })
    } catch {
      setError('That file could not be read as audio.')
    } finally {
      setStatus('idle')
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="kit-source">
      <div className="kit-segmented-row" role="group" aria-label="Choose a sound">
        {samples.map(s => (
          <button key={s.id} type="button" className="kit-segment" aria-pressed={selected === s.id} onClick={() => onChange(s.make(), { id: s.id, label: s.label })}>
            {s.label}
          </button>
        ))}
      </div>
      <div className="kit-source-own">
        <button type="button" className={`kit-btn${status === 'recording' ? ' is-recording' : ''}`} onClick={startRecording} aria-pressed={selected === 'mic'} disabled={status === 'decoding'}>
          <Icon icon={status === 'recording' ? Square : Mic} /> {status === 'recording' ? `Stop (max ${maxSeconds} s)` : recordLabel}
        </button>
        <button type="button" className="kit-btn" onClick={() => fileRef.current?.click()} aria-pressed={selected === 'file'} disabled={status !== 'idle'}>
          <Icon icon={Upload} /> {status === 'decoding' ? 'Reading…' : 'Choose file'}
        </button>
        <input ref={fileRef} type="file" accept="audio/*" hidden onChange={e => onFile(e.target.files?.[0])} />
        <span className="kit-source-private">Your audio never leaves this browser.</span>
      </div>
      {error && (
        <p className="kit-hint kit-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
