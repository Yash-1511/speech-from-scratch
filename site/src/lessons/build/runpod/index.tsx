import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { RunpodStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 9.2.
const lesson: Lesson = {
  id: 'm09-l02',
  title: 'Train on a rented GPU',
  summary: 'Rent a GPU on RunPod, keep your work on a network volume, train sfs-tiny, copy the weights home and stop paying.',
  mystery: 'Your laptop is too slow, so you rent a GPU by the hour. When you stop it, what survives?',
  cliffhanger: 'sfs-tiny writes English. Say your hello in Hindi and it cannot. Can you teach a strong model a new script?',
  minutes: 20,
  level: 'beginner',
  notebook: 'notebooks/m09-l02-runpod.ipynb',
  youWillLearn: [
    'What a pod, a container disk and a network volume are',
    'How to pick a GPU and estimate what a run costs',
    'How to read a pod request before you pay for it',
    'How to train, resume and copy the weights off',
    'How to stop every charge when you are done',
  ],
  readouts: [
    { id: 'gpu', label: 'GPU', value: '—', tone: 'green' },
    { id: 'rate', label: 'Per hour', value: '—', tone: 'orange' },
    { id: 'cloud', label: 'Cloud', value: '—', tone: 'blue' },
  ],
  legend: [
    { label: 'blue · commands, volume', tone: 'blue' },
    { label: 'green · GPU, weights', tone: 'green' },
    { label: 'amber · container disk', tone: 'amber', shape: 'square' },
    { label: 'red · wiped', tone: 'red', shape: 'square' },
  ],
  Stage: RunpodStage,
  steps: [
    {
      title: 'Your laptop is too slow',
      short: 'Too slow',
      kind: 'problem',
      body: (
        <>
          <p>How long would your laptop take for the full sfs-tiny run? The sand block is the Apple M4: about 116 hours of audio per hour. The full run pushes 8 889 hours, so about 77 hours.</p>
          <p>The tall blue block is one rented RTX 4090 at its assumed fast end. The estimate is 4 to 18 hours, for a few dollars.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Speed blocks · M4, RTX 4090 slow and fast end' }],
    },
    {
      title: 'Stop it like a laptop lid, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>
            A <b>pod</b> is a rented computer with a GPU, billed per second while it runs. The figure shows its three parts: the GPU, a container disk, and the blue network volume.
          </p>
          <p>A common belief: Stop is like closing a laptop lid. Everything on the pod waits for you until tomorrow. The next two steps test it.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Speed blocks' },
        { op: '+', text: 'Pod · GPU, container disk, network volume' },
      ],
    },
    {
      title: 'Guess what survives a stop',
      short: 'Predict',
      kind: 'predict',
      body: <p>You press Stop. Which of the three parts still hold your files?</p>,
      choices: ['All three', 'Only the network volume', 'Nothing'],
    },
    {
      title: 'Only the volume survives a stop',
      short: 'Volume',
      kind: 'try',
      body: (
        <>
          <p>Toggle the switch. The GPU is released and the container disk is wiped. Only the blue <b>network volume</b> keeps its files, and it outlives every pod.</p>
          <p>
            It appears at <code>/workspace</code>. Keep the repo, the data and the checkpoints there.
          </p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Anything saved outside /workspace is gone the moment the pod stops.' },
      changed: [
        { op: '+', text: 'Stop switch' },
        { op: '+', text: 'Verdicts · GPU, container disk, volume' },
      ],
    },
    {
      title: 'Pick a GPU',
      short: 'Pick GPU',
      kind: 'idea',
      body: (
        <>
          <p>
            Each GPU comes in two clouds. Secure Cloud runs in RunPod's own data centres. <b>Community Cloud</b> runs on machines other people supply, and costs less. Click a card and switch the cloud to see its price. Taller cards hold more memory.
          </p>
          <p>An RTX 4090 with 24 GB is enough for sfs-tiny. The 0.6 billion parameter models later in this module use an A100 with 80 GB.</p>
        </>
      ),
      aside: { label: 'Good to know', body: <>Prices are from <Cite bare to={['compute:R1']} />, read on 10 December 2026.</> },
      changed: [
        { op: '-', text: 'Pod' },
        { op: '+', text: 'GPU shelf · cloud switch' },
        { op: '~', text: 'GPU — → 1 × RTX 4090 · Per hour — → $0.34' },
      ],
    },
    {
      title: 'What will it cost?',
      short: 'Cost',
      kind: 'try',
      body: (
        <>
          <p>A run's cost is GPUs × price per hour × hours, plus the volume's storage. Choose a GPU, a cloud and a number of hours.</p>
          <p>The verdict compares your choice with the estimate for sfs-tiny. Plan on two or three times that for a first attempt.</p>
        </>
      ),
      aside: { label: 'So', body: 'Storage is small next to GPU time, but it bills every month until you delete the volume.' },
      changed: [{ op: '+', text: 'GPUs, hours and volume sliders' }],
      code: {
        language: 'python',
        source: `price = 0.34          # RTX 4090, Community, $/h (compute.md, 2026-12-10)
gpu_hours = 17.8      # sfs-tiny, slow end (estimate)
print(f"\${price * gpu_hours:.2f}")   # $6.05`,
      },
    },
    {
      title: 'Check: what a stop keeps',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'what-survives-a-stop',
        question: 'You saved checkpoints in /root on a RunPod pod, then pressed Stop. Where are they now?',
        choices: ['Still in /root, waiting for you', 'Gone: only the network volume at /workspace survives', 'Moved to the network volume'],
        answer: 1,
        explain: 'Stop releases the GPU and wipes the container disk. Only the network volume, mounted at /workspace, keeps its files.',
      },
    },
    {
      title: 'One script sets up the pod',
      short: 'Setup',
      kind: 'idea',
      body: (
        <>
          <p>Create the volume first, in a data centre that has your GPU: it attaches only to pods there. 30 GB holds sfs-tiny's data and environments for $2.10 a month.</p>
          <p>
            Start a pod with it attached and run <code>setup.sh</code>. The blue drum, the volume, gets the repo and its <b>venv</b>, the Python environment, so the next pod starts in seconds.
          </p>
        </>
      ),
      aside: { label: 'Good to know', body: 'The script ends by printing the GPU name, which proves CUDA works.' },
      changed: [
        { op: '-', text: 'Cost calculator' },
        { op: '+', text: 'setup.sh · 5 stations' },
      ],
      code: {
        language: 'text',
        source: `bash /workspace/speech-to-text/runpod/setup.sh           # sfs-tiny
bash /workspace/speech-to-text/runpod/setup.sh --nemo    # also NeMo, for sfs-indic`,
      },
    },
    {
      title: 'Read the request first',
      short: 'Dry run',
      kind: 'try',
      body: (
        <>
          <p>
            <code>launch.py</code> creates pods through RunPod's API. With <code>--dry-run</code> it prints the request and the estimated cost, and sends nothing.
          </p>
          <p>
            Change the settings and read the request. <code>--max-hours</code> sets a stop time, so RunPod stops a forgotten pod for you. Slide it to off and watch the warning appear.
          </p>
        </>
      ),
      changed: [
        { op: '-', text: 'setup.sh stations' },
        { op: '+', text: 'Dry-run output · cost line, then the requests' },
        { op: '+', text: '--max-hours slider · 12 h' },
      ],
      code: {
        language: 'text',
        source: `python runpod/launch.py create --gpu 4090 --cloud COMMUNITY \\
    --volume-id <volume_id> --data-center <data_centre> \\
    --jupyter --max-hours 12 --dry-run`,
        highlight: [3],
      },
    },
    {
      title: 'Train in tmux, resume after a stop',
      short: 'Train',
      kind: 'idea',
      body: (
        <>
          <p>
            Download the data on a cheap CPU pod, then train on the GPU pod inside <b>tmux</b>, a terminal that keeps running when your connection drops. The GPU meter runs only in the blue segments.
          </p>
          <p>If the pod stops, run the same command again. The loop resumes from <code>last.pt</code> on the volume.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Dry-run output' },
        { op: '+', text: 'One session · CPU pod, GPU pod, stopped' },
      ],
      code: {
        language: 'text',
        source: `bash runpod/sync_data.sh librispeech     # on a CPU pod
tmux new -s train                         # on the GPU pod
uv run sfs-train --config recipes/tiny-ctc/config.yaml
tail -f runs/tiny-ctc/metrics.csv         # from another terminal`,
        highlight: [3],
      },
    },
    {
      title: 'Copy the weights home',
      short: 'Download',
      kind: 'idea',
      body: (
        <>
          <p>
            When training ends, copy <code>best.pt</code> to your computer. The table lists four ways: <code>scp</code>, <code>runpodctl send</code>, the S3 API, or JupyterLab's Download button.
          </p>
          <p>Check that the file opens on your machine before you delete anything on RunPod.</p>
        </>
      ),
      aside: { label: 'So', body: 'The run is not finished until the weights are on your own disk.' },
      changed: [
        { op: '-', text: 'Session strip' },
        { op: '+', text: 'Four ways to copy · best.pt about 56 MB' },
      ],
    },
    {
      title: 'Stop paying',
      short: 'Stop',
      kind: 'try',
      body: (
        <>
          <p>Drag the slider to see what a forgotten pod costs. The orange tower has no <code>--max-hours</code>; the blue tower stops after 12 hours.</p>
          <p>
            <b>Terminate</b> deletes the pod; Stop only releases the GPU. Switch the ending to see what each one dims: the volume survives both and bills until you delete it.
          </p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Add only the credit you plan to spend, with auto-pay off, so a forgotten pod can only spend what you put in.' },
      changed: [
        { op: '+', text: 'Days-forgotten slider · 3 days' },
        { op: '+', text: 'Cost towers · no auto-stop, 12 h auto-stop, volume' },
        { op: '+', text: 'Ending switch · forget, stop, terminate, delete' },
      ],
      code: {
        language: 'text',
        source: `python runpod/launch.py list
python runpod/launch.py stop <pod_id>
python runpod/launch.py terminate <pod_id>`,
      },
    },
    {
      title: 'Check: the last command',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'last-command-of-a-session',
        question: 'You copied best.pt home from a RunPod GPU pod. What must the last command of the session be?',
        choices: ['Stop or terminate the pod', 'Close the terminal', 'Nothing: the pod stops when you log out'],
        answer: 0,
        explain: 'A pod bills every second while it runs, training or not. A forgotten one grew the orange block day after day.',
      },
    },
    {
      title: 'Rent, train, copy, stop',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Speed: about 77 hours on the laptop, 4 to 18 on one RTX 4090.</li>
          <li>The myth broke: only the blue network volume kept its files.</li>
          <li>Cost: the dry run printed it before anything was sent.</li>
          <li>A forgotten pod's bill grew every day. Stop it.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
