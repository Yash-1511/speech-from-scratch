/**
 * Open speech datasets, copied from docs/research/datasets.md (checked 2026-12-10).
 * `hours` is the labelled (or pseudo-labelled) hours the table gives, or null when the
 * file gives no total. Do not add a row or a number that is not in that file.
 */
import type { SourceKey } from '../../../ui'

/** The dataset's tag in the Sources list of datasets.md, e.g. 'D1'. */
type DatasetTag = SourceKey extends infer K ? (K extends `datasets:${infer T}` ? T : never) : never

export type Group = 'english' | 'multi' | 'indian'
export type Commercial = 'yes' | 'share-alike' | 'check'
export type LabelKind = 'human' | 'machine' | 'captions' | 'none' | 'unknown'

export interface Dataset {
  name: string
  group: Group
  languages: string
  /** Labelled hours used for the bar, or null. */
  hours: number | null
  hoursText: string
  unlabelled?: string
  licence: string
  commercial: Commercial
  commercialNote?: string
  labels: LabelKind
  size: string
  tag: DatasetTag
}

export const DATASETS: Dataset[] = [
  { name: 'LibriSpeech', group: 'english', languages: 'English', hours: 1000, hoursText: '~1 000 h', licence: 'CC BY 4.0', commercial: 'yes', labels: 'human', size: 'clean-100 6.3 GB', tag: 'D1' },
  { name: 'Common Voice 27.0', group: 'multi', languages: '295 locales', hours: 29295, hoursText: '29 295 h validated', licence: 'CC0', commercial: 'yes', labels: 'human', size: '~946.8 GB', tag: 'D2' },
  { name: 'FLEURS', group: 'multi', languages: '102', hours: null, hoursText: '~12 h per language', licence: 'CC BY 4.0', commercial: 'yes', labels: 'human', size: 'HF repo 891.5 GB', tag: 'D3' },
  { name: 'MLS', group: 'multi', languages: '8', hours: 50500, hoursText: '~44.5k h en + ~6k h', licence: 'CC BY 4.0', commercial: 'yes', labels: 'human', size: 'English 651 GB Opus', tag: 'D4' },
  { name: 'VoxPopuli', group: 'multi', languages: '23', hours: 1800, hoursText: '1.8K h', unlabelled: '400K h unlabelled', licence: 'CC0 (data)', commercial: 'yes', labels: 'human', size: '400K h set 6.4 TB', tag: 'D5' },
  { name: 'YODAS v1.1', group: 'multi', languages: '149', hours: 369510, hoursText: '369 510 h', licence: 'CC BY 3.0', commercial: 'yes', labels: 'captions', size: '34.9 TB', tag: 'D6' },
  { name: 'YouTube-Commons', group: 'multi', languages: 'Many, 71% English', hours: null, hoursText: 'text only, no audio', licence: 'CC BY 4.0', commercial: 'yes', commercialNote: 'You fetch the audio yourself', labels: 'captions', size: '168 GB text', tag: 'D7' },
  { name: "People's Speech", group: 'english', languages: 'English', hours: 30000, hoursText: '30 000+ h', licence: 'CC BY-SA and CC BY', commercial: 'share-alike', labels: 'unknown', size: 'HF repo 4.8 TB', tag: 'D8' },
  { name: 'GigaSpeech', group: 'english', languages: 'English', hours: 10000, hoursText: '10 000 h', licence: 'Apache-2.0 tag, access form', commercial: 'check', commercialNote: 'Audio terms behind the form not verified', labels: 'human', size: 'HF repo 3.04 TB', tag: 'D9' },
  { name: 'Granary v1', group: 'multi', languages: '25 European', hours: 643238, hoursText: '643 238 h', licence: 'CC BY 4.0 labels', commercial: 'yes', commercialNote: 'Audio follows each source licence', labels: 'machine', size: 'Manifests 203.5 GB', tag: 'D10' },
  { name: 'Granary v2', group: 'multi', languages: '48, 12 Indian', hours: 419974, hoursText: '419 974 h', licence: 'OpenMDW-1.1', commercial: 'yes', labels: 'machine', size: 'Manifests 306.5 GB', tag: 'D11' },
  { name: 'MOSEL', group: 'multi', languages: '24 EU', hours: 441000, hoursText: '441k h', licence: 'CC BY 4.0', commercial: 'yes', labels: 'machine', size: 'labels only', tag: 'D10' },
  { name: 'IndicVoices', group: 'indian', languages: '22 Indian', hours: 11200, hoursText: '11.2K h', unlabelled: '23.7K h total', licence: 'CC BY 4.0 tag, access form', commercial: 'check', commercialNote: 'Read the access form terms', labels: 'human', size: 'HF repo 3.31 TB', tag: 'D12' },
  { name: 'Shrutilipi', group: 'indian', languages: '12 Indian', hours: 6400, hoursText: '6 400+ h', licence: 'CC BY 4.0', commercial: 'yes', labels: 'human', size: 'HF repo 271 GB', tag: 'D16' },
  { name: 'IndicVoices-R', group: 'indian', languages: '22 Indian', hours: 1704, hoursText: '1 704 h (for TTS)', licence: 'CC BY 4.0', commercial: 'yes', labels: 'human', size: 'HF repo 1.05 TB', tag: 'D13' },
  { name: 'Kathbath', group: 'indian', languages: '12 Indian', hours: 1684, hoursText: '1 684 h', licence: 'CC BY 4.0 or CC0', commercial: 'yes', commercialNote: 'Sources conflict, both allow it', labels: 'human', size: 'HF repo 174 GB', tag: 'D14' },
  { name: 'Lahaja', group: 'indian', languages: 'Hindi', hours: 12.5, hoursText: '12.5 h', licence: 'CC BY 4.0 or MIT', commercial: 'yes', commercialNote: 'Sources conflict, both allow it', labels: 'human', size: '1.42 GB', tag: 'D17' },
  { name: 'Svarah', group: 'indian', languages: 'Indian English', hours: 9.6, hoursText: '9.6 h', licence: 'CC BY 4.0', commercial: 'yes', labels: 'human', size: '1.1 GB', tag: 'D18' },
  { name: 'Omnilingual ASR corpus', group: 'multi', languages: '1 600+', hours: null, hoursText: 'not recorded', licence: 'CC BY 4.0', commercial: 'yes', labels: 'unknown', size: 'HF repo 491 GB', tag: 'D19' },
]

export const GROUP_LABEL: Record<Group, string> = { english: 'English', multi: 'Multilingual', indian: 'Indian' }
export const LABEL_KIND: Record<LabelKind, string> = { human: 'People', machine: 'A model', captions: 'Web captions', none: 'None', unknown: 'Not recorded' }

/** Common Voice 27.0, validated hours per locale (datasets.md, table "languages relevant to the course"). */
export const CV27: { locale: string; name: string; validated: number; total: number }[] = [
  { locale: 'en', name: 'English', validated: 2826.8, total: 3795.9 },
  { locale: 'ta', name: 'Tamil', validated: 234.8, total: 425.4 },
  { locale: 'ur', name: 'Urdu', validated: 79.8, total: 295.0 },
  { locale: 'bn', name: 'Bengali', validated: 54.4, total: 1277.9 },
  { locale: 'mr', name: 'Marathi', validated: 18.9, total: 27.7 },
  { locale: 'hi', name: 'Hindi', validated: 15.7, total: 26.7 },
  { locale: 'or', name: 'Odia', validated: 6.3, total: 37.3 },
  { locale: 'ml', name: 'Malayalam', validated: 4.1, total: 11.4 },
  { locale: 'as', name: 'Assamese', validated: 3.0, total: 7.7 },
  { locale: 'pa-IN', name: 'Punjabi', validated: 2.4, total: 4.4 },
  { locale: 'te', name: 'Telugu', validated: 0.9, total: 3.2 },
]
