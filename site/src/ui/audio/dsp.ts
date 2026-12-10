/**
 * Frequency analysis for lesson figures: FFT, STFT, mel filterbank and log-mel.
 *
 * Defaults match `sfs.audio` so numbers on the site agree with the notebooks:
 * periodic Hann window, Slaney mel scale with Slaney-normalised filters,
 * power spectrogram, pre-emphasis 0.97, natural log of (mel + 1e-6).
 */

/** In-place iterative radix-2 FFT. `re` and `im` must have the same power-of-two length. */
export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length
  if (n !== im.length) throw new Error('fft: re and im lengths differ')
  if (n & (n - 1)) throw new Error(`fft: length ${n} is not a power of two`)

  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
      ;[im[i], im[j]] = [im[j], im[i]]
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len
    const wr = Math.cos(ang)
    const wi = Math.sin(ang)
    for (let i = 0; i < n; i += len) {
      let cr = 1
      let ci = 0
      for (let k = 0; k < len / 2; k++) {
        const a = i + k
        const b = a + len / 2
        const tr = re[b] * cr - im[b] * ci
        const ti = re[b] * ci + im[b] * cr
        re[b] = re[a] - tr
        im[b] = im[a] - ti
        re[a] += tr
        im[a] += ti
        const nr = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = nr
      }
    }
  }
}

export type WindowName = 'hann' | 'hamming' | 'rect'

/** A periodic window of length n (the torch.hann_window default). */
export function makeWindow(name: WindowName, n: number) {
  const w = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const c = Math.cos((2 * Math.PI * i) / n)
    w[i] = name === 'hann' ? 0.5 - 0.5 * c : name === 'hamming' ? 0.54 - 0.46 * c : 1
  }
  return w
}

/** Number of frequency bins a real FFT of size nFft returns: 0 Hz up to and including Nyquist. */
export const binCount = (nFft: number) => nFft / 2 + 1

/** Centre frequency in Hz of FFT bin k. */
export const binFrequency = (k: number, sampleRate: number, nFft: number) => (k * sampleRate) / nFft

/** Smallest power of two that is at least n. */
export function nextPow2(n: number) {
  let p = 1
  while (p < n) p <<= 1
  return p
}

export interface SpectrumOptions {
  nFft?: number
  window?: WindowName
  /** 1 for magnitude, 2 for power. */
  power?: 1 | 2
}

/**
 * Spectrum of one frame. The frame is windowed, zero-padded to nFft and
 * transformed. Returns nFft/2 + 1 values from 0 Hz to Nyquist.
 */
export function spectrum(frame: ArrayLike<number>, { nFft = nextPow2(frame.length), window = 'hann', power = 1 }: SpectrumOptions = {}) {
  const re = new Float64Array(nFft)
  const im = new Float64Array(nFft)
  const n = Math.min(frame.length, nFft)
  const w = makeWindow(window, n)
  for (let i = 0; i < n; i++) re[i] = frame[i] * w[i]
  fft(re, im)
  const out = new Float32Array(binCount(nFft))
  for (let k = 0; k < out.length; k++) {
    const p = re[k] * re[k] + im[k] * im[k]
    out[k] = power === 2 ? p : Math.sqrt(p)
  }
  return out
}

export interface StftOptions {
  /** FFT size. Bins are sampleRate / nFft Hz apart. */
  nFft?: number
  /** Samples per window, at most nFft. Defaults to nFft. */
  winLength?: number
  /** Samples between the starts of neighbouring windows. Defaults to winLength / 4. */
  hop?: number
  window?: WindowName
  /** 1 for magnitude, 2 for power (the default, as in torchaudio). */
  power?: 1 | 2
  /** Pad nFft/2 zeros at both ends so frame t is centred on sample t * hop. */
  center?: boolean
}

/** A time-by-frequency grid: data[t][k] is the energy of bin k in frame t. */
export interface SpectrogramData {
  data: Float32Array[]
  nFrames: number
  nBins: number
  sampleRate: number
  nFft: number
  winLength: number
  hop: number
}

/** Number of frames an STFT produces for a signal of `length` samples. */
export function frameCount(length: number, { nFft = 512, winLength = nFft, hop = Math.floor(winLength / 4), center = false }: StftOptions = {}) {
  if (center) return 1 + Math.floor(length / hop)
  return length < winLength ? 0 : 1 + Math.floor((length - winLength) / hop)
}

/** Short-time Fourier transform: slide a window along the signal and take the spectrum of each frame. */
export function stft(signal: Float32Array, sampleRate: number, opts: StftOptions = {}): SpectrogramData {
  const { nFft = 512, winLength = nFft, hop = Math.floor(winLength / 4), window = 'hann', power = 2, center = false } = opts
  if (winLength > nFft) throw new Error('stft: winLength must be at most nFft')

  let x = signal
  if (center) {
    x = new Float32Array(signal.length + nFft)
    x.set(signal, nFft / 2)
  }
  const nFrames = frameCount(signal.length, { nFft, winLength, hop, center })
  const w = makeWindow(window, winLength)
  const nBins = binCount(nFft)
  const re = new Float64Array(nFft)
  const im = new Float64Array(nFft)
  // With center, the window sits in the middle of the nFft-long frame.
  const offset = center ? Math.floor((nFft - winLength) / 2) : 0
  const data: Float32Array[] = []

  for (let t = 0; t < nFrames; t++) {
    re.fill(0)
    im.fill(0)
    const start = t * hop + offset
    for (let i = 0; i < winLength; i++) re[i] = (x[start + i] ?? 0) * w[i]
    fft(re, im)
    const col = new Float32Array(nBins)
    for (let k = 0; k < nBins; k++) {
      const p = re[k] * re[k] + im[k] * im[k]
      col[k] = power === 2 ? p : Math.sqrt(p)
    }
    data.push(col)
  }
  return { data, nFrames, nBins, sampleRate, nFft, winLength, hop }
}

const F_SP = 200 / 3
const MIN_LOG_HZ = 1000
const MIN_LOG_MEL = MIN_LOG_HZ / F_SP
const LOGSTEP = Math.log(6.4) / 27

/**
 * Hertz to mels. Slaney (the default, as in librosa and sfs) is linear below
 * 1 kHz and logarithmic above. HTK is 2595 * log10(1 + f / 700).
 */
export function hzToMel(hz: number, htk = false) {
  if (htk) return 2595 * Math.log10(1 + hz / 700)
  return hz >= MIN_LOG_HZ ? MIN_LOG_MEL + Math.log(hz / MIN_LOG_HZ) / LOGSTEP : hz / F_SP
}

/** Inverse of hzToMel. */
export function melToHz(mel: number, htk = false) {
  if (htk) return 700 * (10 ** (mel / 2595) - 1)
  return mel >= MIN_LOG_MEL ? MIN_LOG_HZ * Math.exp(LOGSTEP * (mel - MIN_LOG_MEL)) : F_SP * mel
}

export interface MelOptions {
  sampleRate: number
  nFft: number
  nMels?: number
  fMin?: number
  fMax?: number
  /** Use the HTK mel formula instead of Slaney. */
  htk?: boolean
  /** 'slaney' (the default) divides each triangle by its width so every filter has the same area. */
  norm?: 'slaney' | null
}

/**
 * Triangular mel filters. Returns nMels rows, each nFft/2 + 1 weights.
 * Filter m rises from mel point m to m+1 and falls to m+2, so with norm null
 * neighbouring filters overlap and sum to 1 between the first and last centre.
 * Matches `sfs.audio.mel_filterbank` and librosa.
 */
export function melFilterbank({ sampleRate, nFft, nMels = 80, fMin = 0, fMax = sampleRate / 2, htk = false, norm = 'slaney' }: MelOptions) {
  const nBins = binCount(nFft)
  const mMin = hzToMel(fMin, htk)
  const mMax = hzToMel(fMax, htk)
  const points = Array.from({ length: nMels + 2 }, (_, i) => melToHz(mMin + ((mMax - mMin) * i) / (nMels + 1), htk))
  const filters: Float32Array[] = []
  for (let m = 0; m < nMels; m++) {
    const [lo, mid, hi] = [points[m], points[m + 1], points[m + 2]]
    const row = new Float32Array(nBins)
    for (let k = 0; k < nBins; k++) {
      const f = binFrequency(k, sampleRate, nFft)
      const up = (f - lo) / (mid - lo)
      const down = (hi - f) / (hi - mid)
      row[k] = Math.max(0, Math.min(up, down))
    }
    if (norm === 'slaney') {
      const g = 2 / (hi - lo)
      for (let k = 0; k < nBins; k++) row[k] *= g
    }
    filters.push(row)
  }
  return filters
}

/** Centre frequency in Hz of each mel filter, for axis labels. */
export function melCenters({ sampleRate, nMels = 80, fMin = 0, fMax = sampleRate / 2, htk = false }: Omit<MelOptions, 'nFft' | 'norm'>) {
  const mMin = hzToMel(fMin, htk)
  const mMax = hzToMel(fMax, htk)
  return Array.from({ length: nMels }, (_, i) => melToHz(mMin + ((mMax - mMin) * (i + 1)) / (nMels + 1), htk))
}

/** Multiply every frame of a spectrogram by the filterbank: bins become mel bands. */
export function applyFilterbank(spec: SpectrogramData, filters: Float32Array[]): SpectrogramData {
  const data = spec.data.map(col => {
    const out = new Float32Array(filters.length)
    for (let m = 0; m < filters.length; m++) {
      const f = filters[m]
      let s = 0
      for (let k = 0; k < col.length; k++) s += f[k] * col[k]
      out[m] = s
    }
    return out
  })
  return { ...spec, data, nBins: filters.length }
}

export interface LogMelOptions extends StftOptions {
  nMels?: number
  fMin?: number
  fMax?: number
  /** Added before the log, so silence does not become -Infinity. */
  floor?: number
  /** Pre-emphasis coefficient, or 0 for none. */
  preemph?: number
}

/** y[n] = x[n] - coef * x[n-1]: tilts the spectrum up so high frequencies are not drowned out. */
export function preEmphasis(x: Float32Array, coef = 0.97) {
  const out = new Float32Array(x.length)
  if (x.length) out[0] = x[0]
  for (let i = 1; i < x.length; i++) out[i] = x[i] - coef * x[i - 1]
  return out
}

/**
 * The features most ASR models take as input. Defaults match `sfs.audio.log_mel`:
 * 25 ms windows (400 samples), 10 ms hop (160 samples, so 100 frames per
 * second), nFft 512, 80 Slaney mel bands, pre-emphasis 0.97, log(mel + 1e-6).
 */
export function logMel(signal: Float32Array, sampleRate: number, opts: LogMelOptions = {}): SpectrogramData {
  const { nFft = 512, winLength = 400, hop = 160, nMels = 80, fMin = 0, fMax = sampleRate / 2, floor = 1e-6, preemph = 0.97, window = 'hann', center = true } = opts
  const x = preemph ? preEmphasis(signal, preemph) : signal
  const spec = stft(x, sampleRate, { nFft, winLength, hop, window, center, power: 2 })
  const mel = applyFilterbank(spec, melFilterbank({ sampleRate, nFft, nMels, fMin, fMax }))
  for (const col of mel.data) for (let i = 0; i < col.length; i++) col[i] = Math.log(col[i] + floor)
  return mel
}

/** Power to decibels: 10 * log10(p / ref), clipped to at most `topDb` below the loudest value. */
export function toDb(spec: SpectrogramData, { ref, topDb = 80, power = 2 }: { ref?: number; topDb?: number; power?: 1 | 2 } = {}): SpectrogramData {
  const k = power === 2 ? 10 : 20
  let max = 0
  for (const col of spec.data) for (const v of col) max = Math.max(max, v)
  const r = ref ?? (max || 1)
  const data = spec.data.map(col => col.map(v => k * Math.log10(Math.max(v, 1e-12) / r)))
  let top = -Infinity
  for (const col of data) for (const v of col) top = Math.max(top, v)
  for (const col of data) for (let i = 0; i < col.length; i++) col[i] = Math.max(col[i], top - topDb)
  return { ...spec, data }
}

/** Index of the largest value. */
export function argmax(x: ArrayLike<number>) {
  let best = 0
  for (let i = 1; i < x.length; i++) if (x[i] > x[best]) best = i
  return best
}

/** Smallest and largest value across a spectrogram, for colour scaling. */
export function range(spec: SpectrogramData): [number, number] {
  let lo = Infinity
  let hi = -Infinity
  for (const col of spec.data) for (const v of col) {
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  return [lo, hi]
}
