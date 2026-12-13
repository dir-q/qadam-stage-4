import { trials } from '../data/trials.ts'
import { fields, skills, type Profile, type Skill, type Field } from './model.ts'
import { rank } from './match.ts'
import { describe, last, stateOf, type Snapshot, type Attempt } from './work.ts'
import { isEligible } from './safety.ts'

function distinct<T>(items: readonly T[]) {
  return [...new Set(items)]
}
export function endorsements(row: Attempt) {
  const task = describe(row.key)?.task
  if (!task || row.feedback?.decision !== 'completed' || !Array.isArray(row.feedback.endorsed)) return []
  return task.develops.filter((k) => row.feedback?.endorsed?.includes(k))
}
// Собираем проекцию из попыток текущего ученика. Не читаем очередь педагога.
export function career(data: Snapshot, profile: Profile | null, live: boolean) {
  const rounds = data.rounds
    .filter((r) => describe(r.key))
    .slice()
    .sort((a, b) => Date.parse(b.created) - Date.parse(a.created) || b.revision - a.revision)
  const keys = distinct([...Object.keys(data.drafts).reverse(), ...rounds.map((r) => r.key)]).filter(
    (k) => describe(k),
  )
  const items = keys.map((key) => {
    const { task, short } = describe(key)!
    const draft = data.drafts[key],
      row = last(rounds, key)
    return { key, task, short, draft, row, status: stateOf(draft, row) }
  })
  const done = items.filter((i) => i.status === 'completed')
  const open = items.filter((i) => i.status !== 'completed')
  const returned = open.find((i) => i.row?.feedback?.decision === 'revise')
  const resume = returned ?? open.find((i) => i.status !== 'submitted')
  const reviews = rounds.filter((r) => r.feedback)
  const evidence = skills
    .map((id) => {
      const practiced = items.filter((i) => i.row && i.task.develops.includes(id))
      const verified = live ? practiced.filter((i) => i.row && endorsements(i.row).includes(id)) : []
      return { id, practiced, verified }
    })
    .filter((x) => x.practiced.length)
  const proven = evidence.filter((x) => x.verified.length).map((x) => x.id)
  const doneIds = distinct(done.map((i) => i.task.id))
  const progress = fields
    .map((field) => {
      const pool = trials.filter((t) => isEligible(t) && t.field === field)
      return { field, total: pool.length, count: pool.filter((t) => doneIds.includes(t.id)).length }
    })
    .filter(
      (x) =>
        x.count || profile?.interests.includes(x.field) || items.some((i) => i.task.field === x.field),
    )
  const directions = distinct<Field>([
    ...(profile?.interests ?? []),
    ...done.map((i) => i.task.field),
    ...open.map((i) => i.task.field),
  ])
  // Не меняем веса Smart Match. Без анкеты используем направления принятых проб.
  const basis =
    profile ??
    (done.length ? { interests: distinct(done.map((i) => i.task.field)), skills: proven } : null)
  const available = trials.filter((t) => !items.some((i) => i.task.id === t.id))
  const matches = basis
    ? rank(basis, available).filter((m) => m.interest && (!profile || m.minutes <= profile.minutes))
    : []
  const next = matches.slice(0, 3)
  const focus = returned?.row ?? reviews[0]
  const rubric = ['completeness', 'understanding', 'quality'] as const
  const weakest = focus?.feedback
    ? rubric
        .filter((k) => focus.feedback![k] < 4)
        .sort((a, b) => focus.feedback![a] - focus.feedback![b])[0]
    : undefined
  const priorities: Skill[] = distinct([
    ...(focus && weakest ? describe(focus.key)!.task.develops : []),
    ...(resume?.task.develops ?? []),
    ...next.flatMap((m) => m.task.develops),
    ...done.flatMap((i) => i.task.develops),
  ])
    .filter((k) => !proven.includes(k))
    .slice(0, 3)
  return {
    items,
    done,
    open,
    resume,
    returned,
    reviews,
    evidence,
    proven,
    doneIds,
    progress,
    directions,
    next,
    focus,
    weakest,
    priorities,
  }
}
export type Career = ReturnType<typeof career>
