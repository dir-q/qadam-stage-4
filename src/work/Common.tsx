import { careerCopy } from '../career/copy'
import { useCopy } from '../components/Shared'
import { useEffect, useRef } from 'react'
import { RefreshCw, ShieldCheck, CheckCircle2 } from 'lucide-react'
import { type Attempt, type Status, type Feedback } from '../domain/work'
import { live } from './config'
import { useWork } from './Provider'

export const scales = ['completeness', 'understanding', 'quality'] as const
export function Flag({ status }: { status: Status }) {
  const { w } = useWork()
  return <span className={'work-flag ' + status}>{w.status[status]}</span>
}
export function Mode({ teacher = false }: { teacher?: boolean }) {
  const { w, busy, refresh, signIn, staff } = useWork()
  return (
    <div className="work-mode">
      <ShieldCheck size={20} />
      <span>{live ? (teacher ? w.auth : w.real) : w.demo}</span>
      {live && (!teacher || staff) && (
        <button
          className="work-link"
          disabled={busy}
          onClick={() => (teacher ? void signIn() : void refresh())}
        >
          <RefreshCw size={16} />
          {w.refresh}
        </button>
      )}
    </div>
  )
}
export function Notice() {
  const { notice, issue, busy, saved, w, dismiss, ready, data } = useWork()
  const { language } = useCopy()
  const alert = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (issue) alert.current?.scrollIntoView({ block: 'center' })
  }, [issue])
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(dismiss, 4200)
      return () => clearTimeout(timer)
    }
  }, [notice])
  useEffect(() => () => dismiss(), [])
  return (
    <>
      {!saved && (
        <p className="work-alert" role="alert">
          {w.volatile}
        </p>
      )}
      {issue && (
        <div ref={alert} className="work-alert" role="alert">
          {w[issue]}{' '}
          {live && ready && issue === 'error' && data.rounds.length > 0 && careerCopy[language].oldData}
        </div>
      )}
      {(busy || notice) && (
        <div role="status" className="work-toast">
          {!busy && <CheckCircle2 size={18} />}
          {busy ? w.loading : notice && w[notice]}
        </div>
      )}
    </>
  )
}
export function Meter({ value }: { value: number }) {
  const { w } = useWork()
  return (
    <div className="work-meter">
      <div>
        <span>{w.preparation}</span>
        <b>{value}%</b>
      </div>
      <progress value={value} max={100} aria-label={w.preparation} />
    </div>
  )
}
export function Report({ feedback: f }: { feedback: Feedback }) {
  const { w } = useWork()
  const { t, language } = useCopy(),
    c = careerCopy[language]
  return (
    <div className="work-feedback">
      <div className="work-bar">
        <strong>{live ? w.feedback : w.demoFeedback}</strong>
        <Flag status={f.decision} />
      </div>
      <div className="work-ratings">
        {scales.map((k) => (
          <div key={k}>
            {w[k]} <b>{f[k]} / 5</b>
          </div>
        ))}
      </div>
      {f.decision === 'completed' && Array.isArray(f.endorsed) && f.endorsed.length > 0 && (
        <>
          <b>{live ? c.earned : c.demoMark}</b>
          <p>
            {f.endorsed
              .map((k) => t.abilities[k])
              .filter(Boolean)
              .join(' · ')}
          </p>
        </>
      )}
      <b>{w.comment}</b>
      <p className="work-text">{f.comment}</p>
      <b>{w.recommendation}</b>
      <p className="work-text">{f.recommendation}</p>
    </div>
  )
}
export function History({ rounds, current }: { rounds: Attempt[]; current: Attempt }) {
  const { w } = useWork()
  const records = rounds
    .filter((r) => r.thread === current.thread && r.revision < current.revision)
    .sort((a, b) => b.revision - a.revision)
  if (!records.length) return null
  return (
    <details className="work-history">
      <summary>
        {w.history} · {records.length}
      </summary>
      {records.map((r) => (
        <section key={r.id}>
          <strong>
            {w.attempt} {r.revision}
          </strong>
          <p className="work-text">{r.answer}</p>
          {r.feedback && <Report feedback={r.feedback} />}
        </section>
      ))}
    </details>
  )
}
