import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { NeuralNetStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 3.1.
const lesson: Lesson = {
  id: 'm03-l01',
  title: 'A neural network in one picture',
  summary: 'Numbers go in, every neuron takes a weighted sum and bends it, and numbers come out. Stack enough of them and the network can draw any border.',
  mystery: '160 dots in two colours, and no straight line splits them. How can a machine that only multiplies and adds draw the border?',
  cliffhanger: 'You set those weights by hand. A speech model has millions. Nobody sets those by hand. So who does?',
  minutes: 15,
  level: 'beginner',
  notebook: 'notebooks/m03-l01-neural-networks.ipynb',
  youWillLearn: [
    'Why one straight line cannot solve some problems',
    'What a neuron computes: a weighted sum plus a bias',
    'Why every neuron needs a bend',
    'How layers combine straight borders into curves',
    'How this maps onto a speech model',
  ],
  readouts: [
    { id: 'weights', label: 'Weights', value: '—', tone: 'green' },
    { id: 'acc', label: 'Right', value: '—', unit: '%', tone: 'blue' },
    { id: 'loss', label: 'Loss', value: '—', tone: 'orange' },
  ],
  legend: [
    { label: 'blue · inside, or a weight that pushes up', tone: 'blue' },
    { label: 'violet · ring, or pushes down', tone: 'violet' },
    { label: 'neuron', tone: 'sand', shape: 'square' },
  ],
  Stage: NeuralNetStage,
  steps: [
    {
      title: 'No straight line splits these 160 points',
      short: 'Points',
      kind: 'problem',
      body: (
        <>
          <p>Here are 160 points. The blue ones sit in the middle, the violet ones in a ring around them. Try to split them with one straight line: you cannot.</p>
          <p>Points on a page are easier to see than the numbers of your hello, so we start here. What kind of program can draw a border that wraps around the middle?</p>
        </>
      ),
      changed: [{ op: '+', text: '160 points · blue disc, violet ring' }],
    },
    {
      title: 'Two numbers in, one number out',
      short: 'In, out',
      kind: 'idea',
      body: (
        <>
          <p>
            A <b>neural network</b> is a function: numbers in, numbers out. Here two go in, how far right the ringed point is (x) and how far up (y).
          </p>
          <p>One comes out: how sure the network is that the point is blue, from 0 to 1. Pick other points and watch the values flow left to right.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Network diagram · 2 in, 12, 12, 1 out' },
        { op: '+', text: 'Ring around one point' },
      ],
    },
    {
      title: 'One neuron',
      short: 'Neuron',
      kind: 'idea',
      body: (
        <>
          <p>
            A neuron multiplies each input by a weight, adds the results, then adds one more number, the bias. This is a <b>weighted sum</b>.
          </p>
          <p>A squash turns the sum into a number between 0 and 1. Above zero means blue, below zero violet. In the map, the border where the sum is zero is always a straight line.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'The sum for the ringed point' },
        { op: '+', text: "Map of the neuron's answer" },
        { op: '~', text: 'Weights — → 3' },
      ],
      code: {
        language: 'python',
        source: `import torch

x = torch.tensor([0.31, -0.12])        # one point
w = torch.tensor([1.5, -0.5])          # one weight per input
b = 0.0
s = (w * x).sum() + b                  # the weighted sum
p = torch.sigmoid(s)                   # squash to 0..1`,
        highlight: [5],
      },
    },
    {
      title: 'Tune one neuron by hand',
      short: 'Tune',
      kind: 'try',
      body: (
        <>
          <p>Drag the two weights and the bias. The weights turn the border line, the bias slides it. Get as many points right as you can.</p>
          <p>Watch the Right readout stall. However you turn it, one line cannot wrap around the blue middle.</p>
        </>
      ),
      aside: { label: 'So', body: 'Weights and a bias are the settings of a neuron. Learning means finding good settings.' },
      changed: [{ op: '+', text: 'Sliders · w1, w2, bias' }],
    },
    {
      title: 'Check: one neuron’s border',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'one-neuron-border',
        question: 'One neuron takes a weighted sum of x and y, plus a bias. What shape is the border it draws?',
        choices: ['Always a straight line', 'A circle', 'Any curve, with the right weights'],
        answer: 0,
        explain: 'The border is where the sum is zero, and that is always a straight line. That is why the Right readout stalled.',
      },
    },
    {
      title: 'More layers make it smarter, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: one neuron fails, so stack many. Twelve neurons, then twelve more, then one: 205 weights in all. More sums must give a smarter, curvier border.</p>
          <p>Every neuron here is still only a weighted sum. The next two steps test the belief.</p>
        </>
      ),
    },
    {
      title: 'Guess what stacking does without a bend',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>
            Put twelve neurons side by side, then twelve more after them, then one at the end. Each column is a <b>layer</b>. Every neuron is still only a weighted sum.
          </p>
          <p>Trained, can this stack curve its border around the middle?</p>
        </>
      ),
      choices: ['Yes, more layers curve it', 'No, it stays straight', 'Only with more neurons'],
      changed: [
        { op: '+', text: 'Two layers of 12, no bend' },
        { op: '~', text: 'Weights 3 → 205' },
      ],
    },
    {
      title: 'Add a bend',
      short: 'Bend',
      kind: 'try',
      body: (
        <>
          <p>Pick None. A sum of sums is still one sum, so the trained border stays straight, however many layers you stack.</p>
          <p>
            The fix is a bend, called an <b>activation</b>: a curve applied to each neuron's sum, drawn in blue above the map. Switch to ReLU or tanh and the border curves around the middle.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Bend switch · None, ReLU, tanh' },
        { op: '+', text: 'Map of a trained two-layer network' },
      ],
      code: {
        language: 'python',
        source: `import torch
from torch import nn

net = nn.Sequential(
    nn.Linear(2, 12), nn.Tanh(),    # 12 weighted sums, then bend
    nn.Linear(12, 12), nn.Tanh(),   # 12 more
    nn.Linear(12, 1), nn.Sigmoid(), # one number out
)`,
        highlight: [5, 6],
      },
    },
    {
      title: 'Check: what the bend adds',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'what-bend-adds',
        question: 'What does a bend (an activation) add to a stack of weighted sums?',
        choices: ['Curved borders', 'More weights to train', 'Faster training', 'Nothing a deeper stack lacks'],
        answer: 0,
        explain: 'With None the trained border stayed straight however many layers you stacked. ReLU or tanh curved it around the middle.',
      },
    },
    {
      title: 'Lines become curves',
      short: 'Layers',
      kind: 'try',
      body: (
        <>
          <p>Each first-layer neuron still draws one straight border, in the left map. Drag the slider to see all twelve; its two weights light up in the machine.</p>
          <p>The next layer mixes those twelve answers, and the bend lets it say "inside this line and inside that one". Together they close the curve in the right map.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'One first-layer neuron · slider 1 to 12' },
        { op: '+', text: 'The whole network beside it' },
      ],
    },
    {
      title: 'Watch it learn',
      short: 'Train',
      kind: 'try',
      body: (
        <>
          <p>
            The network's 205 weights and biases are its <b>parameters</b>. They start random, so its first map is noise.
          </p>
          <p>Press Train. Each step nudges every parameter a little so the answer gets less wrong, and the blue loss curve falls. The next lesson shows how.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Train button · 400 steps' },
        { op: '+', text: 'Loss curve' },
      ],
    },
    {
      title: 'A speech model is the same',
      short: 'Speech',
      kind: 'case',
      body: (
        <>
          <p>A speech model scores your hello one frame at a time: 80 numbers, one per mel band, go in, and one score per letter comes out. In between sit weighted sums and bends.</p>
          <p>Only the size changes. The course's tiny model has about 5 million weights. Whisper tiny has 39 million and Whisper large 1&nbsp;550 million.</p>
        </>
      ),
      aside: {
        label: 'Good to know',
        body: (
          <>
            The Whisper sizes are from OpenAI: <Cite bare to={['models:W2']} />. Later lessons add layers that let each frame look at the frames around it.
          </>
        ),
      },
      changed: [
        { op: '+', text: 'Network · 80 bands in, letter scores out' },
        { op: '+', text: 'Sizes: 205, 5 million, 39 million, 1 550 million' },
      ],
    },
    {
      title: 'Weighted sums and bends, in layers',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Numbers: each point went in as x and y; one number came out.</li>
          <li>Neuron: a weighted sum plus a bias drew one straight border.</li>
          <li>The myth broke: with no bend the stacked border stayed straight. Tanh curved it.</li>
          <li>Layers: twelve straight lines combined into one closed curve.</li>
          <li>Training: random weights became a working map as the loss fell.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
