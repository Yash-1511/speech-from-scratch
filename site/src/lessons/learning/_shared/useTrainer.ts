import { useCallback, useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../../ui'
import { adamState, trainStep, type AdamState, type Net } from './mlp'

export interface TrainerOptions {
  makeNet: () => Net
  X: number[][]
  Y: number[]
  lr: number
  totalSteps: number
  stepsPerFrame?: number
  optimizer?: 'sgd' | 'adam'
  weightDecay?: number
  /** Measured after every step, e.g. validation loss. */
  watch?: (net: Net) => number
  /** False while the lesson is paused. Training waits. */
  playing: boolean
}

/**
 * Runs a real training loop a few steps per animation frame, only after the
 * learner presses Train. Pausing the lesson pauses training. Under reduced
 * motion the whole run happens at once and the final picture is drawn.
 */
export function useTrainer({ makeNet, X, Y, lr, totalSteps, stepsPerFrame = 4, optimizer = 'sgd', weightDecay = 0, watch, playing }: TrainerOptions) {
  const reduced = useReducedMotion()
  const net = useRef<Net>(makeNet())
  const adam = useRef<AdamState>(adamState(net.current))
  const [losses, setLosses] = useState<number[]>([])
  const [watched, setWatched] = useState<number[]>(() => (watch ? [watch(net.current)] : []))
  const [running, setRunning] = useState(false)
  const [version, setVersion] = useState(0)
  const opts = useRef({ X, Y, lr, optimizer, weightDecay, watch, totalSteps })
  opts.current = { X, Y, lr, optimizer, weightDecay, watch, totalSteps }

  const reset = useCallback(() => {
    net.current = makeNet()
    adam.current = adamState(net.current)
    setLosses([])
    setWatched(opts.current.watch ? [opts.current.watch(net.current)] : [])
    setRunning(false)
    setVersion(v => v + 1)
  }, [makeNet])

  useEffect(reset, [reset])

  const runSteps = useCallback((n: number, done: number) => {
    const o = opts.current
    const ls: number[] = []
    const ws: number[] = []
    for (let k = 0; k < n && done + k < o.totalSteps; k++) {
      const v = trainStep(net.current, o.X, o.Y, { lr: o.lr, optimizer: o.optimizer, adam: adam.current, weightDecay: o.weightDecay })
      ls.push(Number.isFinite(v) ? v : 1e3)
      if (o.watch) ws.push(o.watch(net.current))
    }
    setLosses(prev => [...prev, ...ls])
    if (o.watch) setWatched(prev => [...prev, ...ws])
    setVersion(v => v + 1)
    return ls.length
  }, [])

  const done = losses.length
  const doneRef = useRef(done)
  doneRef.current = done

  useEffect(() => {
    if (!running) return
    if (reduced) {
      runSteps(opts.current.totalSteps - doneRef.current, doneRef.current)
      setRunning(false)
      return
    }
    if (!playing) return
    let raf = 0
    let count = doneRef.current
    const tick = () => {
      count += runSteps(stepsPerFrame, count)
      if (count >= opts.current.totalSteps) {
        setRunning(false)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [running, playing, reduced, runSteps, stepsPerFrame])

  const start = useCallback(() => {
    if (doneRef.current >= opts.current.totalSteps) reset()
    setRunning(true)
  }, [reset])

  return { net: net.current, version, losses, watched, running, done, start, stop: () => setRunning(false), reset, step: () => runSteps(1, doneRef.current) }
}
