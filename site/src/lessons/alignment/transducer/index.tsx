import type { Lesson } from '../../../engine/types'
import { TransducerStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm04-l04',
  title: 'RNN-Transducer',
  summary: 'A small decoder remembers what it already wrote. At each frame the model writes the next token or moves on, so text comes out while audio streams in.',
  minutes: 20,
  level: 'intermediate',
  notebook: 'notebooks/m04-l04-transducer.ipynb',
  youWillLearn: [
    'What CTC cannot do: remember what it wrote',
    'The three parts: encoder, prediction network, joint network',
    'How decoding walks a grid of frames and tokens',
    'How training adds up every path on that grid',
    'Why transducers can stream',
  ],
  readouts: [
    { id: 'frame', label: 'Frame', value: '—' },
    { id: 'written', label: 'Written', value: '—' },
    { id: 'steps', label: 'Decoder steps', value: '—' },
    { id: 'prob', label: 'P(path)', value: '—' },
  ],
  Stage: TransducerStage,
  steps: [
    {
      title: 'CTC forgets what it wrote',
      kind: 'problem',
      body: (
        <>
          <p>CTC picks each frame's letter without looking at the letters it picked on other frames. The encoder heard the whole clip, but the choices never see each other. When it reaches the end of "the cat sa", it does not know it just wrote "sa". That is why "sad" needed an outside language model.</p>
          <p>The numbers here are made up to show the idea. A model that remembers the text so far can rule out the unlikely letter itself.</p>
        </>
      ),
      keyIdea: 'CTC\'s choices on different frames do not depend on each other. A transducer lets each choice depend on the text written so far.',
    },
    {
      title: 'Three networks',
      kind: 'concept',
      body: (
        <>
          <p>
            A <b>transducer</b> has three parts. The <b>encoder</b> turns audio into frames, as before. The <b>prediction network</b> reads the tokens written so far, like a small language model.
          </p>
          <p>
            The <b>joint network</b> takes one frame and that memory, and gives a chance for every token plus the blank. The first version used a recurrent network for prediction, hence RNN-T.
          </p>
        </>
      ),
      keyIdea: 'Encoder for sound, prediction network for text so far, joint network to decide.',
    },
    {
      title: 'A grid of frames and tokens',
      kind: 'concept',
      body: (
        <>
          <p>Decoding walks a grid. Frames run left to right. Rows count the tokens written so far, from nothing at the bottom to the whole text at the top.</p>
          <p>At each point there are two moves. <b>Write</b> the next token: go up, stay on the same frame. Or <b>blank</b>: go right to the next frame. A frame can hold several tokens, unlike CTC.</p>
        </>
      ),
      keyIdea: 'Up writes a token. Right moves to the next frame. A path goes from bottom left to top right.',
    },
    {
      title: 'Walk it yourself',
      kind: 'try',
      body: (
        <>
          <p>Press the buttons to walk from the start to the end. The bars show what the joint network says at your spot.</p>
          <p>Follow the bigger bar and your path is likely. Write too early or too late and its chance drops. Every finished path spells "cat". They differ in when each letter is written.</p>
        </>
      ),
      keyIdea: 'A path is one alignment. Its chance is the product of the joint network\'s numbers along it.',
    },
    {
      title: 'Greedy decoding',
      kind: 'concept',
      body: (
        <>
          <p>To transcribe, take the more likely move at every point. After each written token, the prediction network updates its memory.</p>
          <p>Count the steps. Each frame needs a blank to leave it, and each token needs a write. That is frames plus tokens.</p>
        </>
      ),
      keyIdea: 'Greedy transducer decoding takes one step per frame plus one per token.',
      code: {
        language: 'text',
        source: `t, text = 0, []
while t < frames:
    best = argmax(joint(encoder[t], predictor(text)))
    if best == BLANK:
        t += 1                 # move to the next frame
    else:
        text.append(best)      # write, stay on this frame`,
        highlight: [3],
      },
    },
    {
      title: 'Training adds every path',
      kind: 'concept',
      body: (
        <>
          <p>Training does not know the alignment either. As with CTC, it adds up the chance of every path that writes the true text.</p>
          <p>
            Each point on the grid is reached from the left by a blank or from below by a token. Fill the grid in that order and the top right holds P(text). The <b>transducer loss</b> is minus its logarithm.
          </p>
        </>
      ),
      keyIdea: 'The same idea as the CTC lattice, on a grid of frames by tokens.',
    },
    {
      title: 'Text while you talk',
      kind: 'concept',
      body: (
        <>
          <p>The walk only looks at frames up to the current one. So the model can write each token as soon as its sound arrives.</p>
          <p>
            This is <b>streaming</b>: captions while someone is still speaking. It works when the encoder also looks only backward, or a short way ahead.
          </p>
        </>
      ),
      keyIdea: 'A transducer emits tokens as audio streams in. It does not wait for the end.',
    },
    {
      title: 'Transducers in practice',
      kind: 'case',
      body: (
        <>
          <p>NVIDIA's Parakeet family includes RNN-T versions at 0.6 and 1.1 billion parameters.</p>
          <p>
            Its streaming model, nemotron-3.5-asr-streaming-0.6b, pairs a streaming FastConformer encoder with an RNN-T decoder (<code>docs/research/models.md</code>).
          </p>
        </>
      ),
      keyIdea: 'Transducers are a common choice when text must appear while audio arrives.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A prediction network remembers the tokens written so far.</li>
            <li>The joint network combines one frame with that memory.</li>
            <li>Decoding walks a grid: write goes up, blank goes right.</li>
            <li>Training adds the chance of every path, like CTC.</li>
            <li>Tokens can come out while audio is still arriving.</li>
          </ul>
          <p>Next, walk the grid in code in the notebook. Then make the walk faster with durations.</p>
        </>
      ),
      keyIdea: 'A small decoder remembers what it already wrote. The model emits tokens as audio streams in.',
    },
  ],
}

export default lesson
