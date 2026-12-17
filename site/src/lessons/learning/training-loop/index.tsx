import type { Lesson } from '../../../engine/types'
import { TrainingLoopStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 3.2.
const lesson: Lesson = {
  id: 'm03-l02',
  title: 'The training loop',
  summary: 'Guess, measure how wrong the guess was, nudge every weight downhill, and repeat. The learning rate decides whether that works.',
  mystery: 'Random weights give a random answer. Nobody tells the network the right ones. How does it find them by itself?',
  cliffhanger: 'Your network now scores perfectly on its training data. Is it ready for your hello, or did it just memorise the answers?',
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
    { id: 'w', label: 'Weight w', value: '—', tone: 'blue' },
    { id: 'loss', label: 'Loss', value: '—', tone: 'orange' },
    { id: 'slope', label: 'Slope', value: '—', tone: 'violet' },
    { id: 'lr', label: 'Learning rate', value: '—', tone: 'green' },
  ],
  legend: [
    { label: 'blue · the weight and its steps', tone: 'blue' },
    { label: 'violet · points, the slope', tone: 'violet' },
    { label: 'loss valley', tone: 'sand', shape: 'square' },
  ],
  Stage: TrainingLoopStage,
  steps: [
    {
      title: 'Random weights give a random answer',
      short: 'Random',
      kind: 'problem',
      body: (
        <>
          <p>This is the network from the last lesson, with random weights. Its blue and violet map has nothing to do with the points, and it would make no more sense of your hello. How does it get to a map that fits?</p>
          <p>
            <b>Training</b> fixes it with the four stations of the loop machine: guess, measure, find the slopes, nudge, then round again. This lesson walks through each one.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Map from random weights' },
        { op: '+', text: 'The loop · four stations' },
      ],
    },
    {
      title: 'Measure: the loss',
      short: 'Loss',
      kind: 'idea',
      body: (
        <>
          <p>
            The <b>loss</b> is one number for how wrong the network is. Lower is better. For each point, take minus the log of the chance the network gave the right colour, then average.
          </p>
          <p>On the grey curve, a confident right answer costs almost nothing and a confident wrong one costs a lot. Pick other points and watch the blue dot move.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'This loss is called cross-entropy.' },
      changed: [
        { op: '+', text: 'Curve: loss for one point' },
        { op: '~', text: 'Loss — → the whole-set value' },
      ],
      code: {
        language: 'python',
        source: `import torch.nn.functional as F

p = net(points).squeeze(1)            # chance of blue, per point
loss = F.binary_cross_entropy(p, labels)
print(loss.item())                    # about 0.7 for random weights`,
        highlight: [4],
      },
    },
    {
      title: 'Which way is downhill',
      short: 'Slope',
      kind: 'try',
      body: (
        <>
          <p>Shrink the problem to one weight, w. On the left it sets how steep the blue line through the violet points is.</p>
          <p>
            On the right, the grey curve is the loss for every w: a valley. The violet line shows the <b>slope</b> at your spot, which way is uphill. Drag w and watch it tilt.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'One-weight problem · line and points' },
        { op: '+', text: 'Loss valley with the slope line' },
        { op: '+', text: 'Weight slider' },
      ],
    },
    {
      title: 'Nudge: one step downhill',
      short: 'Nudge',
      kind: 'idea',
      body: (
        <>
          <p>
            Move the weight against the slope by a small amount, measure again, repeat. How far you move is the <b>learning rate</b> times the slope. This is gradient descent.
          </p>
          <p>Watch the blue dots. Steep ground gives big steps. Near the bottom the slope is small, so the steps shrink by themselves.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Ten steps down the valley' },
        { op: '~', text: 'Learning rate — → 0.2' },
      ],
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
      title: 'Check: the four moves',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'four-moves-of-training',
        question: 'Training repeats four moves. In which order?',
        choices: ['Guess, measure, nudge, repeat', 'Measure, guess, repeat, nudge', 'Nudge, guess, measure, repeat'],
        answer: 0,
        explain: 'The network guesses, the loss measures how wrong it was, every weight is nudged downhill, and the loop runs again.',
      },
    },
    {
      title: 'A bigger step learns faster, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: a bigger learning rate takes bigger steps, so it reaches the bottom sooner. At 0.2 the blue dots needed ten steps. A rate four times as big should need far fewer.</p>
          <p>The next two steps test the belief on the same valley.</p>
        </>
      ),
    },
    {
      title: 'Guess what a big learning rate does',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>The run starts again at w = -0.5. What happens with a rate of 0.9, the biggest on the next slider?</p>
        </>
      ),
      choices: ['It reaches the bottom fastest', 'It jumps across and climbs out', 'It stops moving'],
      changed: [
        { op: '~', text: 'Learning rate 0.2 → 0.9' },
        { op: '-', text: 'Steps' },
      ],
    },
    {
      title: 'Pick the learning rate',
      short: 'Rate',
      kind: 'try',
      body: (
        <>
          <p>Drag the rate to 0.9. Each step jumps past the bottom and lands higher than before: the loss grows. Bigger is not faster.</p>
          <p>Now drag down. Every run starts at the same spot and takes 12 steps. A tiny rate crawls, a good one reaches the bottom in a few steps.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Learning rate slider · 0.02 to 0.9' }],
    },
    {
      title: 'Check: a rate that is too big',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'learning-rate-too-big',
        question: 'You set the learning rate far too high. What happens to the loss?',
        choices: ['It falls faster', 'It grows as each step overshoots', 'It stays where it is'],
        answer: 1,
        explain: 'At 0.9 each step jumped past the bottom of the valley and landed higher, so the loss grew.',
      },
    },
    {
      title: 'Every weight at once',
      short: 'Backprop',
      kind: 'try',
      body: (
        <>
          <p>
            A real network has many weights: this one has 180. <b>Backpropagation</b> computes a slope for each of them in one pass, from the output back to the input. In PyTorch it is <code>loss.backward()</code>.
          </p>
          <p>Thick lines are weights where a nudge changes the loss most. Blue means make it smaller, violet bigger. Switch to Weight to compare.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'All the slopes together are called the gradient.' },
      legend: [
        { label: 'blue · make this weight smaller', tone: 'blue' },
        { label: 'violet · make it bigger', tone: 'violet' },
        { label: 'neuron', tone: 'sand', shape: 'square' },
      ],
      changed: [
        { op: '+', text: 'Network drawn by the slope of each weight' },
        { op: '+', text: 'Switch · weight / slope' },
      ],
    },
    {
      title: 'Train with your rate',
      short: 'Train',
      kind: 'try',
      body: (
        <>
          <p>Now the full network trains in your browser. Pick a learning rate and press Train. Earlier runs stay as grey dashed lines.</p>
          <p>Find a rate that stalls, one that learns, and one that blows up. The loss axis is logarithmic, so each line is ten times the one below.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Map and loss curve for the full network' },
        { op: '~', text: 'Learning rate → 1' },
      ],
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
      short: 'Schedule',
      kind: 'case',
      body: (
        <>
          <p>Real speech models train on small groups of examples, called batches, for tens of thousands of steps, and change the learning rate as they go.</p>
          <p>
            The course's trainer, <code>sfs.train</code>, raises the rate during a <b>warmup</b>, then lowers it along a cosine curve. Its defaults are 1&nbsp;000 warmup steps and 50&nbsp;000 in all. Drag the warmup.
          </p>
        </>
      ),
      aside: { label: 'So', body: 'Small steps while the weights are random, big steps in the middle, small steps again to settle.' },
      changed: [
        { op: '+', text: 'Learning rate over 50 000 steps' },
        { op: '+', text: 'Warmup slider' },
      ],
      code: {
        language: 'python',
        source: `from sfs.train import lr_at

for step in (0, 500, 1000, 25000, 50000):
    print(step, lr_at(step, base_lr=2e-3, warmup_steps=1000, max_steps=50000))`,
        highlight: [4],
      },
    },
    {
      title: 'Guess, measure, nudge, repeat',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Loss: one number; a confident wrong answer cost the most.</li>
          <li>Slope: the violet line showed which way was uphill.</li>
          <li>The myth broke: at 0.9 each step landed higher. A good rate reached the bottom in a few.</li>
          <li>Backprop: one pass gave all 180 weights a slope.</li>
          <li>Schedule: real runs warm up, then slow down.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
