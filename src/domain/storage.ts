import { live, endpoint, studentKey, storageName } from '../work/config.ts'
import { trials } from '../data/trials.ts'
import { isEligible } from './safety.ts'
import { complete, fields, limit, levels, skills, times } from './model.ts'
import type { Draft, Session } from './model.ts'

// В прежнем пилоте профиль хранился под тем же именем, что и в демо.
// Переход разрешён лишь при наличии следа прежнего пилота того же проекта.
const legacyKey = 'qadam.demo.v1'
export const storageKey = live ? 'qadam.profile.live.v1.' + endpoint : legacyKey
export const initial: Session = { favorites: [], language: 'ru', draft: null, profile: null }

function choices<T>(value: unknown, options: readonly T[]): value is T[] {
  return (
    Array.isArray(value) &&
    value.length <= limit &&
    new Set(value).size === value.length &&
    value.every((item) => options.includes(item))
  )
}

// Пересобираем объект из разрешённых значений. Неизвестные поля отбрасываем.
function parseDraft(input: unknown): Draft | null {
  if (!input || typeof input !== 'object') return null
  const { interests, skills: selected, minutes, level } = input as Partial<Draft>
  if (!choices(interests, fields)) return null
  if (selected !== null && !choices(selected, skills)) return null
  if (minutes !== null && (!minutes || !times.includes(minutes))) return null
  return { interests, skills: selected, minutes, ...(level && levels.includes(level) && { level }) }
}

export function decode(raw: string | null): Session {
  if (!raw) return initial
  try {
    const value = JSON.parse(raw)
    const candidate = parseDraft(value.profile)
    return {
      favorites: trials
        .filter(
          (task) =>
            isEligible(task) && Array.isArray(value.favorites) && value.favorites.includes(task.id),
        )
        .map((task) => task.id),
      language: value.language === 'kk' ? 'kk' : 'ru',
      draft: parseDraft(value.draft),
      profile: candidate && complete(candidate),
    }
  } catch {
    return initial
  }
}

export function load(): Session {
  try {
    const raw = localStorage.getItem(storageKey)
    if (
      live &&
      raw === null &&
      (localStorage.getItem(studentKey) || localStorage.getItem(storageName))
    ) {
      return decode(localStorage.getItem(legacyKey))
    }
    return decode(raw)
  } catch {
    return initial
  }
}

export function persist(session: Session): boolean {
  try {
    if (
      !live &&
      !session.favorites.length &&
      !session.draft &&
      !session.profile &&
      session.language === 'ru'
    ) {
      window.localStorage.removeItem(storageKey)
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(session))
    }
    return true
  } catch {
    return false
  }
}
