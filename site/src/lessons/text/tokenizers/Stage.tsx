import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { useFitHeight } from '../../../ui/fit'
import { Controls, Figure, IsoBadge, IsoBlock, IsoBounds, IsoCylinder, IsoPlatform, IsoStage, Slider, TokenRow, type IsoTone, type Token, BPE_SPACE, corpusPieces, bpeEncode, isDevanagari, pairCounts, trainBpe, vocabulary, codePoints } from '../../../ui'
import '../_shared/text.css'
import { CORPUS } from './corpus'
import { TokenMachine } from './Machine'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'chars', 'myth', 'predict', 'words', 'check-unk', 'compare', 'merge', 'merges', 'scripts', 'check-bpe', 'case', 'recap'] as const
type Scene = (typeof SCENES)[number]

const MAX_MERGES = 60
const MODEL = trainBpe(CORPUS, MAX_MERGES)

/** Like sfs.text.CharTokenizer: id 0 is the CTC blank, id 1 is unknown, then every character seen, sorted. */
const CHAR_VOCAB = ['<blank>', '<unk>', ...[...new Set(CORPUS.join(' '))].sort()]
const WORD_VOCAB = ['<unk>', ...[...new Set(CORPUS.flatMap(l => l.split(' ')))].sort()]

const charTokens = (text: string) => Array.from(text).map(c => (CHAR_VOCAB.includes(c) ? c : '<unk>'))
const wordTokens = (text: string) => text.split(/\s+/).filter(Boolean).map(w => (WORD_VOCAB.includes(w) ? w : '<unk>'))
const tone = (t: string): Token => ({ text: t, tone: t === '<unk>' ? 'error' : isDevanagari(t) ? 'data' : 'default' })
const pieceTone = (t: string): Token => (t === '<unk>' ? tone(t) : { text: t, tone: t.length > 1 + (t.startsWith(BPE_SPACE) ? 1 : 0) ? (isDevanagari(t) ? 'data' : 'accent') : 'default' })

export function TokenizersStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [text, setText] = useState('the cats are walking to the market')
  const [mergeStep, setMergeStep] = useState(1)
  const [merges, setMerges] = useState(30)

  const counts = useMemo(() => {
    if (scene === 'chars') return { tokens: charTokens(text).length, vocab: CHAR_VOCAB.length }
    if (scene === 'predict') return { tokens: '—', vocab: WORD_VOCAB.length }
    if (scene === 'words' || scene === 'check-unk') return { tokens: wordTokens(text).length, vocab: WORD_VOCAB.length }
    if (scene === 'merge') return { tokens: '—', vocab: MODEL.alphabet.length + mergeStep }
    if (scene === 'merges' || scene === 'compare') return { tokens: bpeEncode(text, MODEL, merges).length, vocab: MODEL.alphabet.length + merges }
    if (scene === 'scripts' || scene === 'check-bpe') return { tokens: bpeEncode(MIXED, MODEL).length, vocab: vocabulary(MODEL).length }
    return { tokens: '—', vocab: '—' }
  }, [scene, text, mergeStep, merges])
  useEffect(() => setReadouts(counts), [counts, setReadouts])

  const input = (
    <div>
      <label className="kit-control-label" htmlFor="tok-in">
        Type English or Hindi
      </label>
      <input id="tok-in" className="txt-input" value={text} onChange={e => setText(e.target.value)} spellCheck={false} />
    </div>
  )

  const live = { playing, stepKey: stepIndex }

  if (scene === 'problem' || scene === 'myth') return <ProblemScene {...live} />

  if (scene === 'chars') {
    const toks = charTokens(text)
    return (
      <div className="txt-scene">
        {input}
        <Figure label={`Characters · ${toks.length} tokens from a vocabulary of ${CHAR_VOCAB.length} · spaces included`}>
          <TokenRow tokens={toks.map(tone)} showIndex label="The text split into characters." />
        </Figure>
        <Figure label="Their ids">
          <TokenRow tokens={toks.map(t => ({ text: String(CHAR_VOCAB.indexOf(t)), tone: 'muted' as const }))} label="The id of each character." />
        </Figure>
      </div>
    )
  }

  if (scene === 'words' || scene === 'check-unk' || scene === 'predict') {
    const toks = wordTokens(text)
    const unk = toks.filter(t => t === '<unk>').length
    return (
      <div className="txt-scene">
        {scene === 'predict' ? (
          <p className="txt-text">{text}</p>
        ) : (
          <>
            {input}
            <Figure label={`Words · ${toks.length} tokens from a vocabulary of ${WORD_VOCAB.length}`} caption={unk ? `${unk} word${unk > 1 ? 's are' : ' is'} not in the vocabulary. The model can never write ${unk > 1 ? 'them' : 'it'}.` : 'Every word is in the vocabulary this time. Now try "cats" or "markets".'}>
              <TokenRow tokens={toks.map(tone)} showIndex label="The text split into words." />
            </Figure>
          </>
        )}
        <Figure label={`The whole word vocabulary · ${WORD_VOCAB.length} words`}>
          <TokenRow tokens={WORD_VOCAB.map(w => ({ text: w, tone: toks.includes(w) && w !== '<unk>' ? 'accent' : 'muted' }))} label="Every word in the word vocabulary." />
        </Figure>
      </div>
    )
  }

  if (scene === 'compare') {
    const rows = [
      { name: 'Characters', toks: charTokens(text), vocab: CHAR_VOCAB.length },
      { name: 'Words', toks: wordTokens(text), vocab: WORD_VOCAB.length },
      { name: `BPE, ${merges} merges`, toks: bpeEncode(text, MODEL, merges), vocab: MODEL.alphabet.length + merges },
    ]
    return (
      <div className="txt-scene">
        {input}
        {rows.map(r => (
          <Figure key={r.name} label={`${r.name} · ${r.toks.length} tokens · vocabulary ${r.vocab}${r.toks.includes('<unk>') ? ` · ${r.toks.filter(t => t === '<unk>').length} unknown` : ''}`}>
            <TokenRow tokens={r.toks.map(r.name === 'Words' || r.name === 'Characters' ? tone : pieceTone)} label={`The text as ${r.name}.`} />
          </Figure>
        ))}
      </div>
    )
  }

  if (scene === 'merge') return <MergeScene step={mergeStep} setStep={setMergeStep} />

  if (scene === 'merges') {
    const toks = bpeEncode(text, MODEL, merges)
    return (
      <div className="txt-scene">
        {input}
        <Figure label={`${toks.length} pieces after ${merges} merges`}>
          <TokenRow tokens={toks.map(pieceTone)} showIndex label="The text split into BPE pieces." />
        </Figure>
        <Controls>
          <Slider label="Merges learned" min={0} max={MODEL.merges.length} value={merges} onChange={setMerges} hint={`Vocabulary: ${MODEL.alphabet.length} characters + ${merges} merged pieces.`} />
        </Controls>
        <Figure label="The newest merged pieces">
          <TokenRow tokens={vocabulary(MODEL, merges).slice(MODEL.alphabet.length).slice(-16).map(pieceTone)} label="The most recent pieces added to the vocabulary." />
        </Figure>
      </div>
    )
  }

  if (scene === 'scripts' || scene === 'check-bpe') return <ScriptsScene />
  if (scene === 'case') return <CaseScene />
  return <RecapScene />
}

function ProblemScene({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  const text = 'the cat'
  return (
    <div className="txt-scene">
      <TokenMachine playing={playing} stepKey={stepKey} tokens={Array.from(text).map(c => String(CHAR_VOCAB.indexOf(c)))} text={text} trayTone="blue" kind="letters" vocab={CHAR_VOCAB.length} height={150} label={`The text "the cat" goes into the cutter, which looks each letter up in a vocabulary of ${CHAR_VOCAB.length} and writes 7 blue ids: ${Array.from(text).map(c => CHAR_VOCAB.indexOf(c)).join(', ')}.`} />
      <Figure label={`The vocabulary · ${CHAR_VOCAB.length} entries · position = id`}>
        <TokenRow tokens={CHAR_VOCAB.map(c => ({ text: c, tone: c.startsWith('<') ? 'blank' : text.includes(c) ? 'accent' : isDevanagari(c) ? 'data' : 'default' }))} showIndex label="Every entry in the character vocabulary, with its id." />
      </Figure>
    </div>
  )
}

/** One BPE merge at a time: count every neighbouring pair, then join the most common one. */
function MergeScene({ step, setStep }: { step: number; setStep: (n: number) => void }) {
  const before = corpusPieces(CORPUS, MODEL, step - 1)
  const pairs = pairCounts(before.map(w => ({ pieces: w.pieces, count: w.count }))).slice(0, 6)
  const m = MODEL.merges[step - 1]
  const merged = m.a + m.b
  const after = corpusPieces(CORPUS, MODEL, step)
  const shown = after.filter(w => w.pieces.includes(merged)).slice(0, 8)
  return (
    <div className="txt-scene">
      <Figure label={`Merge ${step} · the most common neighbouring pairs`}>
        <div className="txt-cards">
          {pairs.map((p, i) => (
            <div key={i} className={i === 0 ? 'is-on' : ''}>
              <TokenRow tokens={[{ text: p.a, tone: i === 0 ? 'accent' : 'default' }, { text: p.b, tone: i === 0 ? 'accent' : 'default' }]} label={`The pair ${p.a} ${p.b}, seen ${p.count} times.`} />
              <span className="kit-hint">× {p.count}</span>
            </div>
          ))}
        </div>
      </Figure>
      <Figure label={`Words that now use "${merged}"`}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px' }}>
          {shown.map(w => (
            <TokenRow key={w.word} tokens={w.pieces.map(p => ({ text: p, tone: p === merged ? 'accent' : 'default' }))} label={`The word ${w.word.slice(1)} as pieces.`} />
          ))}
        </div>
      </Figure>
      <Controls>
        <button type="button" className="kit-btn" disabled={step <= 1} onClick={() => setStep(step - 1)}>
          Previous merge
        </button>
        <button type="button" className="kit-btn" disabled={step >= 20} onClick={() => setStep(step + 1)}>
          Next merge
        </button>
      </Controls>
    </div>
  )
}

const MIXED = 'मैं station जा रहा हूँ'

function ScriptsScene() {
  const vocab = vocabulary(MODEL)
  // Single characters are in every vocabulary; the merged pieces show what BPE learned.
  const merged = (v: string) => Array.from(v.replace(BPE_SPACE, '')).length > 1
  const latin = vocab.filter(v => !isDevanagari(v) && merged(v))
  const deva = vocab.filter(v => isDevanagari(v) && merged(v))
  const glyph = 'हूँ'
  return (
    <div className="txt-scene">
      <Figure label={`One vocabulary, two scripts · ${vocab.length} pieces, the ${latin.length + deva.length} merged ones shown`}>
        <TokenRow tokens={latin.map(v => ({ text: v, tone: 'default' as const }))} label="Merged Latin-script pieces in the vocabulary." />
        <TokenRow tokens={deva.map(v => ({ text: v, tone: 'data' as const }))} label="Merged Devanagari pieces in the vocabulary." />
      </Figure>
      <div className="txt-pair">
        <Figure label={`A mixed sentence · "I am going to the station"`}>
          <TokenRow tokens={bpeEncode(MIXED, MODEL).map(pieceTone)} showIndex label="The mixed sentence split into pieces." />
        </Figure>
        <Figure label={`One syllable, three code points · "${glyph}"`}>
          <TokenRow tokens={Array.from(glyph).map((c, i) => ({ text: `${c} ${codePoints(glyph)[i]}`, tone: 'data' as const }))} label="The syllable hoo with nasal mark, as three code points." />
        </Figure>
      </div>
    </div>
  )
}

function CaseScene() {
  const height = useFitHeight(250)
  const own = vocabulary(MODEL).length
  const tanks: { name: string; count: number; text: string; tone: IsoTone }[] = [
    { name: 'this lesson', count: own, text: 'pieces, trained in your browser on 16 sentences', tone: 'pink' },
    { name: 'Parakeet v3', count: 8192, text: 'SentencePiece pieces, one tokenizer for 25 European languages', tone: 'blue' },
    { name: 'Whisper, multilingual', count: 51865, text: 'byte-level BPE tokens (large-v3: 51 866)', tone: 'violet' },
  ]
  const G = 5
  const h = (n: number) => (Math.log10(n) - 1) * 1.5
  return (
    <div className="txt-scene">
      <IsoStage width={640} height={height} unit={26} fit pad={8} label="Three vocabularies as tanks, heights on a log scale: this lesson's small one, Parakeet v3 with 8 192 and Whisper with 51 865.">
        <IsoBounds points={[[-1.5, 1.5, 0], [-1.5, -1.5, h(51865) + 1.6], [2 * G + 1.5, -2 * G - 1.5, h(51865) + 1.6], [2 * G + 1.5, -2 * G + 1.5, 0]]} pad={10} />
        {tanks.map((t, i) => (
          <IsoPlatform key={`p${t.name}`} x={i * G - 1.6} y={-i * G - 1.6} w={3.2} d={3.2} tone="sand" />
        ))}
        {tanks.map((t, i) => (
          <IsoCylinder key={t.name} x={i * G} y={-i * G} z={0.32} r={1.3} h={h(t.count)} tone={t.tone} rings={2} label={t.name} />
        ))}
        {tanks.map((t, i) => (
          <IsoBadge key={`b${t.name}`} at={[i * G, -i * G, 0.32 + h(t.count)]} dy={-22} value={String(t.count).replace(/\B(?=(\d{3})+$)/g, ' ')} tone={t.tone} leader />
        ))}
        <IsoBadge at={[-1.5, 1.5, 0]} dx={-4} dy={-16} value="height: log scale" />
      </IsoStage>
      <div className="txt-cards">
        {tanks.map((t, i) => (
          <div key={t.name} className={i === 0 ? 'is-on' : ''}>
            <span className="label">{t.name}</span>
            <span className="kit-hint">{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function RecapScene() {
  const text = 'the cat'
  const show = (tokens: string[]) => tokens.map(s => (s === ' ' ? '␣' : s.replace(BPE_SPACE, '␣')))
  const rows: { name: string; tokens: string[]; vocab: string; length: string; unknown: string; tone: IsoTone }[] = [
    { name: 'Characters', tokens: show(Array.from(text)), vocab: 'small', length: 'long', unknown: 'rare', tone: 'blue' },
    { name: 'Words', tokens: show(text.split(' ')), vocab: 'huge', length: 'short', unknown: 'common', tone: 'orange' },
    { name: 'BPE pieces', tokens: show(bpeEncode(text, MODEL)), vocab: 'you choose', length: 'in between', unknown: 'rare', tone: 'pink' },
  ]
  const G = 5.2
  const P = 1.1
  return (
    <IsoStage width={640} height={300} unit={30} fit pad={10} label="The words the cat cut three ways: seven character tokens with a small vocabulary and rare unknowns, two word tokens with a huge vocabulary and common unknowns, and BPE pieces in between.">
      <IsoBounds points={[[0, 0, 1], [2 * G - 1, 2 * G + 2.6, 0], [2 * G + 1, 2 * G + 2.6, 0], [7 * P + 3, -7 * P - 3, 1]]} pad={6} />
      {rows.map((r, k) => (
        <g key={r.name}>
          {r.tokens.map((s, i) => (
            <IsoBlock key={i} x={k * G + i * P} y={k * G - i * P} w={0.9} d={0.9} h={0.55} tone={r.tone} label={s} face="top" shadow={false} />
          ))}
          <IsoBadge at={[k * G, k * G + 0.9, 0.2]} dx={30} dy={22} value={r.name} />
          <IsoBadge at={[k * G + r.tokens.length * P, k * G - r.tokens.length * P + 0.45, 0.3]} dx={62} dy={-14} value={`${r.vocab} vocabulary`} tone={r.tone} />
          <IsoBadge at={[k * G + r.tokens.length * P, k * G - r.tokens.length * P + 0.45, 0.3]} dx={62} dy={10} value={`${r.length} · ${r.unknown} unknowns`} tone={r.tone} />
        </g>
      ))}
    </IsoStage>
  )
}
