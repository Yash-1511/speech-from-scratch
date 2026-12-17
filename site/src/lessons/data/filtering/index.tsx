import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { FilteringStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 6.5.
const lesson: Lesson = {
  id: 'm06-l05',
  title: 'Filtering for quality',
  summary: 'Simple rules about language, characters per second, allowed characters and model agreement throw out bad audio and transcript pairs.',
  mystery: 'Some audio and text pairs are wrong in ways you can spot without listening. What gives them away?',
  cliffhanger: 'The clean data is mostly a few big languages. Train on it as it is. What happens to the small ones?',
  minutes: 16,
  level: 'intermediate',
  notebook: 'notebooks/m06-l05-filtering.ipynb',
  youWillLearn: [
    'What bad pseudo-labels look like',
    'How character rate, hallucination and character-set checks work',
    'Why two models that agree are more trustworthy than one',
    'How every filter trades hours for label quality',
  ],
  readouts: [
    { id: 'kept', label: 'Audio kept', value: '—', unit: '%', tone: 'green' },
    { id: 'wer', label: 'Avg clip WER, kept', value: '—', unit: '%', tone: 'orange' },
  ],
  legend: [
    { label: 'pseudo-labels', tone: 'pink', shape: 'square' },
    { label: 'check on', tone: 'amber', shape: 'square' },
    { label: 'dropped', tone: 'orange', shape: 'dot' },
    { label: 'kept', tone: 'green', shape: 'ring' },
  ],
  Stage: FilteringStage,
  steps: [
    {
      title: 'What bad labels look like',
      short: 'Bad text',
      kind: 'problem',
      body: (
        <>
          <p>A teacher model wrote these six labels. Nobody can listen to a million hours to check them. Which one would teach a student to make up words? Underlined words are wrong, struck-out words were missed.</p>
          <p>
            The worst card is a <b>hallucination</b>: text invented for audio that holds no such words. Each of the six kinds has a simple rule that finds it.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Six cards · one kind of bad label each' }],
    },
    {
      title: 'Characters per second',
      short: 'Char rate',
      kind: 'try',
      body: (
        <>
          <p>
            Some labels are far too long for their clip. People speak at a fairly steady pace, your hello included. Divide a label's characters by the clip's length: that is its <b>character rate</b>. Pink dots sit inside the band and are kept.
          </p>
          <p>Blue rings fall outside: too much text for the audio, or too little. Drag the two limits and watch Audio kept.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Scatter · duration against label length' },
        { op: '+', text: 'Limits · 4 to 30 characters per second' },
        { op: '+', text: 'Readouts · audio kept, average WER' },
      ],
      code: {
        language: 'python',
        source: `rate = len(e["text"]) / e["duration"]     # characters per second
keep = 4 <= rate <= 30                      # Granary v2's limits`,
      },
    },
    {
      title: 'Test your own label',
      short: 'Your label',
      kind: 'try',
      body: (
        <>
          <p>Type any transcript and set the clip length. Five checks run as you type.</p>
          <p>
            A 3-word phrase repeated three times flags a <b>loop</b>. Granary also keeps a list of phrases Whisper is known to invent, such as “Thank you very much”.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Your transcript and clip length' },
        { op: '+', text: 'Five checks, live' },
        { op: '-', text: 'Scatter' },
      ],
      code: {
        language: 'python',
        source: `def repeated_ngram(words, n=3, times=3):
    counts = {}
    for i in range(len(words) - n + 1):
        g = tuple(words[i:i + n])
        counts[g] = counts.get(g, 0) + 1
        if counts[g] >= times:
            return g
    return None`,
      },
    },
    {
      title: 'Allowed characters',
      short: 'Alphabet',
      kind: 'try',
      body: (
        <>
          <p>
            Each language uses a known set of letters, its <b>character set</b>. Music symbols, broken bytes or another script mean something went wrong.
          </p>
          <p>Switch the expected language. A rule right for English drops every Hindi sentence. A strict Hindi rule drops real mixed Hindi and English speech.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Think about code-switching, two languages in one sentence, before you make the list strict.' },
      changed: [{ op: '+', text: 'Expected-language switch' }],
    },
    {
      title: 'Check: what character rate catches',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'char-rate-catches',
        question: 'A 2-second clip has a 300-character label. Which check catches it without anyone listening?',
        choices: ['Character set', 'Character rate', 'Language ID'],
        answer: 1,
        explain: '300 characters in 2 seconds is 150 a second, far outside the 4 to 30 band. The label has too much text for its audio.',
      },
    },
    {
      title: 'Ask a second model',
      short: 'Agree',
      kind: 'try',
      body: (
        <>
          <p>Run a second, different model on the same clip and compare the two labels with CER, the character error rate from module 2.</p>
          <p>When two different models write the same thing, the label is more likely right. Drag the limit and watch rows flip from keep to drop.</p>
        </>
      ),
      aside: { label: 'So', body: 'Agreement is the strictest filter here. It keeps the cleanest labels and throws away the most audio.' },
      changed: [
        { op: '+', text: 'Table · model A, model B, CER, verdict' },
        { op: '+', text: 'Limit slider · starts at 5% CER' },
      ],
      code: {
        language: 'python',
        source: `from sfs.metrics import cer

keep = cer(label_a, label_b) <= 0.05   # Granary v2's rule for languages scored by character
# (v2 also uses WER <= 0.01 when inverse text normalisation left the text unchanged)`,
      },
    },
    {
      title: 'All the filters together',
      short: 'Trade-off',
      kind: 'try',
      body: (
        <>
          <p>Each grey dot is one on and off combination of the five filters: 32 in all. The blue ring is your choice. Toggle filters and move the two thresholds.</p>
          <p>Down is cleaner labels, right is more audio. No dot reaches both corners, so you pick a point on the trade-off.</p>
        </>
      ),
      changed: [
        { op: '+', text: '32 grey dots · every filter combination' },
        { op: '+', text: 'Blue ring · your choice' },
      ],
    },
    {
      title: 'Check: two models agree',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'agreement-trade',
        question: 'You keep a clip only when two different models write almost the same label. What do you gain, and what do you pay?',
        choices: ['Cleaner labels, less audio kept', 'More audio, noisier labels', 'Nothing changes'],
        answer: 0,
        explain: 'Agreement was the strictest filter: it kept the cleanest labels and threw away the most audio.',
      },
    },
    {
      title: 'Let an LLM add punctuation, carefully',
      short: 'Commas',
      kind: 'idea',
      body: (
        <>
          <p>
            Whisper's text can lack punctuation and capitals. Granary v1 asked a <b>large language model</b> (LLM), Qwen2.5-7B-Instruct, to add them.
          </p>
          <p>An LLM sometimes rewrites words too. Each row shows the change. Granary kept the LLM's version only if the words changed by at most 5% CER.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Before and after rows, with CER' }],
    },
    {
      title: 'More data always helps, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: every filter costs hours, and more hours always make a better model. So filter as little as you can.</p>
          <p>The grey bar is all of Granary v2, 347 179 hours. The blue bar is the 46.91% rated high quality. The next two steps test the belief.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Hours bars · 347 179 h and 162 846 h' },
        { op: '+', text: 'WER bars · hidden' },
      ],
    },
    {
      title: 'Guess which training set wins',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>NVIDIA trained the same English model twice on Granary v2: once on all the hours, once on only the high-quality part.</p>
          <p>Which one scored the lower word error rate?</p>
        </>
      ),
      choices: ['All the data', 'The high-quality part', 'About the same'],
    },
    {
      title: 'Less data, lower WER',
      short: 'Evidence',
      kind: 'case',
      body: (
        <>
          <p>The blue bar breaks the belief.</p>
          <p>Trained on all the data, the model scored 4.91 mean WER over 9 benchmarks. Trained on the high-quality part, under half the hours, it scored 4.67.</p>
        </>
      ),
      aside: { label: 'Good to know', body: <>Source: the Granary v2 report, <Cite bare to={['granary:G5']} />.</> },
      changed: [{ op: '~', text: 'WER bars · ? → 4.91 and 4.67' }],
    },
    {
      title: 'Check: less data, cleaner',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'less-cleaner-wins',
        question: 'The same model trains once on all of Granary v2 and once on the high-quality part, under half the hours. Which scores the lower WER?',
        choices: ['All the data', 'The high-quality part', 'Exactly the same'],
        answer: 1,
        explain: 'The high-quality part scored 4.67 mean WER against 4.91 for all the data. Clean labels beat more labels.',
      },
    },
    {
      title: 'Rules decide what a model learns',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Blue rings outside 4 to 30 were dropped.</li>
          <li>No grey dot reached both corners.</li>
          <li>The myth broke: 4.67 WER beat 4.91.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
