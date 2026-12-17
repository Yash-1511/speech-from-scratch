import { useState, type ReactNode } from 'react'
import { AudioLines, Brain, Cpu, Database, FileText, Mic, Server, Users, Zap } from 'lucide-react'
import {
  AlignView,
  Bars,
  Callout,
  CellGrid,
  CodePanel,
  Controls,
  DecisionMap,
  DiffText,
  EditGrid,
  FeatureColumns,
  Figure,
  FrameStrip,
  IsoBadge,
  IsoBlock,
  IsoCrowd,
  IsoCylinder,
  IsoDocument,
  IsoGauge,
  IsoGpu,
  IsoLabel,
  IsoLaptop,
  IsoMicrophone,
  IsoModel,
  IsoPerson,
  IsoPhone,
  IsoPipeline,
  IsoPlatform,
  IsoServer,
  IsoSpeaker,
  IsoSpecTile,
  IsoStage,
  IsoTalker,
  IsoTokenTray,
  IsoWaveRibbon,
  IsoWire,
  Lattice,
  Legend,
  LinePlot,
  Matrix,
  Mono,
  Packets,
  PipelineRecap,
  Segmented,
  Slider,
  Spectrogram,
  Spectrum,
  StackBar,
  Stat,
  StatRow,
  Table,
  Toggle,
  TokenRow,
  Verdicts,
  Waveform,
  align,
  chirp,
  curve,
  toDb,
  editTable,
  spectrum,
  stft,
  usePlayhead,
  vowel,
  type IsoTone,
  type Point3,
} from '.'

const TONES: IsoTone[] = ['green', 'blue', 'violet', 'orange', 'amber', 'red', 'teal', 'pink', 'sand']

const SR = 16000
const VOWEL = vowel({ vowel: 'a', f0: 140, duration: 0.6, sampleRate: SR })
const SPEC = toDb(stft(chirp({ f0: 200, f1: 3200, duration: 0.6, sampleRate: SR }), SR, { nFft: 512, hop: 160 }))
const SPECTRUM = spectrum(VOWEL.subarray(2000, 2512), { nFft: 512 })
const REF = 'the cat sat on the mat'.split(' ')
const HYP = 'the cat sat in a mat'.split(' ')
const D = editTable(REF, HYP)
const OPS = align(REF, HYP, D)
const POINTS = Array.from({ length: 60 }, (_, i) => {
  const a = (i * 2.4) % (Math.PI * 2)
  const r = 0.25 + ((i * 37) % 60) / 100
  return [Math.cos(a) * r, Math.sin(a) * r]
})
const LABELS = POINTS.map(([x, y]) => (Math.hypot(x, y) < 0.55 ? 1 : 0))
const FEATURES = Array.from({ length: 24 }, (_, t) => Array.from({ length: 16 }, (_, f) => Math.max(0, Math.sin(t * 0.4 + f * 0.3) * Math.exp(-f / 9))))

/* The scene reads left to right on screen (+x, -y). Each wire leaves one object's `out` face and enters the next one's `in` face. */
const TALKER = { x: 0, y: 1.2 }
const MIC = { x: 2.8, y: -0.6 }
const RIBBON = { x: 4.4, y: -3.4, length: 3.2, depth: 1 }
const MODEL = { x: 9.2, y: -6.6, layers: 4, w: 2.2, d: 2.2 }
const DOC = { x: 13.2, y: -8.4, pages: 2 }
const ROUTES: { from: Point3; to: Point3; tone: IsoTone; shape?: 'dot' | 'square'; count?: number }[] = [
  { from: IsoTalker.anchor(TALKER, 'out'), to: IsoMicrophone.anchor(MIC, 'in'), tone: 'amber' },
  { from: IsoMicrophone.anchor(MIC, 'out'), to: IsoWaveRibbon.anchor(RIBBON, 'in'), tone: 'blue', count: 4 },
  { from: IsoWaveRibbon.anchor(RIBBON, 'out'), to: IsoModel.anchor(MODEL, 'in'), tone: 'violet', shape: 'square' },
  { from: IsoModel.anchor(MODEL, 'out'), to: IsoDocument.anchor(DOC, 'in'), tone: 'green' },
]

function Card({ title, note, wide, full, children }: { title: string; note?: string; wide?: boolean; full?: boolean; children: ReactNode }) {
  return (
    <section className={`kit-gallery-card${wide ? ' is-wide' : ''}${full ? ' is-full' : ''}`}>
      <h3>
        {title}
        {note && <span>{note}</span>}
      </h3>
      <div className="kit-gallery-stage">{children}</div>
    </section>
  )
}

/** A small stage for one object, framed to its own bounds. */
function Solo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <IsoStage width={300} height={210} unit={34} origin={[150, 60]} fit pad={18} label={label}>
      {children}
    </IsoStage>
  )
}

/** Every figure-kit part on one page, at `#/kit`, for authors and visual review. */
export default function KitGallery() {
  const [playing, setPlaying] = useState(true)
  const [progress, setProgress] = useState(0.55)
  const [load, setLoad] = useState(0.72)
  const [step, setStep] = useState<'listen' | 'think' | 'write'>('listen')
  const spin = usePlayhead({ key: 'gpu', playing, duration: 1200, loop: true })

  return (
    <main id="main" tabIndex={-1} className="kit-gallery">
      <div className="kit-gallery-head">
        <div>
          <h1>Figure kit</h1>
          <p className="kit-gallery-lead">Every part in site/src/ui, static and moving. Props for each are in docs/KIT.md. Flip the theme in the header to check dark.</p>
        </div>
        <Controls>
          <Toggle label="Play motion" checked={playing} onChange={setPlaying} />
          <Slider label="Progress" value={progress} min={0} max={1} step={0.01} onChange={setProgress} format={v => `${Math.round(v * 100)}%`} />
        </Controls>
      </div>

      <h2>A whole scene</h2>
      <div className="kit-gallery-grid">
        <Card title="Speech to text" note="IsoTalker · IsoMicrophone · IsoWire · Packets · IsoModel · IsoDocument" full>
          <IsoStage width={980} height={420} unit={40} origin={[230, 120]} fit pad={24} label="A person speaks into a microphone; the sound travels to a laptop, through a model, and comes out as a transcript.">
            <IsoWaveRibbon {...RIBBON} progress={progress} label="waveform" labelIcon={AudioLines} />
            <IsoTalker {...TALKER} tone="orange" label="speaker" labelIcon={Users} speaking={playing} />
            <IsoMicrophone {...MIC} label="microphone" labelIcon={Mic} live={playing} />
            <IsoModel {...MODEL} active={Math.floor(progress * 3.99)} label="encoder" labelIcon={Brain} />
            <IsoDocument {...DOC} lines={5} highlight={[1, 3]} label="transcript" labelIcon={FileText} />
            {ROUTES.map((r, i) => (
              <g key={i}>
                <IsoWire from={r.from} to={r.to} elbow="x" />
                <Packets from={r.from} to={r.to} elbow="x" tone={r.tone} shape={r.shape} count={r.count} playing={playing} />
              </g>
            ))}
            <IsoGauge at={IsoModel.anchor(MODEL, 'top')} dy={-22} value={load} icon={Cpu} />
            <IsoBadge at={IsoDocument.anchor(DOC, 'top')} dx={20} dy={-56} value="WER 4.2%" tone="green" leader />
          </IsoStage>
        </Card>
      </div>

      <h2>Iso blocks</h2>
      <div className="kit-gallery-grid">
        <Card title="Tones" note="IsoBlock tone" wide>
          <IsoStage width={620} height={230} unit={22} origin={[90, 60]} label="Nine blocks, one per tone.">
            {TONES.map((t, i) => (
              <IsoBlock key={t} x={(i % 5) * 2.6 + Math.floor(i / 5) * 1.3} y={-(i % 5) * 2.6 + Math.floor(i / 5) * 3.2} w={1.8} d={1.8} h={1} tone={t} label={t} />
            ))}
          </IsoStage>
        </Card>
        <Card title="Icon and two-line label" note="icon · caption">
          <IsoStage width={320} height={220} unit={30} origin={[160, 40]} fit label="A green block with a lightning icon labelled Cache, in memory.">
            <IsoBlock x={0} y={0} w={2.6} d={2.6} h={1.7} tone="green" icon={Zap} label="Cache" caption="in memory" />
          </IsoStage>
        </Card>
        <Card title="States" note="active · glow · busy · fail · idle · dim" full>
          <IsoStage width={980} height={200} unit={24} origin={[80, 50]} label="Six blue blocks showing each state.">
            {(['active', 'glow', 'busy', 'fail', 'idle', 'dim'] as const).map((s, i) => (
              <IsoBlock
                key={s}
                x={i * 3.4}
                y={-i * 3.4}
                w={2.2}
                d={2.2}
                h={1.3}
                tone="blue"
                icon={Server}
                label={s}
                active={s === 'active'}
                glow={s === 'glow'}
                state={s === 'busy' || s === 'fail' || s === 'idle' ? s : undefined}
                dim={s === 'dim'}
              />
            ))}
          </IsoStage>
        </Card>
        <Card title="IsoPipeline" note="the first kit, restyled" wide>
          <IsoPipeline stations={[{ label: 'Audio', tone: 'amber' }, { label: 'Features' }, { label: 'Encoder', tone: 'accent' }, { label: 'Decoder', tone: 'data' }, { label: 'Text', tone: 'green' }]} active={2} packet={progress * 4} skips={[[1, 3]]} label="A five-station pipeline with the encoder working." />
        </Card>
      </div>

      <h2>Iso parts</h2>
      <div className="kit-gallery-grid">
        <Card title="IsoCylinder" note="rings · level · icon">
          <Solo label="Two cylinders: a dataset with rings and a store two-thirds full.">
            <IsoCylinder x={0} y={0} r={1} h={1.5} tone="violet" rings={2} icon={Database} label="dataset" />
            <IsoCylinder x={2.6} y={-2.6} r={0.9} h={1.6} tone="teal" level={0.66} label="66% full" />
          </Solo>
        </Card>
        <Card title="IsoCrowd on a platform" note="IsoCrowd · IsoPlatform · IsoBadge">
          <Solo label="Fifteen people on a platform with a badge saying 20,000 users.">
            <IsoCrowd x={0} y={0} rows={3} cols={5} platform />
            <IsoBadge at={[2.5, 3.4, 0]} dy={26} value="20,000 users" icon={Users} />
          </Solo>
        </Card>
        <Card title="IsoPerson and IsoPlatform" note="tones · size">
          <Solo label="A platform with four people of different tones and sizes.">
            <IsoPlatform x={0} y={0} w={3.6} d={2} />
            {(['orange', 'blue', 'green', 'pink'] as const).map((t, i) => (
              <IsoPerson key={t} x={0.6 + i * 0.8} y={1} z={0.32} tone={t} size={0.8 + i * 0.15} />
            ))}
          </Solo>
        </Card>
        <Card title="IsoWire" note="straight · elbow · dashed · active · tone · both">
          <IsoStage width={320} height={220} unit={26} origin={[60, 40]} fit label="Five wires in different styles.">
            <IsoWire from={[0, 0, 0]} to={[4, -2, 0]} label="straight" />
            <IsoWire from={[0, 1.5, 0]} to={[4, -0.5, 0]} elbow="x" tone="blue" />
            <IsoWire from={[0, 3, 0]} to={[4, 1, 0]} dashed arrow="both" />
            <IsoWire from={[0, 4.5, 0]} to={[4, 2.5, 0]} active={playing} />
            <IsoWire from={[0, 6, 0]} to={[4, 4, 0]} tone="red" dim />
          </IsoStage>
        </Card>
        <Card title="Packets" note="loop while playing · progress">
          <IsoStage width={320} height={200} unit={26} origin={[50, 60]} fit label="Packets on two wires: one looping, one driven by the progress slider.">
            <IsoWire from={[0, 0, 0]} to={[5, -2, 0]} elbow="y" />
            <Packets from={[0, 0, 0]} to={[5, -2, 0]} elbow="y" tone="orange" count={4} playing={playing} />
            <IsoWire from={[0, 2.5, 0]} to={[5, 0.5, 0]} />
            <Packets from={[0, 2.5, 0]} to={[5, 0.5, 0]} tone="green" shape="square" size={4} progress={progress} />
            <IsoLabel at={[2.5, 3.8, 0]}>progress {Math.round(progress * 100)}%</IsoLabel>
          </IsoStage>
        </Card>
        <Card title="IsoBadge and IsoGauge" note="value pills · pop shadow">
          <IsoStage width={320} height={190} unit={26} origin={[160, 40]} fit pad={30} label="A server block with a gauge and two badges.">
            <IsoBlock x={0} y={0} w={2.2} d={2.2} h={1.3} tone={load > 0.85 ? 'red' : 'blue'} icon={Server} label="GPU node" state={load > 0.85 ? 'busy' : undefined} />
            <IsoGauge at={[0, 0, 1.3]} dy={-22} value={load} icon={Cpu} />
            <IsoBadge at={[2.2, 0, 0.6]} dx={58} dy={-6} value="23 queued" tone="red" />
            <IsoBadge at={[0, 2.2, 0.6]} dx={-52} dy={10} value="40 ms" leader />
          </IsoStage>
          <Slider label="Load" value={load} min={0} max={1} step={0.01} onChange={setLoad} format={v => `${Math.round(v * 100)}%`} />
        </Card>
      </div>

      <h2>Speech objects</h2>
      <div className="kit-gallery-grid">
        <Card title="IsoMicrophone" note="live">
          <Solo label="A microphone that is listening.">
            <IsoMicrophone x={0} y={0} live={playing} label="mic" />
          </Solo>
        </Card>
        <Card title="IsoSpeaker" note="playing">
          <Solo label="A box speaker playing sound.">
            <IsoSpeaker x={0} y={0} playing={playing} label="speaker" />
          </Solo>
        </Card>
        <Card title="IsoTalker" note="speaking">
          <Solo label="A person speaking.">
            <IsoTalker x={0} y={0} speaking={playing} label="speaker" />
          </Solo>
        </Card>
        <Card title="IsoLaptop" note="wave">
          <Solo label="A laptop with a waveform on its screen.">
            <IsoLaptop x={0} y={0} label="laptop" />
          </Solo>
        </Card>
        <Card title="IsoPhone">
          <Solo label="A phone with level bars on its screen.">
            <IsoPhone x={0} y={0} label="phone" />
          </Solo>
        </Card>
        <Card title="IsoGpu" note="busy · spin">
          <Solo label="A graphics card, busy, fans turning.">
            <IsoGpu x={0} y={0} busy={playing} spin={spin} label="GPU" />
          </Solo>
        </Card>
        <Card title="IsoServer" note="units · busy">
          <Solo label="A server rack with five units.">
            <IsoServer x={0} y={0} busy={playing} label="server" />
          </Solo>
        </Card>
        <Card title="IsoDocument" note="lines · highlight · pages">
          <Solo label="A stack of three transcript pages, two lines highlighted.">
            <IsoDocument x={0} y={0} pages={3} highlight={[0, 2]} label="transcript" />
          </Solo>
        </Card>
        <Card title="IsoWaveRibbon" note="progress">
          <Solo label="A waveform standing on a strip, part of it played.">
            <IsoWaveRibbon x={0} y={0} progress={progress} label="0.6 s of speech" />
          </Solo>
        </Card>
        <Card title="IsoSpecTile" note="data · progress">
          <Solo label="A spectrogram heat map on a slab.">
            <IsoSpecTile x={0} y={0} progress={progress} label="spectrogram" />
          </Solo>
        </Card>
        <Card title="IsoTokenTray" note="tokens · active · dimFrom">
          <Solo label="A tray of five tokens with the third one active.">
            <IsoTokenTray x={0} y={0} tokens={['he', 'llo', '▁wor', 'ld', '.']} active={Math.floor(progress * 4.99)} dimFrom={Math.floor(progress * 4.99) + 1} label="tokens" />
          </Solo>
        </Card>
        <Card title="IsoModel" note="layers · active · names">
          <Solo label="A model drawn as four layers, one active.">
            <IsoModel x={0} y={0} layers={4} active={Math.floor(progress * 3.99)} names={['conv', 'attn', 'attn', 'head']} label="model" />
          </Solo>
        </Card>
      </div>

      <h2>Charts</h2>
      <div className="kit-gallery-grid">
        <Card title="Waveform" note="window · playhead" wide>
          <Waveform samples={VOWEL} sampleRate={SR} height={150} window={{ start: progress * 0.5, length: 0.08, label: '80 ms window' }} playhead={progress * 0.6} label="A vowel waveform with a window." />
        </Card>
        <Card title="Spectrum" note="peaks">
          <Spectrum values={SPECTRUM} sampleRate={SR} nFft={512} fMax={4000} peaks={2} label="Spectrum of one frame of the vowel." />
        </Card>
        <Card title="Spectrogram" note="reveal · highlightFrame" wide>
          <Spectrogram spec={SPEC} fMax={4000} reveal={Math.round(progress * SPEC.nFrames)} highlightFrame={Math.round(progress * (SPEC.nFrames - 1))} height={200} label="Spectrogram of the vowel." />
        </Card>
        <Card title="LinePlot" note="plain · fill · marker · band">
          <LinePlot x={[0, 1]} y={[-1, 1]} series={[{ points: curve(t => Math.sin(t * 12) * Math.exp(-t * 2), 0, 1), tone: 'accent', fill: true }]} markers={[{ x: progress, label: 'now' }]} bands={[{ from: 0.1, to: 0.3, tone: 'data', label: 'onset' }]} xTicks={[0, 0.5, 1].map(v => ({ value: v, label: `${v} s` }))} label="A decaying sine." />
        </Card>
        <Card title="LinePlot" note="frame · hline · endDot" wide>
          <LinePlot
            frame
            x={[0, 100]}
            y={[0, 4]}
            series={[
              { points: curve(t => 3.6 * Math.exp(-t / 25) + 0.4, 0, 100 * progress, 80), tone: 'accent', endDot: true },
              { points: curve(t => 3.6 * Math.exp(-t / 30) + 0.7, 0, 100, 80), tone: 'data', dash: '5 4' },
            ]}
            hlines={[{ y: 1, tone: 'soft', dash: '3 3', label: 'target' }]}
            xTicks={[0, 50, 100].map(v => ({ value: v, label: `${v}` }))}
            yTicks={[0, 2, 4].map(v => ({ value: v, label: `${v}` }))}
            xLabel="step"
            yLabel="loss"
            height={200}
            label="Training and validation loss."
          />
          <Legend items={[{ label: 'train', tone: 'accent' }, { label: 'validation', tone: 'data', dashed: true }]} />
        </Card>
        <Card title="Bars" note="tones · selected">
          <Bars items={[{ key: 'a', label: 'English', value: 1200, tone: 'accent' }, { key: 'b', label: 'Hindi', value: 340, tone: 'data' }, { key: 'c', label: 'Tamil', value: 90, tone: 'ink', note: 'estimate' }, { key: 'd', label: 'Dropped', value: 60, tone: 'error' }]} selected="b" labelWidth={90} format={v => `${v} h`} label="Hours per language." />
        </Card>
        <Card title="StackBar" note="capacity">
          <StackBar parts={[{ id: 'w', label: 'weights', value: 4, tone: 'accent' }, { id: 'g', label: 'grads', value: 4, tone: 'data' }, { id: 'o', label: 'optimizer', value: 8 * progress + 2, tone: 'heat' }]} capacity={16} format={v => `${v.toFixed(0)} GB`} capacityLabel="GPU 16 GB" label="GPU memory." />
        </Card>
        <Card title="Stat" note="StatRow · tones">
          <StatRow>
            <Stat value="4.2%" label="WER" tone="accent" />
            <Stat value="600 M" label="parameters" tone="data" />
            <Stat value="3 h" label="training" />
          </StatRow>
        </Card>
        <Card title="Matrix" note="highlight · values">
          <Matrix data={[[0.9, 0.1, 0], [0.2, 0.7, 0.1], [0, 0.3, 0.7]]} rowLabels={['a', 'b', 'c']} colLabels={['a', 'b', 'c']} highlight={{ row: 1 }} showValues label="Attention weights." />
        </Card>
        <Card title="CellGrid" note="heat · pad · mask · outline">
          <CellGrid cells={[0, 1, 2].map(r => Array.from({ length: 10 }, (_, c) => (c > 7 - r ? { tone: 'pad' as const } : c === 3 ? { tone: 'accent' as const } : { value: (c * 7 + r * 3) % 10 / 10 })))} cellW={18} cellH={18} rowLabels={['a', 'b', 'c']} labelWidth={18} outline={[[0, 2, 3, 3]]} label="A padded batch." />
        </Card>
        <Card title="FeatureColumns">
          <FeatureColumns frames={FEATURES} cellWidth={8} active={Math.round(progress * 23)} label="Feature frames." />
        </Card>
        <Card title="FrameStrip" note="range · active">
          <FrameStrip frames={Array.from({ length: 10 }, (_, i) => ({ label: `${i}` }))} range={[2, 5]} active={Math.round(progress * 9)} label="Ten frames." />
        </Card>
        <Card title="TokenRow" note="tones · active · index">
          <TokenRow tokens={['▁the', { text: '▁cat', tone: 'accent' }, { text: '▁sat', tone: 'data' }, { text: '_', tone: 'blank' }, { text: '▁in', tone: 'error' }, { text: '▁mat', tone: 'muted' }]} active={1} showIndex label="Tokens." />
        </Card>
        <Card title="AlignView and DiffText">
          <AlignView ops={OPS} active={3} label="Alignment of reference and hypothesis." />
          <DiffText text={HYP.join(' ')} ops={OPS} />
        </Card>
        <Card title="EditGrid" note="path · active" wide>
          <EditGrid refTokens={REF} hypTokens={HYP} D={D} path={OPS} active={[3, 3]} label="Edit distance table." />
        </Card>
        <Card title="Lattice" note="path · current">
          <Lattice T={4} tokens={['c', 'a', 't']} path={[{ t: 0, u: 0 }, { t: 1, u: 1 }, { t: 2, u: 1 }]} current={{ t: 2, u: 1 }} options={[[{ t: 2, u: 1 }, { t: 3, u: 1 }], [{ t: 2, u: 1 }, { t: 2, u: 2 }]]} label="A transducer lattice." />
        </Card>
        <Card title="DecisionMap">
          <DecisionMap fn={(x, y) => 1 / (1 + Math.exp((Math.hypot(x, y) - 0.55) * 12))} X={POINTS} Y={LABELS} focus={3} size={220} label="A circular decision boundary." />
        </Card>
        <Card title="Table" note="active">
          <Table rows={[{ m: 'Whisper small', p: '244 M', w: '9.1' }, { m: 'Parakeet v3', p: '600 M', w: '6.3' }]} columns={[{ key: 'm', label: 'Model', cell: r => r.m }, { key: 'p', label: 'Params', cell: r => r.p, align: 'right' }, { key: 'w', label: 'WER %', cell: r => r.w, align: 'right' }]} active={1} rowKey={r => r.m} label="Example models." />
        </Card>
        <Card title="Verdicts">
          <Verdicts items={[{ label: 'Keep', text: 'clean, 9 s' }, { label: 'Drop', text: 'music only' }]} />
        </Card>
        <Card title="Mono">
          <Mono title="manifest.jsonl" lines={[{ text: '{"audio": "a.wav",' }, { text: ' "text": "hello"}', tone: 'accent' }, { text: '# 12,400 lines', tone: 'mute' }]} label="A manifest file." />
        </Card>
        <Card title="PipelineRecap" wide>
          <PipelineRecap stations={[{ label: 'Sound', sub: 'wave', text: 'Air pressure over time.' }, { label: 'Features', sub: 'mel', text: 'Energy per band per frame.' }, { label: 'Model', sub: 'encoder', text: 'Frames to vectors.' }, { label: 'Text', sub: 'tokens', text: 'Vectors to words.' }]} here={1} stepIndex={0} playing={playing} label="The pipeline so far." caption="You are at features." />
        </Card>
      </div>

      <h2>Panels and controls</h2>
      <div className="kit-gallery-grid">
        <Card title="Callout" note="key · note · warn">
          <Callout tone="key">A cache answers from memory.</Callout>
          <Callout tone="note">Hit rates near 80% are common.</Callout>
          <Callout tone="warn">Stale entries need an expiry.</Callout>
        </Card>
        <Card title="Controls" note="Slider · Toggle · Segmented · kit-btn">
          <Slider label="Window" value={Math.round(progress * 100)} min={0} max={100} unit="ms" onChange={v => setProgress(v / 100)} hint="Drag or use the arrow keys." />
          <Toggle label="Play motion" checked={playing} onChange={setPlaying} />
          <Segmented label="Stage" options={[{ value: 'listen', label: 'Listen' }, { value: 'think', label: 'Think' }, { value: 'write', label: 'Write' }]} value={step} onChange={setStep} />
          <div className="kit-controls">
            <button type="button" className="kit-btn">
              <Mic size={14} /> Record
            </button>
            <button type="button" className="kit-btn" aria-pressed="true">
              <AudioLines size={14} /> Playing
            </button>
            <button type="button" className="kit-btn" disabled>
              <Brain size={14} /> Busy
            </button>
          </div>
        </Card>
        <Card title="CodePanel" note="highlight" wide>
          <CodePanel title="features.py" highlight={[3]} source={'import torch\n\n# 25 ms windows, 10 ms hop\nmel = torchaudio.transforms.MelSpectrogram(16000, n_fft=400, hop_length=160)\nfeats = mel(wave).log()'} />
        </Card>
        <Card title="Figure" note="label · caption">
          <Figure label="Waveform · 0.6 s" caption="Each wiggle is one push of air.">
            <Waveform samples={VOWEL} sampleRate={SR} height={90} axis={false} label="A small waveform." />
          </Figure>
        </Card>
      </div>
    </main>
  )
}
