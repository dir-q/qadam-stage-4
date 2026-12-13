import {
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  Clock3,
  Coffee,
  ListChecks,
  NotebookPen,
  PencilRuler,
  Puzzle,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Art, useCopy } from '../components/Shared'
import { complete, fields, levels, limit, skills, steps, times, toggle } from '../domain/model'
import type { Draft, Step, Profile } from '../domain/model'
import { stepUrl } from '../domain/routes'

const icons = {
  logic: Puzzle,
  draw: PencilRuler,
  write: NotebookPen,
  research: Search,
  numbers: ChartNoAxesCombined,
  plan: ListChecks,
}
const clocks = [Coffee, BookOpen, CalendarDays]

interface Props {
  step: Step
  draft: Draft
  update: (draft: Draft) => void
  finish: (profile: Profile) => void
  local: boolean
}

function CheckMark({ selected }: { selected: boolean }) {
  return <span className="check-mark">{selected && <Check size={15} strokeWidth={3} />}</span>
}

export function Onboarding({ step, draft, update, finish, local }: Props) {
  const { t } = useCopy()
  const index = steps.indexOf(step)
  const { interests, minutes } = draft
  const selectedSkills = draft.skills ?? []
  const unsure = draft.skills?.length === 0
  const count = step === 'interests' ? interests.length : selectedSkills.length
  const ready = [!!interests.length, draft.skills !== null, !!minutes][index]

  function advance() {
    if (!ready) return
    if (step !== 'time') {
      window.location.hash = stepUrl(steps[index + 1])
    } else {
      const profile = complete(draft)
      if (profile) finish(profile)
    }
  }

  return (
    <div className="page-bg">
      <section className="wizard page-card">
        <div className="flex items-center justify-between gap-3 font-bold text-brand text-sm">
          <span>
            {t.step} {index + 1} {t.of} 3
          </span>
          <span>{t.stages[index]}</span>
        </div>
        <div className="step-meter" aria-hidden="true">
          {steps.map((key, i) => (
            <span key={key} className={i <= index ? 'filled' : ''} />
          ))}
        </div>
        <div key={step} className="enter">
          <h1 className="page-heading" id="prompt">
            {t.prompts[index]}
          </h1>
          <p className="text-muted mt-2">{t.hints[index]}</p>
          <div className={'choices ' + step} role="group" aria-labelledby="prompt">
            {step === 'interests' &&
              fields.map((field) => {
                const selected = interests.includes(field)
                return (
                  <button
                    key={field}
                    className={'option ' + field}
                    aria-pressed={selected}
                    disabled={!selected && count === limit}
                    onClick={() => update({ ...draft, interests: toggle(interests, field) })}
                  >
                    <CheckMark selected={selected} />
                    <Art field={field} />
                    {t.fields[field]}
                  </button>
                )
              })}
            {step === 'skills' &&
              skills.map((skill) => {
                const Icon = icons[skill]
                const selected = selectedSkills.includes(skill)
                return (
                  <button
                    key={skill}
                    className="option"
                    aria-pressed={selected}
                    disabled={!selected && count === limit}
                    onClick={() => {
                      const values = toggle(selectedSkills, skill)
                      update({ ...draft, skills: values.length ? values : null })
                    }}
                  >
                    <Icon size={28} className="text-brand" />
                    {t.abilities[skill]}
                    <CheckMark selected={selected} />
                  </button>
                )
              })}
            {step === 'time' &&
              times.map((time, i) => {
                const Icon = clocks[i]
                return (
                  <button
                    key={time}
                    className="option"
                    aria-pressed={minutes === time}
                    onClick={() => update({ ...draft, minutes: time })}
                  >
                    <Icon size={30} className="text-brand" />
                    <span>{time === 60 ? t.hour : time + ' ' + t.min}</span>
                    <span className="font-medium text-sm text-muted">{t.timeText[i]}</span>
                    <CheckMark selected={minutes === time} />
                  </button>
                )
              })}
          </div>
          {step === 'skills' && (
            <button
              className="unsure"
              aria-pressed={unsure}
              onClick={() => update({ ...draft, skills: unsure ? null : [] })}
            >
              <CheckMark selected={unsure} />
              {t.unknown}
            </button>
          )}
          <p role="status" className="mt-4 text-sm text-muted font-semibold">
            {step === 'time' ? (
              <span className="inline-flex items-center gap-2">
                <Clock3 size={16} />
                {t.single}
              </span>
            ) : (
              <>
                {t.count} {count} / {limit}{' '}
                {count === limit && <span className="ml-2">{t.atLimit}</span>}
              </>
            )}
          </p>
          {step === 'skills' && (
            <fieldset className="level-choice">
              <legend>{t.levelPrompt}</legend>
              <div>
                <button
                  aria-pressed={!draft.level}
                  onClick={() => update({ ...draft, level: undefined })}
                >
                  {t.unset}
                </button>
                {levels.map((level) => (
                  <button
                    key={level}
                    aria-pressed={draft.level === level}
                    onClick={() => update({ ...draft, level })}
                  >
                    {t.levels[level]}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </div>
        <div className="wizard-actions">
          <a className="btn secondary" href={index === 0 ? '#/' : stepUrl(steps[index - 1])}>
            {t.back}
          </a>
          <button className="btn primary" onClick={advance} disabled={!ready}>
            {step === 'time' ? (
              <>
                <Sparkles size={19} />
                {t.show}
              </>
            ) : (
              t.forward
            )}
          </button>
        </div>
      </section>
      {local && (
        <p className="safe justify-center px-5">
          <ShieldCheck className="text-mint shrink-0" size={17} />
          {t.onDevice}
        </p>
      )}
    </div>
  )
}
