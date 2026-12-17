import type { ReactNode } from 'react'
import { see } from '../practice/shared/see'
import type { Sheet } from './types'

/** A small table of numbers. Each row names the research file it comes from. */
function Nums({ rows }: { rows: [ReactNode, ReactNode, string][] }) {
  return (
    <table className="cs-nums">
      <tbody>
        {rows.map(([value, what, src], i) => (
          <tr key={i}>
            <td className="cs-num tabular">{value}</td>
            <td>
              {what} <span className="sx-src">{src}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Symptom → cause → fix, for the failure-modes sheet. */
function Fail({ cause, fix }: { cause: ReactNode; fix: ReactNode }) {
  return (
    <dl className="cs-fail">
      <dt>Cause</dt>
      <dd>{cause}</dd>
      <dt>Fix</dt>
      <dd>{fix}</dd>
    </dl>
  )
}

/** Rows of options against the same questions, for the "which one" sheet. */
function Pick({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <table className="cs-pick">
      <thead>
        <tr>
          {head.map(h => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (j === 0 ? <th key={j}>{c}</th> : <td key={j}>{c}</td>))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const M = 'models.md'
const D = 'datasets.md'
const G = 'granary.md'
const C = 'compute.md'
const L = 'leaderboard.md'
/** Numbers the course measured itself, in the named module's lessons. */
const M07 = 'measured, m07'
const M09 = 'laptop run, m09'
const M10 = 'measured, m10'

export const numbersSheet: Sheet = {
  id: 'numbers',
  title: 'Numbers to know',
  kind: 'course',
  intro: 'The numbers the course leans on, each with the research file or the lesson measurement it comes from. Costs marked “est.” are the course’s own estimates, not published figures.',
  cards: [
    {
      title: 'Audio in',
      body: (
        <Nums
          rows={[
            ['16 kHz', 'sample rate of the course models and Whisper', M],
            ['8 kHz', 'the Nyquist frequency at 16 kHz', M],
            ['25 / 10 ms', 'window and hop of Whisper’s log-mel', M],
            ['100 /s', 'frames a second at a 10 ms hop', M],
            ['80 · 128', 'mel bins: Whisper up to large-v2 · large-v3 and turbo', M],
            ['30 s', 'Whisper’s input window', M],
          ]}
        />
      ),
      see: see('sound/mel-features', 12, 'A model reads 80 numbers every 10 ms'),
    },
    {
      title: 'Encoders and decoders',
      body: (
        <Nums
          rows={[
            ['4× · 8×', 'frame shrinking: Conformer · FastConformer', M],
            ['2.8×', 'FastConformer speed-up over Conformer', M],
            ['2.82×', 'TDT inference speed-up over a transducer, at most', M],
            ['24 min · 3 h', 'Parakeet v3 in one pass: full attention · local attention, A100 80GB', M],
          ]}
        />
      ),
      see: see('case-studies/parakeet', 5, 'FastConformer: fewer frames'),
    },
    {
      title: 'Model sizes',
      body: (
        <Nums
          rows={[
            ['39M to 1 550M', 'Whisper tiny to large', M],
            ['809M', 'Whisper large-v3-turbo', M],
            ['600M', 'parakeet-tdt-0.6b-v3, IndicConformer-600M', M],
            ['8 192', 'pieces in Parakeet v3’s shared tokenizer', M],
            ['51 866', 'Whisper large-v3 vocabulary', M],
          ]}
        />
      ),
      see: see('case-studies/whisper', 6, 'Six sizes'),
    },
    {
      title: 'Training data',
      body: (
        <Nums
          rows={[
            ['680 000 h', 'Whisper’s weakly labelled web audio', M],
            ['~660k + ~10k h', 'Parakeet v3: Granary pseudo-labels + human labels', M],
            ['643 238 h', 'Granary v1 kept, of 1 059 596 h: 60.7%', G],
            ['419 974 h', 'Granary v2 public ASR labels, 48 languages', G],
            ['4.3M h', 'Omnilingual ASR encoder pretraining', M],
          ]}
        />
      ),
      see: see('data/pseudo-labelling', 9, 'Granary kept 60.7%'),
    },
    {
      title: 'Open datasets',
      body: (
        <Nums
          rows={[
            ['100 h · 6.3 GB', 'LibriSpeech train-clean-100, CC BY 4.0', D],
            ['15.7 h', 'validated Hindi in Common Voice 27.0', D],
            ['~19.3K h', 'AI4Bharat labelled Indian-language audio', D],
            ['400K h · 6.4 TB', 'VoxPopuli unlabelled, CC0', D],
            ['~12 h', 'FLEURS per language, 102 languages', D],
          ]}
        />
      ),
      see: see('data/datasets', 9, 'Indian languages are small in Common Voice'),
    },
    {
      title: 'Compute and cost',
      body: (
        <Nums
          rows={[
            ['$1.39 · $2.19', 'RunPod A100 SXM 80GB per hour: Community · Secure', C],
            ['$0.34 · $0.89', 'RunPod RTX 4090 per hour: Community · Secure', C],
            ['128 × 150k', 'A100s × steps, Parakeet v3 stage 1', C],
            ['< $20 est.', 'GPU time for sfs-tiny', C],
            ['$2k to $35k est.', 'GPU time for sfs-multilingual, by scale', C],
          ]}
        />
      ),
      see: see('case-studies/parakeet', 9, 'Training in two stages'),
    },
    {
      title: 'Filters',
      body: (
        <Nums
          rows={[
            ['4 to 30', 'characters a second kept by Granary v2', G],
            ['0.8', 'language-ID probability floor, Granary v1 VoxPopuli', G],
            ['5% CER', 'largest change an LLM is allowed when adding punctuation, Granary v1', G],
            ['0.5', 'language sampling temperature, Parakeet v3', M],
          ]}
        />
      ),
      see: see('data/filtering', 7, 'All the filters together'),
    },
    {
      title: 'Leaderboard, v1.18.2',
      body: (
        <Nums
          rows={[
            ['4.97', 'best open English model, Cohere Transcribe 2.0', L],
            ['7.04', 'parakeet-tdt-0.6b-v3, English (card: 6.34)', L],
            ['8.78', 'best open Hindi model, IndicConformer-600M', L],
            ['29.86 · 41.55', 'Hindi: whisper-large-v3 · large-v3-turbo', L],
            ['6 322', 'Parakeet v3 RTFx: seconds of audio per second of compute', L],
          ]}
        />
      ),
      see: see('case-studies/indic', 10, 'The Hindi leaderboard'),
    },
    {
      title: 'Training and fine-tuning',
      body: (
        <Nums
          rows={[
            ['16 B', 'per parameter: weights, gradients, AdamW state', M07],
            ['~0.65', 'bf16 activations, as a share of fp32', M07],
            ['8 192 → 8 440', 'Parakeet v3 pieces after appending Hindi ones', M09],
            ['15%', 'old-language replay in each sfs-indic batch', M09],
          ]}
        />
      ),
      see: see('training/memory', 5, 'Optimiser state'),
      practice: 'oom-batch',
    },
    {
      title: 'Smaller and faster, on a laptop',
      body: (
        <Nums
          rows={[
            ['18.8 → 7.1 MB', 'sfs-tiny, float32 → int8', M10],
            ['25.3 · 29.6 · 7.6 ms', 'one 4 s window: PyTorch float32 · int8 · ONNX float32', M10],
            ['8.13 · 6.81', 'nemotron streaming, FLEURS Hindi WER (language given): 80 ms · 1.12 s chunks', M],
          ]}
        />
      ),
      see: see('ship/quantization', 9, 'Measured on a laptop'),
      practice: 'int8-not-faster',
    },
  ],
  sources: 'The module sheets link each source, checked 2026-12-10. Re-check prices and the leaderboard version before quoting them.',
}

export const pickSheet: Sheet = {
  id: 'which-one',
  title: 'Which one do I pick?',
  kind: 'course',
  intro: 'The choices you make before training, with what each option buys and costs.',
  cards: [
    {
      title: 'Decoder',
      body: (
        <Pick
          head={['', 'Streams', 'Knows its text', 'Used by']}
          rows={[
            ['CTC', 'yes', 'no: one frame at a time', 'Parakeet CTC'],
            ['RNN-T', 'yes', 'yes', 'Nemotron streaming'],
            ['TDT', 'yes, and skips frames', 'yes', 'Parakeet v2, v3'],
            ['Encoder-decoder', 'no: whole window', 'yes, like a language model', 'Whisper, Canary'],
          ]}
        />
      ),
      see: see('alignment/encoder-decoder', 12, 'Four ways compared'),
      practice: 'live-captions',
    },
    {
      title: 'Greedy, beam or language model',
      body: (
        <>
          Start greedy. Use the smallest beam that gives the same answers as a big one. Add a language model when errors are ones any reader would spot, and tune its weight: too much overrules the sound.
        </>
      ),
      see: see('alignment/ctc-decoding', 11, 'A light weight fixes "sad"; a heavy one breaks "cat"'),
    },
    {
      title: 'Characters or subword pieces',
      body: (
        <Pick
          head={['', 'Pick it when', 'Watch out']}
          rows={[
            ['Characters', 'one script, small data, 4× frames', 'long sequences, fast speech overflows 8× frames'],
            ['BPE pieces', '8× frames, many languages or scripts', 'vocabulary size is a choice: Parakeet v3 uses 8 192'],
          ]}
        />
      ),
      see: see('text/tokenizers', 7, 'Compare all three'),
      practice: 'too-few-frames',
    },
    {
      title: 'Fine-tune or from scratch',
      body: (
        <Pick
          head={['', 'Pick it when', 'Cost (est.)']}
          rows={[
            ['Fine-tune', 'a strong open model is close to your task', 'sfs-indic: $50 to $2.1k'],
            ['From scratch, small', 'you want to own every line', 'sfs-tiny: under $20'],
            ['From scratch, big', 'no base model fits, and you have open data and a sponsor', 'sfs-multilingual: $2k to $35k'],
          ]}
        />
      ),
      see: see('case-studies/indic', 11, 'What sfs-indic will do'),
    },
    {
      title: 'Base model for a language',
      body: <>First the hard rules: open weights, a licence that allows your use, the language in its data and tokenizer. Only then compare WER, on the same leaderboard version, then on your own audio.</>,
      see: see('case-studies/parakeet', 11, '25 languages, one tokenizer'),
      practice: 'hindi-call-centre',
    },
    {
      title: 'Which data',
      body: <>Licence first, then hours, then labels: human, model or captions. A filtered smaller set often beats a larger noisy one.</>,
      see: see('data/datasets', 5, 'Licences decide what you can do'),
    },
    {
      title: 'Filter strictness',
      body: <>Every check throws away audio. Agreement between two models keeps the cleanest labels and drops the most. Pick the point your training budget can afford.</>,
      see: see('data/filtering', 7, 'All the filters together'),
      practice: 'pseudo-repeats',
    },
    {
      title: 'Language sampling α',
      body: <>1 keeps the natural mix. 0 gives every language the same share. Around 0.5 lifts small languages without replaying them to death.</>,
      see: see('data/multilingual-balance', 8, 'Choose α'),
      practice: 'tamil-temperature',
    },
    {
      title: 'Subsampling factor',
      body: (
        <Pick
          head={['', 'Frames / s', 'Used by', 'Watch out']}
          rows={[
            ['2×', '50', 'Whisper', 'many attention pairs'],
            ['4×', '25', 'Conformer, sfs', 'long audio is costly'],
            ['8×', '12.5', 'FastConformer, Parakeet', 'write pieces, not letters'],
          ]}
        />
      ),
      see: see('encoders/subsampling', 12, 'What real models use'),
      practice: 'short-words',
    },
    {
      title: 'Full or limited attention',
      body: <>Full attention for clips of minutes. Limited context for recordings of an hour or more: on an A100 80GB it takes Parakeet v3 from 24 minutes to 3 hours.</>,
      see: see('encoders/fastconformer', 12, 'What NVIDIA reports'),
      practice: 'hour-full-attention',
    },
    {
      title: 'Batching',
      body: (
        <Pick
          head={['', 'Padding', 'Order']}
          rows={[
            ['Random', 'about half', 'varied'],
            ['Sorted', 'least', 'the same every epoch'],
            ['Buckets', 'about a tenth', 'shuffled: use this'],
          ]}
        />
      ),
      see: see('training/bucketing', 6, 'Why not just sort?'),
      practice: 'padding-half',
    },
    {
      title: 'Against forgetting',
      body: (
        <Pick
          head={['', 'Keeps old languages by', 'Costs']}
          rows={[
            ['Replay', 'keeping them in the loss', 'compute per step'],
            ['Lower rate', 'moving the encoder less', 'more steps'],
            ['Freeze', 'not moving it at all', 'no new features'],
          ]}
        />
      ),
      see: see('training/fine-tuning', 11, 'Mix the fixes'),
      practice: 'forgot-spanish',
    },
    {
      title: 'Adding tokens',
      body: (
        <Pick
          head={['', 'Old languages', 'Needs']}
          rows={[
            ['Swap', 'lost', 'nothing more'],
            ['Aggregate', 'kept', 'a language tag on every clip'],
            ['Merge', 'kept, same ids', 'old rows copied back'],
          ]}
        />
      ),
      see: see('build/finetune-parakeet', 3, 'Three ways to add tokens'),
      practice: 'latin-hindi',
    },
    {
      title: 'Chunk size',
      body: <>Short chunks answer fast and make more mistakes. Keep the left context, add a little lookahead, and take the smallest delay whose errors you accept.</>,
      see: see('ship/streaming', 9, 'Trade delay for errors'),
      practice: 'caption-lag',
    },
    {
      title: 'int8 or ONNX',
      body: <>int8 for a smaller download. ONNX for speed. Whether int8 is also faster depends on the processor, so time every version where it will run.</>,
      see: see('ship/quantization', 9, 'Measured on a laptop'),
      practice: 'int8-not-faster',
    },
  ],
}

export const failuresSheet: Sheet = {
  id: 'failure-modes',
  title: 'Failure modes',
  kind: 'course',
  intro: 'Symptom, cause, fix. Each card links to the lesson step that explains it, and most to a practice scenario.',
  cards: [
    {
      title: 'Whistles after downsampling',
      body: <Fail cause="High frequencies folded below the new Nyquist frequency." fix="Low-pass filter first, then drop samples. Use a resampler." />,
      see: see('sound/sampling', 7, 'A filter stops the whistle from folding'),
      practice: 'phone-aliasing',
    },
    {
      title: 'Quick sounds blur together',
      body: <Fail cause="Feature windows are too long." fix="25 ms windows every 10 ms." />,
      see: see('sound/spectrograms', 9, 'Short windows sharpen time and blur pitch'),
      practice: 'window-length',
    },
    {
      title: 'A pretrained model writes nonsense',
      body: <Fail cause="Your features differ from its training features: rate, window, or mel bins." fix="Match them exactly, or use the model’s own processor." />,
      see: see('sound/mel-features', 12, 'A model reads 80 numbers every 10 ms'),
      practice: 'mel-mismatch',
    },
    {
      title: 'WER jumps after a data refresh',
      body: <Fail cause="Same letters stored as different Unicode sequences." fix="NFC on references and outputs, then language rules." />,
      see: see('text/normalization', 8, 'One letter, two spellings'),
      practice: 'hindi-nukta',
    },
    {
      title: 'Your WER is far from a published one',
      body: <Fail cause="Different normaliser, test set or averaging." fix="Same normaliser on both sides, corpus WER, same test set and version." />,
      see: see('text/normalization', 11, 'Compare like with like'),
      practice: 'wer-mismatch',
    },
    {
      title: 'Loss rises, then NaN',
      body: <Fail cause="Learning rate too big for the surface." fix="Lower it, add warmup, keep gradient clipping as a net." />,
      see: see('learning/training-loop', 8, 'Pick the learning rate'),
      practice: 'loss-nan',
    },
    {
      title: 'Validation gets worse while training improves',
      body: <Fail cause="Overfitting: the model memorises training clips." fix="Keep the best validation checkpoint. More, more varied data." />,
      see: see('learning/overfitting', 8, 'Stop at the right time'),
      practice: 'overfit',
    },
    {
      title: 'Long audio runs out of memory',
      body: <Fail cause="Full attention grows with the square of the frames." fix="Shrink frames 8× and limit each frame’s context." />,
      see: see('learning/attention', 12, 'The cost of long audio'),
      practice: 'attention-memory',
    },
    {
      title: 'Double letters vanish',
      body: <Fail cause="Blanks removed before repeats were merged." fix="Merge repeats, then drop blanks." />,
      see: see('alignment/ctc', 4, 'Merge repeats, then drop blanks'),
      practice: 'ctc-helo',
    },
    {
      title: 'Infinite CTC loss',
      body: <Fail cause="More symbols than frames: no path fits." fix="Subword pieces, or less frame shrinking." />,
      see: see('alignment/alignment-problem', 9, 'Silence and double letters need a blank'),
      practice: 'too-few-frames',
    },
    {
      title: 'Text over silence',
      body: <Fail cause="An encoder-decoder hallucinates when there is nothing to hear." fix="Voice activity detection before decoding. Phrase filters as backup." />,
      see: see('alignment/encoder-decoder', 5, 'Writing over silence'),
      practice: 'whisper-silence',
    },
    {
      title: 'Short words vanish',
      body: <Fail cause="Time shrunk so far that symbols outnumber frames." fix="8× at most, with subword pieces." />,
      see: see('encoders/subsampling', 11, 'How far can you shrink?'),
      practice: 'short-words',
    },
    {
      title: 'Looping or invented labels',
      body: <Fail cause="The teacher model looped or invented text." fix="Repeated n-gram, long word and known-phrase checks, character rate." />,
      see: see('data/filtering', 1, 'What bad labels look like'),
      practice: 'pseudo-repeats',
    },
    {
      title: 'Labels in the wrong language',
      body: <Fail cause="One pass with the language guessed." fix="Pass 1 language ID, pass 2 with it fixed, check against the source." />,
      see: see('data/pseudo-labelling', 4, 'Two passes: language first'),
      practice: 'labels-weak-point',
    },
    {
      title: 'A small language is ignored',
      body: <Fail cause="Natural sampling: it gets its tiny share of every batch." fix="Temperature sampling, α near 0.5." />,
      see: see('data/multilingual-balance', 2, 'Natural sampling'),
      practice: 'tamil-temperature',
    },
    {
      title: 'Out of memory at the first step',
      body: <Fail cause="Activations of a big batch of long clips." fix="Cap each batch by seconds. Turn on bf16." />,
      see: see('training/memory', 6, 'Activations'),
      practice: 'oom-batch',
    },
    {
      title: 'Half of every batch is padding',
      body: <Fail cause="Random batches of mixed lengths." fix="Bucket by length, shuffle the batch order." />,
      see: see('training/bucketing', 2, 'Count the waste'),
      practice: 'padding-half',
    },
    {
      title: 'An old language got worse',
      body: <Fail cause="Fine-tuning on the new language alone moved the shared encoder." fix="Replay old data in every batch. Smaller steps." />,
      see: see('training/fine-tuning', 6, 'Why it forgets'),
      practice: 'forgot-spanish',
    },
    {
      title: 'Great test WER, unhappy users',
      body: <Fail cause="Test clips leaked into training, or the test set is nothing like real use." fix="Trace every training source. Test on held-out sets that match your audio." />,
      see: see('learning/overfitting', 3, 'Hold some data out'),
      practice: 'eval-weak-point',
    },
    {
      title: 'Card and leaderboard disagree',
      body: <Fail cause="The leaderboard changed its test sets." fix="Compare only within one leaderboard version." />,
      see: see('case-studies/parakeet', 12, 'Read the results carefully'),
      practice: 'card-vs-leaderboard',
    },
    {
      title: 'The GPU bill doubled',
      body: <Fail cause="A pod kept running after training ended." fix="--max-hours on every pod. Check the Pods page before you leave." />,
      see: see('build/runpod', 12, 'Stop paying'),
      practice: 'runpod-bill',
    },
    {
      title: 'You beat the leaderboard',
      body: <Fail cause="Different test sets, normaliser or formula." fix="Run the baselines yourself on your clips." />,
      see: see('build/evaluate', 11, 'Compare fairly'),
      practice: 'beat-leaderboard',
    },
    {
      title: 'A new script comes out wrong',
      body: <Fail cause="The tokenizer has no pieces for it, so its words are <unk>." fix="Append the new pieces. Copy the old rows back." />,
      see: see('build/finetune-parakeet', 2, 'No Indian-script pieces'),
      practice: 'latin-hindi',
    },
    {
      title: 'Captions lag seconds behind',
      body: <Fail cause="Long chunks and lookahead: the delay is half a chunk plus the lookahead." fix="Shorter chunks. Keep the left context." />,
      see: see('ship/streaming', 8, 'A fixed delay'),
      practice: 'caption-lag',
    },
    {
      title: 'int8 is no faster',
      body: <Fail cause="Speed depends on the processor’s integer instructions." fix="Try ONNX. Time every version on the target machine." />,
      see: see('ship/quantization', 9, 'Measured on a laptop'),
      practice: 'int8-not-faster',
    },
  ],
}

export const courseSheets: Sheet[] = [numbersSheet, pickSheet, failuresSheet]
