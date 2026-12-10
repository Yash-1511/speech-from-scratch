import type { Lesson } from '../../../engine/types'
import { NeuralNetStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm03-l01',
  title: 'A neural network in one picture',
  summary: 'Numbers go in, every neuron takes a weighted sum and bends it, and numbers come out. Stack enough of them and the network can draw any border.',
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
    { id: 'weights', label: 'Weights', value: '—' },
    { id: 'acc', label: 'Right', value: '—', unit: '%' },
    { id: 'loss', label: 'Loss', value: '—' },
  ],
  Stage: NeuralNetStage,
  steps: [
    {
      title: 'Split the points',
      kind: 'problem',
      body: (
        <>
          <p>Each dot is a point with a colour. Orange points sit in the middle. Teal points sit in a ring around them.</p>
          <p>A program should look at a new point and say which colour it is. Try to split them with one straight line. You cannot.</p>
        </>
      ),
      keyIdea: 'Some answers need a curved border. A straight line is not enough.',
    },
    {
      title: 'Numbers in, numbers out',
      kind: 'concept',
      body: (
        <>
          <p>
            A <b>neural network</b> is a function. Numbers go in and numbers come out. Here two numbers go in: how far right the point is (x) and how far up (y).
          </p>
          <p>One number comes out: how sure the network is that the point is orange, from 0 to 1.</p>
          <p>Pick other points. Watch the values flow from left to right.</p>
        </>
      ),
      keyIdea: 'A network turns a list of numbers into another list of numbers.',
    },
    {
      title: 'One neuron',
      kind: 'concept',
      body: (
        <>
          <p>
            A <b>neuron</b> multiplies each input by a <b>weight</b> and adds the results. Then it adds one more number, the <b>bias</b>. This is a <b>weighted sum</b>.
          </p>
          <p>A squash then turns the sum into a number between 0 and 1. A sum above zero means orange. A sum below zero means teal.</p>
        </>
      ),
      keyIdea: 'A neuron is a weighted sum. Its border, where the sum is zero, is a straight line.',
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
      kind: 'try',
      body: (
        <>
          <p>Drag the two weights and the bias. The weights turn the border line. The bias slides it.</p>
          <p>Get as many points right as you can. Notice the limit. One line cannot wrap around the middle.</p>
        </>
      ),
      keyIdea: 'Weights and a bias are the settings of a neuron. Learning means finding good settings.',
    },
    {
      title: 'Add a bend',
      kind: 'concept',
      body: (
        <>
          <p>
            Put many neurons side by side and feed their outputs into more neurons. Each column of neurons is a <b>layer</b>.
          </p>
          <p>
            One trap remains. A sum of sums is still one sum, so the border stays straight. The fix is a <b>bend</b>, also called an <b>activation</b>: a curve applied to each neuron's sum.
          </p>
          <p>Switch between None, ReLU and tanh. Each map shows a network trained with that bend.</p>
        </>
      ),
      keyIdea: 'Without a bend, any stack of layers is one straight line. With a bend, the border can curve.',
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
      title: 'Lines become curves',
      kind: 'concept',
      body: (
        <>
          <p>Each neuron in the first layer still draws one straight border. Drag the slider to see all twelve.</p>
          <p>The next layer mixes those twelve answers, and the bend lets it say "inside this line and inside that one". Together they close a curve around the middle.</p>
        </>
      ),
      keyIdea: 'Early layers find simple pieces. Later layers combine them.',
    },
    {
      title: 'Watch it learn',
      kind: 'try',
      body: (
        <>
          <p>
            This network has 205 weights and biases, together called its <b>parameters</b>. They start random, so its first answer is noise.
          </p>
          <p>Press Train. Each step nudges every parameter a little so the answer gets less wrong. The next lesson shows how.</p>
        </>
      ),
      keyIdea: 'Nobody sets the weights by hand. Training finds them from examples.',
    },
    {
      title: 'A speech model is the same',
      kind: 'case',
      body: (
        <>
          <p>
            A speech model scores one frame of sound at a time: 80 numbers, one per mel band, go in, and one score per letter comes out. In between sit weighted sums and bends. Later lessons add layers that let each frame look at the frames around it first.
          </p>
          <p>
            Only the size changes. The course's tiny model has about 5 million weights. Whisper tiny has 39 million and Whisper large has 1&nbsp;550 million (<code>docs/research/models.md</code>).
          </p>
        </>
      ),
      keyIdea: 'Bigger networks use the same pieces. They have more neurons and more layers.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A neural network turns numbers into numbers.</li>
            <li>A neuron is a weighted sum plus a bias. Alone, it draws a straight border.</li>
            <li>A bend after each sum lets stacked layers draw curves.</li>
            <li>Training finds the weights. Nobody writes them by hand.</li>
          </ul>
          <p>Next, build this network in the notebook. Then see how training works.</p>
        </>
      ),
      keyIdea: 'Weighted sums and bends, stacked in layers.',
    },
  ],
}

export default lesson
