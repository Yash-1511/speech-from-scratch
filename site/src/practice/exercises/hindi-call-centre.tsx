import { Bars, Cite, Figure } from '../../ui'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const BOARD = see('case-studies/indic', 10, 'The Hindi leaderboard')
const GAP = see('case-studies/indic', 2, 'Parakeet v3 has a gap')
const SARVAM = see('case-studies/indic', 8, 'Sarvam: strong numbers, closed weights')
const NVIDIA = see('case-studies/indic', 7, 'NVIDIA adds Hindi')
const INDIC = see('case-studies/indic', 4, 'IndicConformer and Indic-Transcribe-core')
const WHISPER = see('case-studies/whisper', 10, 'Results on today’s leaderboard')
const API = see('case-studies/closed-models', 10, 'APIs can disappear')

interface Row {
  id: string
  name: string
  wer: number | null
  weights: 'open' | 'closed'
  licence: string
}

/** Hindi leaderboard averages, Open ASR Leaderboard v1.18.2 (docs/research/leaderboard.md). */
const ROWS: Row[] = [
  { id: 'kapture', name: 'fonada/kapture-v3', wer: 6.54, weights: 'closed', licence: 'API only' },
  { id: 'indicconformer', name: 'IndicConformer-600M', wer: 8.78, weights: 'open', licence: 'MIT' },
  { id: 'nemotron', name: 'nemotron-3.5-asr-streaming-0.6b', wer: 14.18, weights: 'open', licence: 'OpenMDW-1.1' },
  { id: 'whisper', name: 'whisper-large-v3', wer: 29.86, weights: 'open', licence: 'MIT / Apache-2.0' },
  { id: 'parakeet', name: 'parakeet-tdt-0.6b-v3', wer: null, weights: 'open', licence: 'CC BY 4.0' },
  { id: 'saaras', name: 'Sarvam Saaras v4', wer: null, weights: 'closed', licence: 'API only' },
]

function Fig({ choice }: FigureProps) {
  const picked = ROWS.find(r => r.id === choice)
  return (
    <>
      <Figure label="Hindi WER · Open ASR Leaderboard v1.18.2 · lower is better" caption="Bars in the second colour have open weights you can run yourself.">
        <Bars
          max={32}
          labelWidth={230}
          selected={choice ?? undefined}
          format={v => v.toFixed(2)}
          items={ROWS.map(r => ({
            key: r.id,
            label: r.name,
            note: `${r.weights === 'open' ? 'open weights' : 'closed'} · ${r.licence}`,
            value: r.wer,
            tone: r.weights === 'open' ? 'data' : 'mute',
            text: r.wer === null ? (r.id === 'parakeet' ? 'no Hindi' : 'not on board') : undefined,
          }))}
          label="Hindi word error rate per model."
        />
      </Figure>
      <Result good={choice === 'indicconformer' ? true : choice === 'nemotron' ? undefined : choice ? false : undefined}>
        {picked
          ? picked.wer === null
            ? `${picked.name}: ${picked.id === 'parakeet' ? 'covers 25 European languages and no Indian language.' : 'not on this leaderboard, and its weights are not public.'}`
            : `${picked.name}: ${picked.wer.toFixed(2)} WER, ${picked.weights === 'open' ? `open weights under ${picked.licence}` : 'no public weights'}.`
          : 'Requirements: runs on your own servers, allowed for commercial use, the best Hindi you can get.'}
      </Result>
      <p className="sx-src">Sources: <Cite bare to={['leaderboard:L1']} /> (Hindi tab); licences and languages from the model cards, <Cite bare to={['models:A1', 'models:W3', 'models:N1']} />.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>A bank wants a Hindi transcription product for its call centre. Call audio may not leave the bank’s servers, so you need weights you can run yourself, under a licence that allows commercial use.</p>
      <p>You have the Hindi tab of the Open ASR Leaderboard and the model cards.</p>
    </>
  ),
  ask: 'Which model do you start from?',
  options: [
    {
      id: 'indicconformer',
      label: 'AI4Bharat IndicConformer-600M',
      verdict: 'right',
      why: <p>It is the best open-weights model on the Hindi tab at 8.78 WER, it covers all 22 scheduled Indian languages, and its MIT licence allows commercial use. Then measure it on your own calls: leaderboard test sets are not phone audio.</p>,
      see: [INDIC, BOARD],
    },
    {
      id: 'nemotron',
      label: 'NVIDIA nemotron-3.5-asr-streaming-0.6b',
      verdict: 'partly',
      why: <p>Open weights under OpenMDW, it transcribes Hindi and it streams. If the bank needs live captions it is worth a look. For plain transcripts it makes about 60% more errors than IndicConformer on this leaderboard (14.18 vs 8.78).</p>,
      see: [NVIDIA],
    },
    {
      id: 'kapture',
      label: 'fonada/kapture-v3, the top of the Hindi tab',
      verdict: 'wrong',
      why: <p>It has the lowest WER, 6.54, but no open weights. The audio would have to leave the bank, which the brief rules out.</p>,
      see: [BOARD, API],
    },
    {
      id: 'saaras',
      label: 'Sarvam Saaras v4',
      verdict: 'wrong',
      why: <p>Sarvam publishes strong numbers and covers 22 Indian languages, but its weights are not public and it is not on this leaderboard. It is a hosted API, so the audio leaves your servers.</p>,
      see: [SARVAM],
    },
    {
      id: 'whisper',
      label: 'OpenAI whisper-large-v3',
      verdict: 'wrong',
      why: <p>Open weights and a permissive licence, but 29.86 WER on Hindi, more than three times IndicConformer’s error rate.</p>,
      see: [WHISPER],
    },
    {
      id: 'parakeet',
      label: 'NVIDIA parakeet-tdt-0.6b-v3',
      verdict: 'wrong',
      why: <p>Fast and open, but it covers 25 European languages and no Indian language. Hindi would need a new tokenizer and a full fine-tune, which is what sfs-indic is about.</p>,
      see: [GAP],
    },
  ],
  Figure: Fig,
  takeaway: <p>Pick a model by your hard requirements first, then by WER: can you run it, may you sell with it, does it know your language. Then measure on your own audio.</p>,
  see: [GAP, INDIC, BOARD],
}

export default exercise
