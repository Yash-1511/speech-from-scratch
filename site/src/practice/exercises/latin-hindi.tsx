import { Cite, Figure, Stat, StatRow, TokenRow } from '../../ui'
import { PIECES, type Piece } from '../../lessons/build/finetune-parakeet/pieces'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const LATIN = see('build/finetune-parakeet', 1, 'It hears Hindi, it cannot write it')
const NO_PIECES = see('build/finetune-parakeet', 2, 'No Indian-script pieces')
const WAYS = see('build/finetune-parakeet', 3, 'Three ways to add tokens')
const GROW = see('build/finetune-parakeet', 4, 'Grow the tokenizer')
const COPY = see('build/finetune-parakeet', 8, 'Copy the weights across')
const VOCAB = see('text/tokenizers', 10, 'One vocabulary, two scripts')

const BASE = 8192
const MERGED = 8440
const HINDI = PIECES.find(p => p.lang === 'Hindi')!
const ENGLISH = PIECES.find(p => p.lang === 'English')!

const token = (p: Piece) => ({ text: p.unk ? `<unk> ${p.piece}` : p.piece, tone: p.unk ? ('error' as const) : p.id >= BASE ? ('accent' as const) : ('default' as const) })

function Fig({ choice }: FigureProps) {
  const merged = choice === 'merge'
  const swapped = choice === 'swap'
  const hindi = merged || swapped ? HINDI.after : HINDI.before
  const unk = hindi.filter(p => p.unk).length
  const text = merged
    ? `${MERGED - BASE} pieces appended after id ${BASE - 1}. Hindi has no unknown tokens left, and English keeps the same ids.`
    : swapped
      ? 'Hindi now has pieces. But ids 0 to 8 191 point at new pieces, so every trained English row now writes something else.'
      : choice === 'translit'
        ? 'The model would learn Hindi written in Latin letters. Your users and your Devanagari test set expect Devanagari.'
        : `${unk} of ${hindi.length} pieces are unknown. The model is trained to write “<unk>” for every Hindi word.`
  return (
    <>
      <StatRow>
        <Stat value={merged ? '8 440' : swapped ? 'new' : '8 192'} label={swapped ? 'pieces, none of them Parakeet’s' : 'pieces in the tokenizer'} />
        <Stat value={unk} label="unknown tokens in the Hindi sentence" tone={unk ? 'accent' : 'data'} />
      </StatRow>
      <Figure label={`“${HINDI.text}” · ${merged ? 'merged tokenizer' : swapped ? 'Hindi-only tokenizer' : 'Parakeet’s tokenizer'}`}>
        <TokenRow tokens={hindi.map(token)} label={`The Hindi sentence in pieces. ${unk} unknown.`} />
      </Figure>
      <Figure label={`“${ENGLISH.text}” · ${swapped ? 'ids now mean other pieces' : 'same ids as before'}`}>
        <TokenRow tokens={ENGLISH.after.map(p => ({ text: `${p.piece} ${p.id}`, tone: swapped ? ('muted' as const) : ('default' as const) }))} label="The English sentence with its piece ids." />
      </Figure>
      <Result good={merged ? true : swapped ? undefined : false}>{text}</Result>
      <p className="sx-src">
        Pieces from the sfs-indic laptop run, recipes/parakeet-indic{swapped ? '. A Hindi-only tokenizer would split the sentence its own way' : ''}. Tokenizer facts: <Cite bare to={['models:P1']} />.
      </p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You play Parakeet v3 a Hindi clip. It writes the sounds in Latin letters, such as “Kochi Aruumi Astra Kendra”. The words are Hindi, the alphabet is not.</p>
      <p>You have Hindi clips with Devanagari transcripts and plan to fine-tune on them.</p>
    </>
  ),
  ask: 'What has to change before you start training?',
  options: [
    {
      id: 'merge',
      label: 'Append Devanagari pieces to the tokenizer and copy the old output rows back',
      verdict: 'right',
      why: (
        <p>
          Parakeet v3’s 8&nbsp;192 pieces include no Devanagari piece, so every Hindi word became <code>&lt;unk&gt;</code>. Merging appends the new pieces after the old ones: the laptop run grew 8&nbsp;192 to 8&nbsp;440. Old ids keep their
          meaning, and the trained rows are copied back into the bigger output layer.
        </p>
      ),
      see: [NO_PIECES, GROW, COPY],
    },
    {
      id: 'swap',
      label: 'Replace the tokenizer with one trained on Hindi',
      verdict: 'partly',
      why: <p>Hindi gets pieces. But the ids now mean different pieces, so the 25 European languages Parakeet knew are lost. Append, do not replace.</p>,
      see: [WAYS],
    },
    {
      id: 'translit',
      label: 'Rewrite the Hindi transcripts in Latin letters',
      verdict: 'wrong',
      why: <p>The model would learn to write Hindi in Latin letters, which is the problem you started with. Devanagari needs Devanagari pieces in the vocabulary.</p>,
      see: [LATIN, VOCAB],
    },
    {
      id: 'longer',
      label: 'Nothing: fine-tuning on Devanagari transcripts teaches the script',
      verdict: 'wrong',
      why: <p>A model can only write the pieces its tokenizer has. Every Hindi word in your transcripts becomes <code>&lt;unk&gt;</code>, so training teaches the model to write the unknown token, not Devanagari.</p>,
      see: [NO_PIECES],
    },
  ],
  Figure: Fig,
  takeaway: <p>Before teaching a model a new script, check that its tokenizer can write it. Grow the vocabulary by appending, so old ids keep their meaning.</p>,
  see: [LATIN, NO_PIECES, GROW],
}

export default exercise
