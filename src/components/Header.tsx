import logo from '../assets/qadam.svg?inline'
import { useEffect, useState, useRef } from 'react'
import { Globe2, Menu, UserRound, X } from 'lucide-react'
import { words } from '../work/words'
import type { Language } from '../domain/model'
import type { Section } from '../domain/routes'
import { useCopy } from './Shared'

export function Logo() {
  const { t } = useCopy()
  return (
    <a href="#/" className="logo" aria-label={'QADAM · ' + t.home}>
      <img src={logo} alt="" width="37" height="37" />
      QADAM
    </a>
  )
}

interface Props {
  active?: Section | 'works' | 'curator'
  setLanguage: (value: Language) => void
  profile: () => void
  demo: () => void
}

export function Header({ active, setLanguage, profile, demo }: Props) {
  const { language, t } = useCopy()
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    document.querySelector<HTMLAnchorElement>('#primary a')?.focus()
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        menu.current?.focus()
      }
    }
    document.addEventListener('keydown', dismiss)
    return () => document.removeEventListener('keydown', dismiss)
  }, [open])

  return (
    <header
      className="topbar"
      onBlur={(e) => {
        if (open && e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget))
          setOpen(false)
      }}
    >
      <div className="shell header-inner">
        <div className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <Logo />
          <button className="demo" onClick={demo} aria-label={t.demoTitle}>
            {t.demo}
          </button>
        </div>
        <nav className={'nav-links' + (open ? ' expanded' : '')} aria-label={t.menu} id="primary">
          {(['home', 'tasks', 'works', 'curator'] as const).map((key) => (
            <a
              key={key}
              href={key === 'tasks' ? '#/catalog' : key === 'home' ? '#/' : '#/' + key}
              onClick={() => setOpen(false)}
              aria-current={active === key ? 'location' : undefined}
            >
              {key === 'tasks' ? t.catalogNav : key === 'home' ? t.home : words[language][key]}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <div className="languages" role="group" aria-label={t.lang}>
            <Globe2 className="mr-1 hidden sm:block" size={18} />
            {(['ru', 'kk'] as const).map((lang) => (
              <button
                key={lang}
                lang={lang}
                aria-pressed={language === lang}
                aria-label={lang === 'ru' ? 'Русский' : 'Қазақша'}
                onClick={() => setLanguage(lang)}
              >
                {lang === 'ru' ? 'РУС' : 'ҚАЗ'}
              </button>
            ))}
          </div>
          <button
            className="profile-button"
            aria-label={t.profile}
            onClick={() => {
              setOpen(false)
              profile()
            }}
          >
            <UserRound size={18} strokeWidth={2.2} />
            <span>{t.profile}</span>
          </button>
          <button
            ref={menu}
            className="menu-button"
            aria-expanded={open}
            aria-controls="primary"
            aria-label={open ? t.close : t.menu}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open && <div className="menu-overlay" onClick={() => setOpen(false)} />}
    </header>
  )
}
