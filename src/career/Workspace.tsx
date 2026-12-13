import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  Medal,
  NotebookTabs,
  Route,
  Waypoints,
} from 'lucide-react'
import { Art, Duration, useCopy } from '../components/Shared'
import { Score } from '../components/Trial'
import { Report } from '../work/Common'
import { live } from '../work/config'
import { useWork } from '../work/Provider'
import { describe, type Attempt } from '../domain/work'
import type { Career } from '../domain/career'
import type { Profile } from '../domain/model'
import { taskUrl } from '../domain/routes'
import { careerCopy, topics, sources } from './copy'
import './workspace.css'

export type Tab = 'work' | 'roadmap' | 'passport'
type Props = { plan: Career; profile: Profile | null; edit: () => void }

export function WorkspaceNav({ tab }: { tab: Tab }) {
  const { language } = useCopy(),
    c = careerCopy[language]
  return (
    <nav className="workspace-nav" aria-label={c.cabinet}>
      {(['work', 'roadmap', 'passport'] as const).map((k, i) => {
        const Icon = [NotebookTabs, Route, Medal][i]
        return (
          <a
            key={k}
            href={k === 'work' ? '#/works' : '#/works/' + k}
            aria-current={k === tab ? 'page' : undefined}
          >
            <Icon size={18} aria-hidden />
            {c[k]}
          </a>
        )
      })}
    </nav>
  )
}
export function NextStep({ plan, profile, edit }: Props) {
  const { language, t } = useCopy(),
    c = careerCopy[language]
  const { resume, returned, next, open } = plan
  const first = next[0]
  const task = resume?.task ?? first?.task
  const start = !task && !profile && !plan.done.length && !open.length
  const href = resume
    ? taskUrl(resume.key) + '/start'
    : first
      ? taskUrl(first.task.id) + (first.compact ? '/short' : '')
      : '#/works/roadmap'
  const waiting = !task && open.length > 0
  const label = returned ? c.fix : resume ? c.continue : first ? t.open : c.roadmap
  const action = task?.content[language].title ?? (start ? c.startHint : waiting ? c.waiting : c.explore)
  return (
    <section className="career-next">
      <div>
        <span className="career-kicker">
          <Compass size={18} />
          {c.next}
        </span>
        <h2>{action}</h2>
        {returned ? (
          <p>{returned.row?.feedback?.recommendation}</p>
        ) : task && !resume && open.length ? (
          <p>{c.waiting}</p>
        ) : (
          task && (
            <p>
              {task.content[language].role} ·{' '}
              {resume ? (resume.short ? 15 : task.minutes) : first.minutes} {t.min}
            </p>
          )
        )}
        {start ? (
          <button className="btn primary" onClick={edit}>
            {c.start}
            <ArrowRight size={18} />
          </button>
        ) : (
          <a className="btn primary" href={href}>
            {label}
            <ArrowRight size={18} />
          </a>
        )}
      </div>
      {task ? <Art field={task.field} /> : <Waypoints aria-hidden size={85} strokeWidth={1.25} />}
    </section>
  )
}
function Advice({ plan }: { plan: Career }) {
  const { language } = useCopy(),
    c = careerCopy[language],
    { w } = useWork()
  const { focus, weakest } = plan
  if (!focus?.feedback) return null
  return (
    <div className="career-advice">
      <strong>{live ? c.advice : w.demoFeedback}</strong>
      <blockquote>{focus.feedback.recommendation}</blockquote>
      {weakest && <p>{c.tips[weakest]}</p>}
      <a className="work-link" href={taskUrl(focus.key) + '/start'}>
        {describe(focus.key)?.task.content[language].title}
        <ArrowRight size={16} />
      </a>
    </div>
  )
}

export function Roadmap({ plan, profile, edit }: Props) {
  const { language, t } = useCopy(),
    c = careerCopy[language]
  const { next, directions, priorities } = plan
  const local = directions.flatMap((field) => (sources[field] ? [sources[field]!] : []))
  return (
    <div className="career-grid">
      <section className="career-panel">
        <h2>
          <Compass />
          {c.personal}
        </h2>
        {profile ? (
          <>
            <h3>{c.interests}</h3>
            <div className="career-tags">
              {profile.interests.map((f) => (
                <span key={f}>{t.fields[f]}</span>
              ))}
            </div>
            <h3>{c.skills}</h3>
            <p>{profile.skills.map((k) => t.abilities[k]).join(' · ') || c.none}</p>
            <p>
              {profile.level && t.levels[profile.level] + ' · '}
              {profile.minutes} {t.min}
            </p>
          </>
        ) : (
          <p>{c.startHint}</p>
        )}
        <button className="work-link" onClick={edit}>
          {profile ? c.change : c.start} <ArrowRight size={16} />
        </button>
        {priorities.length > 0 && (
          <>
            <h3>{c.practice}</h3>
            <div className="career-tags mint">
              {priorities.map((k) => (
                <span key={k}>{t.abilities[k]}</span>
              ))}
            </div>
          </>
        )}
        <Advice plan={plan} />
      </section>
      <section className="career-panel">
        <h2>
          <Route />
          {c.newTrials}
        </h2>
        {next.length ? (
          <>
            <p>{profile ? c.why : c.inferred}</p>
            <ol className="career-path">
              {next.map((m, i) => (
                <li key={m.task.id}>
                  <a href={taskUrl(m.task.id) + (m.compact ? '/short' : '')}>
                    <span className="career-number">{i + 1}</span>
                    <div>
                      <strong>{m.task.content[language].title}</strong>
                      <p>{m.task.develops.map((k) => t.abilities[k]).join(' · ')}</p>
                      <div className="career-meta">
                        <Duration minutes={m.minutes} />
                        {m.compact && t.short}
                        {profile && <Score value={m.score} />}
                      </div>
                    </div>
                    <ArrowRight size={18} />
                  </a>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p>{profile || plan.done.length ? c.other : c.noDirections}</p>
        )}
        <div className="work-bar">
          {profile && (
            <a className="work-link" href="#/results">
              {c.all}
              <ArrowRight size={16} />
            </a>
          )}
          <a className="work-link" href="#/catalog">
            {t.goCatalog}
            <ArrowRight size={16} />
          </a>
        </div>
      </section>
      <section className="career-panel wide">
        <h2>
          <BookOpen />
          {c.learn}
        </h2>
        {directions.length ? (
          <div className="career-subjects">
            {directions.map((f) => {
              const [subject, step] = topics[language][f]
              return (
                <div key={f}>
                  <span className="career-kicker">{t.fields[f]}</span>
                  <h3>{subject}</h3>
                  <p>{step}</p>
                </div>
              )
            })}
          </div>
        ) : (
          <p>{c.noDirections}</p>
        )}
      </section>
      {local.length > 0 && (
        <section className="career-panel wide">
          <h2>
            <GraduationCap />
            {c.source}
          </h2>
          <p>{c.sourceHint}</p>
          {local.map((a) => (
            <div className="career-source" key={a.code}>
              <strong>
                {a[language]} · {a.code}
              </strong>
              <p>
                {c.institution} · {a.source}
              </p>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}

function SkillList({ plan, verified }: { plan: Career; verified: boolean }) {
  const { language, t } = useCopy(),
    c = careerCopy[language]
  const visible = plan.evidence.filter((s) => !verified || s.verified.length)
  return (
    <section className="career-panel" data-evidence={verified ? 'verified' : 'practice'}>
      <h2>
        {verified ? <Medal /> : <NotebookTabs />}
        {verified ? c.verified : c.self}
      </h2>
      {!verified && visible.length > 0 && <p>{c.basis}</p>}
      {!visible.length && <p>{verified ? (live ? c.verifiedEmpty : c.demoEmpty) : c.empty}</p>}
      {visible.map((e) => {
        const rows = verified ? e.verified : e.practiced
        return (
          <details key={e.id}>
            <summary>
              <span>{t.abilities[e.id]}</span>{' '}
              <span className="career-amount">{new Set(rows.map((i) => i.task.id)).size}</span>
            </summary>
            {rows.map((i) => (
              <a className="work-link" key={i.key} href={taskUrl(i.key) + '/start'}>
                {i.task.content[language].title} · {i.short ? t.short : t.long}
                <ArrowRight size={15} />
              </a>
            ))}
          </details>
        )
      })}
    </section>
  )
}
function ReviewItem({ row }: { row: Attempt }) {
  const { language, t } = useCopy(),
    c = careerCopy[language],
    { w } = useWork()
  const { task, short } = describe(row.key)!
  const f = row.feedback!
  return (
    <details className="career-review">
      <summary>
        <span>
          <small>
            {c.sent} ·{' '}
            <time dateTime={row.created}>
              {new Date(row.created).toLocaleDateString(language === 'ru' ? 'ru-KZ' : 'kk-KZ')}
            </time>{' '}
            · {short ? t.short : t.long} · {w.attempt} {row.revision}
          </small>
          {task.content[language].title}
        </span>
        <span className={'work-flag ' + f.decision}>{w.status[f.decision]}</span>
      </summary>
      <Report feedback={f} />
      <a href={taskUrl(row.key) + '/start'} className="work-link">
        {w.open}
        <ArrowRight size={16} />
      </a>
    </details>
  )
}

export function Passport({ plan }: { plan: Career }) {
  const { t, language } = useCopy(),
    c = careerCopy[language]
  return (
    <>
      <p className="passport-disclaimer">{c.official}</p>
      <div className="career-grid">
        <SkillList plan={plan} verified={false} />
        <SkillList plan={plan} verified />
        <section className="career-panel">
          <h2>
            <CheckCircle2 />
            {c.progress}
          </h2>
          <p>{plan.progress.length ? c.progressHint : c.noDirections}</p>
          {plan.progress.map((r) => (
            <div className="work-meter" key={r.field}>
              <div>
                <span>{t.fields[r.field]}</span>
                <b>
                  {r.count} / {r.total}
                </b>
              </div>
              <progress aria-label={t.fields[r.field]} max={r.total} value={r.count} />
            </div>
          ))}
        </section>
        <section className="career-panel">
          <h2>
            <Route />
            {c.practice}
          </h2>
          <div className="career-tags mint">
            {plan.priorities.map((k) => (
              <span key={k}>{t.abilities[k]}</span>
            ))}
          </div>
          <Advice plan={plan} />
          {!plan.focus && (
            <p>{plan.directions.length ? topics[language][plan.directions[0]][1] : c.noDirections}</p>
          )}
          <a className="work-link" href="#/works/roadmap">
            {c.roadmap}
            <ArrowRight size={16} />
          </a>
        </section>
        <section className="career-panel wide">
          <h2>
            <NotebookTabs />
            {c.history}
          </h2>
          {plan.reviews.length ? (
            plan.reviews.map((row) => <ReviewItem key={row.id} row={row} />)
          ) : (
            <p>{c.reviewEmpty}</p>
          )}
        </section>
      </div>
    </>
  )
}
