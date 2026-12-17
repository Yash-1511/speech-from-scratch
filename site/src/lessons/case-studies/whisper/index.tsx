import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { WhisperStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, guess, cliffhanger) come from docs/STORY.md, chapter 8.1.
const lesson: Lesson = {
  id: 'm08-l01',
  title: 'OpenAI Whisper',
  summary: 'How 680 000 hours of weakly labelled web audio and one multitask decoder made Whisper, and how it scores today.',
  mystery: 'OpenAI trained Whisper on 680 000 hours of web audio with imperfect transcripts. Can messy labels at huge scale beat clean ones?',
  cliffhanger: 'Whisper is big. NVIDIA’s Parakeet transcribes far faster and makes fewer English errors. What did it do differently?',
  minutes: 15,
  level: 'intermediate',
  notebook: 'notebooks/m08-l01-whisper.ipynb',
  youWillLearn: [
    'What weak supervision is and how Whisper cleaned its web data',
    'How the encoder-decoder and its prompt tokens work',
    'What changes between Whisper sizes',
    'How Whisper scores on today’s English and Hindi leaderboards',
  ],
  readouts: [
    { id: 'params', label: 'Parameters', value: '—', unit: 'M', tone: 'blue' },
    { id: 'layers', label: 'Layers', value: '—', tone: 'violet' },
    { id: 'width', label: 'Width', value: '—', tone: 'amber' },
  ],
  legend: [
    { label: 'audio in', tone: 'sand', shape: 'square' },
    { label: 'encoder', tone: 'violet', shape: 'square' },
    { label: 'decoder, text', tone: 'blue', shape: 'square' },
  ],
  Stage: WhisperStage,
  steps: [
    {
      title: 'Bet on quantity',
      short: 'Quantity',
      kind: 'problem',
      body: (
        <>
          <p>How small is a 960-hour training set next to 680 000 hours? The violet pile and bar are LibriSpeech's carefully transcribed audiobooks. The blue ones are the web audio OpenAI collected for Whisper, about 700 times more.</p>
          <p>Switch the axis to Log to see both bars at once. Whisper takes the same journey as your hello, with far more examples.</p>
        </>
      ),
      aside: { label: 'Good to know', body: <>Both numbers are published: <Cite bare to={['models:W1', 'datasets:D1']} />.</> },
      legend: [
        { label: 'LibriSpeech', tone: 'violet', shape: 'square' },
        { label: 'Whisper web audio', tone: 'blue', shape: 'square' },
      ],
      changed: [
        { op: '+', text: 'Hours bars · 960 h and 680 000 h' },
        { op: '+', text: 'Axis switch · linear / log' },
      ],
    },
    {
      title: 'One dataset, three jobs',
      short: 'Data',
      kind: 'case',
      body: (
        <>
          <p>
            The transcripts were found on the web, not written for training. Labels like these are called <b>weak supervision</b>: mostly right, gathered at scale.
          </p>
          <p>The top bar splits the 680 000 hours into three jobs: English transcription in sand, 96 other languages in violet, and translation into English in blue.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'large-v3 later trained on 1 million weakly labelled hours plus 4 million labelled by large-v2: the lower bar.' },
      legend: [
        { label: 'English ASR', tone: 'sand', shape: 'square' },
        { label: 'other languages', tone: 'violet', shape: 'square' },
        { label: 'translation', tone: 'blue', shape: 'square' },
      ],
      changed: [
        { op: '-', text: 'Hours bars' },
        { op: '+', text: 'Task split of 680 000 h · large-v3 mix' },
      ],
    },
    {
      title: 'Seven steps clean the web transcripts',
      short: 'Cleaning',
      kind: 'try',
      body: (
        <>
          <p>Web transcripts are messy. Some were written by other speech recognisers, and training on those would copy their mistakes.</p>
          <p>Drag the slider through the seven cleaning steps from the paper. Each step crosses out the example rows it removes: all-capital text, language mismatches, duplicates, test-set overlap.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'The example rows are made up. The seven steps are from the Whisper paper.' },
      legend: [
        { label: 'filter on', tone: 'green', shape: 'square' },
        { label: 'kept examples', tone: 'blue', shape: 'dot' },
      ],
      changed: [
        { op: '-', text: 'Task bars' },
        { op: '+', text: 'Nine example transcripts · keep or drop' },
        { op: '+', text: 'Cleaning slider · steps 1 to 7' },
      ],
    },
    {
      title: 'The encoder listens, the decoder writes',
      short: 'Design',
      kind: 'idea',
      body: (
        <>
          <p>
            Whisper is an <b>encoder-decoder</b> Transformer (module 4). The violet encoder reads 30 seconds of log-mel features. The blue decoder writes text one token at a time, like a language model.
          </p>
          <p>Two convolutions start the encoder. The second has stride 2, so 3 000 frames become 1 500.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Cleaning table' },
        { op: '+', text: 'Five stations · audio to decoder' },
        { op: '~', text: 'Parameters — → 1 550 M · Layers — → 32 · Width — → 1 280' },
      ],
    },
    {
      title: 'The prompt picks the job',
      short: 'Prompt',
      kind: 'try',
      body: (
        <>
          <p>Before the decoder writes any text, it receives a few special tokens: the blue one picks the language, the violet one the task, the last one whether to write timestamps.</p>
          <p>This is the <b>prompt</b>. Set it for your hello: en and Transcribe. Then try the others. One set of weights does every job.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Stations' },
        { op: '+', text: 'Decoder prompt · language, task, timestamps' },
      ],
    },
    {
      title: 'Six sizes',
      short: 'Sizes',
      kind: 'try',
      body: (
        <>
          <p>Whisper comes in six sizes, from tiny at 39 million parameters to large at 1 550 million. Drag the slider; the blue bar is the size you picked.</p>
          <p>
            <b>turbo</b> keeps large-v3's encoder but cuts the decoder to 4 layers. The decoder runs once for every token it writes, so turbo is about 8 times faster than large.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Size slider · tiny to turbo' },
        { op: '+', text: 'Parameter bars, in millions' },
      ],
    },
    {
      title: 'Check: what the prompt picks',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'whisper-prompt',
        question: 'Whisper uses one decoder for transcription in many languages and for translation. What tells it which job to do?',
        choices: ['A separate model for each job', 'Special tokens at the start of the decoder’s input', 'The length of the audio'],
        answer: 1,
        explain: 'The prompt tokens pick the language, the task and whether to write timestamps. One set of weights does every job.',
      },
    },
    {
      title: 'The recipe is public, the compute is not',
      short: 'Training',
      kind: 'idea',
      body: (
        <>
          <p>Each batch held 256 segments of 30 seconds. Training ran for about a million updates, two to three passes over the data, with no data augmentation.</p>
          <p>large-v3 added 4 million hours labelled by large-v2 itself: pseudo-labelling, as in module 6. OpenAI has not published how much compute any of it took.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Size bars' },
        { op: '+', text: 'Training facts · v1 to turbo timeline' },
      ],
    },
    {
      title: 'Guess Whisper’s Hindi score',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>
            The <b>Open ASR Leaderboard</b> on Hugging Face scores models on the same test sets. In version v1.18.2, Whisper large-v3, in blue, averages 8.24 WER in English.
          </p>
          <p>Whisper trained on 96 languages besides English. What do you expect on the Hindi tab?</p>
        </>
      ),
      choices: ['About 8, like English', 'About 15', 'About 30'],
      changed: [
        { op: '-', text: 'Training facts' },
        { op: '+', text: 'English leaderboard · four models' },
      ],
    },
    {
      title: 'Results on today’s leaderboard',
      short: 'Results',
      kind: 'case',
      body: (
        <>
          <p>On Hindi, large-v3 scores 29.86 WER, more than three times the 8.78 of the best open model, IndicConformer. More data in general did not mean good Hindi.</p>
          <p>Switch back to English: Whisper is no longer near the top there either, but it is still a common baseline.</p>
        </>
      ),
      aside: { label: 'Good to know', body: <>Another company's Whisper turbo build scores 8.96 on Hindi <Cite to={['leaderboard:L1']} />.</> },
      changed: [
        { op: '+', text: 'Tab switch · English / Hindi' },
        { op: '~', text: 'Tab English → Hindi' },
      ],
    },
    {
      title: 'Check: what turbo cut',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'whisper-turbo',
        question: 'Whisper turbo runs about 8 times faster than Whisper large. What did it cut?',
        choices: ['The encoder, from 32 layers to 4', 'The decoder, from 32 layers to 4', 'The audio, from 30 seconds to 10'],
        answer: 1,
        explain: 'turbo kept large-v3’s encoder and cut the decoder, which runs once for every token it writes, to 4 layers.',
      },
    },
    {
      title: 'Scale, filtering, one decoder',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Data: the blue bar, 680 000 hours of web audio, dwarfed LibriSpeech's 960.</li>
          <li>Cleaning: seven steps crossed out machine-made text, mismatches and duplicates.</li>
          <li>Prompt: the language and task tokens chose the job for one set of weights.</li>
          <li>Sizes: 39M to 1 550M; turbo cut only the decoder.</li>
          <li>Results: 8.24 WER in English, 29.86 in Hindi.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
