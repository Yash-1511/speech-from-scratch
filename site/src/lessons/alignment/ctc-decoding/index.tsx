import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { CtcDecodingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 4.3.
const lesson: Lesson = {
  id: 'm04-l03',
  title: 'Decoding CTC',
  summary: 'Turn a grid of per-frame chances into text: greedy decoding, prefix beam search, and a language model that fixes near misses.',
  mystery: 'The blank wins both frames, yet “a” is the likelier answer overall. How can the best pick at every step give the wrong text?',
  cliffhanger: 'CTC decides every frame alone and forgets what it already wrote. What if a model remembered its own words?',
  minutes: 20,
  level: 'intermediate',
  notebook: 'notebooks/m04-l03-ctc-decoding.ipynb',
  youWillLearn: [
    'Why the best path is not always the best text',
    'How greedy decoding works and where it fails',
    'How prefix beam search merges paths',
    'How a language model fixes words the sound gets wrong',
    'What a bigger beam costs',
  ],
  readouts: [
    { id: 'greedy', label: 'Greedy', value: '—', tone: 'orange' },
    { id: 'beam', label: 'Beam search', value: '—', tone: 'blue' },
    { id: 'best', label: 'Right answer', value: '—', tone: 'green' },
    { id: 'lm', label: 'LM weight', value: '—', tone: 'violet' },
  ],
  legend: [
    { label: 'the text kept', tone: 'green' },
    { label: 'a wrong text', tone: 'orange' },
    { label: 'dropped', tone: 'sand', shape: 'ring' },
    { label: 'language model', tone: 'violet', shape: 'square' },
  ],
  Stage: CtcDecodingStage,
  steps: [
    {
      title: 'The blank wins both frames, yet "a" is likelier',
      short: 'Best path',
      kind: 'problem',
      body: (
        <>
          <p>Two frames are easier to follow than your whole hello. On both, the blank is 60% and "a" is 40%. The single best path is blank, blank, which spells nothing at 36%.</p>
          <p>
            But three paths spell "a", and their blue bars add up to 64%. Turning the grid into text is <b>decoding</b>, and here the best path is not the best text.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Two frames · blank 60% · a 40%' },
        { op: '+', text: 'Four paths, grouped by the text they spell' },
        { op: '~', text: 'Greedy — → (nothing) · Right answer — → "a"' },
      ],
    },
    {
      title: 'On a real word, the top pick per frame wins, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: two frames is a freak case. On a real word, take the most likely symbol in every frame, collapse, and you have the most likely text.</p>
          <p>Here are six frames of a model hearing "cat", each column adding to 100%. The next two steps test the belief on them.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Two frames → six frames · ∅ c a t' },
        { op: '-', text: 'Path bars' },
      ],
    },
    {
      title: 'Guess what greedy writes',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Take the top symbol of each column, then collapse. The "a" is 40% on frames 2 and 3, but the blank is 55% on both.</p>
          <p>What does that write?</p>
        </>
      ),
      choices: ['"cat"', '"ct"', '"at"'],
    },
    {
      title: 'Greedy drops the a and writes "ct"',
      short: 'Greedy',
      kind: 'idea',
      body: (
        <>
          <p>
            That decoder is <b>greedy decoding</b>. It picks the outlined top cell in each column: c, blank, blank, t, blank, blank. After the collapse, "ct".
          </p>
          <p>It is fast and often good enough. But it cannot add up a letter whose chance is split across two frames.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Top cell outlined, frame by frame' },
        { op: '~', text: 'Greedy — → "ct"' },
      ],
      code: {
        language: 'python',
        source: `from sfs.ctc import greedy_decode

ids = greedy_decode(log_probs)     # log_probs: [batch, frames, vocab]
print(tok.decode(ids[0]))          # "ct"`,
        highlight: [3],
      },
    },
    {
      title: 'Check: why greedy drops letters',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'greedy-drops-letters',
        question: 'Greedy decoding takes the most likely symbol in each frame. Why can it miss a letter that is likely overall?',
        choices: ['The letter’s chance is split across frames, and greedy never adds it up', 'Greedy skips every other frame', 'Greedy never writes the same letter twice'],
        answer: 0,
        explain: 'In "cat" the "a" had 40% on two frames but lost each one to the blank at 55%, so greedy wrote "ct".',
      },
    },
    {
      title: 'Beam search keeps the best two answers',
      short: 'Beam',
      kind: 'idea',
      body: (
        <>
          <p>
            <b>Beam search</b> keeps the best few partial answers instead of one. How many it keeps is the beam width, here 2.
          </p>
          <p>Watch the table fill frame by frame. "ca" stays in the beam even though greedy dropped it, and by frame 6 "cat" is first.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Beam table · width 2' },
        { op: '~', text: 'Beam search — → "cat"' },
      ],
      code: {
        language: 'python',
        source: `from sfs.ctc import prefix_beam_search

best = prefix_beam_search(log_probs[0], beam_size=2)
for ids, score in best:
    print(tok.decode(ids), score)  # "cat" first`,
        highlight: [3],
      },
    },
    {
      title: 'Width 1 repeats greedy\'s mistake',
      short: 'Width 1',
      kind: 'try',
      body: (
        <>
          <p>
            Each row is a <b>prefix</b>: the text so far, already collapsed. Paths that spell the same prefix are merged and their chances added.
          </p>
          <p>Drag through the frames and switch the width. At width 1, "ca" is dropped after frame 2 and the answer is "ct" again. At 2 or 3, "ca" survives and wins.</p>
        </>
      ),
      aside: { label: 'Needs', body: 'Each prefix keeps two chances, for paths ending in a blank and in its last letter, so it knows whether a repeat is a new letter.' },
      changed: [
        { op: '+', text: 'Frame slider · beam width 1 / 2 / 3' },
      ],
    },
    {
      title: 'Check: beam width 1',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'beam-width-one',
        question: 'Beam search with a beam width of 1 keeps only one partial answer per frame. Which decoder does it behave like?',
        choices: ['Greedy decoding', 'A beam of width 3', 'A language model'],
        answer: 0,
        explain: 'With one slot, "ca" was dropped after frame 2, so it wrote "ct", the same mistake as greedy.',
      },
    },
    {
      title: 'Greedy hears "the cat sad"',
      short: 'Almost',
      kind: 'problem',
      body: (
        <>
          <p>Now a sentence: "the cat sat", 23 frames. At the outlined t frame, d is ahead at 50% against 40%, so greedy writes "the cat sad".</p>
          <p>The model knows sounds, not language. It has no idea that cats sit.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Six frames → 23 frames · "the cat sat"' },
        { op: '~', text: 'Greedy "ct" → "the cat sad"' },
      ],
    },
    {
      title: 'Guess what too much language does',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>
            A <b>language model</b> scores word sequences. This tiny one knows "cat" then "sat", but also thinks "hat" follows "the" more often than "cat".
          </p>
          <p>Decoding will add its score times a weight. Push the weight to the top, 2. What comes out?</p>
        </>
      ),
      choices: ['"the cat sat"', '"the hat sat"', '"the cat sad"'],
    },
    {
      title: 'A light weight fixes "sad"; a heavy one breaks "cat"',
      short: 'Add LM',
      kind: 'try',
      body: (
        <>
          <p>Drag the weight up from 0. At first the sound wins and "sad" stays, on the orange lane. A little higher, "sad" becomes "sat".</p>
          <p>Keep going and "cat" turns into "hat": the language model now overrules clear sound. Each word adds its language score times the <b>weight</b>.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'More weight is not more accuracy. Too little fixes nothing; too much writes the common word instead of the spoken one.' },
      changed: [
        { op: '+', text: 'Weight slider · 0 to 2' },
        { op: '+', text: 'Table: sound · language · total' },
      ],
      code: {
        language: 'python',
        source: `from sfs.ctc import NGramLM, prefix_beam_search

lm = NGramLM(order=3).fit(tok.encode(t) for t in texts)
best = prefix_beam_search(log_probs[0], beam_size=8,
                          lm=lm, lm_weight=0.5)`,
        highlight: [3, 5],
      },
    },
    {
      title: 'Double the width, double the work',
      short: 'Cost',
      kind: 'case',
      body: (
        <>
          <p>Every kept prefix is extended by every symbol on every frame, so the bars grow in step with the width. Here the answer stops changing early.</p>
          <p>
            Real pipelines still use beams. NVIDIA built its Granary dataset's labels by running FasterWhisper large-v3 with beam size 5 <Cite to={['granary:G1']} />.
          </p>
        </>
      ),
      aside: { label: 'So', body: 'Use the smallest beam that gives the same answers as a big one.' },
      changed: [
        { op: '+', text: 'Work bars · width 1 to 32' },
        { op: '~', text: 'LM weight → 0.5' },
      ],
    },
    {
      title: 'Greedy, beam, language model',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Two frames: the best path said nothing, but "a" added up to 64%.</li>
          <li>The top pick per frame lost: greedy wrote "ct" for "cat".</li>
          <li>Beam search at width 2 kept "ca" alive until "cat" won. Width 1 did not.</li>
          <li>A light language model weight fixed "sad" to "sat". A heavy one wrote "hat".</li>
        </ul>
      ),
    },
  ],
}

export default lesson
