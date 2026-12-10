import type { Lesson } from '../../../engine/types'
import { ManifestsStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm06-l02',
  title: 'Manifests and data loading',
  summary: 'List every utterance as one JSON line with its path, duration and text, and let the data loader read that file.',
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
    { id: 'lines', label: 'Lines', value: '—' },
    { id: 'total', label: 'Total audio', value: '—', unit: 's' },
    { id: 'longest', label: 'Longest clip', value: '—', unit: 's' },
  ],
  Stage: ManifestsStage,
  steps: [
    {
      title: 'A folder is not a dataset',
      kind: 'problem',
      body: (
        <>
          <p>You downloaded some audio files and a text file of transcripts. A training script cannot use them yet.</p>
          <p>It cannot tell which line belongs to which file. It does not know how long each clip is without opening it. The text is written in mixed styles.</p>
        </>
      ),
      keyIdea: 'Training needs one list that says, for every clip, where it is, how long it is, and what was said.',
    },
    {
      title: 'One line per utterance',
      kind: 'concept',
      body: (
        <>
          <p>
            A <b>manifest</b> is that list. Each line describes one <b>utterance</b>, a single clip of speech, as a small JSON object.
          </p>
          <p>
            The field names come from NVIDIA's NeMo toolkit, so the same file works with NeMo recipes later. Click each field to see what it holds.
          </p>
        </>
      ),
      keyIdea: 'A manifest line holds a path, a duration, a transcript and a language code.',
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
      kind: 'try',
      body: (
        <>
          <p>Press the button to read one file at a time. For each file the builder does two jobs.</p>
          <p>It divides the number of samples by the sample rate to get the duration. It normalises the transcript: lower case, no punctuation. Then it writes one line.</p>
        </>
      ),
      keyIdea: 'Building a manifest is a loop: read a file, measure it, clean its text, write a line.',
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
      title: 'Why JSON Lines',
      kind: 'concept',
      body: (
        <>
          <p>
            The format is <b>JSON Lines</b>: one complete JSON object per line, and nothing else. A large dataset has millions of lines.
          </p>
          <p>Because every line stands alone, you can add a clip by appending a line. You can count clips with <code>wc -l</code>. A loader can read line by line without loading the whole file.</p>
        </>
      ),
      keyIdea: 'One line is one utterance. Plain text tools work on it, and nothing needs the whole file in memory.',
    },
    {
      title: 'The loader reads a line',
      kind: 'try',
      body: (
        <>
          <p>A <b>data loader</b> is the code that feeds the model during training. Click any line to load it.</p>
          <p>The loader opens the audio, turns it into log-mel features (module 1) and turns the text into token ids (module 2). Those two arrays are one training example.</p>
        </>
      ),
      keyIdea: 'Line in, features and token ids out. The manifest is all the loader needs.',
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
      title: 'Filter while you read',
      kind: 'try',
      body: (
        <>
          <p>Very long clips use too much GPU memory. Very short ones hold almost no words. Drag the two sliders.</p>
          <p>
            The loader skips lines outside the range. It never opens their audio, because the <code>duration</code> field is already in the line.
          </p>
        </>
      ),
      keyIdea: 'Durations in the manifest let you choose clips without touching the audio.',
      code: {
        language: 'python',
        source: `entries = read_manifest("train.jsonl", min_duration=1.0, max_duration=20.0)`,
      },
    },
    {
      title: 'Many lines, one file',
      kind: 'concept',
      body: (
        <>
          <p>
            Some recordings are an hour long. Instead of cutting them into new files, add an <code>offset</code>: the second the clip starts at.
          </p>
          <p>Each line then names the same file with a different offset and duration. The loader reads only that slice.</p>
        </>
      ),
      keyIdea: 'Offset and duration pick a slice of a long file, so one recording can give many training lines.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A manifest is JSON Lines: one utterance per line.</li>
            <li>Each line holds audio_filepath, duration, text and lang, plus offset for slices.</li>
            <li>Build it by measuring each file and normalising its text.</li>
            <li>The loader turns a line into features and token ids, and filters by duration first.</li>
          </ul>
          <p>Next, build a manifest from real files in the notebook. Then cut a long recording into pieces with forced alignment.</p>
        </>
      ),
      keyIdea: 'Every dataset in this course reaches the model through a manifest.',
    },
  ],
}

export default lesson
