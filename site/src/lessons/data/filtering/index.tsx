import type { Lesson } from '../../../engine/types'
import { FilteringStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm06-l05',
  title: 'Filtering for quality',
  summary: 'Simple rules about language, characters per second, allowed characters and model agreement throw out bad audio and transcript pairs.',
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
    { id: 'kept', label: 'Audio kept', value: '—', unit: '%' },
    { id: 'wer', label: 'Avg clip WER, kept', value: '—', unit: '%' },
  ],
  Stage: FilteringStage,
  steps: [
    {
      title: 'What bad labels look like',
      kind: 'problem',
      body: (
        <>
          <p>A teacher model makes the same few kinds of mistake again and again. Each card shows one kind.</p>
          <p>
            The worst is a <b>hallucination</b>: text the model invents for audio that holds no such words. A training pair like that teaches the student to invent text too.
          </p>
        </>
      ),
      keyIdea: 'Bad labels fall into a few types. Each type has a simple rule that finds it.',
    },
    {
      title: 'Characters per second',
      kind: 'try',
      body: (
        <>
          <p>
            People speak at a fairly steady pace. Divide the number of characters in a label by the clip's length. That is its <b>character rate</b>.
          </p>
          <p>A label with far too many characters belongs to more audio. One with far too few missed most of the speech. Drag the two limits.</p>
        </>
      ),
      keyIdea: 'Too fast or too slow means the text does not belong to this audio.',
      code: {
        language: 'python',
        source: `rate = len(e["text"]) / e["duration"]     # characters per second
keep = 4 <= rate <= 30                      # Granary v2's limits`,
      },
    },
    {
      title: 'Test your own label',
      kind: 'try',
      body: (
        <>
          <p>Type any transcript and set the clip length. Five checks run as you type.</p>
          <p>
            A repeated 3-word phrase flags a <b>loop</b>. Granary also keeps a list of phrases Whisper is known to invent, such as "Thank you very much".
          </p>
        </>
      ),
      keyIdea: 'Each check is a few lines of code. Together they find most invented and broken labels.',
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
      kind: 'concept',
      body: (
        <>
          <p>
            Each language uses a known set of letters, its <b>character set</b>. Music symbols, broken bytes or letters from another script mean something went wrong.
          </p>
          <p>Switch the expected language. A rule that is right for English drops every Hindi sentence. A strict Hindi rule drops real mixed Hindi and English speech.</p>
        </>
      ),
      keyIdea: 'Allow the letters the language uses. Think about code-switching before you make the list strict.',
    },
    {
      title: 'Ask a second model',
      kind: 'try',
      body: (
        <>
          <p>Run a second, different model on the same clip. Measure how far apart the two transcripts are with CER, the character error rate from module 2.</p>
          <p>When two different models write the same thing, the label is more likely to be right. Drag the limit and watch how much audio survives.</p>
        </>
      ),
      keyIdea: 'Agreement is the strictest filter here. It keeps the cleanest labels and throws away the most audio.',
      code: {
        language: 'python',
        source: `from sfs.metrics import cer

keep = cer(label_a, label_b) <= 0.05   # Granary v2's rule for languages scored by character
# (v2 also uses WER <= 0.01 when inverse text normalisation left the text unchanged)`,
      },
    },
    {
      title: 'All the filters together',
      kind: 'try',
      body: (
        <>
          <p>Each grey dot is one on and off combination of the five filters. The ring is your choice. Toggle filters and move the two thresholds.</p>
          <p>You cannot have every hour and perfect labels. You choose a point on the trade-off.</p>
        </>
      ),
      keyIdea: 'Filtering is a trade: hours kept against label quality. Pick the point your training budget can afford.',
    },
    {
      title: 'Let an LLM add punctuation, carefully',
      kind: 'concept',
      body: (
        <>
          <p>
            Whisper's text can lack punctuation and capitals. Granary v1 asked a <b>large language model</b> (LLM), Qwen2.5-7B-Instruct, to add them.
          </p>
          <p>An LLM sometimes rewrites words too. So Granary kept the LLM's version only if the words changed by at most 5% CER.</p>
        </>
      ),
      keyIdea: 'Let a model improve the text, then check that it did not change what was said.',
    },
    {
      title: 'Less data, lower WER',
      kind: 'case',
      body: (
        <>
          <p>NVIDIA trained the same English model twice on Granary v2 data (<code>docs/research/granary.md</code>).</p>
          <p>Trained on all 347 179 hours, it scored 4.91 mean WER. Trained on only the high-quality 46.91%, it scored 4.67.</p>
        </>
      ),
      keyIdea: 'Less than half the data, chosen by the filters, trained a better model.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Bad pseudo-labels come in a few types: invented text, loops, wrong language, odd characters, text that does not fit the audio.</li>
            <li>Character rate, phrase lists, repeated n-grams and character sets find most of them.</li>
            <li>Agreement between two models is the strictest check.</li>
            <li>Every filter trades hours for quality, and cleaner data can train a better model.</li>
          </ul>
          <p>Next, write these filters in the notebook. Then balance many languages in one training mix.</p>
        </>
      ),
      keyIdea: 'Simple rules, applied to millions of clips, decide what a model learns from.',
    },
  ],
}

export default lesson
