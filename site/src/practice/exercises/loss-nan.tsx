import { Figure, Legend } from '../../ui'
import { LossChart, type Series } from '../../lessons/learning/_shared/LossChart'
import '../../lessons/learning/_shared/learning.css'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const PICK = see('learning/training-loop', 8, 'Pick the learning rate')
const NUDGE = see('learning/training-loop', 4, 'Nudge: one step downhill')
const YOUR_RATE = see('learning/training-loop', 11, 'Train with your rate')
const WARMUP = see('learning/training-loop', 12, 'Warm up, then slow down')

const STEPS = 300
const BLOWUP = 1e4

/**
 * A toy run: two weights in a valley whose steep side gets steeper as training
 * goes on, as real loss surfaces often do. Gradient descent is stable while
 * rate × steepness stays under 2. Past that, every step overshoots further.
 */
function run(lr: number, { clip = 0, steps = STEPS } = {}) {
  let w = [1, 1]
  const losses: number[] = []
  for (let t = 0; t < steps; t++) {
    const c = [1.5, 10 + 70 * Math.min(1, t / 150)]
    const loss = 0.5 * (c[0] * w[0] ** 2 + c[1] * w[1] ** 2) + 0.02
    if (!Number.isFinite(loss) || loss > BLOWUP) return { losses, nanAt: t }
    losses.push(loss)
    let g = [c[0] * w[0], c[1] * w[1]]
    const norm = Math.hypot(g[0], g[1])
    if (clip && norm > clip) g = g.map(x => (x * clip) / norm)
    w = [w[0] - lr * g[0], w[1] - lr * g[1]]
  }
  return { losses, nanAt: null as number | null }
}

const BASE = 0.045

function Fig({ choice }: FigureProps) {
  const now = run(BASE)
  const alt =
    choice === 'lower' ? { r: run(0.02), label: 'rate 0.02' } : choice === 'clip' ? { r: run(BASE, { clip: 1 }), label: 'rate 0.045, clipped' } : choice === 'longer' ? { r: run(BASE, { steps: 600 }), label: 'rate 0.045, 600 steps' } : choice === 'bigger' ? { r: run(BASE), label: 'bigger model, rate 0.045' } : null
  const xMax = choice === 'longer' ? 600 : STEPS
  const series: Series[] = [{ id: 'now', label: 'your run, rate 0.045', values: now.losses, tone: alt ? 'mute' : 'accent', dashed: !!alt }]
  if (alt) series.push({ id: 'alt', label: alt.label, values: alt.r.losses, tone: alt.r.nanAt === null ? 'data' : 'accent' })
  const shown = alt?.r ?? now
  const last = shown.losses[shown.losses.length - 1]

  const line =
    shown.nanAt !== null
      ? { good: false, text: `The loss explodes at step ${shown.nanAt} and becomes NaN, just like before.` }
      : choice === 'clip'
        ? { good: undefined, text: `No NaN, but the loss stalls near ${last.toFixed(2)}. Clipping caps each step, so the run bounces across the valley instead of exploding.` }
        : { good: true, text: `The loss keeps falling, to ${last.toFixed(3)} by step ${STEPS}.` }

  return (
    <>
      <Figure label="Training loss · log scale" caption="Each line up is ten times the one below. A line that stops is a run that hit NaN.">
        <LossChart series={series} xMax={xMax} logY yRange={[0.01, BLOWUP]} marker={shown.nanAt !== null ? { x: shown.nanAt, label: 'NaN' } : undefined} height={240} label={`Loss curves. ${line.text}`} />
        <Legend items={series.map(s => ({ label: s.label, tone: s.tone ?? 'accent', dashed: s.dashed }))} />
      </Figure>
      <Result good={choice ? line.good : false}>{choice ? line.text : `Your run: fine for ${now.nanAt} steps, then the loss shoots up and turns into NaN.`}</Result>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>Your model trains well for the first stretch. The loss falls, then suddenly shoots up, and a few steps later it is NaN: “not a number”. Every weight is now NaN too, and the run is lost.</p>
      <p>You use a learning rate of 0.045 with no warmup.</p>
    </>
  ),
  ask: 'What do you change?',
  options: [
    {
      id: 'lower',
      label: 'Lower the learning rate, and warm it up from a small value',
      verdict: 'right',
      why: (
        <p>
          Each step moves the weights by rate × slope. Where the valley is steep, a big rate jumps across it and lands higher up, so the next slope is bigger still. A smaller rate keeps every step inside the
          valley. Warmup keeps the first steps small while the weights are still random.
        </p>
      ),
      see: [PICK, WARMUP],
    },
    {
      id: 'clip',
      label: 'Clip the gradient so no step can be too large',
      verdict: 'partly',
      why: <p>Clipping is a good safety net and many trainers use it. It stops the explosion here, but the rate is still too big for the steep direction, so the run bounces and stops improving. Fix the rate first.</p>,
      see: [NUDGE],
    },
    {
      id: 'longer',
      label: 'Train for more steps so it can recover',
      verdict: 'wrong',
      why: <p>Once the loss is NaN, every later step computes with NaN and stays NaN. More steps hit the same point at the same step.</p>,
      see: [YOUR_RATE],
    },
    {
      id: 'bigger',
      label: 'Use a bigger model',
      verdict: 'wrong',
      why: <p>Size does not change how far each step jumps. A bigger model trained with the same rate diverges the same way, and costs more while it does.</p>,
      see: [PICK],
    },
  ],
  Figure: Fig,
  takeaway: <p>A loss that rises and turns into NaN almost always means the learning rate is too big for the surface. Lower it, warm it up, and keep clipping as a safety net.</p>,
  see: [NUDGE, PICK, WARMUP],
}

export default exercise
