import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  demoKey,
  empty,
  restore,
  last,
  canSubmit,
  publishLocal,
  reviewLocal,
  validDraft,
  editable,
  type Draft,
  type Snapshot,
  type Feedback,
  type Attempt,
} from '../domain/work'
import { useCopy } from '../components/Shared'
import { live, storageName, studentKey } from './config'
import { words } from './words'
import './work.css'

const loadServer: () => Promise<typeof import('./server')> = live
  ? () => import('./server')
  : () => Promise.reject(Error('demo'))
const storage = live ? storageName : demoKey
function read() {
  try {
    return { data: restore(localStorage.getItem(storage), live), saved: true }
  } catch {
    return { data: empty, saved: false }
  }
}
type Issue = 'access' | 'closed' | 'error'
type Notice = 'reset' | 'posted' | 'reviewed' | 'exported'
function useController() {
  const { language } = useCopy()
  const [record, setRecord] = useState(read)
  const ref = useRef(record)
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(!live)
  const [issue, setIssue] = useState<Issue | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const lock = useRef(false)
  const [staff, setStaff] = useState<Attempt[] | null>(null)
  const generation = useRef(0)
  const identity = useRef(0)
  function commit(data: Snapshot) {
    let saved = true
    try {
      localStorage.setItem(storage, JSON.stringify(live ? { drafts: data.drafts } : data))
    } catch {
      saved = false
    }
    ref.current = { data, saved }
    setRecord(ref.current)
  }
  function edit(key: string, draft: Draft) {
    const { data } = ref.current
    const previous = last(data.rounds, key)
    if (
      !editable(previous) ||
      draft.revision !== (previous?.revision ?? 0) + 1 ||
      !validDraft(key, draft)
    )
      return
    commit({ ...data, drafts: { ...data.drafts, [key]: draft } })
  }
  async function fetchMine() {
    if (!live) return
    const epoch = identity.current
    const rounds = await (await loadServer()).feed(false)
    if (epoch !== identity.current) return
    const drafts = { ...ref.current.data.drafts }
    for (const [key, d] of Object.entries(drafts)) {
      const revision = (last(rounds, key)?.revision ?? 0) + 1
      if (revision > d.revision) delete drafts[key]
      else if (revision < d.revision) drafts[key] = { ...d, revision }
    }
    commit({ rounds, drafts })
    setReady(true)
  }
  async function run(action: () => Promise<void>, message?: Notice) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setIssue(null)
    setNotice(null)
    try {
      await action()
      setNotice(message ?? null)
    } catch (error) {
      const code = error instanceof Error ? error.message : 'error'
      if (code === 'access' && staff) signOut()
      setIssue(code === 'access' || code === 'closed' ? code : 'error')
    } finally {
      setBusy(false)
      lock.current = false
    }
  }
  function refresh() {
    return run(fetchMine)
  }
  useEffect(() => {
    if (live) {
      // Не загружаем SDK при первом просмотре каталога без активной сессии.
      try {
        if (localStorage.getItem(studentKey)) void refresh()
        else setReady(true)
      } catch {
        setReady(true)
      }
    }
    function sync(e: StorageEvent) {
      if (live && (e.key === null || e.key === studentKey) && !e.newValue) {
        identity.current++
        ref.current = { data: empty, saved: true }
        setRecord(ref.current)
        setReady(true)
        return
      }
      if (e.key !== storage && e.key !== null) return
      const other = read()
      if (live) other.data = { ...other.data, rounds: ref.current.data.rounds }
      ref.current = other
      setRecord(other)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  function submit(key: string, consent: boolean) {
    return run(async () => {
      const { data } = ref.current,
        d = data.drafts[key]
      if (!d || !canSubmit(key, d, last(data.rounds, key))) throw Error()
      if (live) {
        await (await loadServer()).submit(key, d, consent)
        await fetchMine()
      } else commit(publishLocal(data, key, false, crypto.randomUUID?.() ?? String(Date.now())))
    }, 'posted')
  }
  function review(id: string, f: Feedback) {
    return run(async () => {
      if (live) {
        const session = generation.current
        const api = await loadServer()
        await api.review(id, f)
        const rows = await api.feed(true)
        if (session === generation.current) setStaff(rows)
      } else commit(reviewLocal(ref.current.data, id, f))
    }, 'reviewed')
  }
  function signIn(email?: string, password?: string) {
    return run(async () => {
      if (!live) return
      const session = generation.current
      const api = await loadServer()
      const rows = email && password ? await api.login(email, password) : await api.feed(true)
      if (session === generation.current) setStaff(rows)
      else await api.logout()
    })
  }
  function signOut() {
    generation.current++
    setStaff(null)
    if (live && staff)
      void loadServer()
        .then((api) => api.logout())
        .catch(() => setIssue('error'))
  }
  function exportNote(id: string, summary: string) {
    return run(async () => {
      if (!live || !staff) throw Error()
      const session = generation.current
      await (await loadServer()).handoff(id, summary)
      if (session !== generation.current) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([summary], { type: 'text/plain;charset=utf-8' }))
      a.download = 'QADAM.txt'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    }, 'exported')
  }
  function leave() {
    return run(async () => {
      if (!live) return
      await (await loadServer()).leave()
      identity.current++
      commit(empty)
    }, 'reset')
  }
  function clear() {
    if (lock.current) return
    commit({ rounds: live ? ref.current.data.rounds : [], drafts: {} })
    setIssue(null)
    setNotice('reset')
  }
  return {
    ...record,
    staff: live ? staff : record.data.rounds,
    edit,
    review,
    refresh,
    clear,
    leave,
    submit,
    exportNote,
    signIn,
    signOut,
    busy,
    issue,
    ready,
    notice,
    w: words[language],
    dismiss: () => {
      setNotice(null)
      setIssue(null)
    },
  }
}

const Work = createContext<ReturnType<typeof useController> | null>(null)
export function WorkProvider({ children }: { children: ReactNode }) {
  const value = useController()
  return <Work.Provider value={value}>{children}</Work.Provider>
}
export function useWork() {
  const value = useContext(Work)
  if (!value) throw Error('WorkProvider')
  return value
}
