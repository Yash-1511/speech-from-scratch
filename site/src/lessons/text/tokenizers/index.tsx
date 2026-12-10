import type { Lesson } from '../../../engine/types'
import { TokenizersStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm02-l02',
  title: 'Tokenizers',
  summary: 'A model writes text as numbers from a fixed list. Characters, words and subword pieces are three ways to build that list.',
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
    { id: 'tokens', label: 'Tokens', value: '—' },
    { id: 'vocab', label: 'Vocabulary', value: '—' },
  ],
  Stage: TokenizersStage,
  steps: [
    {
      title: 'Models write numbers',
      kind: 'problem',
      body: (
        <>
          <p>A speech model cannot write letters. At each output step it picks one entry from a fixed list and gives its position.</p>
          <p>
            One entry is a <b>token</b>. Its position is its <b>id</b>. The whole list is the <b>vocabulary</b>. A <b>tokenizer</b> turns text into ids and back. What should the entries be?
          </p>
        </>
      ),
      keyIdea: 'Before training, you choose a vocabulary. The model can only ever write what is in it.',
    },
    {
      title: 'Characters',
      kind: 'concept',
      body: (
        <>
          <p>The simplest choice: one token per character. The vocabulary is small, a few dozen entries per script, and any word can be spelled.</p>
          <p>The cost is length. A sentence becomes many tokens, so the model takes many steps and has to learn spelling. Type something.</p>
        </>
      ),
      keyIdea: 'Characters: a small vocabulary, nothing unknown, long sequences.',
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
      title: 'Words',
      kind: 'concept',
      body: (
        <>
          <p>The other extreme: one token per word. Sequences are short. But the vocabulary must hold every word you will ever need.</p>
          <p>
            A word not in the list becomes <b>&lt;unk&gt;</b>, for unknown. The model can never write it. Type "cats" or "markets" and see.
          </p>
        </>
      ),
      keyIdea: 'Words: short sequences, but a huge vocabulary and words the model can never write.',
    },
    {
      title: 'Compare all three',
      kind: 'try',
      body: (
        <>
          <p>
            Type any sentence. The third row uses <b>subword pieces</b>: common words stay whole, rare words split into smaller parts.
          </p>
          <p>Compare the token counts. Try a made-up word such as "smalking": characters and pieces can spell it, words cannot. This toy tokenizer learned from a few sentences that never use b, j, q, u, v, x or z, so a word with one of those letters gets an unknown token in every row. A real tokenizer learns from enough text to have seen every character it needs.</p>
        </>
      ),
      keyIdea: 'Subword pieces sit in between: a medium vocabulary, medium sequences, and any word spelled from characters seen in training.',
    },
    {
      title: 'One merge at a time',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>Byte-pair encoding</b> (BPE) learns its pieces from text. Start with single characters. Count every pair of neighbours in the training text. Join the most common pair into one new piece.
          </p>
          <p>
            Repeat. Each merge adds one entry to the vocabulary. The "▁" marks the start of a word. Press <b>Next merge</b> to follow it.
          </p>
        </>
      ),
      keyIdea: 'BPE repeats one step: find the most common pair of neighbours and merge it.',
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
      kind: 'try',
      body: (
        <>
          <p>Drag the slider from 0 to 60 merges and watch your sentence.</p>
          <p>With no merges, BPE is a character tokenizer. With more, common words become one piece. Words it never saw still split into pieces it knows.</p>
        </>
      ),
      keyIdea: 'The number of merges sets the vocabulary size. That size is a choice you make before training.',
    },
    {
      title: 'One vocabulary, two scripts',
      kind: 'concept',
      body: (
        <>
          <p>The training text here mixes English and Hindi. BPE learned pieces for both, side by side, in one list.</p>
          <p>
            That matters for speech, because people switch language mid-sentence. It also helps Devanagari: one syllable such as "हूँ" is three <b>code points</b>, and BPE learns to keep them together.
          </p>
        </>
      ),
      keyIdea: 'One BPE vocabulary can hold pieces from many scripts, so one model can write many languages.',
    },
    {
      title: 'Real tokenizers',
      kind: 'case',
      body: (
        <>
          <p>
            NVIDIA's Parakeet v3 uses one 8 192-piece SentencePiece tokenizer for its 25 European languages. It holds no Devanagari pieces at all, so v3 can only write Hindi in Latin letters. Whisper's multilingual models use a byte-level BPE with 51 865 tokens (see <code>docs/research/models.md</code>).
          </p>
          <p>
            <b>SentencePiece</b> is a library that trains BPE straight from raw text. The course's <code>BPETokenizer</code> wraps it.
          </p>
        </>
      ),
      keyIdea: 'Real speech tokenizers have thousands of pieces, shared across all the languages a model writes.',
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
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A tokenizer turns text into ids from a fixed vocabulary, and back.</li>
            <li>Characters: small vocabulary, long sequences. Words: short sequences, many unknowns.</li>
            <li>BPE starts from characters and merges the most common pair, again and again.</li>
            <li>One BPE vocabulary can cover several scripts at once.</li>
          </ul>
          <p>Train a real SentencePiece tokenizer in the notebook. Next: how to count a model's mistakes.</p>
        </>
      ),
      keyIdea: 'Choose the vocabulary first. It decides what the model can write and how many steps it takes.',
    },
  ],
}

export default lesson
