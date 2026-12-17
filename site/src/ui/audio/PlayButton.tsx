import { Play, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Icon } from '../Icon'
import { playSamples, type Playback } from './io'

export interface PlayButtonProps {
  samples: Float32Array
  sampleRate: number
  label?: string
  /** Called every animation frame with the playback position in seconds, or null when stopped. */
  onPosition?: (seconds: number | null) => void
}

/** Play a sound. Press again to stop. Reports the position so a figure can draw a playhead. */
export function PlayButton({ samples, sampleRate, label = 'Play', onPosition }: PlayButtonProps) {
  const [playing, setPlaying] = useState(false)
  const current = useRef<Playback | null>(null)
  const onPos = useRef(onPosition)
  onPos.current = onPosition

  useEffect(() => () => current.current?.stop(), [])
  useEffect(() => {
    current.current?.stop()
  }, [samples])

  const toggle = () => {
    if (current.current) {
      current.current.stop()
      return
    }
    const pb = playSamples(samples, sampleRate)
    current.current = pb
    setPlaying(true)
    const started = performance.now()
    let raf = 0
    const tick = () => {
      onPos.current?.((performance.now() - started) / 1000)
      raf = requestAnimationFrame(tick)
    }
    if (onPos.current) raf = requestAnimationFrame(tick)
    void pb.ended.then(() => {
      cancelAnimationFrame(raf)
      onPos.current?.(null)
      current.current = null
      setPlaying(false)
    })
  }

  return (
    <button type="button" className="kit-btn" onClick={toggle} aria-pressed={playing}>
      <Icon icon={playing ? Square : Play} /> {playing ? 'Stop' : label}
    </button>
  )
}
