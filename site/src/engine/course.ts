/**
 * The course outline: modules and lessons in order. It mirrors CURRICULUM.md;
 * change both together. Lesson content lives in src/lessons/<module>/<lesson>/
 * and is found by import.meta.glob, so adding a lesson never edits this file.
 */
import type { Lesson, Tone } from './types'

export interface LessonEntry {
  id: string
  slug: string
  title: string
  /** The one idea, from CURRICULUM.md. */
  idea: string
}

export interface ModuleEntry {
  id: string
  number: number
  slug: string
  title: string
  /** The module's colour (docs/DESIGN.md): its folder in the course tree, its home badge and cheatsheet header. */
  tone: Tone
  lessons: LessonEntry[]
}

/** GitHub repo URL, linked from the header and the notebook cards. */
export const repoUrl = 'https://github.com/Yash-1511/speech-from-scratch'

/** Opens a notebook from the repo in Google Colab. */
export const colabHref = (notebook: string) => `${repoUrl.replace('github.com', 'colab.research.google.com/github')}/blob/main/${notebook}`

export interface Release {
  name: string
  what: string
  where: string
}

export const releases: Release[] = [
  { name: 'sfs-tiny', what: 'A small Conformer-CTC trained from scratch on about 100 hours of English', where: 'Module 09, lessons 1–2' },
  { name: 'sfs-indic', what: 'Parakeet v3 fine-tuned to add Hindi and other Indian languages', where: 'Module 09, lessons 3–4' },
  { name: 'sfs-multilingual', what: 'A FastConformer-TDT trained from scratch on open multilingual data; sponsor-funded', where: 'Module 09, lesson 5' },
]

export const modules: ModuleEntry[] = [
  {
    id: 'm01',
    number: 1,
    slug: 'sound',
    title: "Sound",
    tone: 'amber',
    lessons: [
      { id: 'm01-l01', slug: 'what-is-sound', title: "What sound is", idea: "Sound is air pressure changing over time; a microphone turns it into a list of numbers." },
      { id: 'm01-l02', slug: 'sampling', title: "Sampling and bit depth", idea: "How often you measure (sample rate) and how finely (bit depth) decide what you can keep. Nyquist." },
      { id: 'm01-l03', slug: 'frequencies', title: "From time to frequency", idea: "Any sound is a sum of sine waves; the Fourier transform finds them." },
      { id: 'm01-l04', slug: 'spectrograms', title: "Spectrograms", idea: "Slice the sound into short windows and take the frequencies of each: time × frequency × energy." },
      { id: 'm01-l05', slug: 'mel-features', title: "Mel scale and log-mel features", idea: "Squash frequencies the way ears do, take the log, and you have what every ASR model eats." },
    ],
  },
  {
    id: 'm02',
    number: 2,
    slug: 'text',
    title: "Text",
    tone: 'teal',
    lessons: [
      { id: 'm02-l01', slug: 'normalization', title: "Text normalization", idea: "\"Dr. Smith paid $5\" has many correct transcripts; pick one written form and stick to it." },
      { id: 'm02-l02', slug: 'tokenizers', title: "Tokenizers", idea: "Characters, words or subword pieces (BPE/SentencePiece); one vocabulary for many scripts." },
      { id: 'm02-l03', slug: 'wer', title: "Measuring errors: WER and CER", idea: "Edit distance between what was said and what the model wrote." },
    ],
  },
  {
    id: 'm03',
    number: 3,
    slug: 'learning',
    title: "How models learn",
    tone: 'green',
    lessons: [
      { id: 'm03-l01', slug: 'neural-networks', title: "A neural network in one picture", idea: "Numbers in, weighted sums and bends, numbers out." },
      { id: 'm03-l02', slug: 'training-loop', title: "The training loop", idea: "Guess, measure the loss, nudge every weight downhill, repeat." },
      { id: 'm03-l03', slug: 'overfitting', title: "Overfitting and validation", idea: "A model that memorises the training set is useless; hold data out to notice." },
      { id: 'm03-l04', slug: 'attention', title: "Attention", idea: "Each frame looks at every other frame and decides what to borrow." },
    ],
  },
  {
    id: 'm04',
    number: 4,
    slug: 'alignment',
    title: "Turning sound into text",
    tone: 'orange',
    lessons: [
      { id: 'm04-l01', slug: 'alignment-problem', title: "The alignment problem", idea: "400 audio frames, 12 letters, and nobody says which frame is which letter." },
      { id: 'm04-l02', slug: 'ctc', title: "CTC", idea: "Predict a letter or a blank for every frame, then merge repeats and drop blanks." },
      { id: 'm04-l03', slug: 'ctc-decoding', title: "Decoding CTC", idea: "Greedy, beam search, and adding a language model." },
      { id: 'm04-l04', slug: 'transducer', title: "RNN-Transducer", idea: "A small decoder remembers what it already wrote; the model emits tokens as audio streams in." },
      { id: 'm04-l05', slug: 'tdt', title: "Token-and-Duration Transducer", idea: "Also predict how many frames to skip; this is what makes Parakeet fast." },
      { id: 'm04-l06', slug: 'encoder-decoder', title: "Attention encoder-decoder", idea: "Whisper's way: an encoder listens, a decoder writes like a language model." },
    ],
  },
  {
    id: 'm05',
    number: 5,
    slug: 'encoders',
    title: "Encoders",
    tone: 'blue',
    lessons: [
      { id: 'm05-l01', slug: 'subsampling', title: "Convolutional subsampling", idea: "100 frames a second is too many; strided convolutions shrink it 4–8×." },
      { id: 'm05-l02', slug: 'transformer-encoder', title: "The Transformer encoder", idea: "Self-attention plus feed-forward, stacked." },
      { id: 'm05-l03', slug: 'conformer', title: "The Conformer", idea: "Add convolution so the model sees both local detail and the whole utterance." },
      { id: 'm05-l04', slug: 'fastconformer', title: "FastConformer and long audio", idea: "8× subsampling and limited-context attention make hour-long audio affordable." },
    ],
  },
  {
    id: 'm06',
    number: 6,
    slug: 'data',
    title: "Data at scale",
    tone: 'teal',
    lessons: [
      { id: 'm06-l01', slug: 'datasets', title: "The open dataset landscape", idea: "What exists, in which languages, how many hours, under which licence." },
      { id: 'm06-l02', slug: 'manifests', title: "Manifests and data loading", idea: "One JSON line per utterance: path, duration, text." },
      { id: 'm06-l03', slug: 'forced-alignment', title: "Forced alignment and segmentation", idea: "Cut long recordings into clean 5–20 second training pieces." },
      { id: 'm06-l04', slug: 'pseudo-labelling', title: "Pseudo-labelling", idea: "Use a good model to transcribe unlabelled audio, keep only what you trust." },
      { id: 'm06-l05', slug: 'filtering', title: "Filtering for quality", idea: "Language ID, character-rate checks and agreement filters throw out bad pairs." },
      { id: 'm06-l06', slug: 'multilingual-balance', title: "Balancing many languages", idea: "Sample small languages up and big ones down so nobody is drowned out." },
    ],
  },
  {
    id: 'm07',
    number: 7,
    slug: 'training',
    title: "Training at scale",
    tone: 'pink',
    lessons: [
      { id: 'm07-l01', slug: 'augmentation', title: "SpecAugment and noise", idea: "Blank out bands of time and frequency so the model can't lean on any one of them." },
      { id: 'm07-l02', slug: 'bucketing', title: "Batching by length", idea: "Pad less by putting similar-length clips together." },
      { id: 'm07-l03', slug: 'memory', title: "Mixed precision and GPU memory", idea: "What fills a GPU, and how bf16 cuts activations by about a third." },
      { id: 'm07-l04', slug: 'multi-gpu', title: "Training on many GPUs", idea: "Data parallel: every GPU gets a slice of the batch, gradients are averaged." },
      { id: 'm07-l05', slug: 'pretraining', title: "Self-supervised pretraining", idea: "Learn from audio with no transcripts by predicting masked pieces." },
      { id: 'm07-l06', slug: 'fine-tuning', title: "Fine-tuning without forgetting", idea: "Teach a new language without erasing the old ones." },
    ],
  },
  {
    id: 'm08',
    number: 8,
    slug: 'case-studies',
    title: "How the labs did it",
    tone: 'red',
    lessons: [
      { id: 'm08-l01', slug: 'whisper', title: "OpenAI Whisper", idea: "680k hours of weakly labelled web audio and one multitask decoder." },
      { id: 'm08-l02', slug: 'parakeet', title: "NVIDIA Parakeet", idea: "FastConformer + TDT trained on open pseudo-labelled data (Granary)." },
      { id: 'm08-l03', slug: 'indic', title: "Sarvam and Indian-language ASR", idea: "Many scripts, code-switching, and the datasets that made Indic ASR possible." },
      { id: 'm08-l04', slug: 'closed-models', title: "Closed models", idea: "ElevenLabs Scribe, gpt-4o-transcribe: what is public, and what we can and cannot infer." },
    ],
  },
  {
    id: 'm09',
    number: 9,
    slug: 'build',
    title: "Build your model",
    tone: 'sand',
    lessons: [
      { id: 'm09-l01', slug: 'build-tiny', title: "Build sfs-tiny", idea: "Train a Conformer-CTC from scratch with the `sfs` package." },
      { id: 'm09-l02', slug: 'runpod', title: "Train on a rented GPU", idea: "RunPod from zero: pick a GPU, mount data, train, download weights." },
      { id: 'm09-l03', slug: 'finetune-parakeet', title: "Fine-tune Parakeet for new languages", idea: "Build `sfs-indic` with NeMo." },
      { id: 'm09-l04', slug: 'evaluate', title: "Evaluate like a lab", idea: "Normalised WER on FLEURS and IndicVoices; compare against public numbers fairly." },
      { id: 'm09-l05', slug: 'flagship', title: "The flagship run", idea: "Plan `sfs-multilingual`: data mix, compute, cost, and what a sponsor pays for." },
    ],
  },
  {
    id: 'm10',
    number: 10,
    slug: 'ship',
    title: "Ship it",
    tone: 'green',
    lessons: [
      { id: 'm10-l01', slug: 'streaming', title: "Streaming recognition", idea: "Cache what you've heard, emit text with a fixed delay." },
      { id: 'm10-l02', slug: 'quantization', title: "Smaller and faster", idea: "int8 shrinks the model, ONNX speeds it up: measure both, because one does not imply the other." },
      { id: 'm10-l03', slug: 'serving', title: "Serving and a demo app", idea: "A transcription API and a browser demo." },
    ],
  },]

type LessonModule = { default: Lesson }

const loaders = import.meta.glob<LessonModule>('../lessons/*/*/index.tsx')

function loaderPath(moduleSlug: string, lessonSlug: string) {
  return `../lessons/${moduleSlug}/${lessonSlug}/index.tsx`
}

/** True when the lesson has a folder with an index.tsx. Otherwise it shows as "coming soon". */
export function isAvailable(moduleSlug: string, lessonSlug: string) {
  return loaderPath(moduleSlug, lessonSlug) in loaders
}

const cache = new Map<string, Promise<Lesson>>()

/** Load a lesson's code. Each lesson is its own chunk, fetched on first visit. */
export function loadLesson(moduleSlug: string, lessonSlug: string): Promise<Lesson> | null {
  const key = loaderPath(moduleSlug, lessonSlug)
  const load = loaders[key]
  if (!load) return null
  let p = cache.get(key)
  if (!p) {
    p = load().then(m => m.default)
    cache.set(key, p)
  }
  return p
}

export interface LessonRef {
  module: ModuleEntry
  lesson: LessonEntry
  /** Position in the whole course, 0-based. */
  index: number
}

export const allLessons: LessonRef[] = modules.flatMap(module => module.lessons.map(lesson => ({ module, lesson, index: 0 }))).map((ref, index) => ({ ...ref, index }))

export function findLesson(moduleSlug: string, lessonSlug: string) {
  return allLessons.find(r => r.module.slug === moduleSlug && r.lesson.slug === lessonSlug) ?? null
}

export function findModule(moduleSlug: string) {
  return modules.find(m => m.slug === moduleSlug) ?? null
}

/** Neighbouring lessons in course order, for "next lesson" links. */
export function neighbours(ref: LessonRef) {
  return { prev: allLessons[ref.index - 1] ?? null, next: allLessons[ref.index + 1] ?? null }
}

export const lessonHref = (moduleSlug: string, lessonSlug: string, step = 1) => `#/${moduleSlug}/${lessonSlug}/${step}`

/** Lessons whose folders exist, so unbuilt lessons in course.ts do not break anything. */
export const availableLessons = () => allLessons.filter(r => isAvailable(r.module.slug, r.lesson.slug))
