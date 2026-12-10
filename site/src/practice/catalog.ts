/**
 * The practice list: what the index, search and progress need, without the
 * figures. Each id has a file in ./exercises/<id>.tsx that default-exports an
 * Exercise. Order here is the order on the page.
 */
export type PracticeKind = 'fix' | 'spot' | 'pick'

export interface PracticeMeta {
  id: string
  title: string
  /** Module slug from course.ts. */
  module: string
  minutes: number
  kind: PracticeKind
  /** One line under the title on the index. */
  teaser: string
}

export const KIND_LABEL: Record<PracticeKind, string> = {
  fix: 'Pick a fix',
  spot: 'Spot the weak point',
  pick: 'Make the call',
}

export const practice: PracticeMeta[] = [
  { id: 'phone-aliasing', title: 'Whistles in the phone audio', module: 'sound', minutes: 3, kind: 'fix', teaser: 'You cut 16 kHz audio down to 8 kHz and every "s" turned into a whistle.' },
  { id: 'window-length', title: 'Two taps look like one', module: 'sound', minutes: 2, kind: 'fix', teaser: 'Your spectrogram smears quick sounds together. Pick the window.' },
  { id: 'mel-mismatch', title: 'Whisper large-v3 writes nonsense', module: 'sound', minutes: 2, kind: 'fix', teaser: 'Your own feature code feeds the model. The model rejects it or writes garbage.' },
  { id: 'hindi-nukta', title: 'Hindi WER doubled after a data refresh', module: 'text', minutes: 3, kind: 'fix', teaser: 'Same model, new test transcripts, twice the errors.' },
  { id: 'wer-mismatch', title: 'The vendor says 2.9% WER, you measure 64.7%', module: 'text', minutes: 3, kind: 'fix', teaser: 'Same model, same clips, a very different WER.' },
  { id: 'loss-nan', title: 'Loss went to NaN', module: 'learning', minutes: 3, kind: 'fix', teaser: 'Training ran for a while, then the loss blew up and became NaN.' },
  { id: 'overfit', title: 'Training loss falls, validation WER rises', module: 'learning', minutes: 2, kind: 'fix', teaser: 'The model gets better on training data and worse on everything else.' },
  { id: 'attention-memory', title: 'An hour of audio runs out of memory', module: 'learning', minutes: 3, kind: 'fix', teaser: 'Ten-second clips work. A full meeting recording crashes the GPU.' },
  { id: 'ctc-helo', title: 'The model writes "helo" for "hello"', module: 'alignment', minutes: 3, kind: 'fix', teaser: 'A CTC model drops one letter of every double letter.' },
  { id: 'too-few-frames', title: 'CTC loss is infinite on fast speech', module: 'alignment', minutes: 3, kind: 'fix', teaser: 'Most batches train. A few clips of quick talkers give an infinite loss.' },
  { id: 'live-captions', title: 'Pick a decoder for live captions', module: 'alignment', minutes: 2, kind: 'pick', teaser: 'Text has to appear while the person is still talking.' },
  { id: 'whisper-silence', title: '"Thank you very much" over silence', module: 'alignment', minutes: 2, kind: 'fix', teaser: 'Your transcripts contain sentences nobody said.' },
  { id: 'hour-full-attention', title: 'FastConformer still runs out of memory on an hour', module: 'encoders', minutes: 3, kind: 'fix', teaser: 'You already shrink the audio 8×. A one-hour lecture still does not fit.' },
  { id: 'short-words', title: 'The model drops short words', module: 'encoders', minutes: 3, kind: 'fix', teaser: 'You shrank time 16× to train faster. Now short words vanish from quick speech.' },
  { id: 'pseudo-repeats', title: 'Pseudo-labels full of repeated phrases', module: 'data', minutes: 3, kind: 'fix', teaser: 'A teacher model labelled your audio. Some labels loop and some were never said.' },
  { id: 'tamil-temperature', title: 'Tamil is 2% of the data and the model ignores it', module: 'data', minutes: 3, kind: 'fix', teaser: 'Pick how to sample languages so the small one is heard.' },
  { id: 'labels-weak-point', title: 'Spot the weak point: English labels on Hindi audio', module: 'data', minutes: 3, kind: 'spot', teaser: 'Click the station in the labelling pipeline that let this through.' },
  { id: 'oom-batch', title: 'Out of memory at batch 64', module: 'training', minutes: 3, kind: 'fix', teaser: 'A 109M-parameter model on a 24 GB card stops at the first step.' },
  { id: 'forgot-spanish', title: 'The new language erased Spanish', module: 'training', minutes: 3, kind: 'fix', teaser: 'You fine-tuned on Hindi. Hindi works, and a language you never touched got worse.' },
  { id: 'padding-half', title: 'Half of every batch is padding', module: 'training', minutes: 3, kind: 'fix', teaser: 'Clips from 1 to 20 seconds, shuffled into batches of 8. Pick how to batch them.' },
  { id: 'hindi-call-centre', title: 'Pick the model for a Hindi call-centre product', module: 'case-studies', minutes: 4, kind: 'pick', teaser: 'Open weights, commercial use, good Hindi. Use the leaderboard and the licences.' },
  { id: 'card-vs-leaderboard', title: 'The model card and the leaderboard disagree', module: 'case-studies', minutes: 2, kind: 'pick', teaser: 'Parakeet v3: 6.34 on the card, 7.04 on the leaderboard. Who is wrong?' },
  { id: 'eval-weak-point', title: 'Spot the weak point: great test WER, unhappy users', module: 'case-studies', minutes: 3, kind: 'spot', teaser: 'Click the part of the training setup that makes the test score lie.' },
  { id: 'runpod-bill', title: 'The RunPod bill doubled overnight', module: 'build', minutes: 2, kind: 'fix', teaser: 'Training finished at 2 a.m. The bill says the GPU did not.' },
  { id: 'beat-leaderboard', title: 'Your model beats the leaderboard by 3 WER', module: 'build', minutes: 3, kind: 'pick', teaser: '5.8 on your test, 8.78 for the best open model. Can you say you beat it?' },
  { id: 'latin-hindi', title: 'Parakeet writes Hindi in Latin letters', module: 'build', minutes: 3, kind: 'fix', teaser: 'It hears the Hindi words. It cannot write them. Fix it before you fine-tune.' },
  { id: 'caption-lag', title: 'Live captions lag 3 seconds behind', module: 'ship', minutes: 3, kind: 'fix', teaser: 'The streaming text is right, and always far behind the speaker.' },
  { id: 'int8-not-faster', title: 'int8 did not make it faster', module: 'ship', minutes: 3, kind: 'fix', teaser: 'The model is 2.6 times smaller and a little slower. What now?' },
]

export const findPractice = (id: string) => practice.find(p => p.id === id) ?? null
