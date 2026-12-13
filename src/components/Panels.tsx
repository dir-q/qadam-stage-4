import { careerCopy } from '../career/copy'
import { taskUrl } from '../domain/routes'
import { useState } from 'react'
import { CheckCircle2, ShieldCheck, Trash2 } from 'lucide-react'
import type { Session, Task } from '../domain/model'
import { Art, Duration, Modal, TestLabel, useCopy } from './Shared'

export function TaskPanel({
  task,
  compact,
  close,
}: {
  task: Task
  compact: boolean
  close: () => void
}) {
  const { t, language } = useCopy()
  const text = task.content[language]
  return (
    <Modal title={text.title} close={close}>
      <div className={'task-banner ' + task.field}>
        <div>
          <span className="block font-bold mb-2">{text.role}</span>
          <Duration minutes={compact ? 15 : task.minutes} />
          {compact && <p className="text-sm mt-1">{t.short}</p>}
        </div>
        <Art field={task.field} />
      </div>
      <div className="instructions">
        <h3>{t.first}</h3>
        <p>{text.start}</p>
        {text.extra && !compact && (
          <>
            <h3>{t.more}</h3>
            <p>{text.extra}</p>
          </>
        )}
        <h3 className="flex items-center gap-2">
          <CheckCircle2 size={19} className="text-mint" />
          {t.outcome}
        </h3>
        <p>{text.result}</p>
        <a
          href={taskUrl(task.id) + (compact ? '/short' : '')}
          onClick={close}
          className="btn primary mt-5"
        >
          {t.details}
        </a>
        <div className="mt-6 border-t border-line pt-4">
          <TestLabel />
          <p className="mt-2 text-sm">{t.offline}</p>
        </div>
      </div>
    </Modal>
  )
}

export function ProfilePanel({
  session,
  close,
  start,
  erase,
  local,
  openSaved,
}: {
  session: Session
  close: () => void
  start: () => void
  erase: () => void
  local: boolean
  openSaved: () => void
}) {
  const { t, language } = useCopy()
  const [confirm, setConfirm] = useState(false)
  const { profile, draft } = session
  const hasSaved = session.favorites.length > 0
  return (
    <Modal title={t.localProfile} close={close}>
      {confirm ? (
        <>
          <p>{hasSaved ? t.confirmAll : t.confirm}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button className="btn secondary" onClick={() => setConfirm(false)}>
              {t.cancel}
            </button>
            <button className="btn bg-red-700 text-white" onClick={erase}>
              {t.confirmYes}
            </button>
          </div>
        </>
      ) : (
        <div className="grid gap-5">
          {profile && (
            <dl className="space-y-4 rounded-2xl bg-mist p-5">
              {[
                profile.interests.map((i) => t.fields[i]).join(', '),
                profile.skills.map((i) => t.abilities[i]).join(', ') || t.unknown,
                profile.minutes + ' ' + t.min,
              ].map((answer, i) => (
                <div key={i}>
                  <dt className="text-sm text-muted">{t.stages[i]}</dt>
                  <dd className="font-bold">{answer}</dd>
                </div>
              ))}
              <div>
                <dt className="text-sm text-muted">{t.levelLabel}</dt>
                <dd className="font-bold">{profile.level ? t.levels[profile.level] : t.unset}</dd>
              </div>
            </dl>
          )}
          {draft && <p>{t.draft}</p>}
          {!draft && !profile && <p>{t.empty}</p>}
          <p className="flex gap-2 text-sm text-muted">
            <ShieldCheck className="shrink-0 text-mint" size={19} />
            {local ? t.onDevice : t.noStorage}
          </p>
          {profile && (
            <a className="btn primary" href="#/results" onClick={close}>
              {t.summary}
            </a>
          )}
          <button className={'btn ' + (profile ? 'secondary' : 'primary')} onClick={start}>
            {draft ? t.resume : profile ? t.change : t.pick}
          </button>
          <a className="btn secondary" href="#/works" onClick={close}>
            {careerCopy[language].cabinet}
          </a>
          <button className="btn secondary" onClick={openSaved}>
            {t.saved} · {session.favorites.length}
          </button>
          {(draft || profile || hasSaved) && (
            <button className="text-button text-red-700" onClick={() => setConfirm(true)}>
              <Trash2 size={17} />
              {hasSaved ? t.eraseAll : t.erase}
            </button>
          )}
        </div>
      )}
    </Modal>
  )
}
