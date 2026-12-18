import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { ForcedAlignmentStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 6.3.
const lesson: Lesson = {
  id: 'm06-l03',
  title: 'Forced alignment and segmentation',
  summary: 'Find where every word of a known transcript sits in a long recording, then cut it into clean training pieces.',
  mystery: 'A long recording comes with its full transcript but no word times. How do you cut it into short clips without slicing a word in half?',
  cliffhanger: 'Even after cutting, labelled audio is scarce. Most audio has no transcript. Could a model write the missing labels itself?',
  minutes: 18,
  level: 'intermediate',
  notebook: 'notebooks/m06-l03-forced-alignment.ipynb',
  youWillLearn: [
    'Why long recordings must be cut before training',
    'How a CTC model scores every frame',
    'How forced alignment finds the best path that spells the transcript',
    'How to cut pieces at word gaps and drop pieces whose text is wrong',
  ],
  readouts: [
    { id: 'frames', label: 'Frames', value: '—', tone: 'blue' },
    { id: 'words', label: 'Words placed', value: '—', tone: 'pink' },
    { id: 'segments', label: 'Pieces', value: '—', tone: 'green' },
    { id: 'longest', label: 'Longest piece', value: '—', unit: 's', tone: 'amber' },
  ],
  legend: [
    { label: 'audio', tone: 'teal', shape: 'dot' },
    { label: 'frame scores', tone: 'blue', shape: 'square' },
    { label: 'placed words', tone: 'pink', shape: 'square' },
    { label: 'dropped', tone: 'orange', shape: 'dot' },
  ],
  Stage: ForcedAlignmentStage,
  steps: [
    {
      title: 'A long recording has no word times',
      short: 'Long clip',
      kind: 'problem',
      body: (
        <>
          <p>Your hello is one short clip with its words. This recording lasts about 32 seconds, and its transcript sits underneath. Press Play. Where does each word start? Nobody wrote that down.</p>
          <p>Training works best on pieces of about 5 to 20 seconds, each with its own text. Audiobooks, lectures and radio all arrive like this, often many minutes long.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Waveform · about 32 s' },
        { op: '+', text: 'Transcript · no times' },
      ],
    },
    {
      title: 'A model scores every frame',
      short: 'Frames',
      kind: 'try',
      body: (
        <>
          <p>
            A CTC model (module 4) reads the audio in <b>frames</b> of 20 ms. In each column of the grid, stronger colour means a likelier symbol. The blank, ∅, means “no new letter here”.
          </p>
          <p>Here a toy model hears a toy language where each letter is one tone. Drag the blue 4 s window along the recording.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'The model does not know the transcript. It only says, frame by frame, how likely each symbol is.' },
      changed: [
        { op: '+', text: 'Blue window · 4 s' },
        { op: '+', text: 'Probability grid · 20 ms frames × 27 symbols' },
      ],
    },
    {
      title: 'Force the path to spell the text',
      short: 'Path',
      kind: 'idea',
      body: (
        <>
          <p>Write the transcript down the side, a blank between letters. The outlined cells pick one row per frame and only move down.</p>
          <p>
            CTC in module 4 added up every path that spells the text. Since the text is known, <b>forced alignment</b> keeps only the likeliest one, outlined here. The Viterbi algorithm finds it in one pass over the grid.
          </p>
        </>
      ),
      aside: { label: 'So', body: 'Recognition asks what was said. Forced alignment already knows, and asks only when.' },
      changed: [
        { op: '~', text: 'Grid · window → first word, “speech”' },
        { op: '+', text: 'Outlined best path' },
      ],
      code: {
        language: 'python',
        source: `from sfs.ctc import viterbi_alignment

target = tok.encode("speechfromscratch...")      # the known text
symbols, logp = viterbi_alignment(log_probs, target)
# symbols: one id per frame, blanks included`,
        highlight: [4],
      },
    },
    {
      title: 'From path to word times',
      short: 'Words',
      kind: 'idea',
      body: (
        <>
          <p>Each letter owns a run of frames on the path. Group the runs by word, and each word gets a blue box on the waveform.</p>
          <p>A word starts at the first frame of its first letter and ends at the last frame of its last letter. Multiply frames by 20 ms to get seconds.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Blue box around every word' },
        { op: '+', text: 'Word list · the chosen word shows its start time' },
      ],
      code: {
        language: 'python',
        source: `from sfs.ctc import alignment_segments

runs = alignment_segments(symbols)    # (token, start, end) per letter
# the k-th run is the k-th letter of the transcript
frame_s = duration_s / len(symbols)  # 20 ms in this toy, 40 ms for sfs-tiny
start_s = runs[0][1] * frame_s`,
        highlight: [3],
      },
    },
    {
      title: 'Play one aligned word',
      short: 'Listen',
      kind: 'try',
      body: (
        <>
          <p>Click any word. The waveform zooms to the times the alignment found, and you can play just that word.</p>
          <p>This audio is synthetic, so the stage also prints the true times. Compare the two.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'A good alignment is accurate to about one frame.' },
      changed: [
        { op: '~', text: 'Waveform · whole recording → one word' },
        { op: '+', text: 'Play button and true times' },
      ],
    },
    {
      title: 'Cut at the gaps',
      short: 'Cut',
      kind: 'idea',
      body: (
        <>
          <p>Walk through the words, adding each to the current piece until the next would pass 10 seconds. Cut in the middle of the quiet gap before it.</p>
          <p>Each shaded box is one piece, listed below as a manifest line. A very short last piece joins the one before it.</p>
        </>
      ),
      aside: { label: 'So', body: 'Cut only between words, never inside one, and every piece keeps an exact transcript.' },
      changed: [
        { op: '+', text: 'Pieces · at most 10 s each' },
        { op: '+', text: 'Manifest lines · offset, duration, text' },
      ],
    },
    {
      title: 'Check: where to cut',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'cut-at-gaps',
        question: 'Forced alignment has placed every word of a long recording. Where do you cut it into training pieces?',
        choices: ['Every 10 seconds exactly', 'In a quiet gap between two words', 'At the end of each letter'],
        answer: 1,
        explain: 'A cut in a gap slices no word in half, so every piece keeps an exact transcript of what it holds.',
      },
    },
    {
      title: 'Choose the piece length',
      short: 'Length',
      kind: 'try',
      body: (
        <>
          <p>Drag the slider between 5 and 20 seconds. Short pieces mean more manifest lines and less padding in a batch. Long pieces give the model more context per example.</p>
          <p>Nothing in the audio decides the limit. It is a setting you choose.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Longest-piece slider · 5 to 20 s' }],
    },
    {
      title: 'A wrong transcript would fail to align, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: the path must spell the transcript, so a transcript with the wrong words cannot fit the audio. The alignment fails, and the bad piece never reaches training.</p>
          <p>These clean shaded pieces came from a correct transcript. The next two steps feed it a wrong one.</p>
        </>
      ),
    },
    {
      title: 'Guess what a wrong transcript does',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Real transcripts skip words or add words nobody said. Suppose this one leaves out “pressure”.</p>
          <p>What does forced alignment do with it?</p>
        </>
      ),
      choices: ['Refuses to align', 'Returns a path anyway', 'Skips the missing word cleanly'],
    },
    {
      title: 'A wrong transcript still aligns, badly',
      short: 'Fit',
      kind: 'try',
      body: (
        <>
          <p>
            It returns a path, because it must. But the path runs through unlikely frames. Each bar is a piece's <b>fit</b>: the typical probability along its path.
          </p>
          <p>Switch the transcript and set the threshold. Pink pieces are kept. Striped amber pieces fall below it and are dropped.</p>
        </>
      ),
      aside: { label: 'So', body: 'A low fit means the audio and the text disagree. Drop that piece and keep the rest.' },
      changed: [
        { op: '+', text: 'Fit bars per piece' },
        { op: '+', text: 'Transcript switch · correct, misses “pressure”, adds “loud”' },
        { op: '+', text: 'Threshold · 70%' },
      ],
    },
    {
      title: 'Check: a wrong transcript',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'wrong-text-aligns',
        question: 'A transcript leaves out a word that was spoken. What does forced alignment do with it?',
        choices: ['Refuses to align it', 'Returns a path anyway, with a low fit', 'Adds the missing word back'],
        answer: 1,
        explain: 'It must return a path, so the bad piece slips through quietly. Its low fit is how you catch it and drop it.',
      },
    },
    {
      title: 'How Granary cut its audio',
      short: 'Granary',
      kind: 'case',
      body: (
        <>
          <p>
            NVIDIA's Granary dataset <Cite to={['granary:G1']} /> cut web audio with Whisper timestamps, and LibriLight audiobooks with timestamps from a small Parakeet model with a CTC head.
          </p>
          <p>Every segment was converted to 16 kHz mono and capped at 40 seconds.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Three cards · Granary v1 segmentation' }],
      code: {
        language: 'text',
        source: `uv run python data/scripts/align_segments.py \\
    --audio long.wav --text long.txt --checkpoint sfs-tiny.pt \\
    --max-seconds 20 --out data/processed/long.jsonl`,
      },
    },
    {
      title: 'Known text plus a model gives clean pieces',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>The outlined path gave each word a blue box.</li>
          <li>Shaded pieces were cut at the gaps.</li>
          <li>The myth broke: a wrong text aligned, with low fit.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
