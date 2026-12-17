import { AudioLines, FileText, Funnel, GraduationCap, Languages, Scissors, Sparkles } from 'lucide-react'
import { see } from '../practice/shared/see'
import type { Blueprint } from './types'

export const dataScale: Blueprint = {
  id: 'data-scale',
  title: 'A data pipeline from one folder to Granary scale',
  teaser: 'From a folder of clips and a script to a million hours of filtered pseudo-labels across many languages.',
  intro: (
    <p>
      Every speech model is fed by the same pipeline: find audio, cut it, label it, throw out the bad labels, write a manifest. At ten hours you do it by hand. At a million hours, as in NVIDIA’s Granary, each
      step is a stage of its own with its own GPUs.
    </p>
  ),
  stations: [
    { id: 'sources', label: 'Sources', from: 0, sub: ['one folder', 'long recordings', 'unlabelled audio', 'many corpora', '3 to 16 corpora'], h: [0.5, 0.8, 1.3, 1.9, 2.6], tone: 'amber', icon: AudioLines },
    { id: 'segment', label: 'Segment', from: 1, sub: ['', 'forced alignment', '+ VAD', 'VAD, 0.5 to 40 s', '+ diarisation'], h: [1, 0.8, 1, 1.1, 1.3], tone: 'teal', icon: Scissors },
    { id: 'langid', label: 'Language ID', from: 2, sub: ['', '', 'pass 1', 'audio and text', 'audio and text'], h: [1, 1, 0.8, 1, 1.1], tone: 'teal', icon: Languages },
    { id: 'teacher', label: 'Teacher ASR', from: 2, sub: ['', '', 'one model', 'one per language', 'routed by group'], h: [1, 1, 1, 1.4, 1.8], count: [0, 0, 1, 8, 64], tone: 'blue', icon: GraduationCap },
    { id: 'filters', label: 'Filters', from: 2, sub: ['', '', 'rate, charset, loops', '+ agreement', '+ quality set'], h: [1, 1, 0.9, 1.1, 1.3], tone: 'orange', icon: Funnel },
    { id: 'enrich', label: 'LLM text', from: 3, sub: ['', '', '', 'punctuation', 'punct., ITN'], h: [1, 1, 1, 1, 1.4], tone: 'violet', icon: Sparkles },
    { id: 'manifest', label: 'Manifest', from: 0, sub: ['JSON lines', 'JSON lines', '+ lang, source', 'sharded', 'public labels'], h: [0.5, 0.7, 0.9, 1.2, 1.6], tone: 'green', icon: FileText },
  ],
  stages: [
    {
      at: '10 h',
      title: 'A folder and a script',
      why: <p>Clips that already come with transcripts. One loop reads each file, measures its length, normalises its text and writes one JSON line. That manifest is all a trainer needs.</p>,
      rows: [
        { dim: 'Input', value: 'Short clips, each with a transcript someone typed.' },
        { dim: 'Steps', value: 'Resample to 16 kHz, Unicode NFC on the text, one manifest line per clip.' },
        { dim: 'Labels', value: 'Human transcripts, normalised with your language’s rules.' },
        { dim: 'Compute', value: 'A laptop.' },
        { dim: 'Storage', value: 'LibriSpeech train-clean-100, ten times this size, is a 6.3 GB download.', basis: 'sourced', src: ['datasets:D1'] },
      ],
      see: [see('data/manifests', 3, 'Build the manifest'), see('text/normalization', 8, 'One letter, two spellings')],
    },
    {
      at: '1k h',
      title: 'Long recordings, one transcript each',
      why: <p>Audiobooks, speeches and broadcasts come as hours of audio with one long transcript. Forced alignment finds when each word was said, so you can cut between words into short training pieces.</p>,
      rows: [
        { dim: 'Input', value: 'Long recordings with a transcript for the whole file.' },
        { dim: 'New step', value: 'Forced alignment with a CTC model, then cut at the gaps between words.' },
        { dim: 'Piece length', value: 'A setting you choose, such as 5 to 20 seconds. Granary v1 capped segments at 40 s.', basis: 'sourced', src: ['granary:G1'] },
        { dim: 'Bad pieces', value: 'Where audio and text disagree, the alignment fits badly. Drop that piece, keep the rest.' },
        { dim: 'Manifest', value: 'Offset and duration pick a slice of a long file, so the audio need not be cut on disk.' },
      ],
      see: [see('data/forced-alignment', 3, 'Force the path to spell the text'), see('data/forced-alignment', 8, 'Choose the piece length'), see('data/manifests', 11, 'Many lines, one file')],
    },
    {
      at: '10k h',
      title: 'Unlabelled audio and a teacher',
      why: (
        <p>
          Most audio has no transcript. A teacher model writes one, in two passes: name the language, then transcribe with it fixed. Simple text checks then throw out the labels that loop, invent phrases or
          could not fit the audio.
        </p>
      ),
      rows: [
        { dim: 'Input', value: 'Audio with no transcript, such as VoxPopuli’s unlabelled 400K hours (CC0, 6.4 TB).', basis: 'sourced', src: ['datasets:D5'] },
        { dim: 'Teacher', value: 'Granary v1 used Whisper large-v3 in two passes, with Silero VAD first.', basis: 'sourced', src: ['granary:G1'] },
        { dim: 'Filters', value: '4 to 30 characters a second, an allowed character set, repeated n-grams, known invented phrases.', basis: 'sourced', src: ['granary:G1'] },
        { dim: 'Compute', value: 'About 285 A100-hours to label 10k hours, assuming 8 A100s per node at ~281 audio-hours per node-hour.', basis: 'estimate', src: ['compute:G2'] },
        { dim: 'Cost', value: '$396 to $624 of GPU time on RunPod.', basis: 'estimate', src: ['compute:R1'] },
      ],
      see: [see('data/pseudo-labelling', 4, 'Two passes: language first'), see('data/filtering', 7, 'All the filters together')],
    },
    {
      at: '100k h',
      title: 'Many languages, many teachers',
      why: (
        <p>
          No single teacher is best at every language, so each language group gets its own, plus a recovery model for when the first one fails the checks. An LLM restores punctuation, but is only allowed small edits.
          Storage now shapes the plan.
        </p>
      ),
      rows: [
        { dim: 'Teachers', value: 'Granary v2 routes 7 language groups to different primary and recovery models. Hindi goes to Indic-Transcribe-core.', basis: 'sourced', src: ['granary:G5'] },
        { dim: 'Agreement', value: 'Keep a label when two models agree: CER ≤ 0.05 for languages scored by character.', basis: 'sourced', src: ['granary:G5'] },
        { dim: 'LLM text', value: 'Restore punctuation and capitals. Granary v1 kept the original text when the LLM changed more than 5% of characters.', basis: 'sourced', src: ['granary:G1'] },
        { dim: 'Throughput', value: 'Text enrichment runs at 15 to 25 audio-hours per node-hour, 11 to 19 times slower than labelling.', basis: 'sourced', src: ['compute:G2'] },
        { dim: 'Storage', value: '10 TB of audio on RunPod network storage is about $500 a month.', basis: 'estimate', src: ['compute:R1'] },
      ],
      see: [see('data/pseudo-labelling', 12, 'Granary v2: a teacher per language'), see('data/filtering', 6, 'Ask a second model'), see('data/filtering', 9, 'Let an LLM add punctuation, carefully')],
    },
    {
      at: '1M h',
      title: 'Granary scale',
      why: (
        <p>
          A million hours in, about six in ten survive. The output is published as labels and manifests only, and you download each source’s audio under its own licence. Training on the best part beats training on
          all of it.
        </p>
      ),
      rows: [
        { dim: 'Granary v1', value: '1 059 596 hours in, 643 238 kept: 60.7%. 25 European languages. Manifests 203.5 GB.', basis: 'sourced', src: ['granary:G1', 'granary:G2'] },
        { dim: 'Granary v2', value: '419 974 public hours in 48 languages, from 843 579 processed internally.', basis: 'sourced', src: ['granary:G4', 'granary:G5'] },
        { dim: 'Quality wins', value: 'Training on the high-quality 47% gave lower WER than all of it: 4.67 vs 4.91.', basis: 'sourced', src: ['granary:G5'] },
        { dim: 'Filter cost', value: 'The quality filter runs on CPUs at ~10 400 audio-hours per CPU-node-hour.', basis: 'sourced', src: ['granary:G5'] },
        { dim: 'Storage', value: 'YODAS alone is 34.9 TB (v1.1) and 60.3 TB (v2.1) on Hugging Face.', basis: 'sourced', src: ['datasets:D6'] },
        { dim: 'Gaps', value: 'Granary v2 has under about 45 hours for each Indian language. Indian data still comes from AI4Bharat.', basis: 'sourced', src: ['granary:G5'] },
      ],
      see: [see('data/pseudo-labelling', 9, 'Granary kept 60.7%'), see('data/filtering', 12, 'Less data, lower WER'), see('data/datasets', 10, 'Indian data lives at AI4Bharat')],
    },
  ],
}
