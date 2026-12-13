import { Bookmark, ChevronDown, RotateCcw, Search, SearchX, Sparkles, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { defaults, selectTasks } from '../domain/catalog'
import type { Filters } from '../domain/catalog'
import { fields, levels, times } from '../domain/model'
import type { Profile } from '../domain/model'
import { trials } from '../data/trials'
import { TestLabel, useCopy } from '../components/Shared'
import { Trial, Formula } from '../components/Trial'
import type { Favorites } from '../components/Trial'

interface Props {
  profile: Profile | null
  favorites: Favorites
  filters: Filters
  change: (next: Filters) => void
  start: () => void
}

function Choice({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  children: ReactNode
}) {
  return (
    <label className="filter-select">
      <span>{label}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </label>
  )
}

export function Catalog({ profile, favorites, filters, change, start }: Props) {
  const { language, t } = useCopy()
  const update = (patch: Partial<Filters>) => change({ ...filters, ...patch })
  const results = selectTasks(trials, profile, filters, language, favorites.ids)
  const noSaved = filters.favoritesOnly && !favorites.ids.length
  return (
    <div className="library-page">
      <section className="shell">
        <div className="library-heading">
          <div>
            <h1>{t.catalog}</h1>
            <p>
              <TestLabel /> {t.aboutDemo}
            </p>
          </div>
          {profile ? (
            <a className="btn primary" href="#/results">
              <Sparkles size={19} />
              {t.summary}
            </a>
          ) : (
            <button className="btn primary" onClick={start}>
              <Sparkles size={19} />
              {t.pick}
            </button>
          )}
        </div>
        {profile ? <Formula /> : <p className="text-muted mb-5">{t.noProfile}</p>}
        <div className="filter-panel">
          <div className="search-row">
            <div className="search-box">
              <Search size={20} />
              <input
                type="search"
                autoComplete="off"
                maxLength={120}
                aria-label={t.search}
                placeholder={t.search}
                value={filters.query}
                onChange={(e) => update({ query: e.target.value })}
              />
              {filters.query && (
                <button onClick={() => update({ query: '' })} aria-label={t.clearSearch}>
                  <X size={18} />
                </button>
              )}
            </div>
            <button
              className="saved-filter"
              aria-pressed={filters.favoritesOnly}
              onClick={() => update({ favoritesOnly: !filters.favoritesOnly })}
            >
              <Bookmark size={18} fill={filters.favoritesOnly ? 'currentColor' : 'none'} />
              {t.saved}
              <span>{favorites.ids.length}</span>
            </button>
          </div>
          <div className="filter-grid">
            <Choice
              label={t.fieldLabel}
              value={filters.field}
              onChange={(value) => update({ field: fields.find((x) => x === value) ?? '' })}
            >
              <option value="">{t.anyField}</option>
              {fields.map((field) => (
                <option key={field} value={field}>
                  {t.fields[field]}
                </option>
              ))}
            </Choice>
            <Choice
              label={t.levelLabel}
              value={filters.level}
              onChange={(value) => update({ level: levels.find((x) => x === value) ?? '' })}
            >
              <option value="">{t.anyLevel}</option>
              {levels.map((l) => (
                <option key={l} value={l}>
                  {t.levels[l]}
                </option>
              ))}
            </Choice>
            <Choice
              label={t.available}
              value={String(filters.time)}
              onChange={(value) => update({ time: times.find((x) => x === Number(value)) ?? 0 })}
            >
              <option value="0">{t.anyTime}</option>
              {times.map((time) => (
                <option key={time} value={time}>
                  {t.atMost} {time} {t.min}
                </option>
              ))}
            </Choice>
            <Choice
              label={t.sort}
              value={filters.order}
              onChange={(value) =>
                update({ order: value === 'time' || value === 'title' ? value : 'match' })
              }
            >
              <option value="match">{profile ? t.byScore : t.standard}</option>
              <option value="time">{t.byTime}</option>
              <option value="title">{t.byTitle}</option>
            </Choice>
          </div>
        </div>
        <div className="found-row">
          <span role="status">
            {t.found} <b>{results.length}</b>
          </span>
          <button className="text-button text-brand" onClick={() => change(defaults)}>
            <RotateCcw size={16} />
            {t.reset}
          </button>
        </div>
        {results.length ? (
          <div className="trials-grid">
            {results.map((match) => (
              <Trial key={match.task.id} match={match} profile={profile} favorites={favorites} />
            ))}
          </div>
        ) : (
          <div className="empty-results">
            {noSaved ? <Bookmark size={36} /> : <SearchX size={36} />}
            <h2>{noSaved ? t.emptySaved : t.noResults}</h2>
            <p>{noSaved ? t.savedHint : t.emptyHint}</p>
            <button className="btn secondary" onClick={() => change(defaults)}>
              {t.showAll}
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
