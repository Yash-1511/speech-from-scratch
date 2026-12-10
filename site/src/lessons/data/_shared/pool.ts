import { seededRandom, cer, wer } from '../../../ui'

/**
 * A made-up pool of pseudo-labelled clips for the pseudo-labelling and filtering
 * lessons. Each clip has the hidden true transcript, so the stage can measure
 * label quality (real WER against the truth). The filters only look at what a
 * real pipeline sees: the label, the duration and the language-ID output.
 * None of these numbers are Granary's. Granary's real numbers are in docs/research/granary.md.
 */

export type Source = 'YODAS' | 'YouTube-Commons' | 'MOSEL'
export type Issue = 'clean' | 'noisy' | 'hallucination' | 'loop' | 'wrong-language' | 'charset' | 'too-long'

export interface Clip {
  id: number
  source: Source
  duration: number
  truth: string
  /** Pass 2 output: the pseudo-label. */
  label: string
  /** A second model's output on the same audio, for the agreement filter. */
  second: string
  /** Pass 1 output. */
  langPred: string
  langProb: number
  issue: Issue
  wer: number
}

const SENTENCES = [
  'the committee will vote on the proposal tomorrow morning',
  'we need better roads in the rural regions',
  'thank you for coming to this meeting',
  'the report was published last week',
  'farmers have asked for more support this year',
  'let me show you how to fix the bike chain',
  'today we are making bread with only four ingredients',
  'the train leaves from platform two at noon',
  'this question was raised by several members',
  'my grandmother grew tomatoes in the garden',
  'the new law protects workers in small companies',
  'turn the dial slowly until you hear a click',
  'prices rose again in the second quarter',
  'the river floods every spring after the snow melts',
  'please open your books at chapter seven',
  'we cannot accept this amendment in its current form',
  'the museum is closed on mondays',
  'children learn languages faster than adults',
  'the battery lasts about ten hours',
  'i would like to thank the rapporteur for her work',
  'the storm knocked out power across the city',
  'add a pinch of salt and stir for two minutes',
  'the minister will answer questions after lunch',
  'our team won the match in the last minute',
]
const HALLUCINATIONS = ['thank you very much', 'thanks for watching', 'subtitles by the community', 'please subscribe to the channel']
const SPANISH = ['gracias por su atención', 'el informe se publicó la semana pasada', 'vamos a votar mañana por la mañana']
const ODD = ['♪ ♪ ♪', '[music]', 'ï»¿the', 'тест']
const FILLER = ['uh', 'the', 'a', 'and', 'so', 'well']

export const HALLUCINATION_PHRASES = HALLUCINATIONS
export const ENGLISH_CHARSET = new Set("abcdefghijklmnopqrstuvwxyz' ")

function corrupt(text: string, rate: number, rand: () => number) {
  const words = text.split(' ')
  const out: string[] = []
  for (const w of words) {
    const r = rand()
    if (r < rate / 3) continue
    if (r < (2 * rate) / 3) out.push(FILLER[Math.floor(rand() * FILLER.length)])
    else if (r < rate) out.push(w, FILLER[Math.floor(rand() * FILLER.length)])
    else out.push(w)
  }
  return out.join(' ')
}

const ISSUES: [Issue, number][] = [
  ['clean', 0.58],
  ['noisy', 0.12],
  ['hallucination', 0.07],
  ['loop', 0.06],
  ['wrong-language', 0.06],
  ['charset', 0.04],
  ['too-long', 0.07],
]

function pickIssue(r: number): Issue {
  let acc = 0
  for (const [issue, p] of ISSUES) {
    acc += p
    if (r < acc) return issue
  }
  return 'clean'
}

export function makePool(n = 260, seed = 5): Clip[] {
  const rand = seededRandom(seed)
  const sources: Source[] = ['YODAS', 'YouTube-Commons', 'MOSEL']
  return Array.from({ length: n }, (_, id) => {
    const source = sources[Math.floor(rand() * 3)]
    const k = 1 + Math.floor(rand() * 3)
    const truth = Array.from({ length: k }, () => SENTENCES[Math.floor(rand() * SENTENCES.length)]).join(' ')
    const rate = 11 + rand() * 7 // characters per second of normal speech in this toy pool
    let duration = truth.length / rate
    let issue = pickIssue(rand())
    // MOSEL (parliament audio) is cleaner in this toy pool, as its real keep rate is higher.
    if (source === 'MOSEL' && issue !== 'clean' && rand() < 0.4) issue = 'clean'
    let label = truth
    let second = corrupt(truth, 0.03, rand)
    let langPred = 'en'
    let langProb = 0.86 + rand() * 0.14
    let truthOut = truth
    switch (issue) {
      case 'clean':
        label = corrupt(truth, rand() * 0.1, rand)
        break
      case 'noisy':
        label = corrupt(truth, 0.25 + rand() * 0.3, rand)
        second = corrupt(truth, 0.3, rand)
        langProb = 0.6 + rand() * 0.35
        break
      case 'hallucination':
        truthOut = ''
        duration = 4 + rand() * 12
        label = HALLUCINATIONS[Math.floor(rand() * HALLUCINATIONS.length)]
        second = ''
        langProb = 0.4 + rand() * 0.5
        break
      case 'loop': {
        const words = truth.split(' ')
        const piece = words.slice(0, 3).join(' ')
        label = [words.slice(0, 5).join(' '), ...Array(4 + Math.floor(rand() * 4)).fill(piece)].join(' ')
        break
      }
      case 'wrong-language':
        langPred = rand() < 0.5 ? 'es' : 'pt'
        langProb = 0.5 + rand() * 0.4
        label = SPANISH[Math.floor(rand() * SPANISH.length)]
        break
      case 'charset':
        label = `${ODD[Math.floor(rand() * ODD.length)]} ${corrupt(truth, 0.05, rand)}`
        break
      case 'too-long':
        label = `${truth} ${SENTENCES[Math.floor(rand() * SENTENCES.length)]} ${SENTENCES[Math.floor(rand() * SENTENCES.length)]}`
        duration = truth.length / (rate * 1.1) / 1.6
        break
    }
    duration = Math.round(duration * 10) / 10
    const w = truthOut ? Math.min(1, wer(truthOut, label)) : 1
    return { id, source, duration, truth: truthOut, label, second, langPred, langProb: Math.round(langProb * 100) / 100, issue, wer: w }
  })
}

export const charRate = (c: Clip) => c.label.length / c.duration

export function repeatedNgram(text: string, n = 3, times = 3) {
  const w = text.split(' ')
  const counts = new Map<string, number>()
  for (let i = 0; i + n <= w.length; i++) {
    const g = w.slice(i, i + n).join(' ')
    counts.set(g, (counts.get(g) ?? 0) + 1)
    if ((counts.get(g) ?? 0) >= times) return g
  }
  return null
}

export const longWord = (text: string, max = 20) => text.split(' ').find(w => w.length > max) ?? null
export const knownPhrase = (text: string) => HALLUCINATION_PHRASES.find(p => text.includes(p)) ?? null
export const badChars = (text: string) => [...new Set([...text].filter(ch => !ENGLISH_CHARSET.has(ch)))]
export const agreement = (c: Clip) => cer(c.label, c.second)

export interface FilterSettings {
  lang: boolean
  langProb: number
  hallucination: boolean
  charRate: boolean
  rateLo: number
  rateHi: number
  charset: boolean
  agreement: boolean
  maxCer: number
}

export const DEFAULT_FILTERS: FilterSettings = { lang: true, langProb: 0.8, hallucination: true, charRate: true, rateLo: 4, rateHi: 30, charset: true, agreement: false, maxCer: 0.05 }

/** The first filter a clip fails, in pipeline order, or null if it is kept. */
export function rejectReason(c: Clip, f: FilterSettings): string | null {
  if (f.lang && (c.langPred !== 'en' || c.langProb < f.langProb)) return 'language'
  if (f.hallucination && (knownPhrase(c.label) || repeatedNgram(c.label) || longWord(c.label))) return 'hallucination'
  if (f.charRate && (charRate(c) < f.rateLo || charRate(c) > f.rateHi)) return 'character rate'
  if (f.charset && badChars(c.label).length) return 'character set'
  if (f.agreement && agreement(c) > f.maxCer) return 'agreement'
  return null
}

export interface PoolStats {
  keptSeconds: number
  totalSeconds: number
  keptWer: number
  allWer: number
  kept: Clip[]
}

/** Duration-weighted average of each kept clip's WER against the hidden truth. Not corpus WER (module 9). */
export function poolStats(pool: Clip[], f: FilterSettings): PoolStats {
  const kept = pool.filter(c => rejectReason(c, f) === null)
  const sum = (cs: Clip[]) => cs.reduce((s, c) => s + c.duration, 0)
  const weighted = (cs: Clip[]) => (cs.length ? cs.reduce((s, c) => s + c.wer * c.duration, 0) / sum(cs) : 0)
  return { keptSeconds: sum(kept), totalSeconds: sum(pool), keptWer: weighted(kept), allWer: weighted(pool), kept }
}
