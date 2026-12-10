import type { Lesson } from '../../../engine/types'
import { OverfittingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm03-l03',
  title: 'Overfitting and validation',
  summary: 'A model that memorises its training examples learns nothing useful. Hold some data out, and watch it to notice.',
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
    { id: 'train', label: 'Training loss', value: '—' },
    { id: 'val', label: 'Validation loss', value: '—' },
    { id: 'points', label: 'Training points', value: '—' },
    { id: 'weights', label: 'Weights', value: '—' },
  ],
  Stage: OverfittingStage,
  steps: [
    {
      title: 'A perfect score',
      kind: 'problem',
      body: (
        <>
          <p>A network with about 2&nbsp;500 weights trained on 8 points. Its curve passes through every one of them. The training loss is almost zero.</p>
          <p>Is this a good model? Look at the shape between the points before you answer.</p>
        </>
      ),
      keyIdea: 'A low training loss only says the model fits the examples it saw.',
    },
    {
      title: 'Hold some data out',
      kind: 'concept',
      body: (
        <>
          <p>
            Keep some examples away from training. This is the <b>validation set</b>. The examples the model trains on are the <b>training set</b>.
          </p>
          <p>
            Measure the loss on the validation set. Here it is many times the training loss. The model learned the noise in its 8 points. That is <b>overfitting</b>.
          </p>
        </>
      ),
      keyIdea: 'The validation loss tells you how the model does on data it has never seen.',
    },
    {
      title: 'Two curves',
      kind: 'concept',
      body: (
        <>
          <p>Press Train and watch both losses. Orange is the training loss. Teal is the validation loss.</p>
          <p>At first both fall: the model learns the real shape. Then the training loss keeps falling while the validation loss climbs. From there on, the model is memorising.</p>
        </>
      ),
      keyIdea: 'When the two curves split apart, learning has turned into memorising.',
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
      title: 'Push them apart',
      kind: 'try',
      body: (
        <>
          <p>Change the number of training points and the size of the model, then press Train.</p>
          <p>With 8 points the gap opens wide at almost every size. With 40 or 80 points the curves stay close. Then hold the points fixed and change the size: the number of points matters far more than the number of neurons.</p>
        </>
      ),
      keyIdea: 'More data is the surest way to close the gap between training and validation loss.',
    },
    {
      title: 'Stop at the right time',
      kind: 'concept',
      body: (
        <>
          <p>The validation loss has a lowest point. Save the model there and you keep the smooth curve.</p>
          <p>
            This is <b>early stopping</b>. Real trainers check the validation set every few hundred steps and keep the best checkpoint.
          </p>
        </>
      ),
      keyIdea: 'Keep the model from the step with the lowest validation loss, not the last step.',
    },
    {
      title: 'Other fixes',
      kind: 'concept',
      body: (
        <>
          <p>
            The best fix is more data. When you cannot get more, make memorising harder. One way is <b>weight decay</b>. It pulls every weight a little toward zero on each step, so the curve stays smooth.
          </p>
          <p>Turn weight decay on. The training loss rises a little and the validation loss falls.</p>
        </>
      ),
      keyIdea: 'A slightly worse fit on the training set can mean a much better fit on new data.',
      code: {
        language: 'python',
        source: `opt = torch.optim.AdamW(net.parameters(), lr=0.02,
                        weight_decay=0.01)   # pull weights toward zero`,
        highlight: [2],
      },
    },
    {
      title: 'Speech models are checked the same way',
      kind: 'case',
      body: (
        <>
          <p>
            Speech datasets split into three parts. The <b>test set</b> is a third part you look at only once, to report the final score.
          </p>
          <p>
            A test recording that leaks into training makes the score lie. Before training Whisper, its makers removed recordings that overlapped the TED-LIUM 3 test set (<code>docs/research/models.md</code>).
          </p>
        </>
      ),
      keyIdea: 'Train on one set, choose settings on a second, report on a third. Keep them apart.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A model can fit its training set perfectly and still be wrong everywhere else.</li>
            <li>A validation set measures what the model does on new data.</li>
            <li>Less data and bigger models overfit more.</li>
            <li>Stop early, add data, or use weight decay to fight it.</li>
          </ul>
          <p>Next, make a model overfit on purpose in the notebook. Then meet attention.</p>
        </>
      ),
      keyIdea: 'Always watch a loss the model did not train on.',
    },
  ],
}

export default lesson
