import { Figure } from '../../ui'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import { SpotPipeline, type SpotStation } from '../shared/SpotPipeline'
import type { Exercise, FigureProps } from '../types'

const MACHINE = see('data/pseudo-labelling', 3, 'The pseudo-labelling machine')
const TWO_PASS = see('data/pseudo-labelling', 4, 'Two passes: language first')
const CHARS = see('data/filtering', 4, 'Allowed characters')
const SCRIPTS = see('case-studies/indic', 1, 'Many scripts, mixed in one sentence')
const PROMPT = see('alignment/encoder-decoder', 3, 'The prompt')

const STATIONS: SpotStation[] = [
  { id: 'sources', label: 'Sources', sub: 'Hindi channels' },
  { id: 'segment', label: 'Segment', sub: 'VAD, 40 s max' },
  { id: 'transcribe', label: 'Transcribe', sub: 'one pass, auto language' },
  { id: 'filters', label: 'Filters', sub: 'rate, charset' },
  { id: 'manifest', label: 'Manifest', sub: 'JSON lines' },
]

/** [what the clip says, the label your pipeline wrote, the label with language fixed to Hindi] */
const CLIPS: [string, string, string][] = [
  ['आज बाज़ार में भीड़ बहुत थी', 'the market was very crowded today', 'आज बाज़ार में भीड़ बहुत थी'],
  ['मैं कल दफ़्तर नहीं आऊँगा', "i won't come to the office tomorrow", 'मैं कल दफ़्तर नहीं आऊँगा'],
  ['यह फ़ोन बहुत अच्छा है', 'यह फ़ोन बहुत अच्छा है', 'यह फ़ोन बहुत अच्छा है'],
  ['बच्चे पार्क में खेल रहे हैं', 'the children are playing in the park', 'बच्चे पार्क में खेल रहे हैं'],
]

const RIGHT = ['transcribe']

function Fig({ choice, onChoose }: FigureProps) {
  const fixed = choice === 'transcribe'
  const strict = choice === 'filters'
  return (
    <>
      <Figure label="Your labelling pipeline · click the station that lets English labels through" caption="Each station is clickable. Your pick is the answer.">
        <SpotPipeline stations={STATIONS} choice={choice} right={RIGHT} onChoose={onChoose} label="Five stations: sources, segment, transcribe, filters, manifest." />
      </Figure>
      <table className="pr-table">
        <thead>
          <tr>
            <th>Spoken</th>
            <th>{fixed ? 'Label with Hindi fixed' : 'Label in your manifest'}</th>
          </tr>
        </thead>
        <tbody>
          {CLIPS.map(([said, now, good], i) => {
            const label = fixed ? good : now
            const english = /[a-z]/.test(label)
            const dropped = strict && english
            return (
              <tr key={i} className={english && !dropped ? 'is-picked' : ''}>
                <td lang="hi">{said}</td>
                <td lang={english ? 'en' : 'hi'} className={dropped ? 'pr-struck' : ''}>
                  {label}
                  {dropped && ' (dropped)'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <Result good={fixed ? true : strict ? undefined : choice ? false : undefined}>
        {fixed
          ? 'Every label is now Hindi in Devanagari. Pass 1 names the language, pass 2 transcribes in it, and clips whose language disagrees with the source are dropped.'
          : strict
            ? 'The English labels are dropped, so three of four clips are lost. The audio was fine. The label was the problem.'
            : choice
              ? 'This station is not where the English comes from. Look at what the labels have in common.'
              : 'Three of four labels are English translations of Hindi speech.'}
      </Result>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You built Hindi training labels by running a Whisper-style teacher over Hindi YouTube audio, in one pass with the language left for the model to guess.</p>
      <p>A check of the manifest finds many labels in English. They are good translations of what was said, and useless as transcripts.</p>
    </>
  ),
  ask: 'Click the station that gives way.',
  options: [
    {
      id: 'transcribe',
      label: 'Transcribe: one pass with the language guessed',
      verdict: 'right',
      why: (
        <p>
          A multitask model can transcribe or translate, and a guessed language can be wrong. Granary splits this into two passes: pass 1 detects the language, pass 2 transcribes with that language fixed.
          Then it drops clips whose language disagrees with the source.
        </p>
      ),
      see: [TWO_PASS, PROMPT],
    },
    {
      id: 'filters',
      label: 'Filters: the character set allows Latin letters',
      verdict: 'partly',
      why: <p>A Devanagari-only character set would drop the English labels. But it throws the audio away with them, and real Hindi speech often contains English words, so a strict set also drops good code-switched clips. Fix the labels upstream.</p>,
      see: [CHARS, SCRIPTS],
    },
    { id: 'sources', label: 'Sources: Hindi channels', verdict: 'wrong', why: <p>The audio is Hindi, as the source says. The labels went wrong later.</p>, see: [MACHINE] },
    { id: 'segment', label: 'Segment: VAD', verdict: 'wrong', why: <p>Segmenting cuts the audio into pieces. It does not decide which language the text is written in.</p>, see: [MACHINE] },
    { id: 'manifest', label: 'Manifest', verdict: 'wrong', why: <p>The manifest stores whatever labels reach it. It is where you noticed the problem, not where it started.</p>, see: [MACHINE] },
  ],
  Figure: Fig,
  takeaway: <p>Name the language first, then transcribe with it fixed, then check it against what the source should be. A guessed language can turn a transcript into a translation.</p>,
  see: [MACHINE, TWO_PASS],
}

export default exercise
