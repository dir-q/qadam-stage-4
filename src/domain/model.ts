export const fields = [
  'tech',
  'design',
  'media',
  'city',
  'eco',
  'business',
  'engineering',
  'education',
] as const
export const skills = ['logic', 'draw', 'write', 'research', 'numbers', 'plan'] as const
export const levels = ['easy', 'medium', 'advanced'] as const
export type Level = (typeof levels)[number]
export const times = [15, 30, 60] as const
export const steps = ['interests', 'skills', 'time'] as const
export const limit = 3

export type Field = (typeof fields)[number]
export type Skill = (typeof skills)[number]
export type Minutes = (typeof times)[number]
export type Step = (typeof steps)[number]
export type Language = 'ru' | 'kk'
export type Draft = {
  level?: Level
  interests: Field[]
  // null — вопрос ещё не пройден, [] — осознанный выбор «пока не знаю».
  skills: Skill[] | null
  minutes: Minutes | null
}
export type Profile = Draft & { skills: Skill[]; minutes: Minutes }
export type Session = {
  favorites: string[]
  language: Language
  draft: Draft | null
  profile: Profile | null
}

export interface Task {
  id: string
  field: Field
  skills: readonly Skill[]
  minutes: Minutes
  interests: readonly Field[]
  develops: readonly Skill[]
  level: Level
  safety: {
    minAge: number
    maxAge: number
    interaction: 'teacher-group' | 'direct'
    personalData: boolean
    educational: boolean
  }
  organizationStatus: 'unconfirmed' | 'verified'
  mode: 'demo' | 'partner'
  organization?: { name: Record<Language, string>; source: string; verifiedOn: string }
  content: Record<
    Language,
    {
      description: string
      local: string
      prepare: string
      criteria: readonly [string, string]
      extraCheck?: string
      title: string
      role: string
      start: string
      extra?: string
      result: string
    }
  >
}
export type Match = {
  task: Task
  interest?: Field
  points: { interests: number; skills: number; level: number; time: number }
  matched: Skill[]
  minutes: Minutes
  compact: boolean
  score: number
}

export function emptyDraft(): Draft {
  return { interests: [], skills: null, minutes: null }
}

export function nextStep(draft: Draft): Step {
  if (!draft.interests.length) return 'interests'
  return draft.skills === null ? 'skills' : 'time'
}

export function toggle<T>(items: T[], value: T): T[] {
  if (items.includes(value)) return items.filter((item) => item !== value)
  return items.length < limit ? [...items, value] : items
}

export function complete(draft: Draft): Profile | null {
  const { interests, skills, minutes } = draft
  if (!interests.length || skills === null || minutes === null) return null
  return { interests, skills, minutes, ...(draft.level && { level: draft.level }) }
}

export type PartnerTask = Task & { mode: 'partner'; organization: NonNullable<Task['organization']> }
