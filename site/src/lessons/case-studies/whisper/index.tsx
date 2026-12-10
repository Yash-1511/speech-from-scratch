import type { Lesson } from '../../../engine/types'
import { WhisperStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm08-l01',
  title: 'OpenAI Whisper',
  summary: 'How 680 000 hours of weakly labelled web audio and one multitask decoder made Whisper, and how it scores today.',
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
    { id: 'params', label: 'Parameters', value: '—', unit: 'M' },
    { id: 'layers', label: 'Layers', value: '—' },
    { id: 'width', label: 'Width', value: '—' },
  ],
  Stage: WhisperStage,
  steps: [
    {
      title: 'Bet on quantity',
      kind: 'problem',
      body: (
        <>
          <p>A common English training set, LibriSpeech, has 960 hours of carefully transcribed audiobooks.</p>
          <p>
            OpenAI took another path. It collected 680 000 hours of audio with transcripts found on the internet (<code>docs/research/models.md</code>).
          </p>
        </>
      ),
      keyIdea: 'Whisper bet that a huge amount of imperfect data beats a small amount of perfect data.',
    },
    {
      title: 'Data: three jobs in one set',
      kind: 'case',
      body: (
        <>
          <p>
            These transcripts were found on the web, not written for training. Labels like these are called <b>weak supervision</b>: mostly right, gathered at scale.
          </p>
          <p>The 680 000 hours cover three jobs. English transcription, transcription in 96 other languages, and translation from other languages into English.</p>
        </>
      ),
      keyIdea: 'One dataset taught three jobs: English ASR, multilingual ASR and translation to English.',
    },
    {
      title: 'Cleaning web transcripts',
      kind: 'try',
      body: (
        <>
          <p>Web transcripts are messy. Some were written by other speech recognisers, and training on those would copy their mistakes.</p>
          <p>Drag the slider through the seven cleaning steps from the paper. Watch which example rows each step removes.</p>
        </>
      ),
      keyIdea: 'Even weak supervision needs filtering. Whisper removed machine-made text, language mismatches, duplicates and test-set overlap.',
    },
    {
      title: 'Architecture: listen, then write',
      kind: 'concept',
      body: (
        <>
          <p>
            Whisper is an <b>encoder-decoder</b> Transformer (module 4). The encoder reads 30 seconds of log-mel features. The decoder writes text one token at a time, like a language model.
          </p>
          <p>Two convolutions start the encoder. The second has stride 2, so 3 000 frames become 1 500.</p>
        </>
      ),
      keyIdea: 'An encoder listens to a 30-second window. A decoder writes the text while looking back at it.',
    },
    {
      title: 'The prompt picks the job',
      kind: 'try',
      body: (
        <>
          <p>Before the decoder writes any text, it receives a few special tokens. They choose the language, the task, and whether to write timestamps.</p>
          <p>Change the tokens and read what the decoder does. One set of weights does every job.</p>
        </>
      ),
      keyIdea: 'Whisper is many tools in one model. Special tokens at the start of the decoder choose which one.',
    },
    {
      title: 'Six sizes',
      kind: 'try',
      body: (
        <>
          <p>Whisper comes in six sizes, from tiny at 39 million parameters to large at 1 550 million. Drag the slider to compare them.</p>
          <p>
            <b>turbo</b> keeps large-v3's encoder but cuts the decoder to 4 layers. The decoder runs once for every token it writes, so turbo is about 8 times faster than large.
          </p>
        </>
      ),
      keyIdea: 'Bigger models are more accurate and slower. turbo saves time by shrinking only the decoder.',
    },
    {
      title: 'Training',
      kind: 'concept',
      body: (
        <>
          <p>Each batch held 256 segments of 30 seconds. Training ran for about a million updates, two to three passes over the data, with no data augmentation.</p>
          <p>large-v3 later added 4 million hours labelled by large-v2 itself: pseudo-labelling, as in module 6. OpenAI has not published how much compute any of it took.</p>
        </>
      ),
      keyIdea: 'The recipe is public. The compute bill is not.',
    },
    {
      title: 'Results on today’s leaderboard',
      kind: 'case',
      body: (
        <>
          <p>
            The <b>Open ASR Leaderboard</b> on Hugging Face scores models on the same test sets. In version v1.18.2, Whisper large-v3 averages 8.24 WER in English (<code>docs/research/leaderboard.md</code>).
          </p>
          <p>Switch to Hindi. Large-v3 scores 29.86 WER. The best open model scores 8.78.</p>
        </>
      ),
      keyIdea: 'Whisper is a strong all-rounder in English, but far behind specialised models in Hindi.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Whisper trained on 680 000 hours of weakly labelled web audio.</li>
            <li>Seven cleaning steps removed machine-made transcripts, language mismatches and duplicates.</li>
            <li>An encoder-decoder reads 30-second windows. Prompt tokens choose language and task.</li>
            <li>Sizes run from 39M to 1 550M parameters. Training compute is not public.</li>
            <li>On the leaderboard it scores 8.24 WER in English and 29.86 in Hindi.</li>
          </ul>
          <p>Next, read Whisper's numbers in the notebook. Then see how NVIDIA built a faster model on open data.</p>
        </>
      ),
      keyIdea: 'Scale plus light filtering plus one multitask decoder: that is Whisper.',
    },
  ],
}

export default lesson
