/**
 * The figure kit. Lessons import from here:
 *   import { Waveform, Spectrogram, Slider, stft, sine } from '../../../ui'
 * Every component takes its data as props and keeps no hidden timers, so a
 * Stage can derive everything from the step index.
 *
 * The look is "Workbench paper" (docs/DESIGN.md): ink outlines, pastel tones,
 * pills with a pop shadow. Iso scenes are built from IsoStage + parts (Iso,
 * IsoParts) and speech objects (IsoObjects); docs/KIT.md lists every prop, and
 * #/kit shows every part in both themes.
 */
export { Waveform, type WaveformProps, type WaveWindow } from './Waveform'
export { Spectrogram, type SpectrogramProps } from './Spectrogram'
export { Spectrum, type SpectrumProps } from './Spectrum'
export { FrameStrip, type FrameStripProps, type FrameCell } from './FrameStrip'
export { TokenRow, type TokenRowProps, type Token, type TokenTone } from './TokenRow'
export { Matrix, type MatrixProps } from './Matrix'
export { IsoStage, IsoBlock, IsoBox, IsoArrow, IsoLabel, IsoBounds, useIso, toneClass, isoCircle, boxFaces, boxAnchor, type AnchorSide, type AnchorBox, type IsoStageProps, type IsoBlockProps, type IsoBoxProps, type IsoArrowProps, type IsoTone, type LegacyTone, type Point3 } from './Iso'
export { IsoCylinder, IsoPlatform, IsoPerson, IsoCrowd, IsoWire, Packets, IsoBadge, IsoGauge, Pill, wireRoute, type PillProps, type IsoCylinderProps, type IsoPlatformProps, type IsoPersonProps, type IsoCrowdProps, type IsoWireProps, type PacketsProps, type IsoBadgeProps, type IsoGaugeProps, type WireRoute } from './IsoParts'
export { IsoMicrophone, IsoSpeaker, IsoTalker, IsoLaptop, IsoPhone, IsoGpu, IsoServer, IsoDocument, IsoWaveRibbon, IsoSpecTile, IsoTokenTray, IsoModel } from './IsoObjects'
export { SvgPill, type SvgPillProps } from './Pill'
export { IsoPipeline, type IsoPipelineProps, type PipelineStation } from './IsoPipeline'
export { PipelineRecap, type PipelineRecapProps, type RecapStation } from './PipelineRecap'
export { LinePlot, Legend, curve, type LinePlotProps, type PlotSeries, type PlotStem, type PlotMarker, type PlotLine, type PlotBand, type PlotTick, type PlotTone, type SwatchTone } from './LinePlot'
export { CellGrid, type CellGridProps, type Cell, type CellTone } from './CellGrid'
export { StackBar, type StackBarProps, type BarPart } from './StackBar'
export { Verdicts } from './Verdicts'
export { Bars, type BarsProps, type BarItem, type BarTone } from './Bars'
export { Stat, StatRow, Estimate, type StatProps } from './Stat'
export { Scene, Source } from './Scene'
export { Cite } from './Cite'
export { SOURCES, type SourceKey } from './sources'
export { Table, type TableProps, type TableColumn } from './Table'
export { Mono, type MonoLine } from './Mono'
export { Lattice, type LatticeProps, type GridPoint } from './Lattice'
export { FeatureColumns, type FeatureColumnsProps } from './FeatureColumns'
export { DecisionMap, type DecisionMapProps } from './DecisionMap'
export { AlignView, DiffText } from './AlignView'
export { EditGrid, type EditGridProps } from './EditGrid'
export { Readouts, formatNumber, type ReadoutItem } from './Readouts'
export { Slider, Toggle, Segmented, Controls, type SliderProps, type ToggleProps, type SegmentedProps } from './controls'
export { CodePanel, tokenizePython, type CodePanelProps } from './CodePanel'
export { Callout, type CalloutProps } from './Callout'
export { Icon, type IconProps } from './Icon'
export { Figure, type FigureProps } from './Figure'
export { PlayButton, type PlayButtonProps } from './audio/PlayButton'
export { AudioSource, type AudioSourceProps, type AudioSample } from './audio/AudioSource'
export { usePlayhead, useTween, useReducedMotion, useElementSize, useCssVars, useThemeName, prepareCanvas } from './hooks'
export * from './audio/synth'
export * from './audio/dsp'
export * from './audio/io'
export * from './text/edit'
export * from './text/normalize'
export * from './text/bpe'
