import { concat, fade, mix, noise, seededRandom, sine, stft } from '../../../ui'

/**
 * A toy language where every letter is a pure tone, so the browser can play the
 * part of an acoustic model: a letter's probability in a frame is its tone's share
 * of the energy. Forced alignment on top of that is the real algorithm, a port of
 * sfs.ctc.viterbi_alignment and sfs.ctc.alignment_segments.
 */

export const SR = 16000
export const HOP = 320 // 20 ms frames
export const FRAME_S = HOP / SR
const NFFT = 512
export const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
/** Vocabulary: id 0 is the blank, then a to z. */
export const VOCAB = ['∅', ...LETTERS]

export const SCRIPT =
  'speech from scratch starts with sound. a microphone measures air pressure many times each second. ' +
  'we cut long recordings into short pieces because a model trains faster on clips of a few seconds. ' +
  'forced alignment finds where each word begins and ends. ' +
  'then we cut at the quiet gaps between words and keep every piece with its own text.'

export const WORDS = SCRIPT.replace(/\./g, '').split(' ')

/** Indices into WORDS where a sentence ends: a longer pause follows. */
const SENTENCE_END = new Set(SCRIPT.split(' ').flatMap((w, i) => (w.endsWith('.') ? [i] : [])))

export const letterFreq = (c: string) => 320 * Math.pow(2, (LETTERS.indexOf(c) / 25) * 3.2)

export interface Recording {
  samples: Float32Array
  /** True start and end of each spoken word, in seconds. Only the figure for the answer uses these. */
  truth: [number, number][]
}

export function speak(): Recording {
  const rand = seededRandom(21)
  const parts: Float32Array[] = [new Float32Array(Math.round(0.4 * SR))]
  const truth: [number, number][] = []
  let t = 0.4
  WORDS.forEach((w, i) => {
    const start = t
    for (const c of w) {
      const d = 0.05 + rand() * 0.04
      parts.push(fade(sine({ freq: letterFreq(c), duration: d, amp: 0.5 + rand() * 0.3 }), SR, 0.006))
      t += Math.round(d * SR) / SR
    }
    truth.push([start, t])
    const gap = SENTENCE_END.has(i) ? 0.45 + rand() * 0.3 : 0.09 + rand() * 0.16
    parts.push(new Float32Array(Math.round(gap * SR)))
    t += Math.round(gap * SR) / SR
  })
  parts.push(new Float32Array(Math.round(0.4 * SR)))
  const voice = concat(parts)
  return { samples: mix(voice, noise({ duration: voice.length / SR, amp: 0.03, seed: 9 })), truth }
}

/** log P(symbol | frame) for every 20 ms frame: logProbs[t][v], v = 0 is the blank. */
export function emissions(samples: Float32Array) {
  const spec = stft(samples, SR, { nFft: NFFT, winLength: NFFT, hop: HOP, center: true })
  const bins = [...LETTERS].map(c => Math.round((letterFreq(c) * NFFT) / SR))
  const energy = spec.data.map(col => bins.map(b => col[b - 1] + col[b] + col[b + 1]))
  const loud = energy.map(e => Math.max(...e)).sort((a, b) => a - b)
  const floor = 0.03 * loud[Math.floor(loud.length * 0.9)]
  return energy.map(e => {
    const total = e.reduce((s, v) => s + v, floor)
    return [Math.log(floor / total), ...e.map(v => Math.log(v / total + 1e-9))]
  })
}

export const encodeLetters = (words: string[]) => [...words.join('')].map(c => LETTERS.indexOf(c) + 1)

/** The most likely path that spells `target`: one symbol per frame, plus the log-prob of each frame on it. */
export function viterbiAlignment(logProbs: number[][], target: number[]) {
  const T = logProbs.length
  const ext = [0]
  for (const y of target) ext.push(y, 0)
  const S = ext.length
  const score = new Float64Array(S).fill(-Infinity)
  const back = new Int32Array(T * S)
  score[0] = logProbs[0][ext[0]]
  score[1] = logProbs[0][ext[1]]
  for (let t = 1; t < T; t++) {
    const prev = score.slice()
    const lp = logProbs[t]
    for (let s = 0; s < S; s++) {
      let best = prev[s]
      let arg = s
      if (s >= 1 && prev[s - 1] > best) {
        best = prev[s - 1]
        arg = s - 1
      }
      if (s >= 2 && ext[s] !== 0 && ext[s] !== ext[s - 2] && prev[s - 2] > best) {
        best = prev[s - 2]
        arg = s - 2
      }
      score[s] = best + lp[ext[s]]
      back[t * S + s] = arg
    }
  }
  let s = score[S - 1] >= score[S - 2] ? S - 1 : S - 2
  const states = new Int32Array(T)
  states[T - 1] = s
  for (let t = T - 1; t > 0; t--) {
    s = back[t * S + s]
    states[t - 1] = s
  }
  const symbols = Array.from(states, st => ext[st])
  const frameLogProb = symbols.map((v, t) => logProbs[t][v])
  return { symbols, states: Array.from(states), ext, frameLogProb }
}

/** Runs of one symbol, blanks dropped: (token, startFrame, endFrameExclusive). */
export function alignmentSegments(symbols: number[]) {
  const segs: [number, number, number][] = []
  let start = 0
  for (let t = 1; t <= symbols.length; t++) {
    if (t === symbols.length || symbols[t] !== symbols[start]) {
      if (symbols[start] !== 0) segs.push([symbols[start], start, t])
      start = t
    }
  }
  return segs
}

export interface WordTime {
  word: string
  start: number
  end: number
}

/** The k-th letter run belongs to the k-th letter of the transcript, so group runs by word. */
export function wordTimes(words: string[], symbols: number[]): WordTime[] {
  const runs = alignmentSegments(symbols)
  const out: WordTime[] = []
  let k = 0
  for (const w of words) {
    const first = runs[k]
    const last = runs[k + w.length - 1]
    out.push({ word: w, start: first[1] * FRAME_S, end: last[2] * FRAME_S })
    k += w.length
  }
  return out
}

export interface Segment {
  start: number
  end: number
  words: WordTime[]
}

/** Greedy: keep adding words while the piece stays under maxLen, then cut in the middle of the gap. */
export function cutSegments(words: WordTime[], maxLen: number, total: number): Segment[] {
  const segs: Segment[] = []
  let cur: WordTime[] = []
  const flush = (next?: WordTime) => {
    if (!cur.length) return
    const prevEnd = segs.length ? segs[segs.length - 1].end : Math.max(0, cur[0].start - 0.2)
    const last = cur[cur.length - 1]
    const end = next ? (last.end + next.start) / 2 : Math.min(total, last.end + 0.2)
    segs.push({ start: prevEnd, end, words: cur })
    cur = []
  }
  for (const w of words) {
    const start = segs.length ? segs[segs.length - 1].end : Math.max(0, (cur[0] ?? w).start - 0.2)
    if (cur.length && w.end - start > maxLen) flush(w)
    cur.push(w)
  }
  flush()
  const last = segs[segs.length - 1]
  if (segs.length > 1 && last.end - last.start < 2) {
    const prev = segs[segs.length - 2]
    segs.splice(-2, 2, { start: prev.start, end: last.end, words: [...prev.words, ...last.words] })
  }
  return segs
}

/** Mean log-prob per frame of the aligned path inside a segment: low means the text and audio disagree. */
export function segmentScore(seg: Segment, frameLogProb: number[]) {
  const a = Math.floor(seg.start / FRAME_S)
  const b = Math.min(frameLogProb.length, Math.ceil(seg.end / FRAME_S))
  let s = 0
  for (let t = a; t < b; t++) s += frameLogProb[t]
  return s / Math.max(1, b - a)
}
