import type { Field, Language, Level, Minutes, Profile, Task } from './model.ts'
import { rank } from './match.ts'

export type Filters = {
  query: string
  field: Field | ''
  level: Level | ''
  time: Minutes | 0
  favoritesOnly: boolean
  order: 'match' | 'time' | 'title'
}

export const defaults: Filters = {
  query: '',
  field: '',
  level: '',
  time: 0,
  favoritesOnly: false,
  order: 'match',
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[‐‑–—-]/g, ' ')
    .trim()
}

export function selectTasks(
  tasks: readonly Task[],
  profile: Profile | null,
  filters: Filters,
  language: Language,
  favorites: readonly string[],
) {
  const words = normalize(filters.query).split(/\s+/)
  const selected = tasks.filter((task) => {
    if (filters.field && filters.field !== task.field) return false
    if (filters.level && filters.level !== task.level) return false
    if (filters.time && task.minutes > filters.time) return false
    if (filters.favoritesOnly && !favorites.includes(task.id)) return false
    const { title, description } = task.content[language]
    const text = normalize(title + ' ' + description)
    return words.every((word) => text.includes(word))
  })
  const matches = rank(profile, selected)
  if (filters.order === 'time') matches.sort((a, b) => a.task.minutes - b.task.minutes)
  if (filters.order === 'title')
    matches.sort((a, b) =>
      a.task.content[language].title.localeCompare(b.task.content[language].title, language),
    )
  if (filters.order === 'match' && !profile)
    matches.sort((a, b) => selected.indexOf(a.task) - selected.indexOf(b.task))
  return matches
}
