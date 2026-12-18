import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Callout, Cite, Controls, Figure, Segmented, Slider, Toggle, Verdicts, usePlayhead, useReducedMotion } from '../../../ui'
import { BenchMachine, PodMachine, RecapCards, Split } from '../_shared/machines'
import { Bars, Estimate, Mono, Scene, Source, Table } from '../_shared/parts'
import { GPUS, PRICES_READ, num, price, usd, volumeMonthly, type Cloud, type Gpu } from '../_shared/prices'
import './runpod.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'predict', 'words', 'gpu', 'cost', 'check-stop', 'setup', 'dryrun', 'train', 'download', 'stop', 'check-last', 'recap'] as const
type Scene = (typeof SCENES)[number]

const IMAGE = 'runpod/pytorch:1.0.3-cu1281-torch291-ubuntu2404'
const CLOUDS = [
  { value: 'COMMUNITY' as const, label: 'Community' },
  { value: 'SECURE' as const, label: 'Secure' },
]
const GPU_OPTIONS = GPUS.map(g => ({ value: g.alias, label: g.name.replace(' 80GB', '') }))
const HOURS = [1, 2, 4, 6, 8, 12, 18, 24, 36, 48, 72, 100, 150, 200]
const SETUP = [
  { label: 'uv', text: 'onto the container disk' },
  { label: 'Clone', text: 'the repo into /workspace' },
  { label: 'uv sync', text: 'the venv, on the volume' },
  { label: 'NeMo', text: 'only with --nemo' },
  { label: 'Check', text: 'prints the GPU name' },
]

/** The body `launch.py create` sends to POST /v2/pods (create_body in runpod/launch.py). */
function createBody(gpu: Gpu, count: number, cloud: Cloud, jupyter: boolean, volume: boolean) {
  const body: Record<string, unknown> = {
    name: 'sfs-train',
    image: IMAGE,
    cloud,
    gpu: { id: gpu.id, count },
    disk: 50,
    ports: ['8888/http', '22/tcp'],
    startSsh: true,
    startJupyter: jupyter,
  }
  body.mounts = volume ? { network: [{ volumeId: '<volume_id>', path: '/workspace' }] } : { persistent: { size: 50, path: '/workspace' } }
  if (volume) body.dataCenterIds = ['<data_centre>']
  return body
}

/** The same session as launch.py --dry-run prints it: the cost line, then each request. */
function dryRun(gpu: Gpu, count: number, cloud: Cloud, maxHours: number | null, jupyter: boolean, volume: boolean, stopAt: string) {
  const p = price(gpu, cloud)
  const perHour = p * count
  const lines: { text: string; tone?: 'mute' | 'accent' | 'data' }[] = []
  let cost = `Estimated GPU cost: ${count} x $${p.toFixed(2)}/h = $${perHour.toFixed(2)}/h (${cloud}, prices checked ${PRICES_READ})`
  if (maxHours) cost += `; at most $${(perHour * maxHours).toFixed(2)} before the ${maxHours.toFixed(1)} h auto-stop`
  lines.push({ text: cost + '. Storage is billed separately.', tone: 'accent' })
  if (!maxHours) lines.push({ text: 'Warning: no --max-hours, so nothing stops this pod but you.', tone: 'accent' })
  lines.push({ text: 'POST https://api.runpod.io/v2/pods', tone: 'data' })
  // Short neighbours share a line, so the request and its cost line fit the stage at 1280 × 800.
  const entries = Object.entries(createBody(gpu, count, cloud, jupyter, volume))
  const paired = new Set(['gpu', 'ports', 'startJupyter'])
  const rows: string[] = []
  entries.forEach(([k, v], i) => {
    const field = `"${k}": ${JSON.stringify(v)}${i < entries.length - 1 ? ',' : ' }'}`
    if (paired.has(k)) rows[rows.length - 1] += ` ${field}`
    else rows.push(`${i === 0 ? '{ ' : '  '}${field}`)
  })
  rows.forEach(text => lines.push({ text }))
  if (maxHours) {
    lines.push({ text: 'PATCH https://api.runpod.io/v2/pods/<pod_id from the response above>', tone: 'data' })
    lines.push({ text: `{ "stopAt": "${stopAt}" }` })
  }
  return lines
}

/** The pod, its two disks and the network volume, before and after a stop. */
function PodFigure({ stopped, playing, stepKey, spin }: { stopped: boolean; playing: boolean; stepKey: unknown; spin: number }) {
  return (
    <PodMachine
      stopped={stopped}
      values={{ gpu: stopped ? 'GPU released' : 'billed per second', disk: stopped ? 'disk wiped' : 'container disk', volume: 'repo, data, runs' }}
      spin={spin}
      playing={playing}
      stepKey={stepKey}
      height={230}
      unit={19}
      label={stopped ? 'A stopped pod: the GPU is released and the container disk is wiped. The network volume at /workspace keeps everything.' : 'A running pod: a GPU and a container disk on the pod, and a network volume mounted at /workspace beside it.'}
    />
  )
}

export function RunpodStage({ stepIndex, playing }: StageProps) {
  const named: Scene = SCENES[stepIndex] ?? 'problem'
  // The myth sees the running pod, as the predict step does. A check shows the figure it asks about once it is answered.
  const scene = named === 'myth' ? 'predict' : named === 'check-stop' ? 'words' : named === 'check-last' ? 'stop' : named
  const setReadouts = useReadouts()
  const [cloud, setCloud] = useState<Cloud>('COMMUNITY')
  const [alias, setAlias] = useState('4090')
  const [count, setCount] = useState(1)
  const [hoursIx, setHoursIx] = useState(6)
  const [volumeGb, setVolumeGb] = useState(30)
  const [stopped, setStopped] = useState(false)
  const [maxHours, setMaxHours] = useState(12)
  const jupyter = true
  const [netVolume, setNetVolume] = useState(true)
  const [days, setDays] = useState(3)
  const stopAt = useMemo(() => new Date(Date.now() + 12 * 3600e3).toISOString().replace(/\.\d+Z$/, 'Z'), [])
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 5000, loop: true })
  const spin = reduced ? 0 : t * 8
  const pod = { playing, stepKey: stepIndex, spin }
  const setupAt = reduced ? SETUP.length - 1 : Math.floor(t * SETUP.length)

  const gpu = GPUS.find(g => g.alias === alias) ?? GPUS[0]
  const hours = HOURS[hoursIx]
  const perHour = price(gpu, cloud) * count
  const gpuCost = perHour * hours
  const storage = volumeMonthly(volumeGb)

  useEffect(() => {
    if (scene === 'cost' || scene === 'dryrun' || scene === 'stop' || scene === 'gpu') setReadouts({ gpu: `${count} × ${gpu.name}`, rate: `$${perHour.toFixed(2)}`, cloud: cloud === 'COMMUNITY' ? 'Community' : 'Secure' })
    else setReadouts({ gpu: '—', rate: '—', cloud: '—' })
  }, [scene, gpu, count, perHour, cloud, setReadouts])

  const gpuControls = (
    <>
      <Segmented label="GPU" value={alias} onChange={setAlias} options={GPU_OPTIONS} />
      <Segmented label="Cloud" value={cloud} onChange={setCloud} options={CLOUDS} />
    </>
  )

  if (scene === 'problem') {
    return (
      <Scene>
        <Split
          lean="even"
          left={
            <>
              <BenchMachine device="laptop" store="8 889 h of audio" deviceLabel="Apple M4" values={[undefined, '~77 h']} {...pod} width={340} height={124} unit={15} label="The full run on the laptop: 8 889 hours of audio through an Apple M4, about 77 hours." />
              <BenchMachine device="gpu" store="8 889 h of audio" deviceLabel="RTX 4090" values={[undefined, '4 to 18 h']} {...pod} width={340} height={124} unit={15} label="The same run on one rented RTX 4090: an estimated 4 to 18 hours." />
            </>
          }
        >
        <Figure label="Audio a machine trains on per hour of wall time" caption="The laptop figure is measured from the overfit run. The RTX 4090 range is an assumption from compute.md.">
          <Bars
            items={[
              { label: 'Apple M4 (MPS)', note: '10 h of audio in 311 s, measured', value: 116, tone: 'mute' },
              { label: 'RTX 4090, slow end', note: 'assumed', value: 500, tone: 'ink' },
              { label: 'RTX 4090, fast end', note: 'assumed', value: 2000, tone: 'accent' },
            ]}
            format={v => `${num(v)} audio-h / h`}
            labelWidth={130}
            label="Training speed in audio-hours per hour: Apple M4 about 116, RTX 4090 assumed 500 to 2 000."
          />
        </Figure>
        </Split>
        <Source>recipes/tiny-ctc/README.md (overfit run, time and cost) · prices: <Cite bare to={['compute:R1']} /></Source>
      </Scene>
    )
  }

  if (scene === 'predict') {
    return (
      <Scene>
        <Figure label="A running pod" caption="Three parts: the GPU, a container disk, and a network volume mounted at /workspace.">
          <PodFigure stopped={false} {...pod} />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'words') {
    return (
      <Scene>
        <Figure label={stopped ? 'After you stop the pod' : 'A running pod'} caption="Keep everything you care about on the network volume. The container disk is scratch space.">
          <PodFigure stopped={stopped} {...pod} />
        </Figure>
        <Controls>
          <Toggle label="Stop the pod" checked={stopped} onChange={setStopped} />
        </Controls>
        <Verdicts
          items={[
            { label: 'GPU billing', text: stopped ? 'Stopped.' : 'Running, per second.' },
            { label: 'Container disk', text: stopped ? 'Wiped.' : 'Kept until the pod stops.' },
            { label: 'Network volume', text: 'Kept. Billed per GB a month.' },
          ]}
        />
      </Scene>
    )
  }

  if (scene === 'gpu') {
    return (
      <Scene>
        <Table
          label={`RunPod GPU prices per hour, read ${PRICES_READ}`}
          rows={GPUS}
          rowKey={g => g.alias}
          active={GPUS.indexOf(gpu)}
          onSelect={i => setAlias(GPUS[i].alias)}
          columns={[
            { key: 'name', label: 'GPU', cell: g => g.name },
            { key: 'vram', label: 'Memory', align: 'right', cell: g => `${g.vram} GB` },
            { key: 'c', label: 'Community', align: 'right', cell: g => `$${g.community.toFixed(2)}` },
            { key: 's', label: 'Secure', align: 'right', cell: g => `$${g.secure.toFixed(2)}` },
            { key: 'use', label: 'Course run', cell: g => (g.alias === '4090' ? 'sfs-tiny' : g.alias === 'a100-sxm' ? 'sfs-indic, sfs-multilingual' : '') },
          ]}
        />
        <Split
          lean="object"
          left={<PodMachine flow="none" gpuLabel={gpu.name.replace(' 80GB', '')} values={{ gpu: `$${price(gpu, cloud).toFixed(2)} an hour · ${gpu.vram} GB` }} {...pod} width={420} height={150} unit={16} label={`The pod with one ${gpu.name} on ${cloud === 'COMMUNITY' ? 'Community' : 'Secure'} Cloud: $${price(gpu, cloud).toFixed(2)} an hour, ${gpu.vram} GB of memory.`} />}
        >
          <Controls>
            <Segmented label="Cloud" value={cloud} onChange={setCloud} options={CLOUDS} />
          </Controls>
        </Split>
      </Scene>
    )
  }

  if (scene === 'cost') {
    const tinyLow = 4.4 * price(gpu, cloud)
    const tinyHigh = 17.8 * price(gpu, cloud)
    return (
      <Scene>
        <Controls>
          {gpuControls}
          <Segmented label="GPUs" value={String(count)} onChange={v => setCount(Number(v))} options={['1', '2', '4', '8'].map(v => ({ value: v, label: v }))} />
          <Slider label="Hours" min={0} max={HOURS.length - 1} value={hoursIx} onChange={setHoursIx} format={i => `${HOURS[i]} h`} />
        </Controls>
        <Split
          lean="object"
          left={
            <Figure label={`${count} × $${price(gpu, cloud).toFixed(2)}/h × ${hours} h · ${volumeGb} GB × $0.07 a month`}>
              <PodMachine
                gpuLabel={`${count} × ${gpu.name.replace(' 80GB', '')}`}
                values={{ you: `total ${usd(gpuCost + storage)}`, gpu: `GPU time ${usd(gpuCost)}`, volume: `${usd(storage)} a month` }}
                volumeLabel={`${volumeGb} GB volume`}
                {...pod}
                width={420}
                height={156}
                unit={15}
                label={`The pod costs ${usd(gpuCost)} of GPU time for ${hours} hours, and the ${volumeGb} GB volume ${usd(storage)} a month: ${usd(gpuCost + storage)} in all if the volume lives one month.`}
              />
            </Figure>
          }
        >
          <Controls>
            <Slider label="Network volume" min={10} max={500} step={10} value={volumeGb} onChange={setVolumeGb} unit="GB" />
          </Controls>
        <Verdicts
          items={[
            {
              label: 'sfs-tiny on 1 × this GPU',
              text: (
                <>
                  4.4 to 17.8 GPU-hours, so {usd(tinyLow)} to {usd(tinyHigh)}
                  <Estimate />
                </>
              ),
            },
          ]}
        />
        </Split>
      </Scene>
    )
  }

  if (scene === 'setup') {
    return (
      <Scene>
        <Figure label="setup.sh · once per pod start" caption="The volume lives in one data centre, so the pod must start there. Everything slow to rebuild lives on the volume, so the second start takes seconds.">
          <PodMachine
            values={{ disk: setupAt >= 0 ? 'uv' : undefined, volume: setupAt >= 2 ? 'repo + venv' : setupAt >= 1 ? 'repo' : undefined, gpu: setupAt >= 4 ? 'cuda True' : undefined }}
            {...pod}
            height={180}
            unit={20}
            label="setup.sh: install uv on the container disk, clone the repo and build the venv on the volume, optionally the NeMo environment, then print the GPU name."
          />
        </Figure>
        <RecapCards items={SETUP} active={setupAt} />
        <Mono
          title="last lines on a working pod · cuda False means stop it now"
          label="setup.sh ends by printing the GPU name, which shows that CUDA works. If it prints cuda False, the pod has no working GPU: stop it before you pay for more."
          lines={[{ text: "sfs ok; torch <version> | cuda True | <the GPU you rented>", tone: 'data' }, { text: 'Ready. cd /workspace/speech-to-text' }]}
        />
      </Scene>
    )
  }

  if (scene === 'dryrun') {
    return (
      <Scene>
        <Controls>
          <Slider label="--max-hours" min={0} max={48} value={maxHours} onChange={setMaxHours} format={v => (v === 0 ? 'off' : `${v} h`)} />
          <Toggle label="Network volume" checked={netVolume} onChange={setNetVolume} />
        </Controls>
        <Mono
          title="python runpod/launch.py create ... --dry-run"
          label="The dry-run output of launch.py: an estimated cost line, then the exact API requests, which are printed and never sent."
          lines={dryRun(gpu, 1, cloud, maxHours || null, jupyter, netVolume, stopAt)}
        />
        {!netVolume && <Callout tone="warn">Without a network volume the pod gets its own 50 GB disk. Terminate the pod and that disk is gone.</Callout>}
      </Scene>
    )
  }

  if (scene === 'train') {
    const segments = [
      { label: 'CPU pod', text: 'download data', gpu: false, w: 2 },
      { label: 'GPU pod', text: 'setup.sh', gpu: true, w: 1 },
      { label: 'GPU pod', text: 'sfs-train in tmux', gpu: true, w: 8 },
      { label: 'GPU pod', text: 'copy best.pt', gpu: true, w: 1 },
      { label: 'stopped', text: 'volume only', gpu: false, w: 3 },
    ]
    const total = segments.reduce((s, x) => s + x.w, 0)
    let at = reduced ? 2 : 0
    for (let i = 0, acc = 0; !reduced && i < segments.length; i++) {
      acc += segments[i].w / total
      if (t < acc) {
        at = i
        break
      }
    }
    const now = segments[at]
    return (
      <Scene>
        <PodMachine
          stopped={!now.gpu && at > 0}
          flow={at === 3 ? 'home' : 'train'}
          values={{ gpu: now.gpu ? now.text : undefined, volume: at >= 2 ? 'last.pt · metrics.csv' : 'LibriSpeech' }}
          {...pod}
          height={190}
          unit={18}
          label={`One session, now at: ${now.label}, ${now.text}.`}
        />
        <Figure label="One session, left to right" caption="The GPU meter runs only in the blue segments. Download data on a cheap CPU pod first.">
          <ol className="rp-session" aria-label="A session: download data on a CPU pod, set up and train on a GPU pod, copy the weights off, stop.">
            {segments.map((s, i) => (
              <li key={i} className={[s.gpu && 'is-gpu', i === at && 'is-now'].filter(Boolean).join(' ') || undefined} style={{ flexGrow: s.w }}>
                <span className="label">{s.label}</span>
                <b>{s.text}</b>
              </li>
            ))}
          </ol>
        </Figure>
        <Mono
          title="runs/tiny-ctc/metrics.csv · the columns"
          label="The columns of metrics.csv."
          lines={[{ text: 'step,epoch,split,loss,lr,grad_norm,val_loss,wer,cer,seconds', tone: 'data' }]}
        />
      </Scene>
    )
  }

  if (scene === 'download') {
    const ways = [
      { how: 'scp', cmd: 'scp -P <port> root@<ip>:/workspace/.../best.pt .', needs: 'direct SSH, public IP' },
      { how: 'runpodctl', cmd: 'runpodctl send runs/tiny-ctc/checkpoints/best.pt', needs: 'runpodctl both sides' },
      { how: 'S3 API', cmd: 'bash runpod/sync_data.sh download <volume_id> <dc> ...', needs: 'a data centre with S3' },
      { how: 'Jupyter', cmd: 'right-click the file, then Download', needs: 'a pod with Jupyter' },
    ]
    return (
      <Scene>
        <PodMachine flow="home" values={{ you: 'best.pt · ~56 MB', volume: 'sfs-indic .nemo · 2.5 GB' }} {...pod} height={190} unit={20} label="The weights travel home: from the volume, through the pod, to your laptop. best.pt for sfs-tiny is about 56 MB; a .nemo file for sfs-indic is 2.5 GB." />
        <Table
          label="Four ways to copy the weights off the pod · runpod/README.md, section 8 · recipes/parakeet-indic/README.md, section 6"
          rows={ways}
          rowKey={w => w.how}
          columns={[
            { key: 'how', label: 'Way', cell: w => <b>{w.how}</b> },
            { key: 'cmd', label: 'Command', cell: w => <code className="rp-cmd">{w.cmd}</code> },
            { key: 'needs', label: 'Needs', cell: w => w.needs },
          ]}
        />
      </Scene>
    )
  }

  if (scene === 'stop') {
    const forgotten = perHour * 24 * days
    const capped = perHour * Math.min(24 * days, 12)
    return (
      <Scene>
        <Split
          lean="object"
          left={<PodMachine flow="none" gpuLabel={gpu.name.replace(' 80GB', '')} values={{ gpu: `idle ${days} days · ${usd(forgotten)}` }} {...pod} width={420} height={230} unit={16} label={`A forgotten ${gpu.name} pod, idle for ${days} days, still bills ${usd(forgotten)}.`} />}
        >
          <Controls>
            <Slider label="Days you forget the pod" min={1} max={30} value={days} onChange={setDays} unit="days" />
          </Controls>
          <dl className="rp-keep" aria-label="What each way of ending keeps">
            <dt>Stop</dt>
            <dd>keeps the volume and the pod settings</dd>
            <dt>Terminate</dt>
            <dd>keeps the volume only</dd>
            <dt>Delete volume</dt>
            <dd>after copying the weights off: nothing left</dd>
          </dl>
        </Split>
        <Figure label={`What a forgotten ${gpu.name} pod costs · it bills every second`}>
          <Bars
            items={[
              { label: 'No --max-hours', note: `${24 * days} h of GPU`, value: forgotten, tone: 'error' },
              { label: '--max-hours 12', note: 'RunPod stops it', value: capped, tone: 'accent' },
              { label: 'Network volume', note: '30 GB for those days', value: (volumeMonthly(30) * days) / 30, tone: 'mute' },
            ]}
            format={usd}
            labelWidth={150}
            max={Math.max(forgotten, 1)}
            label="Cost of a forgotten pod without an auto-stop, with a 12 hour auto-stop, and the network volume for the same days."
          />
        </Figure>
      </Scene>
    )
  }

  const recapAt = reduced ? 4 : Math.floor(t * RECAP.length)
  return (
    <Scene>
      <Figure label="A rented GPU, start to finish" caption="The last station matters most: a pod you forget keeps billing.">
        <PodMachine
          stopped={recapAt === 4}
          flow={recapAt === 3 ? 'train' : 'none'}
          values={{ gpu: recapAt === 0 ? 'RTX 4090 · $0.34/h' : recapAt === 3 ? 'sfs-train in tmux' : undefined, volume: recapAt >= 1 ? 'keep everything here' : undefined, you: recapAt === 2 ? '--dry-run' : recapAt === 4 ? 'pay $0' : undefined }}
          {...pod}
          height={190}
          unit={20}
          label="A rented GPU: pick the GPU, put the volume in its data centre, dry-run the pod, train in tmux, then copy the weights off and stop."
        />
      </Figure>
      <RecapCards items={RECAP} active={recapAt} />
    </Scene>
  )
}

const RECAP = [
  { label: 'GPU', text: 'RTX 4090 for sfs-tiny, A100 for the 0.6B models.' },
  { label: 'Volume', text: 'In the GPU’s data centre. Keep everything here.' },
  { label: 'Pod', text: 'Read the request and the cost, then create it.' },
  { label: 'Train', text: 'setup.sh, then sfs-train. Resume after a stop.' },
  { label: 'Stop', text: 'Copy weights off. Stop or terminate. Delete the volume.' },
]
