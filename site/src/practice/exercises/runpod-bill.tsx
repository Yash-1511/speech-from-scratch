import { useState } from 'react'
import { Bars, Cite, Controls, Figure, Slider } from '../../ui'
import { GPUS, PRICES_READ, usd, volumeMonthly } from '../../lessons/build/_shared/prices'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const PODS = see('build/runpod', 4, 'Only the volume survives a stop')
const GPU = see('build/runpod', 5, 'Pick a GPU')
const COST = see('build/runpod', 6, 'What will it cost?')
const REQUEST = see('build/runpod', 9, 'Read the request first')
const COPY = see('build/runpod', 11, 'Copy the weights home')
const STOP = see('build/runpod', 12, 'Stop paying')

const RTX = GPUS.find(g => g.alias === '4090')!
const TRAIN_H = 12
/** --max-hours set with an hour of margin over the planned run. */
const MAX_H = TRAIN_H + 1
const VOLUME_GB = 30

function Fig({ choice }: FigureProps) {
  const [idle, setIdle] = useState(12)
  const rate = choice === 'secure' ? RTX.secure : RTX.community
  const idleHours = choice === 'maxhours' ? Math.min(idle, MAX_H - TRAIN_H) : idle
  const train = rate * TRAIN_H
  const wasted = rate * idleHours
  const volume = choice === 'volume' ? 0 : volumeMonthly(VOLUME_GB) / 30
  const text =
    choice === 'maxhours'
      ? `RunPod stops the pod at ${MAX_H} h, whether you are awake or not. At most ${usd(wasted)} of idle time.`
      : choice === 'terminate'
        ? `That works only if you are awake at 2 a.m. You were not, so the pod still ran ${idle} h: ${usd(wasted)}.`
        : choice === 'volume'
          ? `The volume was ${usd(volumeMonthly(VOLUME_GB) / 30)} a day. The idle pod is still ${usd(wasted)}, and your checkpoints are gone.`
          : choice === 'secure'
            ? `Secure Cloud is ${usd(RTX.secure)} an hour instead of ${usd(RTX.community)}. The forgotten hours now cost ${usd(wasted)}.`
            : `${TRAIN_H} h of training cost ${usd(train)}. The pod then ran ${idle} more hours doing nothing: ${usd(wasted)}.`
  return (
    <>
      <Figure label={`One RTX 4090 pod, ${choice === 'secure' ? 'Secure' : 'Community'} Cloud · ${usd(rate)} an hour`} caption="Training ends at 2 a.m. You look again some hours later.">
        <Bars
          max={Math.max(RTX.secure * 48, 1)}
          labelWidth={150}
          format={usd}
          items={[
            { key: 'train', label: 'Training', note: `${TRAIN_H} h`, value: train, tone: 'ink' },
            { key: 'idle', label: 'Pod left running', note: `${idleHours} h`, value: wasted, tone: wasted > 0 ? 'error' : 'mute' },
            { key: 'vol', label: 'Network volume', note: `${VOLUME_GB} GB, one day`, value: volume, tone: 'mute' },
          ]}
          label={`The bill for one run. ${text}`}
        />
      </Figure>
      <Controls>
        <Slider label="Hours before you look" min={0} max={48} value={idle} onChange={setIdle} unit="h" />
      </Controls>
      <Result good={choice === 'maxhours' ? true : choice === 'terminate' ? undefined : false}>{text}</Result>
      <p className="sx-src">RunPod prices read {PRICES_READ}: <Cite bare to={['compute:R1']} />.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You trained sfs-tiny overnight on one RTX 4090 in RunPod’s Community Cloud. The run was planned at 12 hours.</p>
      <p>Next afternoon the bill is twice what you planned. The weights finished at 2 a.m. and are safe on the network volume.</p>
    </>
  ),
  ask: 'What stops this from happening again?',
  options: [
    {
      id: 'maxhours',
      label: 'Launch every pod with --max-hours',
      verdict: 'right',
      why: (
        <p>
          A pod bills per second until something stops it. <code>launch.py --max-hours</code> sets a stop time, so RunPod stops a forgotten pod for you. Copy the weights home, then stop or terminate the pod and check the Pods page before you walk
          away.
        </p>
      ),
      see: [REQUEST, STOP],
    },
    {
      id: 'terminate',
      label: 'Terminate the pod the moment training ends',
      verdict: 'partly',
      why: <p>Right idea, if you are there. A run that ends at 2 a.m. needs a stop that does not depend on you. And copy the weights home first: terminate deletes the pod.</p>,
      see: [COPY, STOP],
    },
    {
      id: 'volume',
      label: 'Delete the network volume after each run',
      verdict: 'wrong',
      why: <p>30 GB of volume costs $2.10 a month. It holds the repo, the data and the checkpoints, and it is what lets the next pod start in seconds. The idle GPU was the cost.</p>,
      see: [PODS],
    },
    {
      id: 'secure',
      label: 'Move to Secure Cloud',
      verdict: 'wrong',
      why: <p>Secure Cloud runs in RunPod’s own data centres, at $0.89 an hour for an RTX 4090 instead of $0.34. A forgotten pod there costs more, not less.</p>,
      see: [GPU, COST],
    },
  ],
  Figure: Fig,
  takeaway: <p>A rented GPU costs the same whether it trains or waits. Give every pod a stop time before you start it.</p>,
  see: [COST, REQUEST, STOP],
}

export default exercise
