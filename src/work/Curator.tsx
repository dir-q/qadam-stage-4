import { careerCopy } from '../career/copy'
import type { Skill } from '../domain/model'
import { useEffect, useState, useRef } from 'react'
import { ArrowLeft, Check, ChevronRight, Download, Inbox, LogOut, Undo2 } from 'lucide-react'
import { useCopy } from '../components/Shared'
import {
  contacts,
  describe,
  latest,
  validFeedback,
  validText,
  type Attempt,
  type Feedback,
} from '../domain/work'
import { Flag, History, Mode, Notice, Report, scales } from './Common'
import { useWork } from './Provider'
import { live } from './config'

function Login() {
  const { signIn, busy, w } = useWork()
  return (
    <form
      className="work-login brief-main"
      onSubmit={(e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        void signIn(String(form.get('email')).trim(), String(form.get('password')))
        e.currentTarget.reset()
      }}
    >
      <h2>{w.login}</h2>
      <label>
        {w.mail}
        <input className="work-field" type="email" autoComplete="username" name="email" required />
      </label>
      <label>
        {w.password}
        <input
          className="work-field"
          type="password"
          autoComplete="current-password"
          name="password"
          required
        />
      </label>
      <button className="btn primary w-full" disabled={busy} type="submit">
        {w.enter}
      </button>
    </form>
  )
}
function Handoff({ row }: { row: Attempt }) {
  const { w, exportNote, busy } = useWork()
  const [summary, setSummary] = useState('')
  const [checked, setChecked] = useState(false)
  if (!live) return null
  if (row.confirmed) return <div className="work-mode">{w.verified}</div>
  if (!row.consent || !row.pilot) return <p className="work-note">{w.noTransfer}</p>
  const valid = checked && validText(summary, 20, 1200) && summary.trim() !== row.answer.trim()
  return (
    <details>
      <summary>{w.handoff}</summary>
      <p>{w.note}</p>
      <textarea
        className="work-field"
        rows={5}
        value={summary}
        maxLength={1200}
        aria-label={w.handoff}
        onChange={(e) => {
          setSummary(e.target.value)
          setChecked(false)
        }}
      />
      {contacts(summary) && <p className="work-alert">{w.unsafe}</p>}
      <label className="work-consent">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        {w.checked}
      </label>
      <button
        className="btn secondary"
        onClick={() => void exportNote(row.id, summary.trim())}
        disabled={!valid || busy}
      >
        <Download size={17} />
        {w.export}
      </button>
    </details>
  )
}
function ReviewForm({ row }: { row: Attempt }) {
  const { review, busy, w } = useWork()
  const { t, language } = useCopy(),
    c = careerCopy[language]
  const [marked, mark] = useState<Skill[]>([])
  const [form, set] = useState<Feedback>({
    completeness: 0,
    understanding: 0,
    quality: 0,
    comment: '',
    recommendation: '',
    decision: 'revise',
  })
  const disabled = !validFeedback(form) || busy
  return (
    <fieldset className="work-form" disabled={busy}>
      <h3>{w.review}</h3>
      <p>{w.scale}</p>
      <div className="work-scores">
        {scales.map((k) => (
          <label key={k}>
            {w[k]}
            <select
              value={form[k]}
              className="work-field"
              onChange={(e) => set({ ...form, [k]: Number(e.target.value) })}
            >
              <option value={0} disabled>
                {w.choose}
              </option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p className="text-sm">{w.teacherHint}</p>
      {(['comment', 'recommendation'] as const).map((key) => (
        <label key={key}>
          {w[key]}
          <textarea
            className="work-field"
            rows={3}
            name={key}
            maxLength={800}
            spellCheck={false}
            value={form[key]}
            onChange={(e) => set({ ...form, [key]: e.target.value })}
          />
        </label>
      ))}
      {(contacts(form.comment) || contacts(form.recommendation)) && (
        <p role="alert" className="work-alert">
          {w.unsafe}
        </p>
      )}
      {live && !row.canEndorse ? (
        <p className="work-note">{c.legacy}</p>
      ) : (
        <fieldset className="skill-confirm">
          <legend>{live ? c.mark : c.demoMark}</legend>
          <p>{c.goal}</p>
          {describe(row.key)!.task.develops.map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                value={k}
                checked={marked.includes(k)}
                onChange={(e) => mark(e.target.checked ? [...marked, k] : marked.filter((s) => s !== k))}
              />
              {t.abilities[k]}
            </label>
          ))}
        </fieldset>
      )}
      <div className="work-bar">
        <button
          id="revise"
          className="btn secondary"
          disabled={disabled}
          onClick={() => void review(row.id, form)}
        >
          <Undo2 size={17} />
          {w.revise}
        </button>
        <button
          id="accept"
          className="btn primary"
          disabled={disabled}
          onClick={() => void review(row.id, { ...form, decision: 'completed', endorsed: marked })}
        >
          <Check size={17} />
          {w.accept}
        </button>
      </div>
    </fieldset>
  )
}
function Assessment({ row, all }: { row: Attempt; all: Attempt[] }) {
  const { language, t } = useCopy()
  const { w } = useWork()
  const { short, task } = describe(row.key)!
  const brief = task.content[language]
  const criteria = [...brief.criteria, ...(!short && brief.extraCheck ? [brief.extraCheck] : [])]
  return (
    <article className="brief-main work-assessment">
      <div className="work-bar">
        <span>
          {short ? t.short : t.long} · {w.attempt} {row.revision}
        </span>
        <Flag status={row.feedback?.decision ?? 'submitted'} />
      </div>
      <h2>{brief.title}</h2>
      <p>{brief.description}</p>
      <div className="goal-box">
        <h3>{t.outcome}</h3>
        <p>{brief.result}</p>
      </div>
      <h3>{w.criteria}</h3>
      <ul>
        {criteria.map((c) => (
          <li key={c}>
            <Check size={17} className="mt-1 text-mint" />
            {c}
          </li>
        ))}
      </ul>
      <h3>{w.response}</h3>
      <p className="work-text work-note">{row.answer}</p>
      <History rounds={all} current={row} />
      {row.feedback ? <Report feedback={row.feedback} /> : <ReviewForm row={row} />}
      <Handoff row={row} />
    </article>
  )
}
const filters = ['all', 'submitted', 'revise', 'completed'] as const
function Queue({ rows }: { rows: Attempt[] }) {
  const { language, t } = useCopy()
  const { w } = useWork()
  const [filter, select] = useState<(typeof filters)[number]>('all')
  const [id, open] = useState<string | null>(null)
  const list = latest(rows)
  const item = list.find((r) => r.id === id)
  const filtered = list.filter(
    (r) => filter === 'all' || (r.feedback?.decision ?? 'submitted') === filter,
  )
  function move(next: string | null) {
    open(next)
    document.querySelector('.work-page')?.scrollIntoView()
  }
  return item ? (
    <>
      <button className="work-link mb-3" onClick={() => move(null)}>
        <ArrowLeft size={18} />
        {w.return}
      </button>
      <Assessment row={item} all={rows} key={item.id} />
    </>
  ) : (
    <>
      <p className="text-muted">{w.queued}</p>
      <div className="work-tabs">
        {filters.map((k) => (
          <button key={k} data-filter={k} aria-pressed={filter === k} onClick={() => select(k)}>
            {k === 'all' ? w.all : w.status[k]} ·{' '}
            {list.filter((r) => k === 'all' || (r.feedback?.decision ?? 'submitted') === k).length}
          </button>
        ))}
      </div>
      {filtered.length ? (
        <div className="work-list">
          {filtered.map((row) => {
            const { task, short } = describe(row.key)!
            return (
              <button className="work-row queue-row" key={row.id} onClick={() => move(row.id)}>
                <div>
                  <span className="text-sm text-muted">
                    {short ? t.short : t.long} · {w.attempt} {row.revision} ·{' '}
                    {new Date(row.created).toLocaleString(language === 'ru' ? 'ru-KZ' : 'kk-KZ', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                  <h2>{task.content[language].title}</h2>
                </div>
                <Flag status={row.feedback?.decision ?? 'submitted'} />
                <ChevronRight size={22} className="text-brand" />
              </button>
            )
          })}
        </div>
      ) : (
        <div className="work-empty">
          <Inbox size={34} />
          <p>{list.length ? w.none : w.noQueue}</p>
        </div>
      )}
    </>
  )
}

export function Curator() {
  const { staff, signOut, w } = useWork()
  const exit = useRef(signOut)
  exit.current = signOut
  useEffect(() => {
    if (!live || !staff) return
    let timer = window.setTimeout(signOut, 900000)
    function reset() {
      window.clearTimeout(timer)
      timer = window.setTimeout(signOut, 900000)
    }
    window.addEventListener('pointerdown', reset)
    window.addEventListener('keydown', reset)
    window.addEventListener('pagehide', signOut)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', reset)
      window.removeEventListener('keydown', reset)
      window.removeEventListener('pagehide', signOut)
    }
  }, [staff])
  useEffect(
    () => () => {
      if (live) exit.current()
    },
    [],
  )
  return (
    <div className="library-page">
      <section className="shell work-page">
        <div className="work-bar">
          <h1>{w.panel}</h1>
          {live ? (
            staff && (
              <button className="work-link" onClick={signOut}>
                <LogOut size={17} />
                {w.logout}
              </button>
            )
          ) : (
            <a className="work-link" href="#/works">
              <ArrowLeft size={17} />
              {w.works}
            </a>
          )}
        </div>
        <Mode teacher />
        <Notice />
        {staff ? <Queue rows={staff} /> : <Login />}
      </section>
    </div>
  )
}
