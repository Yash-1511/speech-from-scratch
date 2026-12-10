/**
 * The figure kit. Lessons import from here:
 *   import { Waveform, Spectrogram, Slider, stft, sine } from '../../../ui'
 * Every component takes its data as props and keeps no hidden timers, so a
 * Stage can derive everything from the step index.
 */
export { Waveform, type WaveformProps, type WaveWindow } from './Waveform'
export { Spectrogram, type SpectrogramProps } from './Spectrogram'
export { Spectrum, type SpectrumProps } from './Spectrum'
export { FrameStrip, type FrameStripProps, type FrameCell } from './FrameStrip'
export { TokenRow, type TokenRowProps, type Token, type TokenTone } from './TokenRow'
export { Matrix, type MatrixProps } from './Matrix'
export { IsoStage, IsoBlock, IsoArrow, IsoLabel, type IsoStageProps, type IsoBlockProps, type IsoArrowProps } from './Iso'
export { Readouts, formatNumber, type ReadoutItem } from './Readouts'
export { Slider, Toggle, Segmented, Controls, type SliderProps, type ToggleProps, type SegmentedProps } from './controls'
export { CodePanel, tokenizePython, type CodePanelProps } from './CodePanel'
export { Callout, type CalloutProps } from './Callout'
export { Figure, type FigureProps } from './Figure'
export { PlayButton, type PlayButtonProps } from './audio/PlayButton'
export { AudioSource, type AudioSourceProps, type AudioSample } from './audio/AudioSource'
export { usePlayhead, useTween, useReducedMotion, useElementSize, useCssVars, useThemeName, prepareCanvas } from './hooks'
export * from './audio/synth'
export * from './audio/dsp'
export * from './audio/io'
