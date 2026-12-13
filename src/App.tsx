import { careerCopy } from './career/copy'
import { useEffect, useLayoutEffect, useState } from 'react'
import notices from '../docs/THIRD-PARTY.txt?raw'
import { Catalog } from './pages/Catalog'
import { TaskPage, Unavailable } from './pages/TaskPage'
import { defaults } from './domain/catalog'
import { trials } from './data/trials'
import { evaluate } from './domain/match'
import './catalog.css'
import { textFor, words } from './work/words'
import { WorkProvider } from './work/Provider'
import { Works } from './work/Works'
import { Curator } from './work/Curator'
import { emptyDraft, nextStep } from './domain/model'
import type { Draft, Session, Task } from './domain/model'
import { parseRoute, sectionUrl, stepUrl } from './domain/routes'
import { load, persist } from './domain/storage'
import { Header, Logo } from './components/Header'
import { ProfilePanel, TaskPanel } from './components/Panels'
import { LanguageContext, Modal } from './components/Shared'
import { Home } from './pages/Home'
import { Onboarding } from './pages/Onboarding'
import { Results } from './pages/Results'

type Panel = 'demo' | 'profile' | { task: Task; compact: boolean } | null

export default function App() {
  const [session, setSession] = useState(load)
  const [filters, setFilters] = useState(defaults)
  const [local, setLocal] = useState(true)
  const [hash, setHash] = useState(window.location.hash)
  const [panel, setPanel] = useState<Panel>(null)
  const { draft, profile, language } = session
  const t = textFor(language)
  const page = parseRoute(hash, session)
  const section = page.kind === 'home' ? page.section : undefined
  const task = page.kind === 'task' ? trials.find((item) => item.id === page.id) : undefined
  const match = task ? evaluate(profile, task) : null
  const url =
    page.kind === 'home'
      ? sectionUrl(page.section)
      : page.kind === 'onboarding'
        ? stepUrl(page.step)
        : hash
  const heading =
    page.kind === 'works' && page.tab
      ? careerCopy[language][page.tab]
      : page.kind === 'works' || page.kind === 'curator'
        ? words[language][page.kind]
        : page.kind === 'home'
          ? t.title
          : page.kind === 'results'
            ? t.summary
            : page.kind === 'catalog'
              ? t.catalog
              : page.kind === 'onboarding'
                ? t.wizard
                : (match?.task.content[language].title ?? t.notFound)

  useEffect(() => {
    setLocal(persist(session))
  }, [session])
  useEffect(() => {
    document.documentElement.lang = language
    document.title = 'QADAM · ' + heading
  }, [language, heading])

  useEffect(() => {
    function sync() {
      setHash(window.location.hash)
      setPanel(null)
    }
    // Повторное нажатие той же ссылки тоже возвращает к нужному разделу.
    function sameAnchor(event: MouseEvent) {
      if (!(event.target instanceof Element)) return
      const link = event.target.closest('a')
      if (link && link.hash === window.location.hash && link.hash) {
        const page = link.hash.slice(2) || 'home'
        document.getElementById(page)?.scrollIntoView()
      }
    }
    window.addEventListener('hashchange', sync)
    document.addEventListener('click', sameAnchor)
    return () => {
      window.removeEventListener('hashchange', sync)
      document.removeEventListener('click', sameAnchor)
    }
  }, [])
  useLayoutEffect(() => {
    if (hash !== url && window.location.hash === hash && hash) {
      history.replaceState(null, '', url)
      setHash(url)
    }
    const target = document.getElementById(section ?? 'main')
    if (section && section !== 'home') target?.scrollIntoView()
    else window.scrollTo(0, 0)
    document.getElementById('main')?.focus({ preventScroll: true })
  }, [url, section, hash])

  function change(patch: Partial<Session>) {
    setSession((prev) => ({ ...prev, ...patch }))
  }
  function navigate(to: string) {
    setPanel(null)
    setHash(to)
    window.location.hash = to
  }
  function edit() {
    const value: Draft = draft ?? profile ?? emptyDraft()
    if (!draft) change({ draft: value })
    navigate(stepUrl(draft ? nextStep(draft) : 'interests'))
  }
  function start() {
    if (draft || !profile) edit()
    else navigate('#/results')
  }
  function erase() {
    setFilters(defaults)
    change({ profile: null, draft: null, favorites: [] })
    navigate('#/')
  }
  const favorites = {
    ids: session.favorites,
    toggle: (id: string) => {
      setSession((prev) => ({
        ...prev,
        favorites: prev.favorites.includes(id)
          ? prev.favorites.filter((f) => f !== id)
          : [...prev.favorites, id],
      }))
    },
  }
  function openSaved() {
    setFilters({ ...defaults, favoritesOnly: true })
    navigate('#/catalog')
  }
  const close = () => setPanel(null)
  const view = (task: Task, compact = false) => setPanel({ task, compact })

  return (
    <LanguageContext.Provider value={language}>
      <WorkProvider>
        <a
          href="#main"
          className="skip"
          onClick={(e) => {
            e.preventDefault()
            document.getElementById('main')?.focus()
          }}
        >
          {t.skip}
        </a>
        <Header
          active={
            section ??
            (page.kind === 'catalog' || page.kind === 'task'
              ? 'tasks'
              : page.kind === 'works' || page.kind === 'curator'
                ? page.kind
                : undefined)
          }
          setLanguage={(language) => change({ language })}
          profile={() => setPanel('profile')}
          demo={() => setPanel('demo')}
        />
        {!local && (
          <p role="alert" className="bg-amber-50 text-amber-950 p-3 text-center text-sm">
            {t.noStorage}
          </p>
        )}
        <main id="main" tabIndex={-1}>
          {page.kind === 'works' && <Works profile={profile} edit={edit} tab={page.tab ?? 'work'} />}
          {page.kind === 'curator' && <Curator />}
          {page.kind === 'home' && (
            <Home action={draft ? t.resume : profile ? t.summary : t.pick} start={start} view={view} />
          )}
          {page.kind === 'onboarding' && (
            <Onboarding
              step={page.step}
              local={local}
              draft={draft ?? profile ?? emptyDraft()}
              update={(draft) => change({ draft })}
              finish={(profile) => {
                change({ profile, draft: null })
                navigate('#/results')
              }}
            />
          )}
          {page.kind === 'results' && profile && (
            <Results profile={profile} edit={edit} favorites={favorites} />
          )}
          {page.kind === 'catalog' && (
            <Catalog
              profile={profile}
              favorites={favorites}
              filters={filters}
              change={setFilters}
              start={edit}
            />
          )}
          {page.kind === 'task' && match && (
            <TaskPage
              key={url}
              match={match}
              started={page.started}
              compact={page.compact}
              profile={profile}
              favorites={favorites}
            />
          )}
          {(page.kind === 'unavailable' || (page.kind === 'task' && !match)) && <Unavailable />}
        </main>
        <footer>
          <div className="shell flex flex-wrap items-center justify-between gap-4 py-7">
            <Logo />
            <a className="work-link" href="#/how">
              {t.how}
            </a>
            <a className="work-link" href="#/questions">
              {t.questions}
            </a>
            <button
              className="text-sm font-semibold text-muted hover:text-brand"
              onClick={() => setPanel('demo')}
            >
              {t.demoTitle} · {t.test}
            </button>
          </div>
        </footer>
        {panel === 'demo' && (
          <Modal title={t.demoTitle} close={close}>
            <p className="leading-relaxed text-muted">{t.demoInfo}</p>
            <p className="leading-relaxed text-muted mt-4">{local ? t.onDevice : t.noStorage}</p>
            <details className="border-none">
              <summary className="text-base text-brand">{t.licenses}</summary>
              <pre lang="en" className="whitespace-pre-wrap break-words text-sm">
                {notices}
              </pre>
            </details>
          </Modal>
        )}
        {panel === 'profile' && (
          <ProfilePanel
            openSaved={openSaved}
            session={session}
            close={close}
            start={edit}
            erase={erase}
            local={local}
          />
        )}
        {panel && typeof panel === 'object' && <TaskPanel {...panel} close={close} />}
      </WorkProvider>
    </LanguageContext.Provider>
  )
}
