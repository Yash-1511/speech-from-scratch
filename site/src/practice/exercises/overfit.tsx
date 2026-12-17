import { Figure, Legend } from '../../ui'
import { LossChart, type Series } from '../../lessons/learning/_shared/LossChart'
import '../../lessons/learning/_shared/learning.css'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const HOLD = see('learning/overfitting', 3, 'Hold some data out')
const CURVES = see('learning/overfitting', 4, 'The two curves split apart')
const STOP = see('learning/overfitting', 8, 'Stop at the right time')
const FIXES = see('learning/overfitting', 9, 'Weight decay keeps the curve smooth')

const EPOCHS = 40

/** Made-up but typical curves. `memorise` sets how fast validation turns up after the best epoch. */
function curves(n: number, memorise: number, floor = 0.32) {
  const train = Array.from({ length: n }, (_, t) => 0.05 + 1.6 * Math.exp(-t / 7))
  const val = Array.from({ length: n }, (_, t) => floor + 1.5 * Math.exp(-t / 6) + memorise * Math.max(0, t - 10) ** 1.4)
  const best = val.indexOf(Math.min(...val))
  return { train, val, best }
}

function Fig({ choice }: FigureProps) {
  const n = choice === 'longer' ? 70 : EPOCHS
  const c = choice === 'bigger' ? curves(n, 0.016, 0.3) : choice === 'data' ? curves(n, 0.0025, 0.26) : curves(n, 0.008)
  const series: Series[] = [
    { id: 'train', label: 'training loss', values: c.train, tone: 'mute' },
    { id: 'val', label: 'validation loss', values: c.val, tone: 'accent' },
  ]
  const stopAt = choice === 'stop' ? c.best : choice === 'train' ? n - 1 : null
  const last = c.val[n - 1]
  const line =
    choice === 'stop'
      ? { good: true, text: `Keep epoch ${c.best + 1}: validation loss ${c.val[c.best].toFixed(2)} instead of ${last.toFixed(2)} at the end.` }
      : choice === 'data'
        ? { good: true, text: `The validation curve stays low for longer and its best point drops to ${c.val[c.best].toFixed(2)}.` }
        : choice === 'longer'
          ? { good: false, text: `After ${n} epochs validation loss is ${last.toFixed(2)}. Every extra epoch made it worse.` }
          : choice === 'bigger'
            ? { good: false, text: `A bigger model memorises faster. Validation turns up sooner and climbs to ${last.toFixed(2)}.` }
            : choice === 'train'
              ? { good: false, text: `Training loss says the last epoch is best. On new audio it is the worst: ${last.toFixed(2)}.` }
              : { good: false, text: `Validation loss is lowest at epoch ${c.best + 1}, then climbs while training loss keeps falling.` }

  return (
    <>
      <Figure label="Loss per epoch" caption="Training loss is measured on the clips the model learns from. Validation loss is measured on clips it never sees.">
        <LossChart series={series} xMax={n} xLabel="epoch" yRange={[0, 2]} marker={stopAt !== null ? { x: stopAt, label: choice === 'stop' ? 'keep this one' : 'picked by training loss' } : undefined} height={240} label={`Training and validation loss. ${line.text}`} />
        <Legend items={series.map(s => ({ label: s.label, tone: s.tone ?? 'accent', dashed: s.dashed }))} />
      </Figure>
      <Result good={choice ? line.good : false}>{line.text}</Result>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You train a small model on 100 hours of read English. Training loss falls every epoch. After epoch 12 the error on your held-out validation clips starts to rise, and it keeps rising.</p>
    </>
  ),
  ask: 'What do you do?',
  options: [
    {
      id: 'stop',
      label: 'Keep the checkpoint with the lowest validation loss',
      verdict: 'right',
      why: <p>This is early stopping. After the best epoch the model is learning the training clips by heart, not speech. Check validation regularly and keep the best checkpoint, not the last one.</p>,
      see: [STOP, CURVES],
    },
    {
      id: 'data',
      label: 'Add more training audio, or augment the audio you have',
      verdict: 'right',
      why: <p>The best fix is more varied data, because memorising gets harder. When you cannot get more, change the clips each time the model sees them, or pull the weights toward zero with weight decay. Still keep the best checkpoint.</p>,
      see: [FIXES],
    },
    {
      id: 'longer',
      label: 'Train longer so validation catches up',
      verdict: 'wrong',
      why: <p>Validation does not catch up. Each extra epoch fits the training clips more closely and new audio less well.</p>,
      see: [CURVES],
    },
    {
      id: 'bigger',
      label: 'Use a bigger model',
      verdict: 'wrong',
      why: <p>A bigger model has more room to memorise. On the same 100 hours it overfits sooner, not later.</p>,
      see: [HOLD],
    },
    {
      id: 'train',
      label: 'Ship the epoch with the lowest training loss',
      verdict: 'wrong',
      why: <p>Training loss only tells you how well the model knows clips it has already seen. Users never send those clips. Judge every checkpoint on held-out data.</p>,
      see: [HOLD],
    },
  ],
  Figure: Fig,
  takeaway: <p>Training loss tells you the model is learning. Validation loss tells you whether it learned anything useful. When they part ways, keep the best validation checkpoint and get more varied data.</p>,
  see: [HOLD, CURVES, STOP, FIXES],
}

export default exercise
