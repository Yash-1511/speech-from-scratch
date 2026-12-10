/**
 * A tiny training corpus for the in-browser BPE: short English sentences and
 * short Hindi sentences, already normalised. Words repeat on purpose so the
 * merges are easy to follow.
 */
export const ENGLISH = [
  'the cat sat on the mat',
  'the hat is on the cat',
  'that cat is the fattest cat',
  'we are talking and walking',
  'she is talking to the cat',
  'they were walking to the station',
  'speaking and listening and talking',
  'the station is near the market',
]

export const HINDI = [
  'मैं घर जा रहा हूँ',
  'वह घर में है',
  'हम बाज़ार जा रहे हैं',
  'वह बाज़ार में है',
  'मैं बात कर रहा हूँ',
  'हम बात कर रहे हैं',
  'वे घर जा रहे हैं',
  'स्टेशन बाज़ार के पास है',
]

export const CORPUS = [...ENGLISH, ...HINDI]
