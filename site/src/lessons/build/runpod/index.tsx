import type { Lesson } from '../../../engine/types'
import { RunpodStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm09-l02',
  title: 'Train on a rented GPU',
  summary: 'Rent a GPU on RunPod, keep your work on a network volume, train sfs-tiny, copy the weights home and stop paying.',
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
    { id: 'gpu', label: 'GPU', value: '—' },
    { id: 'rate', label: 'Per hour', value: '—' },
    { id: 'cloud', label: 'Cloud', value: '—' },
  ],
  Stage: RunpodStage,
  steps: [
    {
      title: 'Your laptop is too slow',
      kind: 'problem',
      body: (
        <>
          <p>The overfit run pushed about 10 hours of audio through sfs-tiny in 311 seconds on an Apple M4. The full run pushes 8 889 hours.</p>
          <p>At the same speed the laptop would need about 77 hours. One rented RTX 4090 is estimated at 4 to 18 hours, for a few dollars.</p>
        </>
      ),
      keyIdea: 'Prove the code on the laptop. Rent a GPU for the long run.',
    },
    {
      title: 'Pods and volumes',
      kind: 'concept',
      body: (
        <>
          <p>
            A <b>pod</b> is a rented computer with a GPU. You pay per second while it runs. Its <b>container disk</b> is wiped every time it stops.
          </p>
          <p>
            A <b>network volume</b> is a disk that outlives every pod. It appears at <code>/workspace</code>. Keep the repo, the data and the checkpoints there.
          </p>
          <p>Toggle the switch to stop the pod.</p>
        </>
      ),
      keyIdea: 'Anything outside /workspace is gone when the pod stops.',
    },
    {
      title: 'Pick a GPU',
      kind: 'concept',
      body: (
        <>
          <p>
            RunPod rents each GPU in two clouds. <b>Secure Cloud</b> runs in RunPod's own data centres. <b>Community Cloud</b> runs on machines other people supply, and costs less.
          </p>
          <p>
            An RTX 4090 with 24 GB is enough for sfs-tiny. The 0.6 billion parameter models later in this module use an A100 with 80 GB. Prices are from <code>docs/research/compute.md</code>, read on 10 December 2026.
          </p>
        </>
      ),
      keyIdea: 'Pick the cheapest GPU whose memory fits the model and the batch.',
    },
    {
      title: 'What will it cost?',
      kind: 'try',
      body: (
        <>
          <p>A run's cost is GPUs × price per hour × hours, plus the volume's storage. Choose a GPU, a cloud and a number of hours.</p>
          <p>The verdict compares your choice with the estimate for sfs-tiny. Plan on two or three times that for a first attempt.</p>
        </>
      ),
      keyIdea: 'Cost is GPUs × price × hours. Storage is small, but it bills every month.',
      code: {
        language: 'python',
        source: `price = 0.34          # RTX 4090, Community, $/h (compute.md, 2026-12-10)
gpu_hours = 17.8      # sfs-tiny, slow end (estimate)
print(f"\${price * gpu_hours:.2f}")   # $6.05`,
      },
    },
    {
      title: 'Create the volume',
      kind: 'concept',
      body: (
        <>
          <p>
            Create the volume first, in <b>Storage</b>. A volume attaches only to pods in its own <b>data centre</b>, so choose one that has your GPU.
          </p>
          <p>For sfs-tiny, 30 GB holds the LibriSpeech downloads, the extracted audio and both environments. That costs $2.10 a month.</p>
        </>
      ),
      keyIdea: 'The data centre you pick for the volume decides which GPUs you can use.',
    },
    {
      title: 'Set up the pod',
      kind: 'concept',
      body: (
        <>
          <p>
            Start a pod from the <b>RunPod PyTorch</b> template with your volume attached. Open a terminal on it, over SSH or in JupyterLab, and run <code>setup.sh</code>.
          </p>
          <p>It installs uv, clones the repo onto the volume and installs <code>sfs</code>. It ends by printing the GPU's name, which proves CUDA works.</p>
        </>
      ),
      keyIdea: 'setup.sh puts everything slow on the volume, so the next pod starts in seconds.',
      code: {
        language: 'text',
        source: `bash /workspace/speech-to-text/runpod/setup.sh           # sfs-tiny
bash /workspace/speech-to-text/runpod/setup.sh --nemo    # also NeMo, for sfs-indic`,
      },
    },
    {
      title: 'Read the request first',
      kind: 'try',
      body: (
        <>
          <p>
            <code>launch.py</code> creates pods through RunPod's API. With <code>--dry-run</code> it prints the request and the estimated cost, and sends nothing. It needs no key.
          </p>
          <p>
            Change the settings and read the request. <code>--max-hours</code> sets a stop time, so RunPod stops a forgotten pod for you. Always use it.
          </p>
        </>
      ),
      keyIdea: 'Look at exactly what you are about to rent before you rent it.',
      code: {
        language: 'text',
        source: `python runpod/launch.py create --gpu 4090 --cloud COMMUNITY \\
    --volume-id <volume_id> --data-center <data_centre> \\
    --jupyter --max-hours 12 --dry-run`,
        highlight: [3],
      },
    },
    {
      title: 'Train',
      kind: 'concept',
      body: (
        <>
          <p>
            Download the data on a cheap CPU pod attached to the same volume. Then start the GPU pod and train inside <b>tmux</b>, a terminal that keeps running when your connection drops.
          </p>
          <p>
            Watch <code>metrics.csv</code> from a second terminal. If the pod stops, run the same command again. The loop resumes from <code>last.pt</code> on the volume.
          </p>
        </>
      ),
      keyIdea: 'Pay GPU prices only for the steps that need a GPU.',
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
      kind: 'concept',
      body: (
        <>
          <p>
            When training ends, copy <code>best.pt</code> to your computer. Direct SSH works with <code>scp</code>. <code>runpodctl send</code> works through RunPod's proxy. JupyterLab has a Download button.
          </p>
          <p>Check that the file opens on your machine before you delete anything on RunPod.</p>
        </>
      ),
      keyIdea: 'The run is not finished until the weights are on your own disk.',
    },
    {
      title: 'Stop paying',
      kind: 'problem',
      body: (
        <>
          <p>
            <b>Stop</b> releases the GPU and keeps the pod's settings. <b>Terminate</b> deletes the pod. The network volume survives both, and bills until you delete it.
          </p>
          <p>Drag the slider to see what a pod you forget costs, and what <code>--max-hours</code> saves.</p>
          <p>Add only the credit you plan to spend, with auto-pay off, so a forgotten pod can only spend what you put in.</p>
        </>
      ),
      keyIdea: 'Before you walk away, open the Pods page and check that nothing is running.',
      code: {
        language: 'text',
        source: `python runpod/launch.py list
python runpod/launch.py stop <pod_id>
python runpod/launch.py terminate <pod_id>`,
      },
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A pod is a rented GPU computer. Its container disk is wiped on every stop.</li>
            <li>Keep the repo, data and runs on a network volume at /workspace.</li>
            <li>Cost is GPUs × price × hours. Read the dry run before you create a pod.</li>
            <li>Train in tmux. The loop resumes from last.pt.</li>
            <li>Copy the weights home, then stop or terminate the pod and delete the volume.</li>
          </ul>
          <p>The notebook prints a real dry-run request and builds the cost table. It creates nothing and spends nothing.</p>
        </>
      ),
      keyIdea: 'Rent, train, copy, stop. The last step is the one people forget.',
    },
  ],
}

export default lesson
