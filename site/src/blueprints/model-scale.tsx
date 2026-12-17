import { AudioLines, Brain, Cpu, FileText, Funnel, GraduationCap, Puzzle } from 'lucide-react'
import { see } from '../practice/shared/see'
import type { Blueprint } from './types'

export const modelScale: Blueprint = {
  id: 'model-scale',
  title: 'A speech model from 10 hours to 1 million hours',
  teaser: 'What changes in data, model, tokenizer, compute and cost as the training set grows a hundred thousand times.',
  intro: (
    <p>
      The same machine at every size: audio comes in, becomes labelled training lines, and trains a model on GPUs. Drag the size. Watch which parts appear, and which numbers change by orders of magnitude.
      The middle three stops are the course’s own three releases.
    </p>
  ),
  stations: [
    { id: 'audio', label: 'Audio', from: 0, sub: ['a folder', 'one download', 'gated sets', 'tens of TB', 'many sources'], h: [0.6, 1, 1.5, 2.2, 3], tone: 'amber', icon: AudioLines },
    { id: 'labeller', label: 'Teacher', from: 3, sub: ['', '', '', 'pseudo-labels', 'per language'], h: [1, 1, 1, 1.4, 1.8], tone: 'teal', icon: GraduationCap },
    { id: 'filters', label: 'Filters', from: 3, sub: ['', '', '', 'rate, charset, loops', '+ agreement'], h: [1, 1, 1, 1, 1.3], tone: 'orange', icon: Funnel },
    { id: 'manifest', label: 'Manifest', from: 0, sub: ['JSON lines', 'JSON lines', '+ language tag', '+ α sampling', '+ corpus mix'], h: [0.6, 0.8, 1, 1.3, 1.6], tone: 'green', icon: FileText },
    { id: 'tokenizer', label: 'Tokenizer', from: 0, sub: ['characters', 'characters', 'new pieces', 'shared pieces', 'shared pieces'], h: [0.6, 0.6, 0.9, 1.1, 1.2], tone: 'violet', icon: Puzzle },
    { id: 'model', label: 'Model', from: 0, sub: ['fine-tune', 'small CTC', '0.6B fine-tune', '0.6B TDT', '0.6B and up'], h: [0.8, 1, 1.6, 2, 2.6], tone: 'blue', icon: Brain },
    { id: 'gpus', label: 'GPUs', from: 0, sub: ['1 GPU, hours', '1 RTX 4090', '1 A100 80GB', 'many A100s', '128 A100s'], h: [0.5, 0.5, 0.6, 0.7, 0.8], count: [1, 1, 1, 16, 128], tone: 'pink', icon: Cpu },
  ],
  stages: [
    {
      at: '10 h',
      title: 'A folder and one GPU',
      why: <p>Ten hours is enough to adapt a model that already knows speech, and far too little to teach one from nothing. Write a manifest, keep characters as the vocabulary, and fine-tune.</p>,
      rows: [
        { dim: 'Data', value: 'One language, about 10 hours. FLEURS has about 12 hours per language, under CC BY 4.0.', basis: 'sourced', src: ['datasets:D3'] },
        { dim: 'Model', value: 'Fine-tune a pretrained model. A model trained from scratch on 10 hours learns very little.' },
        { dim: 'Tokenizer', value: 'Characters, or the pretrained model’s own vocabulary.' },
        { dim: 'Compute', value: 'One rented GPU for a few hours.', basis: 'illustrative' },
        { dim: 'Cost', value: 'An RTX 4090 is $0.34 an hour on RunPod Community Cloud.', basis: 'sourced', src: ['compute:R1'] },
      ],
      see: [see('data/manifests', 2, 'One line per utterance'), see('data/datasets', 4, 'Only 1.8K hours come with words')],
    },
    {
      at: '100 h',
      title: 'sfs-tiny: train from scratch',
      why: <p>A hundred clean, permissively licensed hours is the smallest set where training a small model from scratch teaches it real English. This is the course’s first release.</p>,
      rows: [
        { dim: 'Data', value: 'LibriSpeech train-clean-100: 100 hours, a 6.3 GB download, CC BY 4.0.', basis: 'sourced', src: ['datasets:D1'] },
        { dim: 'Model', value: 'A small Conformer-CTC, trained from scratch with the sfs package.' },
        { dim: 'Tokenizer', value: 'Characters: one script, and 4× frame shrinking leaves enough frames.' },
        { dim: 'Compute', value: '2.5 to 20 GPU-hours on an RTX 4090, for 50 to 100 epochs.', basis: 'estimate', src: ['compute:R1'] },
        { dim: 'Cost', value: 'Under $20 of GPU time, before reruns.', basis: 'estimate', src: ['compute:R1'] },
      ],
      see: [see('data/datasets', 8, 'LibriSpeech feeds the first model'), see('learning/overfitting', 11, 'Speech models are checked the same way')],
    },
    {
      at: '20k h',
      title: 'sfs-indic: fine-tune for new languages',
      why: (
        <p>
          Tens of thousands of labelled hours exist for Indian languages, but no open base model in the course’s family covers them. So you keep a strong pretrained encoder and teach it new languages, scripts
          and a new tokenizer.
        </p>
      ),
      rows: [
        { dim: 'Data', value: 'AI4Bharat IndicVoices, Shrutilipi and Kathbath: about 19.3K labelled hours. Some sets are gated behind access forms.', basis: 'sourced', src: ['datasets:D12', 'datasets:D16', 'datasets:D14'] },
        { dim: 'Model', value: 'Fine-tune a 0.6B pretrained model. Parakeet v3 covers no Indian language.', basis: 'sourced', src: ['models:P1'] },
        { dim: 'Tokenizer', value: 'New subword pieces for Devanagari and the other scripts. Parakeet v3’s tokenizer has none: the course scanned every piece.', basis: 'sourced', src: ['models:P1'] },
        { dim: 'Compute', value: '36 to 965 A100-hours for 5 to 10 epochs over 5k to 19.3k hours.', basis: 'estimate', src: ['compute:R1'] },
        { dim: 'Cost', value: '$50 to $2.1k on RunPod A100 80GB.', basis: 'estimate', src: ['compute:R1'] },
      ],
      see: [see('case-studies/indic', 11, 'What sfs-indic will do'), see('text/normalization', 7, 'Hindi needs its own rules'), see('data/datasets', 10, 'Indian data lives at AI4Bharat')],
    },
    {
      at: '100k h',
      title: 'sfs-multilingual: labels you make yourself',
      why: (
        <p>
          At this size people did not transcribe most of the audio. A teacher model did, so a labelling and filtering stage appears. With many languages, the sampler has to stop the big ones drowning the small
          ones, and training spreads over many GPUs.
        </p>
      ),
      rows: [
        { dim: 'Data', value: 'A 100k-hour open multilingual mix, such as Granary v1 labels (CC BY 4.0) on VoxPopuli audio (CC0).', basis: 'estimate', src: ['granary:G2', 'datasets:D5'] },
        { dim: 'Labels', value: 'Pseudo-labels, filtered. 10k hours of labelling at Granary v2’s ~281 audio-hours per node-hour is about 285 A100-hours.', basis: 'estimate', src: ['compute:G2'] },
        { dim: 'Model', value: 'A 0.6B FastConformer-TDT trained from scratch: 8× frame shrinking and frame skipping keep it fast.', basis: 'sourced', src: ['models:P6', 'models:P5'] },
        { dim: 'Tokenizer', value: 'One shared SentencePiece vocabulary. Parakeet v3 uses 8 192 pieces for 25 languages.', basis: 'sourced', src: ['models:P1'] },
        { dim: 'Compute', value: '1.4k to 5k A100-hours for 10 epochs.', basis: 'estimate', src: ['compute:R1'] },
        { dim: 'Cost', value: '$2.0k to $11.0k of GPU time, plus storage: 10 TB on network storage is about $500 a month.', basis: 'estimate', src: ['compute:R1'] },
      ],
      see: [see('data/pseudo-labelling', 3, 'The pseudo-labelling machine'), see('data/multilingual-balance', 8, 'Choose α'), see('data/datasets', 12, 'Hours cost disk')],
    },
    {
      at: '1M h',
      title: 'Lab scale: Parakeet and Whisper',
      why: (
        <p>
          Near a million hours, every part is industrial. Labels come from a pipeline with a teacher per language group. Training runs on a hundred GPUs or more, often in stages: long on a lot of decent data, then
          briefly on a little excellent data.
        </p>
      ),
      rows: [
        { dim: 'Data', value: 'Parakeet v3: about 660k hours of Granary pseudo-labels plus about 10k human-labelled hours. Whisper: 680k hours of web audio.', basis: 'sourced', src: ['models:P1', 'models:W1'] },
        { dim: 'Labels', value: 'Granary v1 kept 643 238 of 1 059 596 hours, 60.7%, after its filters.', basis: 'sourced', src: ['granary:G1'] },
        { dim: 'Model', value: 'parakeet-tdt-0.6b-v3: 600M parameters. Whisper large: 1 550M.', basis: 'sourced', src: ['models:P1', 'models:W2'] },
        { dim: 'Tokenizer', value: 'One 8 192-piece SentencePiece vocabulary shared by all 25 languages.', basis: 'sourced', src: ['models:P1'] },
        { dim: 'Compute', value: 'Stage 1: 150 000 steps on 128 A100s. Stage 2: 5 000 steps on 4 A100s. Wall-clock time is not published.', basis: 'sourced', src: ['compute:P1'] },
        { dim: 'Cost', value: '$7.4k to $35k for the same GPU-steps at RunPod prices, assuming 1 to 3 s a step. From scratch costs more.', basis: 'estimate', src: ['compute:R1', 'compute:P1'] },
      ],
      see: [see('case-studies/parakeet', 8, 'Data: Granary plus a clean set'), see('case-studies/parakeet', 9, 'Training in two stages'), see('case-studies/whisper', 1, 'Bet on quantity')],
    },
  ],
}
