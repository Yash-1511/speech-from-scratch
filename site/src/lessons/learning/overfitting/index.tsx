import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { OverfittingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 3.3.
const lesson: Lesson = {
  id: 'm03-l03',
  title: 'Overfitting and validation',
  summary: 'A model that memorises its training examples learns nothing useful. Hold some data out, and watch it to notice.',
  mystery: 'A curve passes through all 8 points perfectly. Then a new point arrives and it misses badly. How can a perfect score be bad?',
  cliffhanger: 'One 40 ms frame of your hello holds a sliver of one sound. How can it know which word it belongs to?',
  minutes: 15,
  level: 'beginner',
  notebook: 'notebooks/m03-l03-overfitting.ipynb',
  youWillLearn: [
    'Why a training loss near zero can mean a bad model',
    'What a validation set is for',
    'How less data and bigger models push the two losses apart',
    'When to stop training, and other fixes',
    'Why speech test sets must never leak into training',
  ],
  readouts: [
    { id: 'train', label: 'Training loss', value: '—', tone: 'blue' },
    { id: 'val', label: 'Validation loss', value: '—', tone: 'violet' },
    { id: 'points', label: 'Training points', value: '—', tone: 'green' },
    { id: 'weights', label: 'Weights', value: '—', tone: 'amber' },
  ],
  legend: [
    { label: 'training points, the model, training loss', tone: 'blue' },
    { label: 'held-out points, validation loss', tone: 'violet', shape: 'ring' },
  ],
  Stage: OverfittingStage,
  steps: [
    {
      title: 'A perfect score on 8 points',
      short: 'Perfect',
      kind: 'problem',
      body: (
        <>
          <p>This network has 2&nbsp;497 weights and trained on 8 points. Its blue curve passes through every one, and its training loss is almost zero.</p>
          <p>Would you trust it with your hello? A curve is easier to judge than a speech model, so start here. Look at the shape between the points before you answer.</p>
        </>
      ),
      changed: [
        { op: '+', text: '8 blue training points and the curve' },
        { op: '+', text: 'Training loss · near 0' },
      ],
    },
    {
      title: 'Lower training loss means a better model, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: the lower the training loss, the better the model. This one is almost zero, about the best score there is, so it must be a great model.</p>
          <p>The next step tests the belief on points the model has never seen.</p>
        </>
      ),
    },
    {
      title: 'Hold some data out',
      short: 'Hold out',
      kind: 'idea',
      body: (
        <>
          <p>
            Keep some examples away from training: the hollow violet points. They are the <b>validation set</b>. Switch them off and on.
          </p>
          <p>The curve misses many of them by a lot, and the validation loss is many times the training loss. The model learned the noise in its 8 points.</p>
        </>
      ),
      changed: [
        { op: '+', text: '80 hollow violet validation points' },
        { op: '~', text: 'Validation loss — → many times the training loss' },
      ],
    },
    {
      title: 'The two curves split apart',
      short: 'Curves',
      kind: 'try',
      body: (
        <>
          <p>Press Train and watch both losses: blue for training, violet for validation. At first both fall, as the model learns the real shape.</p>
          <p>
            Then the blue line keeps falling while the violet one climbs. From there on the model is memorising, not learning. That is <b>overfitting</b>.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Loss chart · training and validation' },
        { op: '~', text: 'Training points 8 → 12' },
      ],
      code: {
        language: 'python',
        source: `for step in range(1200):
    loss = F.mse_loss(net(x_train), y_train)
    opt.zero_grad(); loss.backward(); opt.step()
    with torch.no_grad():                       # no learning here
        val = F.mse_loss(net(x_val), y_val)
    history.append((loss.item(), val.item()))`,
        highlight: [4, 5],
      },
    },
    {
      title: 'Check: which loss to watch',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'which-loss-to-watch',
        question: 'While a model trains, which loss tells you whether it works on new data?',
        choices: ['The validation loss', 'The training loss', 'Either, they move together'],
        answer: 0,
        explain: 'The blue training loss kept falling while the violet validation loss climbed. Only held-out data shows memorising.',
      },
    },
    {
      title: 'Guess what closes the gap',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Here is the 8-point model again, with a wide gap between the blue and violet losses. Next you get two sliders: training points, from 8 to 80, and neurons per layer, from 48 down to 2.</p>
          <p>Which one closes the gap more?</p>
        </>
      ),
      choices: ['More training points', 'Fewer neurons', 'Both about the same'],
      changed: [
        { op: '~', text: 'Training points 12 → 8' },
        { op: '+', text: 'Finished run · wide gap' },
      ],
    },
    {
      title: 'More points close the gap',
      short: 'Add data',
      kind: 'try',
      body: (
        <>
          <p>Change the number of training points and the size of the model, then press Train.</p>
          <p>With 8 points the gap opens wide at almost every size. With 40 or 80 points the curves stay close. Hold the points fixed and change the size: the number of points matters far more than the number of neurons.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Sliders · training points, neurons per layer' },
        { op: '+', text: 'Verdict under the chart' },
      ],
    },
    {
      title: 'Stop at the right time',
      short: 'Stop',
      kind: 'try',
      body: (
        <>
          <p>The violet validation loss has a lowest point, marked "stop here". Save the model there and you keep the smooth curve. Switch to the last step to see what later training did.</p>
          <p>
            This is <b>early stopping</b>. Real trainers check the validation set every few hundred steps and keep the best checkpoint.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: '"Stop here" marker at the lowest validation loss' },
        { op: '+', text: 'Dashed true curve · switch best / last' },
      ],
    },
    {
      title: 'Weight decay keeps the curve smooth',
      short: 'Decay',
      kind: 'try',
      body: (
        <>
          <p>
            The best fix is more data. When you cannot get more, make memorising harder. <b>Weight decay</b> pulls every weight a little toward zero on each step, so the curve stays smooth.
          </p>
          <p>Turn it on. The training loss rises a little and the validation loss falls.</p>
        </>
      ),
      aside: { label: 'So', body: 'A slightly worse fit on the training set can mean a much better fit on new data.' },
      changed: [
        { op: '+', text: 'Weight decay switch' },
        { op: '~', text: 'Training points 20 → 12' },
      ],
      code: {
        language: 'python',
        source: `opt = torch.optim.Adam(net.parameters(), lr=0.02,
                       weight_decay=0.01)   # pull weights toward zero`,
        highlight: [2],
      },
    },
    {
      title: 'Check: close the gap',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'close-the-gap',
        question: 'Training loss is far below validation loss. In this lesson, what closed that gap the most?',
        choices: ['More training points', 'A bigger model', 'Training for longer'],
        answer: 0,
        explain: 'With 40 or 80 points the two curves stayed close. Changing the number of neurons mattered far less.',
      },
    },
    {
      title: 'Speech models are checked the same way',
      short: 'Test set',
      kind: 'case',
      legend: [
        { label: 'training set', tone: 'blue' },
        { label: 'validation set', tone: 'violet' },
        { label: 'test set, locked', tone: 'sand', shape: 'square' },
      ],
      body: (
        <>
          <p>
            Speech datasets split into three parts. The <b>test set</b>, the small locked store on the right, is one you look at only once, to report the final score.
          </p>
          <p>A test recording that leaks into training makes the score lie. Before training Whisper, its makers removed recordings that overlapped the TED-LIUM 3 test set.</p>
        </>
      ),
      aside: {
        label: 'Good to know',
        body: (
          <>
            The Whisper detail is from its paper: <Cite bare to={['models:W1']} />.
          </>
        ),
      },
      changed: [{ op: '+', text: 'One dataset in three parts' }],
    },
    {
      title: 'Always watch a loss it did not train on',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Perfect fit: the blue curve hit all 8 points and still missed the violet ones.</li>
          <li>The myth broke: training loss kept falling while validation loss climbed.</li>
          <li>Data: more points closed the gap more than fewer neurons.</li>
          <li>Fixes: stop at the lowest validation loss, or add weight decay.</li>
          <li>Speech: train, validation and test sets stay apart.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
