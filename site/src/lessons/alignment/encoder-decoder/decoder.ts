/**
 * A toy attention decoder with hand-set numbers, so the lesson can step
 * through decoding one token at a time. The audio is 24 encoder frames of
 * "the cat sat" with silence around it, or 24 frames of silence. Each output
 * token has a list of candidates with chances, and a cross-attention row over
 * the frames: where the decoder looked to choose it. Frames are 40 ms to match
 * the other alignment lessons; Whisper's encoder frames are 20 ms.
 */

export const FRAME_S = 0.04
export const N_FRAMES = 24

/** Frames each word covers, [start, end] inclusive. */
const WORDS: { text: string; span: [number, number] }[] = [
  { text: 'the', span: [3, 6] },
  { text: ' cat', span: [7, 12] },
  { text: ' sat', span: [13, 18] },
]

export type AudioKind = 'speech' | 'silence'

export function frameEnergy(kind: AudioKind) {
  return Array.from({ length: N_FRAMES }, (_, t) => (kind === 'silence' ? 0.03 : WORDS.some(w => t >= w.span[0] && t <= w.span[1]) ? 0.55 + 0.25 * Math.sin(t * 1.7) ** 2 : 0.03))
}

export interface DecodeStep {
  token: string
  special: boolean
  candidates: { token: string; p: number }[]
  attention: number[]
}

function bump(center: number, width: number) {
  const row = Array.from({ length: N_FRAMES }, (_, t) => Math.exp(-(((t - center) / width) ** 2)))
  const s = row.reduce((a, b) => a + b, 0)
  return row.map(v => v / s)
}

const flat = () => new Array<number>(N_FRAMES).fill(1 / N_FRAMES)
const stamp = (frame: number) => `<${(frame * FRAME_S).toFixed(2)}>`

export interface PromptOptions {
  timestamps: boolean
  task: 'transcribe' | 'translate'
  noSpeechCheck: boolean
}

/** The start of the decoder's input: start, the language it detected, the task, and the timestamp switch. */
export function prompt(o: PromptOptions) {
  return ['<start>', '<en>', `<${o.task}>`, ...(o.timestamps ? [] : ['<no-timestamps>'])]
}

/** Which language the decoder thinks it hears. With silence, the guess is nearly flat. */
export function languageGuess(kind: AudioKind) {
  return kind === 'speech'
    ? [
        { token: '<en>', p: 0.93 },
        { token: '<de>', p: 0.02 },
        { token: '<nl>', p: 0.02 },
        { token: 'other', p: 0.03 },
      ]
    : [
        { token: '<en>', p: 0.31 },
        { token: '<de>', p: 0.12 },
        { token: '<nl>', p: 0.09 },
        { token: 'other', p: 0.48 },
      ]
}

export function decode(kind: AudioKind, o: PromptOptions): DecodeStep[] {
  if (kind === 'silence') {
    if (o.noSpeechCheck) {
      return [{ token: '<no-speech>', special: true, candidates: [{ token: '<no-speech>', p: 0.81 }, { token: 'Thank', p: 0.08 }, { token: 'you', p: 0.04 }], attention: flat() }]
    }
    const words = ['Thank', ' you', ' very', ' much', '.']
    const steps: DecodeStep[] = words.map((w, i) => ({
      token: w,
      special: false,
      candidates: [
        { token: w, p: [0.21, 0.64, 0.38, 0.71, 0.55][i] },
        { token: ['<end>', ' for', ' so', ' for', '!'][i], p: [0.19, 0.09, 0.2, 0.08, 0.2][i] },
        { token: ['Bye', '<end>', '<end>', '<end>', '<end>'][i], p: [0.12, 0.08, 0.15, 0.07, 0.16][i] },
      ],
      attention: flat(),
    }))
    return [...steps, { token: '<end>', special: true, candidates: [{ token: '<end>', p: 0.88 }, { token: ' Thank', p: 0.05 }], attention: flat() }]
  }
  const steps: DecodeStep[] = []
  if (o.timestamps) steps.push({ token: stamp(WORDS[0].span[0]), special: true, candidates: [{ token: stamp(3), p: 0.71 }, { token: stamp(2), p: 0.14 }, { token: stamp(4), p: 0.1 }], attention: bump(WORDS[0].span[0], 1.2) })
  const alts = [
    [{ token: ' a', p: 0.05 }, { token: 'this', p: 0.03 }],
    [{ token: ' hat', p: 0.09 }, { token: ' cap', p: 0.03 }],
    [{ token: ' sad', p: 0.21 }, { token: ' sat.', p: 0.08 }],
  ]
  const ps = [0.9, 0.85, 0.66]
  WORDS.forEach((w, i) => {
    steps.push({ token: w.text, special: false, candidates: [{ token: w.text, p: ps[i] }, ...alts[i]], attention: bump((w.span[0] + w.span[1]) / 2, (w.span[1] - w.span[0]) / 2 + 0.6) })
  })
  if (o.timestamps) steps.push({ token: stamp(WORDS[2].span[1] + 1), special: true, candidates: [{ token: stamp(19), p: 0.64 }, { token: stamp(20), p: 0.2 }, { token: '.', p: 0.09 }], attention: bump(WORDS[2].span[1] + 1, 1.2) })
  steps.push({ token: '<end>', special: true, candidates: [{ token: '<end>', p: 0.91 }, { token: '.', p: 0.05 }], attention: bump(20, 3) })
  return steps
}
