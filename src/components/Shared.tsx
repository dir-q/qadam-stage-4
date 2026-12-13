import { artwork } from '../data/art'
import { createContext, useContext, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Clock3, FlaskConical, X } from 'lucide-react'
import { textFor } from '../work/words'
import type { Field, Language } from '../domain/model'

export const LanguageContext = createContext<Language>('ru')
export function useCopy() {
  const language = useContext(LanguageContext)
  return { language, t: textFor(language) }
}

export function Art({ field }: { field: Field }) {
  return (
    <img className="object-art" alt="" width="320" height="320" loading="lazy" src={artwork[field]} />
  )
}

export function Duration({ minutes }: { minutes: number }) {
  const { t } = useCopy()
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
      <Clock3 size={16} /> {minutes} {t.min}
    </span>
  )
}

export function TestLabel() {
  const { t } = useCopy()
  return (
    <span className="test-label">
      <FlaskConical size={15} />
      {t.test}
    </span>
  )
}

export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const { t } = useCopy()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current!
    const previous = document.activeElement
    const native = typeof node.showModal === 'function'
    if (native) node.showModal()
    else node.setAttribute('open', '')
    document.body.style.overflow = 'hidden'
    node.querySelector('button')?.focus()
    return () => {
      if (native) node.close()
      document.body.style.overflow = ''
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-labelledby="dialog-title"
      onCancel={close}
      onClick={(event) => {
        if (event.target === dialog.current) close()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') close()
      }}
    >
      <div className="p-5 sm:p-8">
        <div className="mb-5 flex items-start justify-between gap-3">
          <h2 className="text-2xl font-extrabold tracking-tight" id="dialog-title">
            {title}
          </h2>
          <button className="icon-button -mt-1" onClick={close} aria-label={t.close}>
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
