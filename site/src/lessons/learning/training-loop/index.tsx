import type { Lesson } from '../../../engine/types'
import { TrainingLoopStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm03-l02',
  title: 'The training loop',
  summary: 'Guess, measure how wrong the guess was, nudge every weight downhill, and repeat. The learning rate decides whether that works.',
  minutes: 18,
  level: 'beginner',
  notebook: 'notebooks/m03-l02-training-loop.ipynb',
  youWillLearn: [
    'What a loss is and why it is one number',
    'How the slope says which way is downhill',
    'Why the learning rate can make training crawl, work or blow up',
    'What backpropagation gives you',
    'Why real runs warm up and then slow down',
  ],
  readouts: [
    { id: 'w', label: 'Weight w', value: '—' },
    { id: 'loss', label: 'Loss', value: '—' },
    { id: 'slope', label: 'Slope', value: '—' },
    { id: 'lr', label: 'Learning rate', value: '—' },
  ],
  Stage: TrainingLoopStage,
  steps: [
    {
      title: 'A random first guess',
      kind: 'problem',
      body: (
        <>
          <p>This is the network from the last lesson, with random weights. Its answer has nothing to do with the points.</p>
          <p>
            <b>Training</b> fixes that with a loop of four moves: guess, measure, nudge, repeat. This lesson walks through each one.
          </p>
        </>
      ),
      keyIdea: 'A network starts as random numbers. Training turns them into useful ones.',
    },
    {
      title: 'Measure: the loss',
      kind: 'concept',
      body: (
        <>
          <p>
            The <b>loss</b> is one number for how wrong the network is. Lower is better.
          </p>
          <p>
            For each point, look at the chance the network gave the right colour. Take minus its logarithm. A confident right answer costs almost nothing. A confident wrong answer costs a lot. This is <b>cross-entropy</b>.
          </p>
          <p>Average over all points and you have the loss.</p>
        </>
      ),
      keyIdea: 'The loss turns "how wrong" into one number the computer can push down.',
      code: {
        language: 'python',
        source: `import torch.nn.functional as F

p = net(points).squeeze(1)            # chance of orange, per point
loss = F.binary_cross_entropy(p, labels)
print(loss.item())                    # about 0.71 for random weights`,
        highlight: [4],
      },
    },
    {
      title: 'Which way is downhill',
      kind: 'concept',
      body: (
        <>
          <p>Shrink the problem to one weight. The left picture draws a line through some points. The weight w sets how steep it is.</p>
          <p>
            The right picture shows the loss for every possible w. It is a valley. The <b>slope</b> at your spot says which way is uphill. Drag w and watch the slope line.
          </p>
        </>
      ),
      keyIdea: 'The slope of the loss tells you which way to move a weight to make the loss smaller.',
    },
    {
      title: 'Nudge: one step downhill',
      kind: 'concept',
      body: (
        <>
          <p>Move the weight against the slope, by a small amount. Then measure again and repeat.</p>
          <p>
            How far you move is the <b>learning rate</b> times the slope. Steep ground gives big steps. Near the bottom the slope is small, so the steps shrink by themselves. This is <b>gradient descent</b>.
          </p>
        </>
      ),
      keyIdea: 'New weight = old weight minus learning rate times slope.',
      code: {
        language: 'python',
        source: `lr = 0.2
for step in range(10):
    loss = ((w * x - y) ** 2).mean()
    loss.backward()                 # fills w.grad with the slope
    with torch.no_grad():
        w -= lr * w.grad            # one step downhill
        w.grad.zero_()`,
        highlight: [6],
      },
    },
    {
      title: 'Pick the learning rate',
      kind: 'try',
      body: (
        <>
          <p>Drag the learning rate. Every run starts at the same spot and takes 12 steps.</p>
          <p>A tiny rate crawls. A good rate reaches the bottom fast. Too big a rate jumps across the valley, ends up higher each time, and climbs out.</p>
        </>
      ),
      keyIdea: 'Too small wastes time. Too big makes the loss grow. Good rates sit in between.',
    },
    {
      title: 'Every weight at once',
      kind: 'concept',
      body: (
        <>
          <p>A real network has many weights, not one. You need a slope for each of them.</p>
          <p>
            <b>Backpropagation</b> computes all of them in one pass, from the output back to the input. In PyTorch it is one call: <code>loss.backward()</code>. The slopes together are the <b>gradient</b>.
          </p>
          <p>Switch between the weights and their slopes.</p>
        </>
      ),
      keyIdea: 'Backpropagation gives one slope per weight, so every weight can step downhill together.',
    },
    {
      title: 'Train with your rate',
      kind: 'try',
      body: (
        <>
          <p>Now the full network trains in your browser. Pick a learning rate and press Train. Earlier runs stay as dashed lines.</p>
          <p>Find a rate that stalls, one that learns, and one that blows up. The loss axis is logarithmic, so each line is ten times the one below.</p>
        </>
      ),
      keyIdea: 'Same network, same data, same start. Only the learning rate changed.',
      code: {
        language: 'python',
        source: `opt = torch.optim.SGD(net.parameters(), lr=1.0)
for step in range(300):
    p = net(points).squeeze(1)                    # guess
    loss = F.binary_cross_entropy(p, labels)      # measure
    opt.zero_grad()
    loss.backward()                               # slopes
    opt.step()                                    # nudge`,
        highlight: [3, 4, 6, 7],
      },
    },
    {
      title: 'Warm up, then slow down',
      kind: 'case',
      body: (
        <>
          <p>
            Real speech models train on small groups of examples called <b>batches</b>, for tens of thousands of steps. They also change the learning rate as they go.
          </p>
          <p>
            The course's trainer, <code>sfs.train</code>, raises the rate during a <b>warmup</b> and then lowers it along a cosine curve. Its defaults are 1&nbsp;000 warmup steps and 50&nbsp;000 steps in all. Drag the warmup.
          </p>
        </>
      ),
      keyIdea: 'Small steps while the weights are random, big steps in the middle, small steps again to settle.',
      code: {
        language: 'python',
        source: `from sfs.train import lr_at

for step in (0, 500, 1000, 25000, 50000):
    print(step, lr_at(step, base_lr=2e-3, warmup_steps=1000, max_steps=50000))`,
        highlight: [4],
      },
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>The loss is one number for how wrong the network is.</li>
            <li>The slope of the loss says which way each weight should move.</li>
            <li>Backpropagation gives every weight its slope in one pass.</li>
            <li>The learning rate sets the step size. Too small stalls, too big blows up.</li>
          </ul>
          <p>Next, write this loop yourself in the notebook. Then see why a low training loss is not enough.</p>
        </>
      ),
      keyIdea: 'Guess, measure, nudge, repeat.',
    },
  ],
}

export default lesson
