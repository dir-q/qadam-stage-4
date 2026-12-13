import { careerCopy } from '../career/copy'
import { PenLine, Sparkles } from 'lucide-react'
import type { Profile } from '../domain/model'
import { recommend } from '../domain/match'
import { trials } from '../data/trials'
import { TestLabel, useCopy } from '../components/Shared'
import { Trial, Formula } from '../components/Trial'
import type { Favorites } from '../components/Trial'

interface Props {
  profile: Profile
  edit: () => void
  favorites: Favorites
}

export function Results({ profile, edit, favorites }: Props) {
  const { t, language } = useCopy()
  const matches = recommend(profile, trials)
  return (
    <div className="library-page">
      <section className="results shell">
        <div className="library-heading">
          <div>
            <span className="inline-flex items-center gap-2 text-brand font-bold mb-2">
              <Sparkles size={20} />
              {t.summary}
            </span>
            <h1>{t.results}</h1>
            <p>{t.introDetail}</p>
          </div>
          <button className="btn secondary" onClick={edit}>
            <PenLine size={18} />
            {t.change}
          </button>
        </div>
        <div className="answer-tags">
          {profile.interests.map((field) => (
            <span key={field}>{t.fields[field]}</span>
          ))}
          {profile.level && <span>{t.levels[profile.level]}</span>}
          <span>
            {profile.minutes} {t.min}
          </span>
        </div>
        <Formula />
        {matches.length ? (
          <div className="trials-grid">
            {matches.map((match) => (
              <Trial
                key={match.task.id}
                profile={profile}
                match={match}
                favorites={favorites}
                recommended
              />
            ))}
          </div>
        ) : (
          <p>{t.noResults}</p>
        )}
        <div className="results-end">
          <p>
            <TestLabel /> {t.aboutDemo}
          </p>
          <a href="#/catalog" className="btn primary">
            {t.showAll}
          </a>
          <a href="#/works/roadmap" className="btn secondary">
            {careerCopy[language].roadmap}
          </a>
        </div>
      </section>
    </div>
  )
}
