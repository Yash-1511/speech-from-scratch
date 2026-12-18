import type { Lesson } from '../../../engine/types'
import { QuantizationStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 10.2.
const lesson: Lesson = {
  id: 'm10-l02',
  title: 'Smaller and faster',
  summary: 'Store each weight in 8 bits instead of 32, export the model to ONNX, and measure what that does to size, speed and accuracy.',
  mystery: 'Every weight is 32 bits. Store each in 8 and the model is a quarter of the size. Does it also run four times faster?',
  cliffhanger: 'Small and fast. Now your phone has to reach it. What does it cost to transcribe an hour of audio?',
  minutes: 15,
  level: 'intermediate',
  notebook: 'notebooks/m10-l02-quantization.ipynb',
  youWillLearn: [
    'How many bytes a trained model spends on each weight',
    'How int8 quantization rounds weights to 256 levels',
    'How fewer bits trade size against rounding error',
    'What ONNX is and why it runs faster',
    'How to measure size, speed and accuracy before you release a model',
  ],
  readouts: [
    { id: 'bits', label: 'Bits per weight', value: 32, tone: 'blue' },
    { id: 'levels', label: 'Levels', value: '—', tone: 'amber' },
    { id: 'size', label: 'Tiny model', value: '—', tone: 'green' },
  ],
  legend: [
    { label: 'blue · float32 weights', tone: 'blue', shape: 'square' },
    { label: 'amber · rounding', tone: 'amber', shape: 'square' },
    { label: 'green · int8 weights', tone: 'green', shape: 'square' },
    { label: 'pink · the ONNX file', tone: 'pink' },
  ],
  Stage: QuantizationStage,
  steps: [
    {
      title: 'Every weight is 32 bits',
      short: '32 bits',
      kind: 'problem',
      body: (
        <>
          <p>
            How big is a model of 4.66 million weights? Each is stored as a 32-bit <b>float</b>, 4 bytes: the figure spells out the 32 bits of one real weight. That is 18.6 MB of weights, 18.8 MB on disk.
          </p>
          <p>A lot to download to a phone, and every byte passes through the processor for every chunk of your hello.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'One weight as float32 bits and as int8 bits' },
      ],
    },
    {
      title: 'All the weights sit near zero',
      short: 'Spread',
      kind: 'idea',
      body: (
        <>
          <p>The sand hill is every weight of one real matrix from our trained tone model: the attention “query” weights of its first layer, 4 096 of them.</p>
          <p>They all sit in a narrow band around zero, within about ±0.19. A float32 can hold numbers up to about 10^38, so almost all of its range is wasted here.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Bit patterns' },
        { op: '+', text: 'Histogram of 4 096 weights' },
      ],
    },
    {
      title: 'Check: how big in float32',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'float32-model-size',
        question: 'A model has 4.66 million weights, each stored as a 32-bit float. About how much space do the weights take?',
        choices: ['4.7 MB', '18.6 MB', '149 MB'],
        answer: 1,
        explain: '32 bits is 4 bytes, so 4.66 million × 4 is about 18.6 MB. At 8 bits a weight it would be 4.7 MB.',
      },
    },
    {
      title: 'Round to 256 levels',
      short: 'Levels',
      kind: 'idea',
      body: (
        <>
          <p>
            <b>int8 quantization</b> stores each weight as a whole number from −128 to 127, plus one shared float, the scale, that says how far apart the levels are.
          </p>
          <p>Watch the corner on the right: every weight is divided by the scale, then rounded to the nearest whole number. The rounder in the machine does the same to one weight. To read a weight back, multiply by the scale.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Histogram' },
        { op: '+', text: 'Rounder · one weight in, one integer out' },
        { op: '+', text: '6 × 6 corner · float32, then ÷ scale, then rounded' },
        { op: '~', text: 'Bits 32 → 8 · Levels about 4 billion → 256 · Tiny model 18.6 → 4.7 MB' },
      ],
      code: {
        language: 'python',
        source: `from sfs.export import quantize_weights

w = model.encoder.layers[0].attn.q.weight
q, scale = quantize_weights(w, bits=8)   # scale = max|w| / 127
error = (q * scale - w).abs().mean()     # small: under half a level`,
        highlight: [4],
      },
    },
    {
      title: 'How few bits?',
      short: 'Bits',
      kind: 'try',
      body: (
        <>
          <p>Drag the slider from 8 bits down to 2. The blue stems are the levels the weights are rounded to, over the sand hill of real weights.</p>
          <p>Each bit you remove halves the number of levels and doubles the gap between them. Watch the rounding error grow as the model shrinks.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'Fewer bits means a smaller model and a bigger rounding error. 8 bits is a common safe point.' },
      changed: [
        { op: '+', text: 'Bits slider · 2 to 8' },
        { op: '+', text: 'Blue level stems over the histogram' },
      ],
    },
    {
      title: 'int8 in PyTorch',
      short: 'PyTorch',
      kind: 'idea',
      body: (
        <>
          <p>
            PyTorch's <b>dynamic quantization</b> converts the weights of every Linear layer to int8 once, and turns each input into int8 on the fly as the model runs. No calibration data is needed.
          </p>
          <p>Convolutions and normalisation stay float32. That is why the green block, the measured file, shrinks 2.6 times rather than 4.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Histogram and slider' },
        { op: '+', text: 'File size · float32, int8 Linear layers, all int8' },
      ],
      code: {
        language: 'python',
        source: `from sfs.export import quantize_int8, state_dict_bytes

small = quantize_int8(loaded.model)      # Linear layers become int8
print(state_dict_bytes(loaded.model))   # float32
print(state_dict_bytes(small))          # about 2.6 times smaller`,
        highlight: [3],
      },
    },
    {
      title: 'Smaller means faster, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>Here are four versions of the tiny model on disk: float32 and int8, each run by PyTorch or by ONNX, a second way to run a model, explained later. int8 makes the PyTorch file 2.6 times smaller: 18.8 MB down to 7.1 MB.</p>
          <p>A common belief: fewer bytes to move means less work, so the smaller file must run faster. The next two steps test it.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Size blocks · three ways' },
        { op: '+', text: 'File size · four versions' },
      ],
    },
    {
      title: 'Guess whether int8 runs faster',
      short: 'Predict',
      kind: 'predict',
      body: <p>On this laptop, how fast is int8 PyTorch compared with float32 PyTorch, for one 4-second window?</p>,
      choices: ['About 2.6 times faster', 'About the same, or slower', 'About 4 times faster'],
    },
    {
      title: 'Measured on a laptop',
      short: 'Laptop',
      kind: 'case',
      body: (
        <>
          <p>int8 PyTorch ran a little slower: 29.6 ms against 25.3 ms. Whether int8 runs faster depends on the processor's integer instructions. Smaller is not always faster.</p>
          <p>The pink ONNX blocks are the surprise: 7.6 ms with the same float32 weights, 3.3 times faster. Switch back to file size to compare.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Measure on the machine you will run on. These times are for this laptop only.' },
      changed: [
        { op: '+', text: 'Switch · file size / time' },
        { op: '~', text: 'View size → time for 4 s of audio' },
      ],
    },
    {
      title: 'Check: what int8 changes',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'int8-size-vs-speed',
        question: 'You quantize a model’s Linear layers to int8 and its file shrinks 2.6 times. What do you know about its speed?',
        choices: ['It runs about 2.6 times faster', 'Nothing until you measure it on your machine', 'It runs 4 times faster'],
        answer: 1,
        explain: 'On this laptop int8 PyTorch was a little slower: 29.6 ms against 25.3 ms. Speed depends on the processor.',
      },
    },
    {
      title: 'ONNX: the graph on its own',
      short: 'ONNX',
      kind: 'idea',
      body: (
        <>
          <p>
            Why was ONNX so fast? <b>ONNX</b> is a file format for a model's computation graph: every operation and every weight, the pink sheet in the machine. A runtime such as onnxruntime runs it without PyTorch or our Python model code.
          </p>
          <p>The runtime can fuse operations and plan memory for the whole graph ahead of time.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Four blocks' },
        { op: '+', text: 'Pipeline · PyTorch to model.onnx to onnxruntime' },
      ],
      code: {
        language: 'python',
        source: `from sfs.export import OnnxCTC, export_onnx

path = export_onnx(loaded.model, "model.onnx", n_mels=40, frames=400)
run = OnnxCTC(path)                       # onnxruntime, CPU
log_probs, lengths = run(feats, lengths)  # same call as the model`,
        highlight: [3, 4],
      },
    },
    {
      title: 'Did accuracy change?',
      short: 'Accuracy',
      kind: 'idea',
      body: (
        <>
          <p>Rounding the weights changes every output a little. Does it change the text? On the tone alphabet all four versions write the same text on all 40 test clips: every sheet scores 0% WER.</p>
          <p>A harder task has less room for error, so run your own test set through each version before you release one.</p>
        </>
      ),
      aside: { label: 'So', body: 'Report the WER change next to the size and speed gain, and release the smallest model whose WER you accept.' },
      changed: [
        { op: '-', text: 'Pipeline' },
        { op: '+', text: 'Tone model transcripts · four versions' },
      ],
      code: {
        language: 'python',
        source: `from sfs.export import compare_variants

for row in compare_variants(loaded, "test/manifest.jsonl", "export/"):
    print(row["name"], row["bytes"], row["ms_per_utterance"], row["wer"])`,
        highlight: [3],
      },
    },
    {
      title: 'Check: the same weights in ONNX',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'onnx-speed',
        question: 'The tiny model’s float32 weights are exported to ONNX and run with onnxruntime. On the laptop, how did one 4-second window compare with PyTorch?',
        choices: ['About the same speed', 'About 3.3 times faster', 'Slower than int8 PyTorch'],
        answer: 1,
        explain: '7.6 ms against 25.3 ms, with the same float32 weights: the runtime plans the whole graph ahead of time.',
      },
    },
    {
      title: 'Trade exactness, measure the price',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Weights: the sand hill sat within ±0.19, a sliver of float32's range.</li>
          <li>int8: 256 levels and one scale; at 2 bits the blue stems were far apart.</li>
          <li>Size: the int8 file was 2.6 times smaller, not 4.</li>
          <li>The myth broke: int8 was not faster here; ONNX was 3.3 times faster.</li>
          <li>Accuracy: all four versions scored 0% WER on the tone clips.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
