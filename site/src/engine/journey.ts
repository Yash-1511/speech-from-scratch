/**
 * Where the learner's recording is on its way from air to text, per lesson.
 * The story behind it is docs/STORY.md. A module sets the stage for all its
 * lessons; `lessons` overrides it where one module spans several stages.
 */

export const JOURNEY = ['air', 'numbers', 'picture', 'model', 'text'] as const
export type JourneyStage = (typeof JOURNEY)[number]

export const STAGE_LABEL: Record<JourneyStage, string> = { air: 'Air', numbers: 'Numbers', picture: 'Picture', model: 'Model', text: 'Text' }

interface JourneyPlace {
  stage: JourneyStage
  /** One line, finishing "Your hello …". */
  note: string
}

const modules: Record<string, JourneyPlace> = {
  sound: { stage: 'picture', note: 'becomes a picture of its notes' },
  text: { stage: 'text', note: 'is the text a model should write, and how to score it' },
  learning: { stage: 'model', note: 'goes into a network that learns' },
  alignment: { stage: 'text', note: 'turns from frames into letters' },
  encoders: { stage: 'model', note: 'goes through the listening machine' },
  data: { stage: 'model', note: 'joins thousands of hours of recordings like it' },
  training: { stage: 'model', note: 'trains the model, again and again' },
  'case-studies': { stage: 'model', note: 'takes the same road through the labs’ models' },
  build: { stage: 'model', note: 'goes through a model you trained' },
  ship: { stage: 'text', note: 'comes back to your phone as text' },
}

const lessons: Record<string, JourneyPlace> = {
  'm01-l01': { stage: 'air', note: 'leaves your mouth as moving air' },
  'm01-l02': { stage: 'numbers', note: 'becomes a list of numbers' },
}

export function journeyPlace(moduleSlug: string, lessonId: string): JourneyPlace | undefined {
  return lessons[lessonId] ?? modules[moduleSlug]
}
