import { levels } from './model.ts'
import type { Draft, Match, Task } from './model.ts'
import { isEligible } from './safety.ts'

export const weights = { interests: 40, skills: 25, level: 20, time: 15 } as const
export type Answers = Partial<Draft> | null

// Считаем именно полную пробу. Короткий вариант не добавляет баллов за время.
export function evaluate(profile: Answers, task: Task): Match | null {
  if (!isEligible(task)) return null
  const chosen = profile?.interests ?? []
  const interest = chosen.includes(task.field)
    ? task.field
    : chosen.find((field) => task.interests.includes(field))
  const matched = task.skills.filter((skill) => profile?.skills?.includes(skill))
  const distance = profile?.level
    ? Math.abs(levels.indexOf(profile.level) - levels.indexOf(task.level))
    : null
  const budget = profile?.minutes
  const compact = !!budget && task.minutes > budget && !!task.content.ru.extra && !!task.content.kk.extra
  const points = {
    interests: !interest ? 0 : interest === task.field ? weights.interests : weights.interests / 2,
    skills: task.skills.length ? Math.round((weights.skills * matched.length) / task.skills.length) : 0,
    level: distance === null ? 0 : weights.level * (1 - distance / 2),
    time: budget && task.minutes <= budget ? weights.time : 0,
  }
  const score = points.interests + points.skills + points.level + points.time
  return { task, interest, matched, points, score, compact, minutes: compact ? 15 : task.minutes }
}

// После равных баллов приоритет у интереса, его порядка, короткой пробы и стабильного ID.
export function rank(profile: Answers, tasks: readonly Task[]): Match[] {
  const priority = (match: Match) =>
    match.interest ? (profile?.interests?.indexOf(match.interest) ?? Infinity) : Infinity
  return tasks
    .map((task) => evaluate(profile, task))
    .filter((m): m is Match => m !== null)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.points.interests - a.points.interests ||
        priority(a) - priority(b) ||
        a.task.minutes - b.task.minutes ||
        (a.task.id < b.task.id ? -1 : a.task.id > b.task.id ? 1 : 0),
    )
}

export function recommend(profile: Answers, tasks: readonly Task[]): Match[] {
  if (!profile?.interests?.length) return []
  // Не подменяем подборку произвольным заданием без совпадений.
  return rank(profile, tasks)
    .filter((m) => m.score > 0 && (!profile.minutes || m.minutes <= profile.minutes))
    .slice(0, 3)
}
