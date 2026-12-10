import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Callout, Controls, Figure, IsoArrow, IsoBlock, IsoPipeline, IsoStage, PipelineRecap, Segmented, Slider, Toggle, Verdicts } from '../../../ui'
import { Bars, Estimate, Mono, Scene, Source, Stat, StatRow, Table } from '../_shared/parts'
import { GPUS, PRICES_READ, num, price, usd, volumeMonthly, type Cloud, type Gpu } from '../_shared/prices'
import './runpod.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'words', 'gpu', 'cost', 'volume', 'setup', 'dryrun', 'train', 'download', 'stop', 'recap'] as const
type Scene = (typeof SCENES)[number]

const IMAGE = 'runpod/pytorch:1.0.3-cu1281-torch291-ubuntu2404'
const CLOUDS = [
  { value: 'COMMUNITY' as const, label: 'Community' },
  { value: 'SECURE' as const, label: 'Secure' },
]
const GPU_OPTIONS = GPUS.map(g => ({ value: g.alias, label: g.name.replace(' 80GB', '') }))
const HOURS = [1, 2, 4, 6, 8, 12, 18, 24, 36, 48, 72, 100, 150, 200]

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
  lines.push({ text: '' })
  lines.push({ text: 'POST https://api.runpod.io/v2/pods', tone: 'data' })
  lines.push({ text: 'Authorization: Bearer $RUNPOD_API_KEY', tone: 'mute' })
  lines.push({ text: 'Content-Type: application/json', tone: 'mute' })
  lines.push({ text: '' })
  for (const l of JSON.stringify(createBody(gpu, count, cloud, jupyter, volume), null, 2).split('\n')) lines.push({ text: l })
  if (maxHours) {
    lines.push({ text: '' })
    lines.push({ text: 'PATCH https://api.runpod.io/v2/pods/<pod_id from the response above>', tone: 'data' })
    lines.push({ text: `{ "stopAt": "${stopAt}" }` })
  }
  return lines
}

/** The pod, its two disks and the network volume, before and after a stop. */
function PodFigure({ stopped }: { stopped: boolean }) {
  return (
    <IsoStage width={680} height={200} unit={22} origin={[62, 70]} label={stopped ? 'A stopped pod: the GPU is released and the container disk is wiped. The network volume at /workspace keeps everything.' : 'A running pod: a GPU, a container disk, and a network volume mounted at /workspace.'}>
      <IsoArrow from={[2.6, 0.3, 0.5]} to={[3.7, -0.8, 0.5]} active={!stopped} dashed={stopped} />
      <IsoArrow from={[6.4, -3.4, 0.5]} to={[7.5, -4.5, 0.5]} active={!stopped} dashed={stopped} />
      <IsoBlock x={0} y={0} w={2.6} d={2.6} h={1.2} label="GPU" sublabel={stopped ? 'released' : 'billed per second'} active={!stopped} dim={stopped} />
      <IsoBlock x={3.8} y={-3.8} w={2.6} d={2.6} h={0.8} label="Container disk" sublabel={stopped ? 'wiped' : 'scratch'} dim={stopped} />
      <IsoBlock x={7.6} y={-7.6} w={3.2} d={3.2} h={1.2} label="Network volume" sublabel="/workspace: repo, data, runs" tone="accent" />
    </IsoStage>
  )
}

export function RunpodStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [cloud, setCloud] = useState<Cloud>('COMMUNITY')
  const [alias, setAlias] = useState('4090')
  const [count, setCount] = useState(1)
  const [hoursIx, setHoursIx] = useState(6)
  const [volumeGb, setVolumeGb] = useState(30)
  const [stopped, setStopped] = useState(false)
  const [maxHours, setMaxHours] = useState(12)
  const [jupyter, setJupyter] = useState(true)
  const [netVolume, setNetVolume] = useState(true)
  const [days, setDays] = useState(3)
  const stopAt = useMemo(() => new Date(Date.now() + 12 * 3600e3).toISOString().replace(/\.\d+Z$/, 'Z'), [])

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
        <Figure label="Audio a machine trains on per hour of wall time" caption="The laptop figure is measured from the overfit run. The RTX 4090 range is an assumption from compute.md.">
          <Bars
            items={[
              { label: 'Apple M4 (MPS)', note: '10 h of audio in 311 s, measured', value: 116, tone: 'mute' },
              { label: 'RTX 4090, slow end', note: 'assumed', value: 500, tone: 'ink' },
              { label: 'RTX 4090, fast end', note: 'assumed', value: 2000, tone: 'accent' },
            ]}
            format={v => `${num(v)} audio-h / h`}
            labelWidth={170}
            label="Training speed in audio-hours per hour: Apple M4 about 116, RTX 4090 assumed 500 to 2 000."
          />
        </Figure>
        <StatRow>
          <Stat value="8 889 h" label="audio in the full sfs-tiny run" />
          <Stat value="~77 h" label="on the laptop, at the overfit speed" tone="accent" />
          <Stat value="4 to 18 h" label="on one RTX 4090 (estimate)" />
        </StatRow>
        <Source>recipes/tiny-ctc/README.md (overfit run, time and cost) · docs/research/compute.md</Source>
      </Scene>
    )
  }

  if (scene === 'words') {
    return (
      <Scene>
        <Figure label={stopped ? 'After you stop the pod' : 'A running pod'} caption="Keep everything you care about on the network volume. The container disk is scratch space.">
          <PodFigure stopped={stopped} />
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
        <Controls>{gpuControls}</Controls>
        <Figure label={`${gpu.name} · ${cloud === 'COMMUNITY' ? 'Community' : 'Secure'} Cloud`}>
          <Bars
            items={GPUS.map(g => ({ key: g.alias, label: g.name, value: price(g, cloud), tone: g.alias === alias ? 'accent' : 'mute' }))}
            format={v => `$${v.toFixed(2)}/h`}
            labelWidth={130}
            selected={alias}
            onSelect={setAlias}
            label="Price per hour of each GPU in the chosen cloud."
          />
        </Figure>
        <Source>docs/research/compute.md: runpod.io/pricing, “Updated December 3, 2026”, read {PRICES_READ}</Source>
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
          <Slider label="Network volume" min={10} max={500} step={10} value={volumeGb} onChange={setVolumeGb} unit="GB" />
        </Controls>
        <div className="bd-two">
          <Figure label="GPU time">
            <p className="bd-big">{usd(gpuCost)}</p>
            <p className="kit-hint">
              {count} × ${price(gpu, cloud).toFixed(2)}/h × {hours} h
            </p>
          </Figure>
          <Figure label="Network volume, per month">
            <p className="bd-big">{usd(storage)}</p>
            <p className="kit-hint">
              {volumeGb} GB × $0.07 per GB a month
            </p>
          </Figure>
        </div>
        <Verdicts
          items={[
            { label: 'Total for this run', text: `${usd(gpuCost + storage)} if the volume lives one month` },
            {
              label: 'sfs-tiny on 1 × this GPU',
              text: (
                <>
                  4.4 to 17.8 GPU-hours, so {usd(tinyLow)} to {usd(tinyHigh)}
                  <Estimate />
                </>
              ),
            },
            { label: 'Plan for', text: 'two or three times that, because first runs get restarted' },
          ]}
        />
        <Source>Prices: docs/research/compute.md, read {PRICES_READ}. GPU-hours: recipes/tiny-ctc/README.md</Source>
      </Scene>
    )
  }

  if (scene === 'volume') {
    return (
      <Scene>
        <Figure label="Network volumes the course's runs need, per month" caption="Standard network storage: $0.07 per GB a month under 1 TB, $0.05 over 1 TB.">
          <Bars
            items={[
              { label: 'sfs-tiny', note: '30 GB: LibriSpeech, caches, both venvs', value: volumeMonthly(30), tone: 'accent' },
              { label: 'sfs-indic, Hindi pilot', note: '250 GB, upper bound', value: volumeMonthly(250), tone: 'ink' },
              { label: 'sfs-indic, all 19 300 h', note: '2 200 GB, upper bound', value: volumeMonthly(2200), tone: 'ink' },
            ]}
            format={v => `${usd(v)} / month`}
            labelWidth={190}
            label="Monthly volume cost: sfs-tiny $2.10, Hindi pilot $17.50, all Indian-language data $110."
          />
        </Figure>
        <Callout tone="note">A volume attaches only to pods in its own data centre. Pick a data centre that has the GPU you want, then create the volume there.</Callout>
        <Source>runpod/README.md · recipes/parakeet-indic/README.md, section 5 · docs/research/compute.md</Source>
      </Scene>
    )
  }

  if (scene === 'setup') {
    return (
      <Scene>
        <Figure label="setup.sh · once per pod start" caption="Everything slow to rebuild lives on the volume, so the second start takes seconds.">
          <IsoPipeline
            stations={[
              { label: 'uv', sub: 'container disk' },
              { label: 'Clone', sub: '/workspace', tone: 'accent' },
              { label: 'uv sync', sub: 'venv on volume', tone: 'accent' },
              { label: 'NeMo', sub: 'only with --nemo' },
              { label: 'Check', sub: 'GPU name' },
            ]}
            sublabels
            active={-1}
            label="setup.sh: install uv, clone the repo onto the volume, uv sync, optionally the NeMo environment, then print the GPU name."
          />
        </Figure>
        <Mono
          title="last lines on a working pod"
          label="setup.sh ends by printing the GPU name, which shows that CUDA works."
          lines={[{ text: "sfs ok; torch <version> | cuda True | <the GPU you rented>", tone: 'data' }, { text: 'Ready. cd /workspace/speech-to-text' }]}
        />
        <p className="kit-hint">If it prints cuda False, the pod has no working GPU. Stop it before you pay for more.</p>
      </Scene>
    )
  }

  if (scene === 'dryrun') {
    return (
      <Scene>
        <Controls>
          {gpuControls}
          <Slider label="--max-hours" min={0} max={48} value={maxHours} onChange={setMaxHours} format={v => (v === 0 ? 'off' : `${v} h`)} />
          <Toggle label="Network volume" checked={netVolume} onChange={setNetVolume} />
          <Toggle label="--jupyter" checked={jupyter} onChange={setJupyter} />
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
    return (
      <Scene>
        <Figure label="One session, left to right" caption="The GPU meter runs only in the accent segments. Download data on a cheap CPU pod first.">
          <ol className="rp-session" aria-label="A session: download data on a CPU pod, set up and train on a GPU pod, copy the weights off, stop.">
            {segments.map((s, i) => (
              <li key={i} className={s.gpu ? 'is-gpu' : undefined} style={{ flexGrow: s.w }}>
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
        <p className="kit-hint">If the pod stops, run the same command again. resume: auto picks up last.pt from the volume.</p>
      </Scene>
    )
  }

  if (scene === 'download') {
    const ways = [
      { how: 'scp', cmd: 'scp -P <port> root@<ip>:/workspace/.../best.pt .', needs: 'direct SSH and a public IP' },
      { how: 'runpodctl', cmd: 'runpodctl send runs/tiny-ctc/checkpoints/best.pt', needs: 'runpodctl on both sides' },
      { how: 'S3 API', cmd: 'bash runpod/sync_data.sh download <volume_id> <dc> ...', needs: 'a data centre with the S3 API' },
      { how: 'Jupyter', cmd: 'right-click the file, then Download', needs: 'a pod started with Jupyter' },
    ]
    return (
      <Scene>
        <Table
          label="Four ways to copy the weights off the pod"
          rows={ways}
          rowKey={w => w.how}
          columns={[
            { key: 'how', label: 'Way', cell: w => <b>{w.how}</b> },
            { key: 'cmd', label: 'Command', cell: w => <code>{w.cmd}</code> },
            { key: 'needs', label: 'Needs', cell: w => w.needs },
          ]}
        />
        <StatRow>
          <Stat value="~56 MB" label="best.pt for sfs-tiny" />
          <Stat value="2.5 GB" label="a .nemo file for sfs-indic" />
        </StatRow>
        <Source>runpod/README.md, section 8 · recipes/parakeet-indic/README.md, section 6</Source>
      </Scene>
    )
  }

  if (scene === 'stop') {
    const forgotten = perHour * 24 * days
    const capped = perHour * Math.min(24 * days, 12)
    return (
      <Scene>
        <Callout tone="warn">A running pod bills every second, whether it trains or not. Stop it when you are done.</Callout>
        <Controls>
          {gpuControls}
          <Slider label="Days you forget the pod" min={1} max={30} value={days} onChange={setDays} unit="days" />
        </Controls>
        <Figure label="What a forgotten pod costs">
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
        <Table
          label="Stop, terminate or delete"
          rows={[
            { want: 'Pause until tomorrow', act: 'Stop the pod', keep: 'Volume and pod settings' },
            { want: 'Finish with the pod', act: 'Terminate it', keep: 'Volume only' },
            { want: 'Finish the course run', act: 'Copy weights off, delete the volume', keep: 'Nothing on RunPod' },
          ]}
          rowKey={r => r.want}
          columns={[
            { key: 'want', label: 'You want to', cell: r => r.want },
            { key: 'act', label: 'Do this', cell: r => <b>{r.act}</b> },
            { key: 'keep', label: 'What you keep', cell: r => r.keep },
          ]}
        />
      </Scene>
    )
  }

  return (
    <PipelineRecap
      stations={[
        { label: 'GPU', sub: 'pick', text: 'RTX 4090 for sfs-tiny, A100 for the 0.6B models.' },
        { label: 'Volume', sub: '/workspace', text: 'In the GPU’s data centre. Keep everything here.' },
        { label: 'Pod', sub: 'dry run', text: 'Read the request and the cost, then create it.' },
        { label: 'Train', sub: 'tmux', text: 'setup.sh, then sfs-train. Resume after a stop.' },
        { label: 'Stop', sub: 'pay $0', text: 'Copy weights off. Stop or terminate. Delete the volume.' },
      ]}
      here={4}
      stepIndex={stepIndex}
      playing={playing}
      label="A rented GPU, start to finish"
      caption="The last station matters most: a pod you forget keeps billing."
    />
  )
}
