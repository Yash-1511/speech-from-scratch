import { see } from '../practice/shared/see'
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
        see: see('sound/what-is-sound', 5, 'Sound is a list of numbers'),
      },
      {
        title: 'Loud and high',
        body: <>The height of the swing is loudness. How often it repeats is pitch, measured in hertz (Hz): cycles per second.</>,
        see: see('sound/what-is-sound', 6, 'Loud and high'),
      },
      {
        title: 'The Nyquist frequency',
        body: <>A sample rate keeps every frequency below half of itself. Anything higher folds back and pretends to be a lower sound. This is aliasing.</>,
        rule: 'keep f < R / 2',
        see: see('sound/sampling', 3, 'The Nyquist frequency'),
        practice: 'phone-aliasing',
      },
      {
        title: 'Filter before you sample',
        body: <>Remove everything above the new Nyquist frequency first, then sample or drop samples. A good resampler does both.</>,
        see: see('sound/sampling', 4, 'Hear aliasing'),
        practice: 'phone-aliasing',
      },
      {
        title: 'Bit depth',
        body: <>How finely each sample is measured. Each bit doubles the number of levels. Too few bits add hiss, 16 bits make it too quiet to matter.</>,
        see: see('sound/sampling', 5, 'Bit depth'),
      },
      {
        title: 'Sum of sines',
        body: <>Any sound is a sum of sine waves. The Fourier transform, computed with the FFT, finds how much of each frequency a stretch of sound holds.</>,
        see: see('sound/frequencies', 6, 'Watch the FFT find them'),
      },
      {
        title: 'Spectrogram',
        body: <>Slice the sound into short windows, take the spectrum of each, stack them. Time runs right, pitch runs up, stronger colour means more energy.</>,
        see: see('sound/spectrograms', 4, 'Stack the windows'),
      },
      {
        title: 'Window length is a trade',
        body: <>Short windows give sharp timing and blurred pitch. Long windows give sharp pitch and blurred timing. Speech uses 25&nbsp;ms windows every 10&nbsp;ms.</>,
        see: see('sound/spectrograms', 6, 'Short or long windows'),
        practice: 'window-length',
      },
      {
        title: 'The mel scale',
        body: <>Above about 1&nbsp;000&nbsp;Hz ears hear ratios, not differences. Mel bands are narrow at the bottom and wide at the top, like the ear.</>,
        see: see('sound/mel-features', 3, 'The mel scale'),
      },
      {
        title: 'Log-mel features',
        body: (
          <>
            Window, FFT, mel filters, log. The result is 80 numbers every 10&nbsp;ms, 100 frames a second. Whisper large-v3 and large-v3-turbo use 128 bands instead.
          </>
        ),
        rule: '16 kHz · 25 ms / 10 ms · 80 mel · log',
        see: see('sound/mel-features', 8, 'What the model eats'),
        practice: 'mel-mismatch',
      },
    ],
    sources: 'Whisper front end and mel bins: docs/research/models.md',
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
        see: see('text/normalization', 2, 'One written form'),
      },
      {
        title: 'Normalise both sides',
        body: <>Run the same normaliser on the reference and on the model output, then compare. A WER means nothing without the normaliser behind it.</>,
        see: see('text/normalization', 3, 'Apply the rules'),
        practice: 'wer-mismatch',
      },
      {
        title: 'NFC first',
        body: <>Text that looks the same can be stored as different code points, such as ज़ as one character or as ज plus a nukta. Unicode NFC makes them equal.</>,
        see: see('text/normalization', 6, 'One letter, two spellings'),
        practice: 'hindi-nukta',
      },
      {
        title: 'Do not normalise too much',
        body: <>A rule is safe only if it never merges two words that mean different things. Dropping the nukta turns राज़ (secret) into राज (rule).</>,
        see: see('text/normalization', 7, 'Normalising too much'),
      },
      {
        title: 'Characters, words or pieces',
        body: <>Characters: tiny vocabulary, long sequences. Words: short sequences, huge vocabulary, unknown words. Subword pieces sit in between, with nothing unknown.</>,
        see: see('text/tokenizers', 4, 'Compare all three'),
      },
      {
        title: 'BPE',
        body: <>Byte-pair encoding repeats one step: find the most common pair of neighbours and merge it. The number of merges sets the vocabulary size.</>,
        see: see('text/tokenizers', 5, 'One merge at a time'),
      },
      {
        title: 'One vocabulary, many scripts',
        body: <>One BPE vocabulary can hold pieces from many scripts, so one model can write many languages. Parakeet v3 shares 8&nbsp;192 pieces across 25 languages.</>,
        see: see('text/tokenizers', 7, 'One vocabulary, two scripts'),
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
        see: see('text/wer', 6, 'Edit the output'),
      },
      {
        title: 'CER',
        body: <>The same edit count on characters. It gives partial credit for a word that is almost right, and suits languages without clear word breaks.</>,
        see: see('text/wer', 7, 'Count characters instead'),
      },
      {
        title: 'Add up, then divide',
        body: <>Corpus WER sums errors and words over the whole test set, then divides once. Averaging per-clip WER lets short clips swing the result.</>,
        see: see('text/wer', 8, 'Add up before you divide'),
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
        see: see('learning/neural-networks', 5, 'Add a bend'),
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
        see: see('learning/training-loop', 5, 'Pick the learning rate'),
        practice: 'loss-nan',
      },
      {
        title: 'Warm up, then slow down',
        body: <>Small steps while the weights are random, full steps in the middle, small steps to settle. <code>sfs.train</code> warms up for 1&nbsp;000 steps, then follows a cosine.</>,
        see: see('learning/training-loop', 8, 'Warm up, then slow down'),
      },
      {
        title: 'Hold data out',
        body: <>Train on one set, choose settings on a second, report on a third. Never let them overlap.</>,
        see: see('learning/overfitting', 2, 'Hold some data out'),
        practice: 'eval-weak-point',
      },
      {
        title: 'Overfitting and early stopping',
        body: <>When training loss falls and validation loss rises, the model is memorising. Keep the checkpoint with the lowest validation loss.</>,
        see: see('learning/overfitting', 5, 'Stop at the right time'),
        practice: 'overfit',
      },
      {
        title: 'Attention',
        body: <>Each frame scores every other frame (query · key), softmax turns scores into shares, and the frame takes that share of each value.</>,
        rule: 'out = Σ softmax(q · k) × v',
        see: see('learning/attention', 5, 'Borrow the values'),
      },
      {
        title: 'Attention cost',
        body: <>One score per pair of frames, so cost grows with the square of the length. Encoders shrink the frame rate first. FastConformer shrinks it 8×.</>,
        see: see('learning/attention', 8, 'The cost of long audio'),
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
        see: see('alignment/alignment-problem', 1, 'Many frames, few letters'),
      },
      {
        title: 'The blank',
        body: <>A symbol that means “no new letter here”. It covers silence and separates a repeated letter, as in “hello”.</>,
        see: see('alignment/alignment-problem', 6, 'Silence and double letters'),
      },
      {
        title: 'CTC collapse',
        body: <>CTC predicts a letter or a blank for every frame. To read the text, merge repeats, then drop blanks. In that order.</>,
        rule: 'h h e ∅ l l ∅ l o → hello',
        see: see('alignment/ctc', 2, 'The collapse rule'),
        practice: 'ctc-helo',
      },
      {
        title: 'CTC loss',
        body: <>The chance of a text is the sum over every frame path that collapses to it. A lattice adds them all in one pass.</>,
        see: see('alignment/ctc', 7, 'Add them up with a lattice'),
        practice: 'too-few-frames',
      },
      {
        title: 'Decoding CTC',
        body: <>Greedy takes the best symbol per frame. Prefix beam search adds up the paths behind each prefix and keeps a few. A language model adds a weighted text score.</>,
        see: see('alignment/ctc-decoding', 3, 'Prefix beam search'),
      },
      {
        title: 'RNN-Transducer',
        body: <>An encoder for sound, a prediction network for the text so far, a joint network to decide. Each choice knows what was already written.</>,
        see: see('alignment/transducer', 2, 'Three networks'),
      },
      {
        title: 'Streaming',
        body: <>A transducer writes each token as soon as its sound arrives, when the encoder only looks back or a short way ahead.</>,
        see: see('alignment/transducer', 7, 'Text while you talk'),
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
        see: see('alignment/encoder-decoder', 7, 'Writing over silence'),
        practice: 'whisper-silence',
      },
      {
        title: 'Which decoder',
        body: <>CTC for speed, transducers for streaming, encoder-decoders for language-heavy tasks such as translation.</>,
        see: see('alignment/encoder-decoder', 9, 'Four ways compared'),
      },
    ],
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
        see: see('data/datasets', 2, 'Labelled and unlabelled hours'),
      },
      {
        title: 'Licence first',
        body: <>Check hours, languages, licence and size before you download. A large dataset you cannot use is worth nothing to a product.</>,
        see: see('data/datasets', 3, 'Licences decide what you can do'),
      },
      {
        title: 'Indian data',
        body: <>Common Voice 27.0 has 15.7 validated hours of Hindi. AI4Bharat’s IndicVoices, Shrutilipi and Kathbath add up to about 19.3K labelled hours.</>,
        see: see('data/datasets', 7, 'Where Indian data does exist'),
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
        see: see('data/filtering', 6, 'All the filters together'),
        practice: 'pseudo-repeats',
      },
      {
        title: 'Less data, lower WER',
        body: <>Granary v1 kept 60.7% of its audio. A model on 14k filtered hours matched or beat one on 23.5k unfiltered hours.</>,
        see: see('data/filtering', 8, 'Less data, lower WER'),
      },
      {
        title: 'Temperature sampling',
        body: <>Sample each language with weight hours^α. α = 1 drowns small languages, α = 0 replays them until memorised. Parakeet v3 used 0.5.</>,
        rule: 'p_i ∝ n_i ^ α',
        see: see('data/multilingual-balance', 4, 'Temperature sampling'),
        practice: 'tamil-temperature',
      },
    ],
    sources: 'docs/research/datasets.md, docs/research/granary.md, docs/research/models.md',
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
        see: see('case-studies/parakeet', 2, 'FastConformer: fewer frames'),
      },
      {
        title: 'Parakeet’s recipe',
        body: <>About 660k hours of Granary pseudo-labels plus about 10k human hours. 150&nbsp;000 steps on 128 A100s, then a short stage on clean data.</>,
        see: see('case-studies/parakeet', 5, 'Training in two stages'),
      },
      {
        title: 'Languages live in the data',
        body: <>Parakeet v3 knows 25 European languages through one 8&nbsp;192-piece tokenizer. It covers no Indian language.</>,
        see: see('case-studies/parakeet', 6, '25 languages, one tokenizer'),
        practice: 'hindi-call-centre',
      },
      {
        title: 'Name the version',
        body: <>Parakeet v3’s card says 6.34 English WER, leaderboard v1.18.2 says 7.04: the test sets changed. Quote the version with every number.</>,
        see: see('case-studies/parakeet', 7, 'Read the results carefully'),
        practice: 'card-vs-leaderboard',
      },
      {
        title: 'Hindi today',
        body: <>Best open model on the leaderboard’s Hindi tab: IndicConformer-600M, 8.78 WER, MIT licence. whisper-large-v3 scores 29.86.</>,
        see: see('case-studies/indic', 7, 'The Hindi leaderboard'),
        practice: 'hindi-call-centre',
      },
      {
        title: 'Closed weights',
        body: <>Sarvam reports 19.31% WER for Saaras v3 on IndicVoices, but its weights are not public and it is not on the shared leaderboard.</>,
        see: see('case-studies/indic', 6, 'Sarvam: strong numbers, closed weights'),
      },
      {
        title: 'Two averages',
        body: <>ElevenLabs averages Scribe’s WER per clip. That is not comparable with corpus WER from papers and leaderboards.</>,
        see: see('case-studies/closed-models', 3, 'One clip, two averages'),
      },
      {
        title: 'APIs can disappear',
        body: <>OpenAI’s <code>whisper-1</code> and <code>gpt-4o-*-transcribe</code> API models shut down on 2027-02-26. The open Whisper weights are not affected.</>,
        see: see('case-studies/closed-models', 7, 'APIs can disappear'),
      },
    ],
    sources: 'docs/research/models.md, docs/research/leaderboard.md, docs/research/granary.md',
  },
]
