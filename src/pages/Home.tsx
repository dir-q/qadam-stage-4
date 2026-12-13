import heroSmall from '../assets/art/oral-640.webp'
import heroLarge from '../assets/art/oral-1280.webp'
import { useRef } from 'react'
import {
  BookOpenCheck,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  Compass,
  MapPin,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { isEligible } from '../domain/safety'
import { examples } from '../data/tasks'
import type { Task } from '../domain/model'
import { Art, Duration, TestLabel, useCopy } from '../components/Shared'

interface Props {
  start: () => void
  action: string
  view: (task: Task) => void
}

function HeroArt() {
  return (
    <div className="hero-art" aria-hidden="true">
      <picture>
        <source media="(max-width: 600px)" srcSet={heroSmall} />
        <img
          alt=""
          src={heroSmall}
          srcSet={heroSmall + ' 640w, ' + heroLarge + ' 1280w'}
          sizes="(max-width: 760px) 90vw, (max-width: 1250px) 50vw, 655px"
          fetchPriority="high"
          width="1280"
          height="969"
        />
      </picture>
      <svg viewBox="0 0 150 110" className="plane" fill="none">
        <path
          d="M6 93C40 100 76 65 55 59C26 51 47 112 104 48"
          stroke="#736af0"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray="5 7"
        />
        <path d="m76 31 66-24-23 57-15-20-11 8 1-14z" fill="#6459ed" />
        <path d="m94 38 48-31-38 37-11 8z" fill="#b6b0ff" />
        <path d="m103 43-10 9 5-11 44-34z" fill="#33289e" />
      </svg>
    </div>
  )
}

function Samples({ view }: Pick<Props, 'view'>) {
  const { t, language } = useCopy()
  const list = useRef<HTMLDivElement>(null)
  function move(direction: number) {
    const node = list.current!
    const cards = node.querySelectorAll('button')
    const stride = cards[1].offsetLeft - cards[0].offsetLeft
    const end = node.scrollWidth - node.clientWidth
    let left = (Math.round(node.scrollLeft / stride) + direction) * stride
    if (direction > 0 && node.scrollLeft >= end - 2) left = 0
    if (direction < 0 && node.scrollLeft <= 2) left = end
    node.scrollTo({
      left,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
  }
  return (
    <section id="tasks" className="samples" aria-labelledby="examples-label">
      <div className="shell">
        <div className="section-heading">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h2 id="examples-label">{t.examples}</h2>
            <TestLabel />
          </div>
          <div className="flex shrink-0 gap-2.5">
            <button className="icon-button" onClick={() => move(-1)} aria-label={t.prev}>
              <ChevronLeft size={21} />
            </button>
            <button className="icon-button" onClick={() => move(1)} aria-label={t.next}>
              <ChevronRight size={21} />
            </button>
          </div>
        </div>
        <div className="samples-list" ref={list}>
          {examples
            .filter(isEligible)
            .slice(0, 6)
            .map((task) => (
              <button
                key={task.id}
                onClick={() => view(task)}
                className={'sample ' + task.field}
                aria-haspopup="dialog"
              >
                <span className="category">{t.fields[task.field]}</span>
                <strong>{task.content[language].title}</strong>
                <Duration minutes={task.minutes} />
                <Art field={task.field} />
              </button>
            ))}
        </div>
        <div className="mt-5 text-center">
          <a className="text-button text-brand" href="#/catalog">
            {t.showAll}
          </a>
        </div>
      </div>
    </section>
  )
}

export function Home({ start, action, view }: Props) {
  const { t } = useCopy()
  return (
    <>
      <section id="home" className="hero shell">
        <div className="hero-copy">
          <div className="location">
            <MapPin size={17} strokeWidth={2.3} />
            {t.location}
            <span className="mx-1 h-1 w-1 rounded-full bg-current opacity-60" />
            {t.age}
          </div>
          <h1>
            {t.slogan.slice(0, 2).map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
            <span className="relative text-brand">
              {t.slogan[2]}
              <svg
                viewBox="0 0 330 20"
                fill="none"
                className="underline-art"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M3 16C60 2 214 -4 321 10Q335 14 325 16C219 9 98 11 6 20Q-3 21 3 16Z"
                  fill="#19c4b0"
                />
              </svg>
            </span>
          </h1>
          <p className="intro">{t.intro}</p>
          <div className="hero-actions">
            <button className="btn primary" onClick={start}>
              <Sparkles size={20} />
              {action}
            </button>
            <a className="btn secondary" href="#/catalog">
              {t.browse}
            </a>
          </div>
          <p className="safe">
            <ShieldCheck size={17} className="text-mint shrink-0" />
            {t.privacy}
          </p>
        </div>
        <HeroArt />
      </section>
      <Samples view={view} />
      <section id="how" className="shell how">
        <h2>{t.how}</h2>
        <div className="mt-8 grid gap-7 md:grid-cols-3 md:gap-12">
          {[SlidersHorizontal, Compass, BookOpenCheck].map((Icon, i) => (
            <article key={i}>
              <div className="how-icon">
                <Icon size={25} />
              </div>
              <h3 className="mt-4 text-xl font-extrabold tracking-tight">{t.whySteps[i][0]}</h3>
              <p className="mt-2 text-muted leading-relaxed">{t.whySteps[i][1]}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="shell questions" id="questions">
        <div>
          <h2>{t.questions}</h2>
          <button className="btn primary mt-6 hidden md:inline-flex" onClick={start}>
            <BriefcaseBusiness size={20} />
            {action}
          </button>
        </div>
        <div className="grow">
          {t.faq.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus className="shrink-0 text-brand" size={21} />
              </summary>
              <p className="leading-relaxed text-muted pb-5">{a}</p>
            </details>
          ))}
        </div>
        <button className="btn primary mt-5 md:hidden" onClick={start}>
          {action}
        </button>
      </section>
    </>
  )
}
