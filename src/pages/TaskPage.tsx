import { Editor } from '../work/Editor'
import { useWork } from '../work/Provider'
import { stateOf, last } from '../domain/work'
import { Flag } from '../work/Common'
import { Check, ShieldCheck, Play, BookOpen, MapPin } from 'lucide-react'
import { Art, Duration, TestLabel, useCopy } from '../components/Shared'
import { BookmarkButton, Difficulty, Explanation, Formula, Skills } from '../components/Trial'
import type { Favorites } from '../components/Trial'
import { taskUrl } from '../domain/routes'
import type { Match, Profile } from '../domain/model'

interface Props {
  match: Match
  profile: Profile | null
  favorites: Favorites
  started: boolean
  compact: boolean
}

export function Unavailable() {
  const { t } = useCopy()
  return (
    <div className="page-bg">
      <div className="empty-results">
        <h1 className="page-heading">{t.notFound}</h1>
        <p>{t.notFoundHint}</p>
        <a href="#/catalog" className="btn primary">
          {t.goCatalog}
        </a>
      </div>
    </div>
  )
}

export function TaskPage({ match, profile, favorites, started, compact }: Props) {
  const { t, language } = useCopy()
  const { data, w } = useWork()
  const { task } = match
  const brief = task.content[language]
  const quick = compact && !!brief.extra
  const instructions = [brief.prepare, brief.start, ...(!quick && brief.extra ? [brief.extra] : [])]
  const criteria = [...brief.criteria, ...(!quick && brief.extraCheck ? [brief.extraCheck] : [])]
  const url = taskUrl(task.id)
  const version = quick ? url + '/short' : url
  const workKey = task.id + (quick ? '/short' : '')
  const status = stateOf(data.drafts[workKey], last(data.rounds, workKey))
  return (
    <div className="library-page">
      <section className="shell brief-page">
        <nav className="brief-nav" aria-label={t.menu}>
          <a href="#/catalog">{t.catalog}</a>
          {profile && <a href="#/results">{t.returnResults}</a>}
          {started && <a href={version}>{t.toBrief}</a>}
        </nav>
        <div className={'brief-banner ' + task.field}>
          <div>
            <span className="category">{t.fields[task.field]}</span>
            <h1>{brief.title}</h1>
            <p>{brief.role}</p>
            <div className="trial-meta">
              <Duration minutes={quick ? 15 : task.minutes} />
              <Difficulty task={task} />
              {task.organization ? (
                <span className="test-label">
                  {task.organization.name[language]} · {new URL(task.organization.source).hostname} ·{' '}
                  {task.organization.verifiedOn}
                </span>
              ) : (
                <TestLabel />
              )}
            </div>
          </div>
          <Art field={task.field} />
          <BookmarkButton task={task} favorites={favorites} />
        </div>
        <div className="brief-layout">
          {started ? (
            <Editor
              workKey={workKey}
              description={brief.description}
              instructions={instructions}
              criteria={criteria}
              result={brief.result}
            />
          ) : (
            <div className="brief-main">
              <h2>{t.taskInfo}</h2>
              <p>{brief.description}</p>

              <h3>
                <MapPin size={19} />
                {t.localLink}
              </h3>
              <p>{brief.local}</p>
              <h3>
                <BookOpen size={19} />
                {t.stepsTitle}
              </h3>
              <ol>
                {instructions.map((step, i) => (
                  <li key={i}>
                    <span>{i + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
              <div className="goal-box">
                <h3>{t.outcome}</h3>
                <p>{brief.result}</p>
              </div>
              <h3>{t.review}</h3>
              <ul className="review-list">
                {criteria.map((criterion, i) => (
                  <li key={i}>
                    <Check size={17} />
                    {criterion}
                  </li>
                ))}
              </ul>
              <h3>
                <ShieldCheck size={19} />
                {t.interaction}
              </h3>
              <p>{t.rules}</p>
            </div>
          )}
          <aside className="brief-side">
            <div className="brief-tools">
              {!started && (
                <div className="mb-3">
                  <Flag status={status} />
                </div>
              )}
              {!started && brief.extra && (
                <div role="group" className="version-select" aria-label={t.format}>
                  <a href={url} aria-current={!quick ? 'page' : undefined}>
                    {t.long} · {task.minutes} {t.min}
                  </a>
                  <a href={url + '/short'} aria-current={quick ? 'page' : undefined}>
                    {t.short} · 15 {t.min}
                  </a>
                </div>
              )}
              {started ? (
                <a className="btn secondary w-full" href="#/works">
                  {w.works}
                </a>
              ) : (
                <a className="btn primary w-full" href={version + '/start'}>
                  <Play size={17} />
                  {status === 'available' ? t.startTask : w.open}
                </a>
              )}
              {started && (
                <p className="font-semibold text-sm mt-3">
                  {quick ? t.short : t.long} · {quick ? 15 : task.minutes} {t.min}
                </p>
              )}
              <Skills task={task} />
              <p className="text-sm text-muted">{t.aboutDemo}</p>
            </div>
            {profile && !started && (
              <div className="brief-tools scoring">
                <Explanation match={match} profile={profile} />
                <Formula />
              </div>
            )}
          </aside>
        </div>
      </section>
    </div>
  )
}
