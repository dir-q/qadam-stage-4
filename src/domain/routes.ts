import { emptyDraft, nextStep, steps } from './model.ts'
import type { Session, Step } from './model.ts'

export const sections = ['home', 'tasks', 'how', 'questions'] as const
export type Section = (typeof sections)[number]
export type Page =
  | { kind: 'home'; section: Section }
  | { kind: 'onboarding'; step: Step }
  | { kind: 'results' }
  | { kind: 'catalog' }
  | { kind: 'works'; tab?: 'roadmap' | 'passport' }
  | { kind: 'curator' }
  | { kind: 'task'; id: string; started: boolean; compact: boolean }
  | { kind: 'unavailable' }

export const sectionUrl = (key: Section) => (key === 'home' ? '#/' : '#/' + key)
export const stepUrl = (value: Step) => '#/onboarding/' + value

export const taskUrl = (id: string) => '#/tasks/' + id

export function parseRoute(hash: string, session: Session): Page {
  if (hash === '#/works/roadmap') return { kind: 'works', tab: 'roadmap' }
  if (hash === '#/works/passport') return { kind: 'works', tab: 'passport' }
  if (hash === '#/works') return { kind: 'works' }
  if (hash === '#/curator') return { kind: 'curator' }
  if (hash === '#/catalog') return { kind: 'catalog' }
  if (hash.startsWith('#/tasks/')) {
    const route = /^#\/tasks\/([a-z0-9-]+)(\/short)?(\/start)?$/.exec(hash)
    if (!route) return { kind: 'unavailable' }
    return { kind: 'task', id: route[1], compact: !!route[2], started: !!route[3] }
  }
  const section = sections.find((key) => sectionUrl(key) === hash)
  if (hash === '#/results' && session.profile) return { kind: 'results' }
  const requested = steps.find((step) => stepUrl(step) === hash)
  if (requested || hash === '#/results' || hash === '#/onboarding') {
    const furthest = nextStep(session.draft ?? session.profile ?? emptyDraft())
    const step = requested && steps.indexOf(requested) < steps.indexOf(furthest) ? requested : furthest
    return { kind: 'onboarding', step }
  }
  return { kind: 'home', section: section ?? 'home' }
}
