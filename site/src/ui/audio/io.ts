/**
 * Getting real audio in and out of the browser: decode a file the learner
 * picks, record from the microphone, and play samples back. Everything comes
 * back as mono Float32Array at the sample rate you ask for (16 kHz by default,
 * the rate most ASR models use).
 */
import { DEFAULT_SAMPLE_RATE } from './synth'

let sharedContext: AudioContext | null = null

/** One AudioContext for the whole page; browsers limit how many can exist. */
export function audioContext() {
  if (!sharedContext) sharedContext = new AudioContext()
  return sharedContext
}

/** Mix to mono and resample with an OfflineAudioContext. */
export async function toMono(buffer: AudioBuffer, sampleRate = DEFAULT_SAMPLE_RATE) {
  const length = Math.max(1, Math.ceil(buffer.duration * sampleRate))
  const offline = new OfflineAudioContext(1, length, sampleRate)
  const src = offline.createBufferSource()
  src.buffer = buffer
  src.connect(offline.destination)
  src.start()
  const rendered = await offline.startRendering()
  return rendered.getChannelData(0).slice()
}

/** Decode any format the browser understands (wav, mp3, ogg, m4a...) into mono samples. */
export async function decodeAudio(data: ArrayBuffer, sampleRate = DEFAULT_SAMPLE_RATE) {
  const buffer = await audioContext().decodeAudioData(data)
  return toMono(buffer, sampleRate)
}

/** Decode a File from an <input type="file">. */
export async function loadAudioFile(file: Blob, sampleRate = DEFAULT_SAMPLE_RATE) {
  return decodeAudio(await file.arrayBuffer(), sampleRate)
}

/** Fetch and decode a URL, for sample clips shipped with a lesson. */
export async function loadAudioUrl(url: string, sampleRate = DEFAULT_SAMPLE_RATE) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Could not load ${url}: ${res.status}`)
  return decodeAudio(await res.arrayBuffer(), sampleRate)
}

export interface Recording {
  /** Stop early. The result promise then resolves with what was captured. */
  stop(): void
  /** Mono samples at the requested rate. */
  result: Promise<Float32Array>
}

/**
 * Record from the microphone for up to `seconds`. Asks for permission on the
 * first call; the promise rejects if the learner says no or has no mic.
 */
export async function recordMic({ seconds = 3, sampleRate = DEFAULT_SAMPLE_RATE } = {}): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } })
  const recorder = new MediaRecorder(stream)
  const chunks: Blob[] = []
  recorder.ondataavailable = e => {
    if (e.data.size) chunks.push(e.data)
  }
  const done = new Promise<void>(resolve => {
    recorder.onstop = () => resolve()
  })
  recorder.start()
  const timer = setTimeout(() => recorder.state !== 'inactive' && recorder.stop(), seconds * 1000)
  const stop = () => {
    clearTimeout(timer)
    if (recorder.state !== 'inactive') recorder.stop()
  }
  const result = done.then(async () => {
    stream.getTracks().forEach(t => t.stop())
    return loadAudioFile(new Blob(chunks, { type: recorder.mimeType }), sampleRate)
  })
  return { stop, result }
}

export interface Playback {
  stop(): void
  /** Resolves when the sound finishes or is stopped. */
  ended: Promise<void>
  /** AudioContext time at which playback started, for drawing a playhead. */
  startTime: number
}

/** Play mono samples through the speakers. */
export function playSamples(samples: Float32Array, sampleRate = DEFAULT_SAMPLE_RATE): Playback {
  const ctx = audioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  const buffer = ctx.createBuffer(1, samples.length, sampleRate)
  buffer.copyToChannel(Float32Array.from(samples), 0)
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.connect(ctx.destination)
  const ended = new Promise<void>(resolve => {
    src.onended = () => resolve()
  })
  const startTime = ctx.currentTime
  src.start()
  return { stop: () => src.stop(), ended, startTime }
}

/** Encode mono samples as a 16-bit PCM WAV file, for "download what you recorded". */
export function encodeWav(samples: Float32Array, sampleRate = DEFAULT_SAMPLE_RATE) {
  const buf = new ArrayBuffer(44 + samples.length * 2)
  const v = new DataView(buf)
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  v.setUint32(4, 36 + samples.length * 2, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, sampleRate, true)
  v.setUint32(28, sampleRate * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  str(36, 'data')
  v.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 0x7fff, true)
  return new Blob([buf], { type: 'audio/wav' })
}
