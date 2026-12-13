import { Bookmark, ChartNoAxesColumn, ChevronDown, Sparkles } from 'lucide-react'
import { weights } from '../domain/match'
import type { Match, Profile, Skill, Task } from '../domain/model'
import { taskUrl } from '../domain/routes'
import { Art, Duration, useCopy } from './Shared'

export type Favorites = { ids: readonly string[]; toggle: (id: string) => void }

export function BookmarkButton({ task, favorites }: { task: Task; favorites: Favorites }) {
  const { language, t } = useCopy()
  const active = favorites.ids.includes(task.id)
  return (
    <button
      type="button"
      className="bookmark-button"
      aria-pressed={active}
      aria-label={(active ? t.remove : t.save) + ' · ' + task.content[language].title}
      title={active ? t.remove : t.save}
      onClick={() => favorites.toggle(task.id)}
    >
      <Bookmark size={20} fill={active ? 'currentColor' : 'none'} />
    </button>
  )
}

export function Difficulty({ task }: { task: Task }) {
  const { t } = useCopy()
  return (
    <span className="inline-flex gap-1.5 items-center text-sm font-semibold">
      <ChartNoAxesColumn size={17} />
      {t.levels[task.level]}
    </span>
  )
}

export function Score({ value }: { value: number }) {
  const { t } = useCopy()
  return (
    <span className="score-badge" title={t.index} aria-label={t.index + ' ' + value + ' / 100'}>
      <svg className="score-ring" viewBox="0 0 28 28" aria-hidden="true">
        <circle cx="14" cy="14" r="11" fill="none" stroke="#ccebe5" strokeWidth="3.5" />
        <circle
          cx="14"
          cy="14"
          r="11"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray={value + ' 100'}
          transform="rotate(-90 14 14)"
        />
      </svg>
      <b>{value}</b>
      <span>/ 100</span>
    </span>
  )
}

export function Skills({ task }: { task: Task }) {
  const { t } = useCopy()
  const format = (list: readonly Skill[]) => list.map((x) => t.abilities[x].toLowerCase()).join(', ')
  return (
    <dl className="skill-lines">
      <div>
        <dt>{t.needs}</dt>
        <dd>{format(task.skills)}</dd>
      </div>
      <div>
        <dt>{t.learn}</dt>
        <dd>{format(task.develops)}</dd>
      </div>
    </dl>
  )
}

export function Explanation({ match, profile }: { match: Match; profile: Profile }) {
  const { t } = useCopy()
  const { points, interest, matched, task } = match
  const reasons = {
    interests: interest
      ? (interest === task.field ? t.primaryMatch : t.relatedMatch) + ' · ' + t.fields[interest]
      : t.otherMatch + ' · ' + t.fields[task.field],
    skills: matched.length
      ? matched.map((i) => t.abilities[i]).join(', ')
      : profile.skills.length
        ? t.learnSkills
        : t.noSkill,
    level: !profile.level
      ? t.noLevel
      : (points.level === weights.level ? t.sameLevel : points.level ? t.nearLevel : t.different) +
        ' · ' +
        t.levels[task.level],
    time: points.time ? t.enough : t.shortTime,
  }
  return (
    <div className="reason-box">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">{t.why}</h3>
        <Score value={match.score} />
      </div>
      <ul>
        {(Object.keys(weights) as (keyof typeof weights)[]).map((key) => (
          <li key={key}>
            <span>{reasons[key]}</span>
            <strong>
              {points[key]} / {weights[key]}
            </strong>
          </li>
        ))}
      </ul>
      {match.compact && (
        <p className="text-mint font-semibold text-sm">
          {t.short} · {match.minutes} {t.min}
        </p>
      )}
    </div>
  )
}

export function Formula() {
  const { t } = useCopy()
  return (
    <div className="formula">
      <p>{t.scoreInfo}</p>
      <details>
        <summary>
          <span className="inline-flex items-center gap-2">
            <Sparkles size={17} />
            {t.formula}
          </span>
          <ChevronDown size={18} />
        </summary>
        <p>{t.math}</p>
      </details>
    </div>
  )
}

type Props = { match: Match; profile: Profile | null; favorites: Favorites; recommended?: boolean }
export function Trial({ match, profile, favorites, recommended = false }: Props) {
  const { t, language } = useCopy()
  const { task } = match
  const text = task.content[language]
  return (
    <article className={'trial ' + task.field + (recommended ? ' result-card' : '')} data-id={task.id}>
      <div className="trial-top">
        <div className="trial-category">
          <span className="category">{t.fields[task.field]}</span>
          <span className="demo-text">{task.organization?.name[language] ?? t.demo}</span>
        </div>
        <Art field={task.field} />
        <BookmarkButton task={task} favorites={favorites} />
      </div>
      <div className="trial-body">
        <div className="trial-meta">
          <Duration minutes={recommended ? match.minutes : task.minutes} />
          <Difficulty task={task} />
        </div>
        <p className="trial-role">{text.role}</p>
        <h2>
          <a href={taskUrl(task.id) + (recommended && match.compact ? '/short' : '')}>{text.title}</a>
        </h2>
        <p className="trial-desc">{text.description}</p>
        {profile && recommended && (
          <>
            <Explanation profile={profile} match={match} />
            <Skills task={task} />
          </>
        )}
        {!recommended && profile && (
          <details className="mini-why">
            <summary>
              {t.why}
              <ChevronDown size={17} />
            </summary>
            <Explanation match={match} profile={profile} />
            <Skills task={task} />
          </details>
        )}
        <div className="trial-bottom">
          {profile && !recommended && <Score value={match.score} />}
          <a
            className={'btn ' + (recommended ? 'primary' : 'secondary')}
            href={taskUrl(task.id) + (recommended && match.compact ? '/short' : '')}
          >
            {recommended ? t.open : t.details}
          </a>
        </div>
      </div>
    </article>
  )
}
