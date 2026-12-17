import { Cite, Figure } from '../../ui'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import { SpotPipeline, type SpotStation } from '../shared/SpotPipeline'
import type { Exercise, FigureProps } from '../types'

const WHERE = see('data/datasets', 10, 'Indian data lives at AI4Bharat')
const SMALL = see('data/datasets', 9, 'Indian languages are small in Common Voice')
const V2 = see('data/pseudo-labelling', 12, 'Granary v2: a teacher per language')
const HOLD = see('learning/overfitting', 3, 'Hold some data out')
const SFS_INDIC = see('case-studies/indic', 11, 'What sfs-indic will do')

const STATIONS: SpotStation[] = [
  { id: 'indicvoices', label: 'IndicVoices', sub: '11.2K h, 22 langs' },
  { id: 'granary', label: 'Granary v2', sub: 'Hindi 12.3 h', tone: 'data' },
  { id: 'finetune', label: 'Fine-tune', sub: '0.6B model' },
  { id: 'test', label: 'Test', sub: 'FLEURS Hindi' },
  { id: 'ship', label: 'Ship', sub: 'call audio' },
]

const RIGHT = ['granary']

function Fig({ choice, onChoose }: FigureProps) {
  const leak = choice !== 'granary'
  return (
    <>
      <Figure label="Your sfs-indic setup · click the weak point" caption="Each station is clickable. Your pick is the answer.">
        <SpotPipeline stations={STATIONS} choice={choice} right={RIGHT} onChoose={onChoose} label="Five stations: IndicVoices, Granary v2, fine-tune, test on FLEURS Hindi, ship." />
      </Figure>
      <table className="pr-table">
        <thead>
          <tr>
            <th>Granary v2 Hindi, public release</th>
            <th>Hours</th>
          </tr>
        </thead>
        <tbody>
          <tr className={choice === 'granary' ? 'is-picked' : ''}>
            <td>from FLEURS</td>
            <td className="tabular">6.5</td>
          </tr>
          <tr>
            <td>from Common Voice 26</td>
            <td className="tabular">5.8</td>
          </tr>
        </tbody>
      </table>
      <Result good={choice === 'granary' ? true : choice === 'test' ? undefined : choice ? false : undefined}>
        {leak
          ? 'Your test set is FLEURS. Part of your training data is FLEURS too.'
          : 'Drop the FLEURS-derived Granary clips from training, or test on sets the model never saw: Vistaar, Lahaja for accents.'}
      </Result>
      <p className="sx-src">Sources: Indian languages in Granary v2, <Cite bare to={['granary:G5']} />; the course’s sfs-indic data, <Cite bare to={['datasets:D12', 'datasets:D16', 'datasets:D14']} />.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You fine-tuned a model for Hindi on IndicVoices plus the Hindi part of Granary v2, and tested it on FLEURS Hindi. The WER is far better than any published model.</p>
      <p>Once it ships on real calls, users complain it is no better than before.</p>
    </>
  ),
  ask: 'Click the part of the setup that makes the test score lie.',
  options: [
    {
      id: 'granary',
      label: 'Granary v2’s Hindi audio',
      verdict: 'right',
      why: (
        <p>
          Granary v2’s public release takes its Indian-language audio only from FLEURS and Common Voice, about 12 hours of Hindi. So the model trained on FLEURS clips and was then tested on FLEURS. A test set is only
          honest if no part of it was seen in training.
        </p>
      ),
      see: [V2, HOLD],
    },
    {
      id: 'test',
      label: 'Testing on FLEURS Hindi',
      verdict: 'partly',
      why: <p>FLEURS is a fine test set, and the course uses it, as long as training never touches it. Adding other test sets such as Vistaar and Lahaja would also have shown the gap. The leak is on the training side.</p>,
      see: [SFS_INDIC],
    },
    { id: 'indicvoices', label: 'IndicVoices', verdict: 'wrong', why: <p>IndicVoices is the main open source of transcribed Indian-language speech, and the course recommends it for sfs-indic. The leak in this setup is elsewhere.</p>, see: [WHERE] },
    { id: 'finetune', label: 'Fine-tuning', verdict: 'wrong', why: <p>The training method is not the problem. Any method looks good when it is tested on what it was trained on.</p>, see: [HOLD] },
    { id: 'ship', label: 'Shipping on call audio', verdict: 'wrong', why: <p>Real calls are where the truth showed up. The problem was earlier, in what the model was allowed to see.</p>, see: [SMALL] },
  ],
  Figure: Fig,
  takeaway: <p>Before trusting a test score, check where every training clip came from. Small public datasets get reused in big collections, and a reused test set gives a score that is too good to be true.</p>,
  see: [HOLD, WHERE, V2],
}

export default exercise
