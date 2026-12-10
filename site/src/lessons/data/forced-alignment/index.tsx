import type { Lesson } from '../../../engine/types'
import { ForcedAlignmentStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm06-l03',
  title: 'Forced alignment and segmentation',
  summary: 'Find where every word of a known transcript sits in a long recording, then cut it into clean training pieces.',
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
    { id: 'frames', label: 'Frames', value: '—' },
    { id: 'words', label: 'Words placed', value: '—' },
    { id: 'segments', label: 'Pieces', value: '—' },
    { id: 'longest', label: 'Longest piece', value: '—', unit: 's' },
  ],
  Stage: ForcedAlignmentStage,
  steps: [
    {
      title: 'A long recording, one transcript',
      kind: 'problem',
      body: (
        <>
          <p>Audiobooks, lectures and radio come as long recordings with one transcript for the whole thing. Nobody wrote down when each word was said.</p>
          <p>Training needs short pieces, each with its own text. A 32-second clip is already long. A real audiobook chapter runs for many minutes.</p>
        </>
      ),
      keyIdea: 'You have the right words but not their times. Cutting the audio needs the times.',
    },
    {
      title: 'A model scores every frame',
      kind: 'concept',
      body: (
        <>
          <p>
            A CTC model (module 4) reads the audio in <b>frames</b>, here 20 ms each. For every frame it gives a probability to each letter and to the <b>blank</b>, written ∅, which means "no new letter here".
          </p>
          <p>
            In this lesson a toy model listens to a toy language where each letter is one tone. Real pipelines use a trained CTC model. Drag the window along the recording.
          </p>
        </>
      ),
      keyIdea: 'The model does not know the transcript. It only says, frame by frame, how likely each symbol is.',
    },
    {
      title: 'Force the path to spell the text',
      kind: 'concept',
      body: (
        <>
          <p>
            Write the transcript down the side, with a blank between every pair of letters. A <b>path</b> picks one row per frame and moves only downward.
          </p>
          <p>
            <b>Forced alignment</b> finds the path with the highest total probability that spells exactly the known transcript. The Viterbi algorithm finds it in one pass over the grid.
          </p>
        </>
      ),
      keyIdea: 'Recognition asks what was said. Forced alignment already knows, and asks only when.',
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
      kind: 'concept',
      body: (
        <>
          <p>Each letter of the transcript owns a run of frames on the path. Group the runs by word.</p>
          <p>A word starts at the first frame of its first letter and ends at the last frame of its last letter. Multiply frames by 20 ms to get seconds.</p>
        </>
      ),
      keyIdea: 'Letter runs on the path give word boundaries for free.',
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
      title: 'Check a word',
      kind: 'try',
      body: (
        <>
          <p>Click any word. The waveform zooms to the times the alignment found, and you can play just that word.</p>
          <p>Because this audio is synthetic, the stage also prints the true times. Compare the two.</p>
        </>
      ),
      keyIdea: 'A good alignment is accurate to about one frame.',
    },
    {
      title: 'Cut at the gaps',
      kind: 'concept',
      body: (
        <>
          <p>Now walk through the words. Keep adding words to the current piece until the next one would make it too long.</p>
          <p>Cut in the middle of the quiet gap before that word, and start a new piece. A very short last piece joins the one before it.</p>
        </>
      ),
      keyIdea: 'Cut only between words, never inside one, and every piece keeps an exact transcript.',
    },
    {
      title: 'Choose the piece length',
      kind: 'try',
      body: (
        <>
          <p>Drag the slider. Short pieces mean more lines in the manifest and less padding in a batch. Long pieces give the model more context per example.</p>
          <p>Each piece becomes a manifest line with an offset and a duration, as in lesson 2.</p>
        </>
      ),
      keyIdea: 'The longest-piece limit is a setting you choose. Nothing in the audio decides it.',
    },
    {
      title: 'When the transcript is wrong',
      kind: 'try',
      body: (
        <>
          <p>Real transcripts skip words, or add words nobody said. Forced alignment still returns a path, because it must.</p>
          <p>
            But the path then runs through frames the model finds unlikely. Measure each piece's <b>fit</b>, the typical probability along its path (a geometric mean). Pick a transcript and set the threshold.
          </p>
        </>
      ),
      keyIdea: 'A low fit means the audio and the text disagree. Drop that piece and keep the rest.',
    },
    {
      title: 'How Granary cut its audio',
      kind: 'case',
      body: (
        <>
          <p>
            NVIDIA's Granary dataset (<code>docs/research/granary.md</code>) cut web audio with Whisper timestamps, and LibriLight audiobooks with timestamps from a small Parakeet model.
          </p>
          <p>Every segment was converted to 16 kHz mono and capped at 40 seconds.</p>
        </>
      ),
      keyIdea: 'At scale, Granary cut long audio with Whisper’s own timestamps, a cousin of this method that needs no transcript.',
      code: {
        language: 'text',
        source: `uv run python data/scripts/align_segments.py \\
    --audio long.wav --text long.txt --checkpoint sfs-tiny.pt \\
    --max-seconds 20 --out data/processed/long.jsonl`,
      },
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Long recordings come with one transcript and no word times.</li>
            <li>A CTC model scores every frame. Forced alignment finds the best path that spells the known text.</li>
            <li>Letter runs on the path give word start and end times.</li>
            <li>Cut pieces at the gaps between words, up to a length you choose.</li>
            <li>Drop pieces whose fit is low: their text does not match the audio.</li>
          </ul>
          <p>Next, run the same alignment with sfs in the notebook. Then let a model write labels for audio that has none.</p>
        </>
      ),
      keyIdea: 'Known text plus a CTC model gives word times, and word times give clean training pieces.',
    },
  ],
}

export default lesson
