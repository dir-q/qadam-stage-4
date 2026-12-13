import type { Task } from './model.ts'
import { contacts } from './contacts.ts'
import { fields, skills, times, levels } from './model.ts'

function validPartner(task: Task) {
  const org = task.organization
  if (task.organizationStatus !== 'verified' || !org || !/^org-[a-z0-9-]{2,60}$/.test(task.id))
    return false
  try {
    const url = new URL(org.source)
    if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.'))
      return false
  } catch {
    return false
  }
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(org.verifiedOn) ||
    !(Date.parse(org.verifiedOn + 'T00:00:00+05:00') <= Date.now()) ||
    new Date(org.verifiedOn).toISOString().slice(0, 10) !== org.verifiedOn
  )
    return false
  if (
    !fields.includes(task.field) ||
    !levels.includes(task.level) ||
    !times.includes(task.minutes) ||
    !task.interests.includes(task.field) ||
    !task.interests.every((f) => fields.includes(f)) ||
    !task.skills.length ||
    !task.develops.length ||
    ![...task.skills, ...task.develops].every((k) => skills.includes(k)) ||
    new Set(task.develops).size !== task.develops.length
  )
    return false
  return (['ru', 'kk'] as const).every((l) => {
    const c = task.content[l]
    return (
      c &&
      c.criteria.length === 2 &&
      !!c.extra === !!c.extraCheck &&
      !!c.extra === !!task.content.ru.extra &&
      [
        org.name[l],
        c.title,
        c.description,
        c.local,
        c.role,
        c.prepare,
        c.start,
        c.result,
        ...c.criteria,
        ...(c.extra ? [c.extra, c.extraCheck] : []),
      ].every((s) => typeof s === 'string' && !!s.trim() && !contacts(s))
    )
  })
}

// Единые условия для школьников 14–17 лет. Допуск к сдаче проверяет сервер.
// Проверка не зависит от баллов, наличия профиля или пути открытия задания.
export function isEligible(task: Task): boolean {
  const policy = task.safety
  return (
    (task.mode === 'demo'
      ? task.organizationStatus === 'unconfirmed' && !task.organization
      : task.mode === 'partner' && validPartner(task)) &&
    policy?.educational === true &&
    policy.personalData === false &&
    policy.interaction === 'teacher-group' &&
    Number.isInteger(policy.minAge) &&
    Number.isInteger(policy.maxAge) &&
    policy.minAge <= 14 &&
    policy.maxAge >= 17
  )
}
