import type { Lesson } from '../../../engine/types'
import { ManifestsStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 6.2.
const lesson: Lesson = {
  id: 'm06-l02',
  title: 'Manifests and data loading',
  summary: 'List every utterance as one JSON line with its path, duration and text, and let the data loader read that file.',
  mystery: 'A training run needs every clip’s path, length and text. Opening every audio file to check its length is slow. What does it read instead?',
  cliffhanger: 'Some recordings are an hour long with one transcript for the whole hour. A model wants short clips. Where do you cut?',
  minutes: 12,
  level: 'beginner',
  notebook: 'notebooks/m06-l02-manifests.ipynb',
  youWillLearn: [
    'Why a folder of audio is not yet a dataset',
    'What goes in one manifest line',
    'How a data loader turns a line into features and tokens',
    'How to filter by duration and point into long files',
  ],
  readouts: [
    { id: 'lines', label: 'Lines', value: '—', tone: 'pink' },
    { id: 'total', label: 'Total audio', value: '—', unit: 's', tone: 'teal' },
    { id: 'longest', label: 'Longest clip', value: '—', unit: 's', tone: 'amber' },
  ],
  legend: [
    { label: 'audio', tone: 'teal', shape: 'dot' },
    { label: 'manifest lines', tone: 'pink', shape: 'square' },
    { label: 'skipped', tone: 'orange', shape: 'dot' },
    { label: 'working now', tone: 'green', shape: 'ring' },
  ],
  Stage: ManifestsStage,
  steps: [
    {
      title: 'A folder is not a dataset',
      short: 'Folder',
      kind: 'problem',
      body: (
        <>
          <p>You downloaded a dataset: 7 audio files and a notes file of transcripts. Your hello would be one more file here. Which line goes with spk03_0002.wav, and how long is it? A training script cannot tell either.</p>
          <p>The three dashed cards are the gaps: no link from text to file, no lengths without opening each file, and mixed writing styles.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'wavs/ · 7 files' },
        { op: '+', text: 'notes.txt · 7 transcripts, mixed styles' },
      ],
      legend: [],
    },
    {
      title: 'One line per utterance',
      short: 'One line',
      kind: 'try',
      body: (
        <>
          <p>
            A <b>manifest</b> fixes all three. Each line describes one utterance, a single clip of speech, as a small JSON object with a path, a duration, the text and a language code.
          </p>
          <p>The field names come from NVIDIA's NeMo toolkit, so the same file works with NeMo recipes later. Click each field.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'One manifest line · 4 fields' },
        { op: '-', text: 'Folder and notes file' },
      ],
      code: {
        language: 'python',
        source: `from sfs.data import manifest_entry

e = manifest_entry("wavs/spk01_0001.wav", "go do you hear", lang="en")
# {"audio_filepath": "wavs/spk01_0001.wav", "duration": 1.58,
#  "text": "go do you hear", "lang": "en"}`,
        highlight: [3],
      },
    },
    {
      title: 'Build the manifest',
      short: 'Build',
      kind: 'try',
      body: (
        <>
          <p>Press the button to read one file at a time. The builder divides the samples by 16 000 to get the duration.</p>
          <p>It also normalises the transcript: “Go, do you hear?” becomes “go do you hear”. Then it writes one line.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'train.jsonl · 0 of 7 lines' },
        { op: '+', text: 'Buttons · next file, all, start again' },
      ],
      code: {
        language: 'python',
        source: `from sfs.data import manifest_entry, write_manifest
from sfs.text import normalize_text

entries = []
for wav, raw in pairs:                    # (path, transcript)
    entries.append(manifest_entry(wav, normalize_text(raw), lang="en"))
write_manifest("train.jsonl", entries)    # one JSON line each`,
        highlight: [6, 7],
      },
    },
    {
      title: 'Every line stands alone',
      short: 'JSONL',
      kind: 'idea',
      body: (
        <>
          <p>
            The format is <b>JSON Lines</b>: one complete JSON object per line, nothing else. A large dataset has millions of lines.
          </p>
          <p>Because each line stands alone, plain shell tools work on it: append a line to add a clip, count lines with <code>wc -l</code>, pick lines with <code>grep</code>.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'train.jsonl · all 7 lines' },
        { op: '+', text: 'Shell commands on the file' },
      ],
    },
    {
      title: 'The loader reads a line',
      short: 'Load',
      kind: 'try',
      body: (
        <>
          <p>
            A <b>data loader</b> feeds the model during training. Pick any line to load it.
          </p>
          <p>It opens the audio, turns it into 80 log-mel bands per frame (module 1), and turns the text into token ids (module 2). Those two arrays are one training example.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Log-mel features · frames × 80' },
        { op: '+', text: 'Token ids of the text' },
      ],
      code: {
        language: 'python',
        source: `from sfs.data import read_manifest, ASRDataset
from sfs.text import CharTokenizer

entries = read_manifest("train.jsonl")
tok = CharTokenizer.from_texts(e["text"] for e in entries)
ds = ASRDataset(entries, tok)
item = ds[0]
item["features"].shape, item["tokens"][:8]   # (frames, 80), ids`,
        highlight: [6, 7],
      },
    },
    {
      title: 'Check: what every line holds',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'manifest-fields',
        question: 'A training run reads a manifest, one JSON line per clip. Which three fields does every line need?',
        choices: ['Path, duration, text', 'Path, sample rate, speaker', 'Text, tokens, features'],
        answer: 0,
        explain: 'audio_filepath finds the clip, duration says how long it is, text is what was said. Features and tokens are made later by the loader.',
      },
    },
    {
      title: 'To filter by length you must open every file, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>Very long clips use too much GPU memory, and very short ones hold almost no words. So training skips clips outside a length range.</p>
          <p>A common belief: to know a clip’s length you must open it and count its samples, as the builder did. So a length filter opens every file. The next two steps test it.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Duration strip · every clip from 0 to 20 s' }],
    },
    {
      title: 'Guess how many files the filter opens',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>The loader skips every line shorter than a minimum length.</p>
          <p>To skip the short clips, how many of the 7 audio files must it open?</p>
        </>
      ),
      choices: ['All 7', 'Only the short ones', 'None'],
    },
    {
      title: 'Filter without opening a file',
      short: 'Filter',
      kind: 'try',
      body: (
        <>
          <p>None. The duration is already in each line, so the loader decides from the text alone.</p>
          <p>Drag the two sliders. Struck-out lines and hollow blue dots are skipped. The pink dots in the shaded range are kept, and the files stay on disk.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Sliders · min_duration 0 s, max_duration 20 s' }],
      code: {
        language: 'python',
        source: `entries = read_manifest("train.jsonl", min_duration=1.0, max_duration=20.0)`,
      },
    },
    {
      title: 'Check: what the filter opens',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'filter-opens-nothing',
        question: 'A manifest lists 10 000 clips. You drop every clip shorter than 1 second. How many audio files does the filter open?',
        choices: ['All 10 000', 'Only the short ones', 'None'],
        answer: 2,
        explain: 'Each line already holds its duration, so the filter reads only the manifest. The files stay on disk.',
      },
    },
    {
      title: 'Many lines, one file',
      short: 'Offset',
      kind: 'idea',
      body: (
        <>
          <p>
            Some recordings are an hour long. Instead of cutting new files, add an <code>offset</code>: the second the clip starts at.
          </p>
          <p>Each blue box on lecture.wav is one line: the same file, a different offset and duration. The loader reads only that slice.</p>
        </>
      ),
      aside: { label: 'So', body: 'One recording can give many training lines. Lesson 3 cuts them with forced alignment.' },
      changed: [
        { op: '+', text: 'lecture.wav with blue boxes' },
        { op: '+', text: 'Lines with offset' },
      ],
    },
    {
      title: 'Every dataset reaches the model as a manifest',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Line: path, duration, text and lang.</li>
          <li>The myth broke: the sliders opened no files.</li>
          <li>Offset: many lines, one lecture.wav.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
