import type { Lesson } from '../../../engine/types'
import { QuantizationStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm10-l02',
  title: 'Smaller and faster',
  summary: 'Store each weight in 8 bits instead of 32, export the model to ONNX, and measure what that does to size, speed and accuracy.',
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
    { id: 'bits', label: 'Bits per weight', value: 32 },
    { id: 'levels', label: 'Levels', value: '—' },
    { id: 'size', label: 'Tiny model', value: '—' },
  ],
  Stage: QuantizationStage,
  steps: [
    {
      title: 'Every weight is 32 bits',
      kind: 'problem',
      body: (
        <>
          <p>
            The tiny model from module 9 has 4.66 million <b>weights</b>, the numbers it learned in training. Each is stored as a 32-bit <b>float</b>: 4 bytes. That is 18.6 MB of weights, and 18.8 MB as a file on disk.
          </p>
          <p>That is a lot to download to a phone, and every byte has to pass through the processor for every chunk of audio.</p>
        </>
      ),
      keyIdea: 'A model’s size is its number of weights times the bytes per weight.',
    },
    {
      title: 'What the weights look like',
      kind: 'concept',
      body: (
        <>
          <p>This is every weight of one real matrix from our trained tone model: the attention “query” weights of its first layer.</p>
          <p>They all sit in a narrow band around zero. A float32 can hold numbers up to about 10^38, so most of its range is wasted here.</p>
        </>
      ),
      keyIdea: 'Weights live in a small range. 32 bits of precision is far more than they need.',
    },
    {
      title: 'Round to 256 levels',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>int8 quantization</b> stores each weight as a whole number from −128 to 127. One extra float, the <b>scale</b>, says how far apart the levels are.
          </p>
          <p>Divide every weight by the scale, round to the nearest whole number, and store that. To read a weight back, multiply by the scale.</p>
        </>
      ),
      keyIdea: 'int8 stores weight ≈ scale × integer: one byte per weight instead of four.',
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
      kind: 'try',
      body: (
        <>
          <p>Drag the slider from 8 bits down to 2. The orange stems are the levels the weights are rounded to.</p>
          <p>Each bit you remove halves the number of levels and doubles the gap between them. Watch the rounding error grow as the model shrinks.</p>
        </>
      ),
      keyIdea: 'Fewer bits means a smaller model and a bigger rounding error. 8 bits is a common safe point.',
    },
    {
      title: 'int8 in PyTorch',
      kind: 'concept',
      body: (
        <>
          <p>
            PyTorch’s <b>dynamic quantization</b> converts the weights of every Linear layer to int8 once. As the model runs, it also turns each input into int8 on the fly, so no extra data is needed.
          </p>
          <p>Convolutions and normalisation stay float32. That is why the measured file shrinks by less than 4 times.</p>
        </>
      ),
      keyIdea: 'Dynamic quantization needs no calibration data, but only converts the layers it knows.',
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
      title: 'ONNX: the graph on its own',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>ONNX</b> is a file format for a model’s computation graph: every operation and every weight. Export writes it once. A runtime such as <b>onnxruntime</b> then runs it without PyTorch or our Python model code.
          </p>
          <p>The runtime can fuse operations and plan memory for the whole graph ahead of time.</p>
        </>
      ),
      keyIdea: 'ONNX separates the model from the code that trained it, so a faster engine can run it.',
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
      title: 'Measured on a laptop',
      kind: 'case',
      body: (
        <>
          <p>We timed the tiny model four ways on one 4-second window: PyTorch or ONNX, float32 or int8. Switch between size and speed.</p>
          <p>
            int8 made the file much smaller. It did not make it faster here: whether int8 runs faster depends on the processor’s integer instructions. ONNX made it several times faster with the same float32 weights.
          </p>
        </>
      ),
      keyIdea: 'Measure on the machine you will run on. Smaller is not always faster.',
    },
    {
      title: 'Did accuracy change?',
      kind: 'concept',
      body: (
        <>
          <p>Rounding the weights changes every output a little. The question is whether it changes the text.</p>
          <p>
            On the tone alphabet all four versions write the same text on all 40 test clips. A harder task has less room for error, so always run your own test set through each version before you release one.
          </p>
        </>
      ),
      keyIdea: 'Report the WER change next to the size and speed gain. Release the smallest model whose WER you accept.',
      code: {
        language: 'python',
        source: `from sfs.export import compare_variants

for row in compare_variants(loaded, "test/manifest.jsonl", "export/"):
    print(row["name"], row["bytes"], row["ms_per_utterance"], row["wer"])`,
        highlight: [3],
      },
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A float32 weight takes 4 bytes. Weights only use a small part of that range.</li>
            <li>int8 stores each weight as a whole number and one shared scale.</li>
            <li>Fewer bits means fewer, wider levels: a smaller model and more rounding error.</li>
            <li>ONNX saves the graph so a faster runtime can run it without Python.</li>
            <li>Size, speed and WER all have to be measured, on your hardware and your test set.</li>
          </ul>
          <p>In the notebook, quantize and export the tone model and fill in the same table yourself.</p>
        </>
      ),
      keyIdea: 'Trade a little exactness for size and speed, and measure the price.',
    },
  ],
}

export default lesson
