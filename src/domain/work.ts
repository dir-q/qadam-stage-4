import { contacts } from './contacts.ts'
import { skills, type Skill } from './model.ts'
export { contacts } from './contacts.ts'
import { trials } from '../data/trials.ts'
import { isEligible } from './safety.ts'

export type Status = 'available' | 'started' | 'active' | 'submitted' | 'revise' | 'completed'
export type Decision = 'revise' | 'completed'
export interface Draft {
  revision: number
  step: number
  checked: number[]
  answer: string
}
export interface Feedback {
  endorsed?: Skill[]
  decision: Decision
  completeness: number
  understanding: number
  quality: number
  comment: string
  recommendation: string
}
export interface Attempt {
  id: string
  thread: string
  key: string
  revision: number
  answer: string
  created: string
  consent: boolean
  pilot: boolean
  confirmed: boolean
  canEndorse?: boolean
  feedback: Feedback | null
}
export type Drafts = Record<string, Draft>
export type Snapshot = { drafts: Drafts; rounds: Attempt[] }
export const empty: Snapshot = { drafts: {}, rounds: [] }
export const demoKey = 'qadam.work.demo.v1'
export const minimum = 20
export const maximum = 3000

export function describe(key: string) {
  const task = trials.find(
    (t) => t.id === key || (t.id + '/short' === key && t.content.ru.extra && t.content.kk.extra),
  )
  if (!task || !isEligible(task)) return null
  const short = key.endsWith('/short')
  return {
    task,
    short,
    count: task.content.ru.criteria.length + (!short && task.content.ru.extraCheck ? 1 : 0),
  }
}

export function validText(value: string, min: number, max: number) {
  return value.trim().length >= min && value.length <= max && !contacts(value)
}
export function validFeedback(f: Feedback) {
  return (
    (f.endorsed === undefined ||
      (Array.isArray(f.endorsed) &&
        f.endorsed.every((k) => skills.includes(k)) &&
        (!f.endorsed.length || f.decision === 'completed') &&
        new Set(f.endorsed).size === f.endorsed.length)) &&
    ['revise', 'completed'].includes(f.decision) &&
    [f.completeness, f.understanding, f.quality].every((n) => Number.isInteger(n) && n >= 1 && n <= 5) &&
    validText(f.comment, 5, 800) &&
    validText(f.recommendation, 5, 800)
  )
}
export function last(rounds: Attempt[], key: string) {
  return rounds.filter((r) => r.key === key).sort((a, b) => b.revision - a.revision)[0] as
    | Attempt
    | undefined
}
export function latest(rounds: Attempt[]) {
  const byThread = new Map<string, Attempt>()
  for (const r of rounds)
    if ((byThread.get(r.thread)?.revision ?? 0) < r.revision) byThread.set(r.thread, r)
  return [...byThread.values()].sort((a, b) => b.created.localeCompare(a.created))
}
export function editable(previous?: Attempt) {
  return !previous || previous.feedback?.decision === 'revise'
}
export function newDraft(previous?: Attempt): Draft {
  return {
    revision: (previous?.revision ?? 0) + 1,
    answer: previous?.answer ?? '',
    checked: [],
    step: 0,
  }
}
export function validDraft(key: string, d: Draft) {
  const info = describe(key)
  return (
    !!info &&
    !!d &&
    Number.isInteger(d.revision) &&
    d.revision > 0 &&
    Number.isInteger(d.step) &&
    d.step >= 0 &&
    d.step <= info.count &&
    Array.isArray(d.checked) &&
    new Set(d.checked).size === d.checked.length &&
    d.checked.every((i) => Number.isInteger(i) && i >= 0 && i < info.count) &&
    typeof d.answer === 'string' &&
    d.answer.length <= maximum &&
    !contacts(d.answer)
  )
}
export function canSubmit(key: string, d: Draft, previous?: Attempt) {
  const info = describe(key)
  return (
    !!info &&
    editable(previous) &&
    d.revision === (previous?.revision ?? 0) + 1 &&
    validDraft(key, d) &&
    d.checked.length === info.count &&
    validText(d.answer, minimum, maximum)
  )
}
export function stateOf(d: Draft | undefined, r?: Attempt): Status {
  if (r && !r.feedback) return 'submitted'
  if (r?.feedback?.decision === 'completed') return 'completed'
  if (
    r?.feedback?.decision === 'revise' &&
    (!d || d.revision !== r.revision + 1 || (!d.checked.length && !d.step && d.answer === r.answer))
  )
    return 'revise'
  if (!d) return 'available'
  return d.answer || d.checked.length || d.step ? 'active' : 'started'
}
export function progress(key: string, d?: Draft, r?: Attempt) {
  if (r && !editable(r)) return 100
  if (!d) return 0
  return Math.round(
    (100 * (d.checked.length + Number(validText(d.answer, minimum, maximum)))) /
      ((describe(key)?.count ?? 2) + 1),
  )
}
export function statistics(data: Snapshot, live: boolean) {
  const ids = (keys: string[]) => new Set(keys.map((k) => k.split('/')[0])).size
  const all = data.rounds
  return {
    started: ids([...Object.keys(data.drafts), ...all.map((r) => r.key)]),
    submitted: ids(all.map((r) => r.key)),
    completed: ids(all.filter((r) => r.feedback?.decision === 'completed').map((r) => r.key)),
    feedback: all.filter((r) => r.feedback).length,
    confirmed: live
      ? new Set(all.filter((r) => r.pilot && r.consent && r.confirmed).map((r) => r.thread)).size
      : 0,
  }
}
export function publishLocal(data: Snapshot, key: string, consent: boolean, id: string): Snapshot {
  const d = data.drafts[key],
    previous = last(data.rounds, key)
  if (!d || !canSubmit(key, d, previous) || data.rounds.some((r) => r.id === id))
    throw Error('submission')
  const next: Attempt = {
    id,
    thread: previous?.thread ?? id,
    revision: d.revision,
    key,
    created: new Date().toISOString(),
    answer: d.answer.trim(),
    feedback: null,
    consent,
    pilot: false,
    confirmed: false,
  }
  const drafts = { ...data.drafts }
  delete drafts[key]
  return { rounds: [next, ...data.rounds], drafts }
}
export function reviewLocal(data: Snapshot, id: string, f: Feedback): Snapshot {
  const target = data.rounds.find((r) => r.id === id)
  if (
    !target ||
    target.feedback ||
    !validFeedback(f) ||
    f.endorsed?.some((k) => !describe(target.key)?.task.develops.includes(k)) ||
    last(data.rounds, target.key)?.id !== id
  )
    throw Error('review')
  return { ...data, rounds: data.rounds.map((r) => (r === target ? { ...r, feedback: { ...f } } : r)) }
}

export function restore(raw: string | null, live: boolean): Snapshot {
  if (!raw) return empty
  const parsed = JSON.parse(raw)
  const drafts: Drafts = {}
  for (const [key, item] of Object.entries(parsed.drafts ?? {})) {
    const d = item as Draft
    if (validDraft(key, d))
      drafts[key] = { answer: d.answer, checked: d.checked, revision: d.revision, step: d.step }
  }
  const rounds: Attempt[] = live
    ? []
    : parsed.rounds
        .filter(
          (r: Attempt) =>
            r &&
            describe(r.key) &&
            typeof r.id === 'string' &&
            typeof r.thread === 'string' &&
            typeof r.created === 'string' &&
            Number.isFinite(Date.parse(r.created)) &&
            typeof r.answer === 'string' &&
            validText(r.answer, minimum, maximum) &&
            Number.isInteger(r.revision) &&
            r.revision >= 1 &&
            (r.feedback === null || validFeedback(r.feedback)),
        )
        .map((r: Attempt) => ({ ...r, pilot: false, confirmed: false }))
  return { drafts, rounds }
}
