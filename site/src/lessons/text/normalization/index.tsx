import type { Lesson } from '../../../engine/types'
import { NormalizationStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm02-l01',
  title: 'Text normalization',
  summary: 'One sentence has many correct transcripts. Pick one written form, apply it to both sides, and only then count errors.',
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
    { id: 'rules', label: 'Rules on', value: 0 },
    { id: 'wer', label: 'WER', value: '—' },
  ],
  Stage: NormalizationStage,
  steps: [
    {
      title: 'Four right answers',
      kind: 'problem',
      body: (
        <>
          <p>
            A person listened to a recording and wrote the <b>reference</b>: "Dr. Smith paid $5 on the 3rd of May." Below it are four more transcripts of the same recording. Every one is correct.
          </p>
          <p>
            Yet compared word by word, they look wrong. The <b>word error rate</b> (WER) is the share of reference words a transcript got wrong. Lesson 3 shows how to count it. Marked words count as errors.
          </p>
        </>
      ),
      keyIdea: 'A plain word-by-word comparison punishes differences in writing, not in what was said.',
    },
    {
      title: 'One written form',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>Text normalisation</b> rewrites a transcript into one fixed form. Each rule removes one kind of difference that does not change what was said.
          </p>
          <p>Watch the reference pass through four rules: spell out abbreviations, write numbers as words, lowercase, and remove punctuation.</p>
        </>
      ),
      keyIdea: 'A normaliser is a list of rules. Each one removes a difference in writing, not in meaning.',
    },
    {
      title: 'Apply the rules',
      kind: 'try',
      body: (
        <>
          <p>Turn the rules on one at a time. The same rules run on the reference and on every transcript. Watch the WER fall.</p>
          <p>One transcript keeps an error: "May 3rd" against "the 3rd of May". No simple rule fixes a change in word order.</p>
        </>
      ),
      keyIdea: 'Normalise the reference and the hypothesis the same way, then compare.',
    },
    {
      title: 'What sfs does',
      kind: 'concept',
      body: (
        <>
          <p>
            The course's <code>normalize_text</code> keeps to rules that are safe in every language. It lowercases, turns punctuation into spaces and keeps an apostrophe inside a word.
          </p>
          <p>It leaves numbers and abbreviations alone, because the spoken form depends on the language. Type something and see.</p>
        </>
      ),
      keyIdea: 'sfs normalises case, punctuation and spaces. Spelling out numbers is left to you, per language.',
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
      kind: 'try',
      body: (
        <>
          <p>
            Here is one Hindi sentence in <b>Devanagari</b>, the script Hindi is written in. It means "Dr. Sharma paid ₹5 in the market." Again, all three transcripts are correct.
          </p>
          <p>
            Hindi has no capital letters, so lowercasing does nothing. The sentence ends with a <b>danda</b> "।" instead of a full stop. Numbers can use Devanagari digits: "५" is 5. Turn the rules on.
          </p>
        </>
      ),
      keyIdea: 'Every language needs its own rules. Hindi has no case, but it has the danda, its own digits and more.',
    },
    {
      title: 'One letter, two spellings',
      kind: 'concept',
      body: (
        <>
          <p>
            The word "बाज़ार" (market) looks the same both times. Inside the computer, the first holds one <b>code point</b> for "ज़". The second holds "ज" plus a small dot, the <b>nukta</b>.
          </p>
          <p>
            <b>Unicode NFC</b> is a standard rule that rewrites both into one sequence. For "ज़" that sequence is the two-code-point one, "ज" plus the nukta: Unicode never joins this letter back into one code point. Turn it on. Without it, a correct word counts as an error.
          </p>
        </>
      ),
      keyIdea: 'Always apply Unicode NFC first. Text that looks the same can be stored in different ways.',
    },
    {
      title: 'Normalising too much',
      kind: 'concept',
      body: (
        <>
          <p>Each rule throws some information away. Go too far and two different words become one.</p>
          <p>Drop the nukta and "ज़रा" (a little) equals "जरा" (old age). Remove every apostrophe and "we'll" equals "well". A model that wrote the wrong word would then score as right.</p>
        </>
      ),
      keyIdea: 'A rule is safe only if it never merges two words that mean different things.',
    },
    {
      title: 'Compare like with like',
      kind: 'case',
      body: (
        <>
          <p>The same four transcripts get a very different WER under two normalisers.</p>
          <p>
            This happens with published numbers too. Model makers use different test sets, normalisers and WER formulas, so their numbers cannot be compared directly (see <code>docs/research/leaderboard.md</code>). A fair comparison scores every model with one normaliser.
          </p>
        </>
      ),
      keyIdea: 'A WER only means something next to the normaliser that produced it.',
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
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>One recording has many correct transcripts.</li>
            <li>A normaliser rewrites text into one form: NFC, abbreviations, numbers, case, punctuation, spaces.</li>
            <li>Apply the same rules to the reference and the model output.</li>
            <li>Every language needs its own rules. Too many rules merge different words.</li>
            <li>Error rates from different normalisers cannot be compared.</li>
          </ul>
          <p>Try your own rules in the notebook. Next: how text becomes tokens a model can write.</p>
        </>
      ),
      keyIdea: 'Normalise both sides the same way, and say which rules you used.',
    },
  ],
}

export default lesson
