import { examples } from './tasks.ts'
import { partners } from './partners.ts'
import { isEligible } from '../domain/safety.ts'
import type { PartnerTask, Task } from '../domain/model.ts'

export function catalogFor(pilot: boolean, registrations: readonly PartnerTask[]): readonly Task[] {
  if (!pilot) return examples
  const tasks = [...examples]
  for (const entry of registrations) {
    if (entry.organizationStatus !== 'verified') continue
    if (!isEligible(entry) || tasks.some((t) => t.id === entry.id))
      throw Error('Invalid partner task: ' + entry.id)
    tasks.push(entry)
  }
  return tasks
}
// Vite удаляет ветвь пилота из DEMO. Тесты Node читают исходный учебный набор.
declare const __QADAM_LIVE__: boolean
export const trials =
  typeof __QADAM_LIVE__ !== 'undefined' && __QADAM_LIVE__
    ? catalogFor(true, partners.filter(isEligible))
    : examples
