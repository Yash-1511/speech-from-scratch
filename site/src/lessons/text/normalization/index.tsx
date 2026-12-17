import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { NormalizationStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 2.1.
const lesson: Lesson = {
  id: 'm02-l01',
  title: 'Text normalization',
  summary: 'One sentence has many correct transcripts. Pick one written form, apply it to both sides, and only then count errors.',
  mystery: 'Four people type your hello four ways: capitals or not, commas or not. Which one is right, and how would a computer score them?',
  cliffhanger: 'Everyone agrees on “hello can you hear me” now. But a model cannot write letters, only numbers from a fixed list. Which list?',
  minutes: 14,
  level: 'beginner',
  notebook: 'notebooks/m02-l01-normalization.ipynb',
  youWillLearn: [
    'Why correct transcripts can score badly',
    'What a normaliser does, one rule at a time',
    'What sfs normalises and what it leaves alone',
    'How Hindi needs its own rules, such as Unicode NFC',
    'Why error rates from different normalisers cannot be compared',
  ],
  readouts: [
    { id: 'rules', label: 'Rules on', value: 0, tone: 'violet' },
    { id: 'wer', label: 'WER', value: '—', tone: 'orange' },
  ],
  legend: [
    { label: 'reference', tone: 'teal', shape: 'square' },
    { label: 'transcripts', tone: 'blue', shape: 'square' },
    { label: 'rule on', tone: 'violet', shape: 'square' },
  ],
  Stage: NormalizationStage,
  steps: [
    {
      title: 'Four right answers',
      short: 'Answers',
      legend: [],
      kind: 'problem',
      body: (
        <>
          <p>Your hello can differ only in capitals and commas. This sentence can be typed in more ways, so it shows the problem better. The reference, what a person wrote: "Dr. Smith paid $5 on the 3rd of May."</p>
          <p>
            Four correct transcripts score a <b>word error rate</b> (WER) of 47.2%, the share of reference words they got wrong. The orange-marked words count only because they are written differently.
          </p>
        </>
      ),
      aside: { label: 'Needs', body: 'Lesson 3 shows how the word error rate is counted.' },
      changed: [{ op: '+', text: 'Reference and four transcripts · WER 47.2%' }],
    },
    {
      title: 'Only one transcript is right, surely?',
      short: 'Myth',
      legend: [],
      kind: 'myth',
      body: (
        <>
          <p>A common belief: only the transcript that matches the reference letter for letter is right. The other three made mistakes, and 47.2% is a fair score for them.</p>
          <p>Read them again. Does any of them say something different? The next two steps test the belief.</p>
        </>
      ),
    },
    {
      title: 'Guess the WER after four rules',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>
            <b>Text normalisation</b> rewrites a transcript into one fixed form. Watch the four violet gates light up: spell out abbreviations, write numbers as words, lowercase, remove punctuation.
          </p>
          <p>Next you run the same four rules on the reference and on all four transcripts. Where will the WER land?</p>
        </>
      ),
      choices: ['Exactly 0%', 'Low, but not 0%', 'Still 47.2%'],
      changed: [
        { op: '+', text: 'The reference through four rules' },
        { op: '-', text: 'Transcript table' },
      ],
    },
    {
      title: 'Apply the rules',
      short: 'Apply',
      kind: 'try',
      body: (
        <>
          <p>Press the gates to turn the rules on one at a time. The same rules run on the teal reference and on every blue transcript, and the WER falls. With all four on it reaches 7.5%, not 0%.</p>
          <p>One transcript keeps an error: "May 3rd" against "the 3rd of May". No simple rule fixes a change in word order.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Four rule switches' },
        { op: '~', text: 'WER 47.2% → 7.5% with all four on' },
      ],
    },
    {
      title: 'Check: why both sides',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'same-rules-both-sides',
        question: 'Before scoring, you normalise the model output. Why must the same rules also run on the reference?',
        choices: ['So both sides end up in one written form', 'To push the WER as low as possible', 'Because the reference is usually wrong'],
        answer: 0,
        explain: 'Differences in form count as errors until both sides share one form. With all four rules on both sides, 47.2% fell to 7.5%.',
      },
    },
    {
      title: 'sfs fixes case and punctuation only',
      short: 'sfs',
      legend: [],
      kind: 'try',
      body: (
        <>
          <p>
            The course's <code>normalize_text</code> keeps to rules that are safe in every language. It lowercases, turns punctuation into spaces and keeps an apostrophe inside a word.
          </p>
          <p>It leaves numbers and abbreviations alone, because the spoken form depends on the language. Type something and watch the words below.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Text box and its normalised words' },
        { op: '-', text: 'Transcript table and readouts' },
      ],
      code: {
        language: 'python',
        source: `from sfs.text import normalize_text

normalize_text("Don't stop, it's Dr. Smith's $5, OK?")
# "don't stop it's dr smith's $5 ok"`,
        highlight: [3],
      },
    },
    {
      title: 'Hindi needs its own rules',
      short: 'Hindi',
      kind: 'try',
      body: (
        <>
          <p>This Hindi sentence means "Dr. Sharma paid ₹5 in the market." Its three transcripts are all correct, yet they score 52.4%.</p>
          <p>
            Hindi has no capital letters, so there is no lowercase rule. The sentence ends with a <b>danda</b> "।" instead of a full stop, and "५" is 5 in Devanagari digits. Turn on the safe rules: 4.2%.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Hindi reference and three transcripts' },
        { op: '+', text: 'Six Hindi rule switches' },
        { op: '+', text: 'Readouts back · WER 52.4%, rules 0' },
      ],
    },
    {
      title: 'One letter, two spellings',
      short: 'NFC',
      legend: [],
      kind: 'try',
      body: (
        <>
          <p>"बाज़ार" (market) looks the same twice. Inside, the first stores "ज़" as one code point. The second stores "ज" plus a dot, the nukta. The blue tiles show both.</p>
          <p>
            <b>Unicode NFC</b> is a standard rule that rewrites both into the same two code points. Turn it on: the word stops counting as an error.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'One word, typed two ways, with its code points' },
        { op: '+', text: 'NFC switch' },
      ],
    },
    {
      title: 'Too many rules merge different words',
      short: 'Too far',
      legend: [],
      kind: 'try',
      body: (
        <>
          <p>Every rule throws some information away. Go too far and two different words become one.</p>
          <p>Drop the nukta and "ज़रा" (a little) equals "जरा" (old age). Remove every apostrophe and "we'll" equals "well". Flip each switch: a model that wrote the wrong word would now score as right.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'A rule is safe only if it never merges two words that mean different things.' },
      changed: [{ op: '+', text: 'Three word pairs, each with a risky rule' }],
    },
    {
      title: 'Check: a rule that goes too far',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'nukta-rule-risk',
        question: 'Why is a rule that drops the Hindi nukta risky?',
        choices: ['It merges two different words into one', 'It makes every WER go up', 'It changes the word order'],
        answer: 0,
        explain: 'Without the nukta, "ज़रा" (a little) equals "जरा" (old age), so a model that wrote the wrong word would score as right.',
      },
    },
    {
      title: 'Compare like with like',
      short: 'Compare',
      legend: [],
      kind: 'case',
      body: (
        <>
          <p>The same four transcripts score 30.6% with only lowercase and punctuation, and 7.5% with all four rules. Nothing about the transcripts changed.</p>
          <p>
            Published numbers have the same problem: makers use different test sets, normalisers and WER formulas <Cite to={['leaderboard:L3']} />. A fair comparison scores every model with one normaliser.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Two normalisers · 30.6% and 7.5%' }],
      code: {
        language: 'python',
        source: `from sfs.text import normalize_text
from sfs.metrics import wer

refs = [normalize_text(r) for r in references]
hyps = [normalize_text(h) for h in model_outputs]
print(wer(refs, hyps))     # same rules on both sides`,
        highlight: [4, 5],
      },
    },
    {
      title: 'Same rules on both sides, and say which',
      short: 'Recap',
      legend: [],
      kind: 'recap',
      body: (
        <ul>
          <li>The myth broke: four correct transcripts scored 47.2% before any rule.</li>
          <li>All four rules on both sides brought it to 7.5%; word order still counted.</li>
          <li>Hindi needed its own rules: danda, digits, NFC.</li>
          <li>Dropping the nukta merged "ज़रा" and "जरा".</li>
          <li>Two normalisers gave 30.6% and 7.5% for the same text.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
