import type { Profile } from '../domain/model'
import { career } from '../domain/career'
import { careerCopy } from '../career/copy'
import { NextStep, WorkspaceNav, Roadmap, Passport, type Tab } from '../career/Workspace'
import { ArrowRight, ClipboardList, Trash2 } from 'lucide-react'
import { Art, useCopy } from '../components/Shared'
import { taskUrl } from '../domain/routes'
import { progress, statistics } from '../domain/work'
import { useWork } from './Provider'
import { Flag, Meter, Mode, Notice } from './Common'
import { live } from './config'

export function Works({ profile, edit, tab }: { profile: Profile | null; edit: () => void; tab: Tab }) {
  const { data, w, clear, leave, busy, ready } = useWork()
  const { language, t } = useCopy()

  const c = careerCopy[language],
    plan = career(data, profile, live)
  const counts = statistics(data, live)
  const canClear = live ? Object.keys(data.drafts).length > 0 : plan.items.length > 0
  return (
    <div className="library-page">
      <section className="shell work-page">
        <div className="work-bar">
          <h1>{c[tab]}</h1>
          <a className="work-link" href="#/catalog">
            {t.goCatalog}
            <ArrowRight size={18} />
          </a>
        </div>
        <WorkspaceNav tab={tab} />
        <Mode />
        <Notice />
        {ready &&
          (tab === 'passport' ? (
            <Passport plan={plan} />
          ) : tab === 'roadmap' ? (
            <Roadmap plan={plan} profile={profile} edit={edit} />
          ) : (
            <>
              <NextStep plan={plan} profile={profile} edit={edit} />
              <dl className="work-stats">
                {(Object.keys(counts) as (keyof typeof counts)[]).map((key) => (
                  <div key={key} data-metric={key}>
                    <dt>{w.counts[key]}</dt>
                    <dd>{counts[key]}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm text-muted mb-6">{w.summary}</p>
              {plan.items.length ? (
                [plan.open, plan.done].map((group, index) =>
                  group.length ? (
                    <section className="career-group" key={index}>
                      <h2>
                        {index ? c.done : c.active} · {group.length}
                      </h2>
                      <div className="work-list">
                        {group.map(({ key, task, short, draft: d, row: r, status }) => {
                          return (
                            <a
                              href={taskUrl(key) + '/start'}
                              key={key}
                              className={'work-row ' + task.field}
                            >
                              <Art field={task.field} />
                              <div>
                                <span className="text-sm text-muted">{short ? t.short : t.long}</span>
                                <h2>{task.content[language].title}</h2>
                                <Flag status={status} />
                                {r?.feedback && (
                                  <p className="career-preview">{r.feedback.recommendation}</p>
                                )}
                              </div>
                              <Meter value={progress(key, d, r)} />
                              <ArrowRight className="text-brand" aria-label={w.open} />
                            </a>
                          )
                        })}
                      </div>
                    </section>
                  ) : null,
                )
              ) : (
                <div className="work-empty">
                  <ClipboardList size={34} />
                  <p>{w.empty}</p>
                  <a className="btn primary" href="#/catalog">
                    {t.goCatalog}
                  </a>
                </div>
              )}
              <div className="work-bar mt-6">
                {!live && (
                  <a className="work-link" href="#/curator">
                    {w.simulate}
                    <ArrowRight size={18} />
                  </a>
                )}
                {live && (
                  <button
                    className="work-link danger"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(w.leaveConfirm)) void leave()
                    }}
                  >
                    {w.leave}
                  </button>
                )}
                {canClear && (
                  <button
                    className="work-link danger"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(live ? w.confirmLive : w.confirm)) clear()
                    }}
                  >
                    <Trash2 size={16} />
                    {live ? w.clearLive : w.clear}
                  </button>
                )}
              </div>
            </>
          ))}
      </section>
    </div>
  )
}
