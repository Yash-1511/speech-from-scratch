import { see } from '../practice/shared/see'
import { Cite } from '../ui'
import type { Sheet } from './types'

/**
 * One sheet per finished module. Each card restates one key idea from a lesson
 * step and links to it. Numbers come from docs/research/ through the lessons.
 */
export const moduleSheets: Sheet[] = [
  {
    id: 'sound',
    title: 'Sound',
    kind: 'module',
    module: 'sound',
    intro: 'From air pressure to the log-mel picture every speech model reads.',
    cards: [
      {
        title: 'Sound is a list of numbers',
        body: (
          <>
            Sound is air pressure changing over time. A microphone and a sampler measure it at evenly spaced moments. Speech models start from 16&nbsp;000 numbers for every second.
          </>
        ),
        see: see('sound/what-is-sound', 8, 'Each dot is one number'),
      },
      {
        title: 'Loud and high',
        body: <>The height of the swing is loudness. How often it repeats is pitch, measured in hertz (Hz): cycles per second.</>,
        see: see('sound/what-is-sound', 9, 'Louder is a bigger swing, not a higher note'),
      },
      {
        title: 'The Nyquist frequency',
        body: <>A sample rate keeps every frequency below half of itself. Anything higher folds back and pretends to be a lower sound. This is aliasing.</>,
        rule: 'keep f < R / 2',
        see: see('sound/sampling', 5, 'Half the sample rate is the limit'),
        practice: 'phone-aliasing',
      },
      {
        title: 'Filter before you sample',
        body: <>Remove everything above the new Nyquist frequency first, then sample or drop samples. A good resampler does both.</>,
        see: see('sound/sampling', 7, 'A filter stops the whistle from folding'),
        practice: 'phone-aliasing',
      },
      {
        title: 'Bit depth',
        body: <>How finely each sample is measured. Each bit doubles the number of levels. Too few bits add hiss, 16 bits make it too quiet to matter.</>,
        see: see('sound/sampling', 8, 'Each sample is rounded to a level'),
      },
      {
        title: 'Sum of sines',
        body: <>Any sound is a sum of sine waves. The Fourier transform, computed with the FFT, finds how much of each frequency a stretch of sound holds.</>,
        see: see('sound/frequencies', 9, 'The FFT runs the test for every frequency'),
      },
      {
        title: 'Spectrogram',
        body: <>Slice the sound into short windows, take the spectrum of each, stack them. Time runs right, pitch runs up, stronger colour means more energy.</>,
        see: see('sound/spectrograms', 4, 'Slide the window and stack the bars'),
      },
      {
        title: 'Window length is a trade',
        body: <>Short windows give sharp timing and blurred pitch. Long windows give sharp pitch and blurred timing. Speech uses 25&nbsp;ms windows every 10&nbsp;ms.</>,
        see: see('sound/spectrograms', 9, 'Short windows sharpen time and blur pitch'),
        practice: 'window-length',
      },
      {
        title: 'The mel scale',
        body: <>Above about 1&nbsp;000&nbsp;Hz ears hear ratios, not differences. Mel bands are narrow at the bottom and wide at the top, like the ear.</>,
        see: see('sound/mel-features', 6, 'The mel scale makes equal steps sound equal'),
      },
      {
        title: 'Log-mel features',
        body: (
          <>
            Window, FFT, mel filters, log. The result is 80 numbers every 10&nbsp;ms, 100 frames a second. Whisper large-v3 and large-v3-turbo use 128 bands instead.
          </>
        ),
        rule: '16 kHz · 25 ms / 10 ms · 80 mel · log',
        see: see('sound/mel-features', 12, 'A model reads 80 numbers every 10 ms'),
        practice: 'mel-mismatch',
      },
    ],
    sources: <>Whisper front end and mel bins: <Cite bare to={['models:W1', 'models:W3']} /></>,
  },
  {
    id: 'text',
    title: 'Text',
    kind: 'module',
    module: 'text',
    intro: 'Choosing one written form, one vocabulary, and one honest way to count mistakes.',
    cards: [
      {
        title: 'One written form',
        body: <>“Dr. Smith paid $5” and “doctor smith paid five dollars” are both right. A normaliser is a list of rules that removes differences in writing, not in meaning.</>,
        see: see('text/normalization', 3, 'Guess the WER after four rules'),
      },
      {
        title: 'Normalise both sides',
        body: <>Run the same normaliser on the reference and on the model output, then compare. A WER means nothing without the normaliser behind it.</>,
        see: see('text/normalization', 4, 'Apply the rules'),
        practice: 'wer-mismatch',
      },
      {
        title: 'NFC first',
        body: <>Text that looks the same can be stored as different code points, such as ज़ as one character or as ज plus a nukta. Unicode NFC makes them equal.</>,
        see: see('text/normalization', 8, 'One letter, two spellings'),
        practice: 'hindi-nukta',
      },
      {
        title: 'Do not normalise too much',
        body: <>A rule is safe only if it never merges two words that mean different things. Dropping the nukta turns राज़ (secret) into राज (rule).</>,
        see: see('text/normalization', 9, 'Too many rules merge different words'),
      },
      {
        title: 'Characters, words or pieces',
        body: <>Characters: tiny vocabulary, long sequences. Words: short sequences, huge vocabulary, unknown words. Subword pieces sit in between, with nothing unknown.</>,
        see: see('text/tokenizers', 7, 'Compare all three'),
      },
      {
        title: 'BPE',
        body: <>Byte-pair encoding repeats one step: find the most common pair of neighbours and merge it. The number of merges sets the vocabulary size.</>,
        see: see('text/tokenizers', 8, 'One merge at a time'),
      },
      {
        title: 'One vocabulary, many scripts',
        body: <>One BPE vocabulary can hold pieces from many scripts, so one model can write many languages. Parakeet v3 shares 8&nbsp;192 pieces across 25 languages.</>,
        see: see('text/tokenizers', 10, 'One vocabulary, two scripts'),
      },
      {
        title: 'Word error rate',
        body: <>Line the words up first, then count the fewest substitutions, deletions and insertions that turn the reference into the output.</>,
        rule: 'WER = (S + D + I) / N',
        see: see('text/wer', 2, 'Three kinds of mistake'),
      },
      {
        title: 'WER is not a percentage',
        body: <>Extra words count as insertions, so a model that writes too much can score above 100%.</>,
        see: see('text/wer', 9, 'Edit the output'),
      },
      {
        title: 'CER',
        body: <>The same edit count on characters. It gives partial credit for a word that is almost right, and suits languages without clear word breaks.</>,
        see: see('text/wer', 11, 'Count characters instead'),
      },
      {
        title: 'Add up, then divide',
        body: <>Corpus WER sums errors and words over the whole test set, then divides once. Averaging per-clip WER lets short clips swing the result.</>,
        see: see('text/wer', 12, 'Add up before you divide'),
      },
    ],
  },
  {
    id: 'learning',
    title: 'How models learn',
    kind: 'module',
    module: 'learning',
    intro: 'Weighted sums and bends, a loss, a slope, and a step downhill.',
    cards: [
      {
        title: 'A neuron',
        body: <>A weighted sum of its inputs plus a bias. Its border, where the sum is zero, is a straight line. Learning means finding good weights.</>,
        rule: 'y = w · x + b',
        see: see('learning/neural-networks', 3, 'One neuron'),
      },
      {
        title: 'Add a bend',
        body: <>Without an activation such as ReLU or tanh, any stack of layers is one straight line. With a bend between layers, borders can curve.</>,
        see: see('learning/neural-networks', 8, 'Add a bend'),
      },
      {
        title: 'The loss',
        body: <>One number that says how wrong the guesses are. Training pushes it down.</>,
        see: see('learning/training-loop', 2, 'Measure: the loss'),
      },
      {
        title: 'One step downhill',
        body: <>The slope of the loss says which way to move each weight. Backpropagation computes every slope in one pass.</>,
        rule: 'w ← w − learning rate × slope',
        see: see('learning/training-loop', 4, 'Nudge: one step downhill'),
      },
      {
        title: 'The learning rate',
        body: <>Too small wastes time. Too big jumps across the valley and the loss grows, often until it becomes NaN.</>,
        see: see('learning/training-loop', 8, 'Pick the learning rate'),
        practice: 'loss-nan',
      },
      {
        title: 'Warm up, then slow down',
        body: <>Small steps while the weights are random, full steps in the middle, small steps to settle. <code>sfs.train</code> warms up for 1&nbsp;000 steps, then follows a cosine.</>,
        see: see('learning/training-loop', 12, 'Warm up, then slow down'),
      },
      {
        title: 'Hold data out',
        body: <>Train on one set, choose settings on a second, report on a third. Never let them overlap.</>,
        see: see('learning/overfitting', 3, 'Hold some data out'),
        practice: 'eval-weak-point',
      },
      {
        title: 'Overfitting and early stopping',
        body: <>When training loss falls and validation loss rises, the model is memorising. Keep the checkpoint with the lowest validation loss.</>,
        see: see('learning/overfitting', 8, 'Stop at the right time'),
        practice: 'overfit',
      },
      {
        title: 'Attention',
        body: <>Each frame scores every other frame (query · key), softmax turns scores into shares, and the frame takes that share of each value.</>,
        rule: 'out = Σ softmax(q · k) × v',
        see: see('learning/attention', 8, 'Borrow the values'),
      },
      {
        title: 'Attention cost',
        body: <>One score per pair of frames, so cost grows with the square of the length. Encoders shrink the frame rate first. FastConformer shrinks it 8×.</>,
        see: see('learning/attention', 12, 'The cost of long audio'),
        practice: 'attention-memory',
      },
    ],
  },
  {
    id: 'alignment',
    title: 'Turning sound into text',
    kind: 'module',
    module: 'alignment',
    intro: 'Hundreds of frames, a few letters, and three ways to line them up.',
    cards: [
      {
        title: 'The alignment problem',
        body: <>Training data pairs audio with text but never says which frame is which letter. Every speech model has to solve that.</>,
        see: see('alignment/alignment-problem', 1, '400 frames, 12 letters, no map'),
      },
      {
        title: 'The blank',
        body: <>A symbol that means “no new letter here”. It covers silence and separates a repeated letter, as in “hello”.</>,
        see: see('alignment/alignment-problem', 9, 'Silence and double letters need a blank'),
      },
      {
        title: 'CTC collapse',
        body: <>CTC predicts a letter or a blank for every frame. To read the text, merge repeats, then drop blanks. In that order.</>,
        rule: 'h h e ∅ l l ∅ l o → hello',
        see: see('alignment/ctc', 4, 'Merge repeats, then drop blanks'),
        practice: 'ctc-helo',
      },
      {
        title: 'CTC loss',
        body: <>The chance of a text is the sum over every frame path that collapses to it. A lattice adds them all in one pass.</>,
        see: see('alignment/ctc', 11, 'A lattice adds every path in one pass'),
        practice: 'too-few-frames',
      },
      {
        title: 'Decoding CTC',
        body: <>Greedy takes the best symbol per frame. Prefix beam search adds up the paths behind each prefix and keeps a few. A language model adds a weighted text score.</>,
        see: see('alignment/ctc-decoding', 6, 'Beam search keeps the best two answers'),
      },
      {
        title: 'RNN-Transducer',
        body: <>An encoder for sound, a prediction network for the text so far, a joint network to decide. Each choice knows what was already written.</>,
        see: see('alignment/transducer', 2, 'A second network remembers the text'),
      },
      {
        title: 'Streaming',
        body: <>A transducer writes each token as soon as its sound arrives, when the encoder only looks back or a short way ahead.</>,
        see: see('alignment/transducer', 9, 'Text while you talk'),
        practice: 'live-captions',
      },
      {
        title: 'TDT',
        body: <>The Token-and-Duration Transducer also predicts how many frames to skip. Up to 2.82× faster inference than a standard transducer. Parakeet uses it.</>,
        see: see('alignment/tdt', 2, 'Predict a duration too'),
      },
      {
        title: 'Encoder-decoder',
        body: <>An encoder listens, a decoder writes like a language model while looking back at the audio. Prompt tokens pick the language and the job.</>,
        see: see('alignment/encoder-decoder', 2, 'Encoder and decoder'),
      },
      {
        title: 'Hallucination',
        body: <>Text the audio does not contain. A decoder with nothing to hear can still write something fluent and likely.</>,
        see: see('alignment/encoder-decoder', 5, 'Writing over silence'),
        practice: 'whisper-silence',
      },
      {
        title: 'Which decoder',
        body: <>CTC for speed, transducers for streaming, encoder-decoders for language-heavy tasks such as translation.</>,
        see: see('alignment/encoder-decoder', 12, 'Four ways compared'),
      },
    ],
  },
  {
    id: 'encoders',
    title: 'Encoders',
    kind: 'module',
    module: 'encoders',
    intro: 'Fewer, richer frames: shrink time, let every frame borrow from the rest, and keep long audio affordable.',
    cards: [
      {
        title: 'Too many frames',
        body: <>Features arrive at 100 frames a second. Attention compares every pair, so 10&nbsp;s is a million pairs, and twice the audio is four times the pairs.</>,
        see: see('encoders/subsampling', 1, 'Too many frames'),
      },
      {
        title: 'Strided convolution',
        body: <>A 3 × 3 kernel that jumps 2 cells at a time halves both time and frequency. The patches overlap, so no frame is ignored.</>,
        rule: 'stride 2 → half the frames',
        see: see('encoders/subsampling', 4, 'Stride 2 skips every other cell'),
      },
      {
        title: 'Subsampling factor',
        body: <>Two stride-2 layers give 4×, three give 8×. Attention pairs drop by the square of the factor.</>,
        rule: 'pairs ÷ f²',
        see: see('encoders/subsampling', 8, 'Change the factor'),
      },
      {
        title: 'How far can you shrink?',
        body: <>CTC needs a frame for every symbol, plus a blank between two equal ones. Shrink too far and fast speech loses letters. Whisper uses 2×, the Conformer 4×, FastConformer 8×.</>,
        see: see('encoders/subsampling', 11, 'How far can you shrink?'),
        practice: 'short-words',
      },
      {
        title: 'The Transformer block',
        body: <>Self-attention lets each frame borrow from every other frame. A feed-forward layer then works on each frame alone: widen, bend, squeeze.</>,
        rule: 'out = x + sublayer(norm(x))',
        see: see('encoders/transformer-encoder', 9, 'Skips let the input through'),
      },
      {
        title: 'Positions',
        body: <>Attention alone cannot tell order. Position encodings stamp each frame with where it sits. The Conformer scores distance instead, so a pattern works anywhere in the clip.</>,
        see: see('encoders/conformer', 10, 'Positions by distance'),
      },
      {
        title: 'The Conformer',
        body: <>Attention sees the whole utterance, convolution sees the neighbourhood. Every Conformer block has both. Parakeet, Canary and IndicConformer are built from them.</>,
        rule: 'FF ½ → attention → conv → FF ½ → norm',
        see: see('encoders/conformer', 5, 'The macaron sandwich'),
      },
      {
        title: 'Limited context',
        body: <>Each frame scores only a window of neighbours, so cost grows in a straight line with length. Stacked layers still connect distant frames.</>,
        see: see('encoders/fastconformer', 3, 'Score only a band of neighbours'),
        practice: 'hour-full-attention',
      },
      {
        title: 'Long audio',
        body: <>FastConformer shrinks 8× and is 2.8× faster than Conformer. On an A100 80GB, Parakeet v3 reads up to 24 minutes with full attention and up to 3 hours with local attention.</>,
        see: see('encoders/fastconformer', 12, 'What NVIDIA reports'),
        practice: 'hour-full-attention',
      },
    ],
    sources: <>Subsampling factors, FastConformer and Parakeet v3 limits: <Cite bare to={['models:W1', 'models:P6', 'models:P1']} /></>,
  },
  {
    id: 'data',
    title: 'Data at scale',
    kind: 'module',
    module: 'data',
    intro: 'Finding hours you are allowed to use, labelling them, throwing out the bad ones, and mixing languages fairly.',
    cards: [
      {
        title: 'Labelled is scarce',
        body: <>Unlabelled audio is plentiful. Audio with a transcript is the scarce part, and the biggest open sets are labelled by a model or by web captions.</>,
        see: see('data/datasets', 4, 'Only 1.8K hours come with words'),
      },
      {
        title: 'Licence first',
        body: <>Check hours, languages, licence and size before you download. A large dataset you cannot use is worth nothing to a product.</>,
        see: see('data/datasets', 5, 'Licences decide what you can do'),
      },
      {
        title: 'Indian data',
        body: <>Common Voice 27.0 has 15.7 validated hours of Hindi. AI4Bharat’s IndicVoices, Shrutilipi and Kathbath add up to about 19.3K labelled hours.</>,
        see: see('data/datasets', 10, 'Indian data lives at AI4Bharat'),
        practice: 'eval-weak-point',
      },
      {
        title: 'Manifest',
        body: <>One JSON line per utterance: audio path, duration, transcript, language. Every dataset reaches the model through one.</>,
        rule: '{"audio_filepath": …, "duration": 4.2, "text": …}',
        see: see('data/manifests', 2, 'One line per utterance'),
      },
      {
        title: 'Forced alignment',
        body: <>With the text known, a CTC model finds when each word was spoken. Cut only in the gaps between words, so every piece keeps an exact transcript.</>,
        see: see('data/forced-alignment', 6, 'Cut at the gaps'),
      },
      {
        title: 'Pseudo-labelling',
        body: <>A teacher model transcribes unlabelled audio. Name the language in pass 1, transcribe with it fixed in pass 2, then filter.</>,
        see: see('data/pseudo-labelling', 4, 'Two passes: language first'),
        practice: 'labels-weak-point',
      },
      {
        title: 'Filters',
        body: <>Language ID, 4 to 30 characters a second, an allowed character set, repeated phrases, known invented phrases, and agreement with a second model.</>,
        see: see('data/filtering', 7, 'All the filters together'),
        practice: 'pseudo-repeats',
      },
      {
        title: 'Less data, lower WER',
        body: <>Granary v1 kept 60.7% of its audio. A model on 14k filtered hours matched or beat one on 23.5k unfiltered hours.</>,
        see: see('data/filtering', 12, 'Less data, lower WER'),
      },
      {
        title: 'Temperature sampling',
        body: <>Sample each language with weight hours^α. α = 1 drowns small languages, α = 0 replays them until memorised. Parakeet v3 used 0.5.</>,
        rule: 'p_i ∝ n_i ^ α',
        see: see('data/multilingual-balance', 7, 'Temperature sampling'),
        practice: 'tamil-temperature',
      },
    ],
    sources: <Cite bare to={['datasets:D1', 'datasets:D2', 'datasets:D5', 'granary:G1', 'granary:G5', 'models:P7']} />,
  },
  {
    id: 'training',
    title: 'Training at scale',
    kind: 'module',
    module: 'training',
    intro: 'Clips that differ every epoch, batches without padding, memory that fits, many GPUs, and new languages without forgetting.',
    cards: [
      {
        title: 'SpecAugment',
        body: <>Hide random bands of frequency and short spans of time. Each mask is easy to work around, so the model learns to use everything.</>,
        see: see('training/augmentation', 5, 'Mask it yourself'),
      },
      {
        title: 'Noise and speed',
        body: <>Mix in noise at a random level and change the speed. Augmentation is fresh every epoch and switched off at test time.</>,
        see: see('training/augmentation', 10, 'Different every epoch'),
      },
      {
        title: 'Padding',
        body: <>A batch is a rectangle as long as its longest clip. Shuffled clips from 1 to 20&nbsp;s waste about half of every batch on padding.</>,
        see: see('training/bucketing', 2, 'Count the waste'),
        practice: 'padding-half',
      },
      {
        title: 'Bucketing',
        body: <>Sort by length with a little noise, cut batches, shuffle their order. Padding falls to about a tenth. Cap each batch by seconds, not by clips.</>,
        rule: 'LengthBucketSampler(durations, batch_seconds=120)',
        see: see('training/bucketing', 6, 'Why not just sort?'),
        practice: 'padding-half',
      },
      {
        title: '16 bytes per parameter',
        body: <>Weights, gradients and AdamW’s two running averages. sfs base, 109M parameters, needs about 1.7&nbsp;GB before a single clip.</>,
        rule: '4 + 4 + 8 = 16 bytes',
        see: see('training/memory', 5, 'Optimiser state'),
      },
      {
        title: 'Activations fill the GPU',
        body: <>The numbers saved for the backward pass grow with batch size, clip length and depth. They are usually the biggest part, so shrink the batch first.</>,
        see: see('training/memory', 6, 'Activations'),
        practice: 'oom-batch',
      },
      {
        title: 'bf16',
        body: <>16 bits with fp32’s range and less precision. Mixed precision keeps the weights in fp32 and cuts the saved activations to about 0.65 of their size.</>,
        see: see('training/memory', 10, 'Half the bits: bf16'),
        practice: 'oom-batch',
      },
      {
        title: 'Data parallel',
        body: <>Every GPU holds the whole model and gets its own slice of the batch. Gradients are averaged before each step, so the copies stay identical.</>,
        rule: 'copy → split → average → step',
        see: see('training/multi-gpu', 8, 'Average them'),
      },
      {
        title: 'Self-supervised pretraining',
        body: <>Hide spans of audio and make the encoder predict what was there. It learns from audio with no transcript, then fine-tunes on a little text.</>,
        see: see('training/pretraining', 9, 'Then fine-tune'),
      },
      {
        title: 'Catastrophic forgetting',
        body: <>Fine-tune on a new language alone and the shared encoder moves. The old languages’ heads now read it wrongly.</>,
        see: see('training/fine-tuning', 6, 'Why it forgets'),
        practice: 'forgot-spanish',
      },
      {
        title: 'Three fixes',
        body: <>Mix old data into every batch, take smaller steps, or freeze the encoder. Each limits forgetting, at a cost in compute, time or flexibility.</>,
        see: see('training/fine-tuning', 11, 'Mix the fixes'),
        practice: 'forgot-spanish',
      },
    ],
    sources: <>GPU memory: <Cite bare to={['compute:R1']} />. Activation sizes measured on sfs Conformer blocks in the module 7 notebook</>,
  },
  {
    id: 'case-studies',
    title: 'How the labs did it',
    kind: 'module',
    module: 'case-studies',
    intro: 'Whisper, Parakeet, Indian-language ASR and closed models: what is public and how to read their numbers.',
    cards: [
      {
        title: 'Whisper bet on quantity',
        body: <>680&nbsp;000 hours of audio with transcripts from the internet, lightly filtered, teaching English ASR, multilingual ASR and translation at once.</>,
        see: see('case-studies/whisper', 1, 'Bet on quantity'),
      },
      {
        title: 'Whisper’s design',
        body: <>An encoder-decoder that reads 30-second windows. Special tokens at the start choose language, task and timestamps.</>,
        see: see('case-studies/whisper', 5, 'The prompt picks the job'),
      },
      {
        title: 'Whisper sizes',
        body: <>From tiny (39M parameters) to large (1&nbsp;550M). turbo has 809M: large-v3 with a 4-layer decoder.</>,
        see: see('case-studies/whisper', 6, 'Six sizes'),
      },
      {
        title: 'Parakeet is fast',
        body: <>FastConformer shrinks frames 8× instead of 4×: 2.8× faster than Conformer. TDT skips frames while writing: up to 2.82× faster than a standard transducer.</>,
        see: see('case-studies/parakeet', 5, 'FastConformer: fewer frames'),
      },
      {
        title: 'Parakeet’s recipe',
        body: <>About 660k hours of Granary pseudo-labels plus about 10k human hours. 150&nbsp;000 steps on 128 A100s, then a short stage on clean data.</>,
        see: see('case-studies/parakeet', 9, 'Training in two stages'),
      },
      {
        title: 'Languages live in the data',
        body: <>Parakeet v3 knows 25 European languages through one 8&nbsp;192-piece tokenizer. It covers no Indian language.</>,
        see: see('case-studies/parakeet', 11, '25 languages, one tokenizer'),
        practice: 'hindi-call-centre',
      },
      {
        title: 'Name the version',
        body: <>Parakeet v3’s card says 6.34 English WER, leaderboard v1.18.2 says 7.04: the test sets changed. Quote the version with every number.</>,
        see: see('case-studies/parakeet', 12, 'Read the results carefully'),
        practice: 'card-vs-leaderboard',
      },
      {
        title: 'Hindi today',
        body: <>Best open model on the leaderboard’s Hindi tab: IndicConformer-600M, 8.78 WER, MIT licence. whisper-large-v3 scores 29.86.</>,
        see: see('case-studies/indic', 10, 'The Hindi leaderboard'),
        practice: 'hindi-call-centre',
      },
      {
        title: 'Closed weights',
        body: <>Sarvam reports 19.31% WER for Saaras v3 on IndicVoices, but its weights are not public and it is not on the shared leaderboard.</>,
        see: see('case-studies/indic', 8, 'Sarvam: strong numbers, closed weights'),
      },
      {
        title: 'Two averages',
        body: <>ElevenLabs averages Scribe’s WER per clip. That is not comparable with corpus WER from papers and leaderboards.</>,
        see: see('case-studies/closed-models', 5, 'One clip, two averages'),
      },
      {
        title: 'APIs can disappear',
        body: <>OpenAI’s <code>whisper-1</code> and <code>gpt-4o-*-transcribe</code> API models shut down on 2027-02-26. The open Whisper weights are not affected.</>,
        see: see('case-studies/closed-models', 10, 'APIs can disappear'),
      },
    ],
    sources: <Cite bare to={['models:W1', 'models:P1', 'models:A1', 'leaderboard:L1', 'granary:G5']} />,
  },
  {
    id: 'build',
    title: 'Build your model',
    kind: 'module',
    module: 'build',
    intro: 'Prove the run on a laptop, rent a GPU without waste, teach Parakeet new languages, and score the result honestly.',
    cards: [
      {
        title: 'Five parts, one run',
        body: <>Manifest, features, model, CTC loss, checkpoint. A checkpoint carries everything needed to resume or to transcribe.</>,
        see: see('build/build-tiny', 1, 'Five parts, one run'),
      },
      {
        title: 'Overfit first',
        body: <>Make the model memorise 40 clips on a laptop. It proves the code learns. It says nothing about new speech.</>,
        see: see('build/build-tiny', 6, 'Overfit 40 clips first'),
      },
      {
        title: 'Pods and volumes',
        body: <>A pod is a rented GPU computer, and its container disk is wiped on every stop. Keep the repo, data and checkpoints on a network volume at <code>/workspace</code>.</>,
        see: see('build/runpod', 4, 'Only the volume survives a stop'),
      },
      {
        title: 'What a run costs',
        body: <>An RTX 4090 is $0.34 an hour on RunPod Community Cloud, an A100 80GB SXM $1.39. Throughput is assumed until you measure it, so treat any estimate as a range.</>,
        rule: 'cost = GPUs × $/h × hours',
        see: see('build/runpod', 6, 'What will it cost?'),
      },
      {
        title: 'Stop paying',
        body: <>A pod bills per second until something stops it. Launch with <code>--max-hours</code>, copy the weights home, then stop or terminate.</>,
        see: see('build/runpod', 12, 'Stop paying'),
        practice: 'runpod-bill',
      },
      {
        title: 'Grow the tokenizer',
        body: <>Parakeet v3’s 8&nbsp;192 pieces include no Indian script. Append the new pieces after the old ones, so old ids keep their meaning. The laptop run grew it to 8&nbsp;440.</>,
        see: see('build/finetune-parakeet', 4, 'Grow the tokenizer'),
        practice: 'latin-hindi',
      },
      {
        title: 'Keep what it knew',
        body: <>Copy the trained rows into the bigger output layer. Freeze the encoder for the first 2&nbsp;000 steps, and make 15% of each batch old-language speech.</>,
        see: see('build/finetune-parakeet', 11, 'Mix in the old languages'),
        practice: 'forgot-spanish',
      },
      {
        title: 'Check the loss',
        body: <>NeMo’s <code>change_vocabulary</code> rebuilds the loss as plain RNN-T without a warning. Restore TDT. Its kernels run only on CUDA.</>,
        see: see('build/finetune-parakeet', 12, 'The laptop check proves the code, not the model'),
      },
      {
        title: 'Evaluate like a lab',
        body: <>Same clips, same normaliser, corpus WER, one number per language and test set. On 73 words, one word is a 1.4-point gap.</>,
        see: see('build/evaluate', 4, 'Per language, per test set'),
      },
      {
        title: 'Run the baselines yourself',
        body: <>A published number is context. The leaderboard’s Hindi tab uses Voice Arena sets, not FLEURS, so run the other models on your own clips.</>,
        see: see('build/evaluate', 11, 'Compare fairly'),
        practice: 'beat-leaderboard',
      },
      {
        title: 'Budget the flagship',
        body: <>sfs-multilingual is estimated at $2k to $35k of GPU time. Spend a little to measure throughput, then decide how to spend the rest, and log every real cost.</>,
        see: see('build/flagship', 11, 'Measure before the big spend'),
      },
    ],
    sources: <>RunPod prices: <Cite bare to={['compute:R1']} />. Tokenizer and leaderboard: <Cite bare to={['models:P1', 'leaderboard:L1']} /></>,
  },
  {
    id: 'ship',
    title: 'Ship it',
    kind: 'module',
    module: 'ship',
    intro: 'Text while people talk, a smaller model that is measured not assumed, and an API that knows what an hour costs.',
    cards: [
      {
        title: 'Offline or streaming',
        body: <>An offline model writes nothing until the speaker stops. A streaming one decodes the audio in chunks as it arrives.</>,
        see: see('ship/streaming', 3, 'Cut the audio into chunks'),
      },
      {
        title: 'Context around each chunk',
        body: <>Feed in left context from before the chunk and a short lookahead after it. Decode only the chunk. With 1.28&nbsp;s of left context, errors on the test clips fell from about 30% to under 2%.</>,
        see: see('ship/streaming', 5, 'Remember what you heard'),
      },
      {
        title: 'Latency',
        body: <>The time from a sound to its text. On average a sound waits half a chunk, then the lookahead, then the compute.</>,
        rule: 'delay ≈ chunk ÷ 2 + lookahead + compute',
        see: see('ship/streaming', 8, 'A fixed delay'),
        practice: 'caption-lag',
      },
      {
        title: 'Recompute or cache',
        body: <>Recomputing the left context works with any model. A cache is cheaper, but only for a model trained never to look past its lookahead.</>,
        see: see('ship/streaming', 10, 'Recompute or cache'),
      },
      {
        title: 'Real streaming',
        body: <>nemotron-3.5-asr-streaming-0.6b scores 8.13 Hindi WER with 80&nbsp;ms chunks and 6.81 with 1.12&nbsp;s chunks. A longer wait buys fewer errors.</>,
        see: see('ship/streaming', 11, 'A real streaming model'),
      },
      {
        title: 'int8 quantization',
        body: <>Store each weight as a whole number from −128 to 127 and one shared scale. One byte per weight instead of four.</>,
        rule: 'w ≈ scale × q',
        see: see('ship/quantization', 4, 'Round to 256 levels'),
      },
      {
        title: 'ONNX',
        body: <>A file of the model’s graph and weights. A runtime such as onnxruntime runs it without PyTorch and plans the whole graph ahead.</>,
        see: see('ship/quantization', 11, 'ONNX: the graph on its own'),
      },
      {
        title: 'Measure, do not assume',
        body: <>On a laptop, int8 made sfs-tiny 2.6 times smaller and slightly slower. ONNX made the same float32 weights several times faster.</>,
        see: see('ship/quantization', 9, 'Measured on a laptop'),
        practice: 'int8-not-faster',
      },
      {
        title: 'Batch or streaming API',
        body: <>Batch: POST the whole file to <code>/transcribe</code> and get the text back. Streaming: a WebSocket carries audio in and partial and final text out.</>,
        see: see('ship/serving', 3, 'Batch or streaming?'),
      },
      {
        title: 'RTFx and cost',
        body: <>Seconds of audio per second of compute. Above 1 keeps up with live speech. Idle time makes streaming dearer than batch.</>,
        rule: '$ per audio hour ≈ $/h ÷ (RTFx × busy share)',
        see: see('ship/serving', 6, 'What an hour of audio costs'),
      },
    ],
    sources: <>Measured with sfs on a laptop in the module 10 lessons. Streaming model and prices: <Cite bare to={['models:N1', 'compute:R1']} /></>,
  },
]
