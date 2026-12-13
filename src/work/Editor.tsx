import { careerCopy } from '../career/copy'
import { useEffect, useState } from 'react'
import { ArrowRight, CheckCheck, ChevronRight, Send, ShieldCheck } from 'lucide-react'
import {
  canSubmit,
  contacts,
  editable,
  last,
  maximum,
  newDraft,
  progress,
  stateOf,
  type Draft,
} from '../domain/work'
import { useCopy } from '../components/Shared'
import { Flag, History, Meter, Mode, Notice, Report } from './Common'
import { useWork } from './Provider'
import { live } from './config'

interface Props {
  workKey: string
  description: string
  instructions: string[]
  result: string
  criteria: string[]
}
export function Editor({ workKey: key, description, instructions, result, criteria }: Props) {
  const { t, language } = useCopy()
  const { w, ready, data, saved, edit, submit, busy, refresh } = useWork()
  const prev = last(data.rounds, key),
    draft = data.drafts[key]
  const [unsafe, setUnsafe] = useState<string | null>(null)
  const [consent, setConsent] = useState(false)
  const canEdit = editable(prev)
  const d = draft ?? newDraft(prev)
  const status = stateOf(draft, prev)
  useEffect(() => {
    if (ready && canEdit && !draft) edit(key, newDraft(prev))
  }, [ready, canEdit, draft, prev, key])
  useEffect(() => {
    setConsent(false)
    setUnsafe(null)
  }, [prev?.id])
  function patch(value: Partial<Draft>) {
    const next = { ...d, ...value }
    if (value.answer !== undefined) {
      if (contacts(value.answer)) {
        setUnsafe(value.answer)
        return
      }
      setUnsafe(null)
    }
    edit(key, next)
  }
  const valid = canEdit && unsafe === null && canSubmit(key, d, prev)
  return (
    <article className="brief-main work-editor">
      <Notice />
      <Mode />
      {!ready ? (
        <button className="btn secondary mt-4" disabled={busy} onClick={refresh}>
          {busy ? w.loading : w.retry}
        </button>
      ) : (
        <>
          <div className="work-bar">
            <Flag status={status} />
            <span>
              {w.attempt} {canEdit ? d.revision : prev?.revision}
            </span>
          </div>
          {prev?.feedback && <Report feedback={prev.feedback} />}
          {prev?.confirmed && <div className="work-mode">{w.verified}</div>}
          {canEdit ? (
            <fieldset disabled={busy}>
              <Meter value={progress(key, unsafe === null ? d : { ...d, answer: '' }, prev)} />
              <h2>{t.stepsTitle}</h2>
              <p>{description}</p>
              <div className="work-step">
                <div className="work-bar">
                  <strong>
                    {d.step < instructions.length
                      ? w.step + ' ' + (d.step + 1) + ' / ' + instructions.length
                      : w.check}
                  </strong>
                  <div className="work-dots">
                    {[...instructions, w.check].map((_, i) => (
                      <button
                        key={i}
                        aria-label={i === instructions.length ? w.check : w.step + ' ' + (i + 1)}
                        aria-current={i === d.step ? 'step' : undefined}
                        onClick={() => patch({ step: i })}
                      >
                        {i === instructions.length ? <CheckCheck size={16} /> : i + 1}
                      </button>
                    ))}
                  </div>
                </div>
                <p>{instructions[d.step] ?? w.needs}</p>
                <div className="work-bar">
                  <button
                    className="work-link"
                    disabled={!d.step}
                    onClick={() => patch({ step: d.step - 1 })}
                  >
                    {w.prev}
                  </button>
                  {d.step < instructions.length && (
                    <button className="work-link" onClick={() => patch({ step: d.step + 1 })}>
                      {d.step === instructions.length - 1 ? w.check : w.next}
                      <ChevronRight size={17} />
                    </button>
                  )}
                </div>
              </div>
              <div className="goal-box">
                <h3>{t.outcome}</h3>
                <p>{result}</p>
              </div>
              <h3>
                <label htmlFor="work-answer">{w.answer}</label>
              </h3>
              <p className="text-sm" id="work-safety">
                {w.privacy}
              </p>
              <textarea
                id="work-answer"
                className="work-field"
                rows={7}
                maxLength={maximum}
                autoComplete="off"
                spellCheck={false}
                value={unsafe ?? d.answer}
                onChange={(e) => patch({ answer: e.target.value })}
                placeholder={w.hint}
                aria-describedby="work-safety"
                aria-invalid={unsafe !== null}
              />
              <div className="work-bar work-counter">
                {unsafe !== null ? (
                  <span role="alert" className="text-red-800">
                    {w.unsafe}
                  </span>
                ) : saved ? (
                  <span>
                    <CheckCheck size={17} />
                    {w.local}
                  </span>
                ) : (
                  <span>{w.volatile}</span>
                )}
                <span>
                  {(unsafe ?? d.answer).length} / {maximum}
                </span>
              </div>
              <h3>{t.review}</h3>
              <ul className="review-list">
                {criteria.map((criterion, i) => (
                  <li key={i}>
                    <label>
                      <input
                        type="checkbox"
                        checked={d.checked.includes(i)}
                        onChange={(e) =>
                          patch({
                            checked: e.target.checked
                              ? [...d.checked, i]
                              : d.checked.filter((x) => x !== i),
                          })
                        }
                      />
                      {criterion}
                    </label>
                  </li>
                ))}
              </ul>
              <p role="status" className="self-status">
                {d.checked.length === criteria.length
                  ? t.doneSelf
                  : t.progress + ' ' + d.checked.length + ' / ' + criteria.length}
              </p>
              <div className="work-send">
                {live && (
                  <>
                    <p>{w.draftOnly}</p>
                    <label className="work-consent">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                      />
                      {w.consent}
                    </label>
                  </>
                )}
                {!valid && <p>{w.needs}</p>}
                <button
                  className="btn primary w-full"
                  id="send-work"
                  disabled={!valid || busy}
                  onClick={() => {
                    void submit(key, consent).then(() =>
                      document.querySelector('.work-editor')?.scrollIntoView(),
                    )
                  }}
                >
                  <Send size={18} />
                  {prev ? w.again : live ? w.send : w.demoSend}
                </button>
              </div>
            </fieldset>
          ) : (
            <>
              <p className="work-note">{status === 'submitted' ? w.sent : w.thanks}</p>
              {!live && status === 'submitted' && (
                <a className="btn primary mt-4" href="#/curator">
                  {w.simulate}
                  <ArrowRight size={18} />
                </a>
              )}
              <h3>{w.answer}</h3>
              <p className="work-text">{prev?.answer}</p>
              <details>
                <summary>{t.stepsTitle}</summary>
                <p>{description}</p>
                <ol>
                  {instructions.map((s, i) => (
                    <li key={i}>
                      <span>{i + 1}</span>
                      {s}
                    </li>
                  ))}
                </ol>
                <p>{result}</p>
                <h3>{t.review}</h3>
                <ul>
                  {criteria.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </details>
            </>
          )}
          {prev?.feedback && (
            <a className="btn secondary mt-4" href="#/works/passport">
              {careerCopy[language].passport}
              <ArrowRight size={18} />
            </a>
          )}
          {prev && <History rounds={data.rounds} current={prev} />}
          <h3>
            <ShieldCheck size={19} />
            {t.interaction}
          </h3>
          <p>{t.rules}</p>
          <a className="work-link mt-4" href="#/works">
            {w.return}
            <ArrowRight size={18} />
          </a>
        </>
      )}
    </article>
  )
}
