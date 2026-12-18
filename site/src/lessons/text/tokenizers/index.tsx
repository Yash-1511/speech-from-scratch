import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { TokenizersStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 2.2.
const lesson: Lesson = {
  id: 'm02-l02',
  title: 'Tokenizers',
  summary: 'A model writes text as numbers from a fixed list. Characters, words and subword pieces are three ways to build that list.',
  mystery: 'A model writes “the cat” as 7 numbers. That is two words. Why 7?',
  cliffhanger: 'Your model now writes pieces. When it writes “hello can you here me”, how wrong is that, exactly?',
  minutes: 16,
  level: 'beginner',
  notebook: 'notebooks/m02-l02-tokenizers.ipynb',
  youWillLearn: [
    'What a token, an id and a vocabulary are',
    'Why characters make long sequences and words make unknowns',
    'How BPE learns pieces by merging common pairs',
    'How one vocabulary covers Latin and Devanagari',
    'How big real speech tokenizers are',
  ],
  readouts: [
    { id: 'tokens', label: 'Tokens', value: '—', tone: 'blue' },
    { id: 'vocab', label: 'Vocabulary', value: '—', tone: 'pink' },
  ],
  legend: [
    { label: 'id or merged piece', tone: 'blue', shape: 'square' },
    { label: 'Devanagari', tone: 'pink', shape: 'square' },
    { label: 'unknown', tone: 'orange', shape: 'square' },
  ],
  Stage: TokenizersStage,
  steps: [
    {
      title: 'A model writes "the cat" as 7 numbers',
      short: 'Ids',
      kind: 'problem',
      body: (
        <>
          <p>A speech model cannot write letters. It writes "the cat", shorter than your hello so every tile fits, as 7 numbers: the blue tiles. Each step picks one entry from a fixed list.</p>
          <p>
            The list below is the <b>vocabulary</b>. Each entry is a token, and its position is its id. What should the entries be: letters, words, or something in between?
          </p>
        </>
      ),
      changed: [
        { op: '+', text: '"the cat" and its 7 ids' },
        { op: '+', text: 'The character vocabulary' },
      ],
    },
    {
      title: 'One token per character spells anything',
      short: 'Letters',
      kind: 'try',
      body: (
        <>
          <p>
            The simplest <b>tokenizer</b>, the tool that turns text into ids and back, uses one token per character. The vocabulary is small, a few dozen entries per script, and any word can be spelled.
          </p>
          <p>The cost is length: every letter and space is a step the model must take. Type something and watch the count.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Text box · your sentence as characters and ids' }],
      code: {
        language: 'python',
        source: `from sfs.text import CharTokenizer

tok = CharTokenizer.from_texts(corpus)
ids = tok.encode("the cat")    # one id per character
print(tok.vocab[:4])           # ['<blank>', '<unk>', ' ', 'a']
print(tok.decode(ids))         # 'the cat'`,
        highlight: [4],
      },
    },
    {
      title: 'Models write whole words, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: a model writes whole words, one number for "the" and one for "cat". That gives 2 numbers instead of 7, and every word comes out spelled right.</p>
          <p>A word list sounds like the obvious choice. The next two steps give one a longer sentence and test the belief.</p>
        </>
      ),
    },
    {
      title: 'Guess what a word list does with "cats"',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>The other extreme is one token per word. Below is the whole word vocabulary, learned from 16 short sentences. It has "cat", but not "cats".</p>
          <p>Your sentence says "the cats are walking to the market". What will a word tokenizer write for "cats"?</p>
        </>
      ),
      choices: ['"cats"', '"cat", then "s"', 'An unknown token'],
      changed: [
        { op: '+', text: 'The word vocabulary' },
        { op: '-', text: 'Character tiles' },
      ],
    },
    {
      title: 'Words outside the list become unknown',
      short: 'Words',
      kind: 'try',
      body: (
        <>
          <p>
            "cats" becomes <b>&lt;unk&gt;</b>, for unknown: the orange dashed tile. The model can never write that word, however clearly it hears it.
          </p>
          <p>Sequences are short, 7 tokens instead of 34, but the vocabulary would need every word you will ever meet. Type "markets" and see.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Your sentence as words · one unknown' },
        { op: '~', text: 'Tokens — → 7' },
      ],
    },
    {
      title: 'Check: a word the list lacks',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'word-not-in-vocab',
        question: 'A word tokenizer meets a word that is not in its vocabulary. What does it write?',
        choices: ['An unknown token', 'The word, letter by letter', 'The closest word it knows'],
        answer: 0,
        explain: '"cats" became the orange <unk> tile, so the model could never write it, however clearly it heard it.',
      },
    },
    {
      title: 'Compare all three',
      short: 'Compare',
      kind: 'try',
      body: (
        <>
          <p>
            The third row uses <b>subword pieces</b>: common words stay whole, rare words split into smaller parts. Blue tiles are pieces longer than one letter.
          </p>
          <p>Compare the counts. Try a made-up word such as "smalking": characters and pieces can spell it, words cannot.</p>
        </>
      ),
      aside: {
        label: 'Watch out',
        body: 'This toy tokenizer never saw b, j, q, u, v, x or z, so those letters are unknown in every row. A real one sees every character it needs.',
      },
      changed: [
        { op: '+', text: 'Three rows: characters, words, BPE with 30 merges' },
        { op: '~', text: 'Tokens 7 → 18 (the BPE row)' },
      ],
    },
    {
      title: 'One merge at a time',
      short: 'Merge',
      kind: 'try',
      body: (
        <>
          <p>
            <b>Byte-pair encoding</b> (BPE) learns its pieces from text. Start with single characters, count every pair of neighbours, and join the most common pair, the blue one, into a new piece.
          </p>
          <p>Each merge adds one entry to the vocabulary. The "▁" marks the start of a word. Press Next merge to follow it.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'The six most common pairs' },
        { op: '+', text: 'Words that use the new piece' },
      ],
      code: {
        language: 'text',
        source: `pieces = every word split into characters
repeat until the vocabulary is big enough:
    count every pair of neighbouring pieces
    best = the most common pair
    merge best everywhere
    add best to the vocabulary`,
        highlight: [3, 4],
      },
    },
    {
      title: 'Drag the merges',
      short: 'Merges',
      kind: 'try',
      body: (
        <>
          <p>Drag the slider from 0 to 60 merges and watch your sentence.</p>
          <p>At 0, BPE is a character tokenizer. With more merges, common words turn into one blue piece. Words it never saw still split into pieces it knows, so nothing is unknown.</p>
        </>
      ),
      aside: { label: 'So', body: 'The number of merges sets the vocabulary size, chosen before training.' },
      changed: [{ op: '+', text: 'Merges slider · 0 to 60, with the newest pieces' }],
    },
    {
      title: 'One vocabulary, two scripts',
      short: 'Scripts',
      kind: 'idea',
      body: (
        <>
          <p>The training text mixes English and Hindi. BPE learned pieces for both in one list: the pink tiles are Devanagari. That matters for speech, because people switch language mid-sentence.</p>
          <p>
            It also helps Devanagari: the syllable "हूँ" is three <b>code points</b>, the units text is stored in, and BPE learns to keep them together.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Latin and pink Devanagari pieces' },
        { op: '+', text: 'A mixed Hindi-English sentence' },
      ],
    },
    {
      title: 'Check: one BPE step',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'bpe-merge-step',
        question: 'BPE builds its vocabulary one step at a time. What does each step do?',
        choices: ['Joins the most common pair of neighbouring pieces', 'Adds the longest word it has seen', 'Splits a rare word into letters'],
        answer: 0,
        explain: 'Each merge joins the most common pair into one new piece, so the number of merges sets the vocabulary size.',
      },
    },
    {
      title: 'Real tokenizers hold thousands of pieces',
      short: 'Sizes',
      legend: [],
      kind: 'case',
      body: (
        <>
          <p>NVIDIA's Parakeet v3 uses one 8 192-piece tokenizer for 25 European languages, with no Devanagari pieces, so it can only write Hindi in Latin letters. Whisper's multilingual models use 51 865 tokens.</p>
          <p>
            Parakeet's is built with <b>SentencePiece</b>, a library that trains BPE straight from raw text. The course's <code>BPETokenizer</code> wraps it.
          </p>
        </>
      ),
      aside: {
        label: 'Good to know',
        body: (
          <>
            Both sizes are on the model cards: <Cite bare to={['models:P1', 'models:W3']} />.
          </>
        ),
      },
      changed: [{ op: '+', text: 'Tanks, heights on a log scale · 8 192, 51 865 and this lesson' }],
      code: {
        language: 'python',
        source: `from sfs.text import BPETokenizer

tok = BPETokenizer.train(corpus, "tok/bpe", vocab_size=256,
                         character_coverage=1.0)  # keep every Devanagari letter
ids = tok.encode("मैं station जा रहा हूँ")
print([tok.id_to_token(i) for i in ids])`,
        highlight: [4],
      },
    },
    {
      title: 'Choose the vocabulary first',
      short: 'Recap',
      legend: [],
      kind: 'recap',
      body: (
        <ul>
          <li>Ids: "the cat" became 7 numbers from a fixed vocabulary.</li>
          <li>Characters: any word, but 34 tokens for one sentence.</li>
          <li>The myth broke: words gave 7 tokens, but "cats" was an orange unknown.</li>
          <li>BPE: merging the most common pair, again and again, gave blue pieces in between.</li>
          <li>Scripts: one vocabulary held Latin and pink Devanagari pieces.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
