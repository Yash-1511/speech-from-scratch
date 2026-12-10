import type { Lesson } from '../../../engine/types'
import { CtcDecodingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm04-l03',
  title: 'Decoding CTC',
  summary: 'Turn a grid of per-frame chances into text: greedy decoding, prefix beam search, and a language model that fixes near misses.',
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
    { id: 'greedy', label: 'Greedy', value: '—' },
    { id: 'beam', label: 'Beam search', value: '—' },
    { id: 'best', label: 'Right answer', value: '—' },
    { id: 'lm', label: 'LM weight', value: '—' },
  ],
  Stage: CtcDecodingStage,
  steps: [
    {
      title: 'The best path is not the best text',
      kind: 'problem',
      body: (
        <>
          <p>A trained CTC model gives a chance for every symbol at every frame. <b>Decoding</b> turns that grid into text.</p>
          <p>Here are two frames. On each, the blank is the most likely symbol, so the best single path says nothing. Yet three different paths spell "a", and together they are more likely.</p>
        </>
      ),
      keyIdea: 'The chance of a text is spread over many paths. The single best path can miss it.',
    },
    {
      title: 'Greedy decoding',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>Greedy decoding</b> takes the most likely symbol at each frame, then collapses. It is fast and often good enough.
          </p>
          <p>Watch it on six frames. The "a" is 40% on two frames in a row but never the top symbol, so greedy drops it and writes "ct".</p>
        </>
      ),
      keyIdea: 'Greedy picks the best symbol per frame. It cannot add up a letter split across frames.',
      code: {
        language: 'python',
        source: `from sfs.ctc import greedy_decode

ids = greedy_decode(log_probs)     # log_probs: [batch, frames, vocab]
print(tok.decode(ids[0]))          # "ct"`,
        highlight: [3],
      },
    },
    {
      title: 'Prefix beam search',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>Beam search</b> keeps the best few partial answers instead of one. The number kept is the <b>beam width</b>.
          </p>
          <p>
            The CTC version keeps <b>prefixes</b>: text written so far, already collapsed. All paths that spell the same prefix are merged and their chances added. Each prefix keeps two chances, ending in a blank or in its last letter, so it knows whether a repeat is a new letter.
          </p>
        </>
      ),
      keyIdea: 'Prefix beam search adds up the paths behind each prefix and keeps the best few.',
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
      title: 'Step through the beam',
      kind: 'try',
      body: (
        <>
          <p>Move frame by frame and watch which prefixes survive. Faded rows are dropped.</p>
          <p>With width 1, "ca" is dropped after frame 2 and the answer is "ct" again. With width 2 or more, "ca" survives and wins.</p>
        </>
      ),
      keyIdea: 'A wider beam keeps more options alive long enough for their chances to add up.',
    },
    {
      title: 'A near miss',
      kind: 'problem',
      body: (
        <>
          <p>Now a sentence: "the cat sat". The sound of the last t is a little more like a d, so greedy writes "the cat sad".</p>
          <p>The model knows sounds, not language. It has no idea that cats sit.</p>
        </>
      ),
      keyIdea: 'An acoustic model alone makes errors any reader would spot.',
    },
    {
      title: 'Add a language model',
      kind: 'try',
      body: (
        <>
          <p>
            A <b>language model</b> gives the chance of a word sequence. This tiny one knows a few word pairs, such as "cat" then "sat". Each time a word ends, beam search adds the language model's score times a <b>weight</b>.
          </p>
          <p>Drag the weight up from 0. Find where "sad" becomes "sat". Keep going until it breaks something else.</p>
        </>
      ),
      keyIdea: 'Sound score plus weighted language score. Too little fixes nothing, too much overrules the sound.',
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
      title: 'What a wider beam costs',
      kind: 'case',
      body: (
        <>
          <p>Every kept prefix is extended by every symbol on every frame. Double the width and you double the work.</p>
          <p>
            Real pipelines still use beams. NVIDIA built its Granary dataset's labels by running FasterWhisper large-v3 with beam size 5 (<code>docs/research/granary.md</code>). Here the answer stops changing at width 2.
          </p>
        </>
      ),
      keyIdea: 'Use the smallest beam that gives the same answers as a big one.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A text's chance is spread over many paths, so the best path can miss it.</li>
            <li>Greedy: the best symbol per frame, then collapse.</li>
            <li>Prefix beam search keeps the best few prefixes and merges their paths.</li>
            <li>A language model, added with a weight, fixes words the sound gets wrong.</li>
          </ul>
          <p>Next, decode with and without a language model in the notebook. Then meet the transducer.</p>
        </>
      ),
      keyIdea: 'Greedy, beam search, and adding a language model.',
    },
  ],
}

export default lesson
