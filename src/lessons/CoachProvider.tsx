import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useSpanish } from '../spanish/SpanishProvider'
import { useLocation } from 'react-router-dom'
import { useAppState } from '../app/AppState'
import { StaleStudySessionError, storage, type PalabraStorage } from '../data/storage'
import { toLocalDate } from '../domain/stats'
import { emptyCoach, start, step, type Action, type Coach } from './coach'
import type { RouteId } from './content'

interface ContextValue {
  coach: Coach
  day: string
  ready: boolean
  error: string
  saving: boolean
  begin: (id: RouteId) => void
  act: (action: Action) => void
  clear: () => void
  retry: () => void
}
const Context = createContext<ContextValue | null>(null)
export function useCoach() {
  const value = useContext(Context)
  if (!value) throw new Error('Missing coach provider')
  return value
}
const today = () => toLocalDate(new Date())

export function CoachProvider({
  children,
  storageClient = storage,
}: {
  children: ReactNode
  storageClient?: PalabraStorage
}) {
  const { settings, progress, vocabulary } = useAppState()
  const { days } = useSpanish()
  const { pathname } = useLocation()
  const [day, setDay] = useState(today)
  const [coach, setCoach] = useState(emptyCoach)
  const [ready, setReady] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const current = useRef(coach)
  const chain = useRef(Promise.resolve())
  const generation = useRef(0)
  const pending = useRef(false)
  const failure = useRef<'stale' | 'save' | undefined>(undefined)
  const lastSaved = useRef(0)
  const active = settings.learningLanguage === 'es'
  const update = (value: Coach) => {
    current.current = value
    setCoach(value)
  }
  useEffect(() => {
    if (!active) {
      setReady(false)
      return
    }
    let alive = true
    const refresh = () => {
      setDay(today())
      if (pending.current || failure.current) return
      const ticket = generation.current
      void storageClient
        .getCoach()
        .then((value) => {
          if (!alive || ticket !== generation.current || pending.current || failure.current) return
          if (value.revision >= current.current.revision) {
            lastSaved.current = value.revision
            update(value)
          }
          setReady(true)
          setError('')
        })
        .catch(() => {
          if (alive) setError('未能读取教练记录，请刷新页面。')
        })
    }
    refresh()
    const interval = window.setInterval(() => setDay(today()), 30000)
    window.addEventListener('focus', refresh)
    return () => {
      alive = false
      window.clearInterval(interval)
      window.removeEventListener('focus', refresh)
    }
  }, [active, storageClient, pathname])

  // Optimistic input keeps typing responsive. A write conflict invalidates every queued
  // successor, including drafts, before reloading the winning tab's coherent snapshot.
  const save = (state: Coach) => {
    const ticket = ++generation.current
    pending.current = true
    setSaving(true)
    setError('')
    failure.current = undefined
    const next = { ...state, revision: state.revision + 1 }
    update(next)
    const previous = chain.current
    chain.current = previous
      .then(async () => {
        if (failure.current) return
        try {
          lastSaved.current = (await storageClient.saveCoach(state)).revision
        } catch (cause) {
          failure.current = 'save'
          if (cause instanceof StaleStudySessionError) {
            failure.current = 'stale'
            try {
              const latest = await storageClient.getCoach()
              update(latest)
              setError('另一页面已更新记录，已恢复最新进度。')
            } catch {
              setError('记录已变化，请刷新页面后重试。')
            }
          } else setError('保存失败，本页仍保留输入。请重试保存。')
        }
      })
      .finally(() => {
        if (ticket === generation.current) {
          pending.current = false
          setSaving(false)
        }
      })
  }
  const retry = async () => {
    if (pending.current) return
    if (!ready) {
      window.location.reload()
      return
    }
    const latest = await storageClient.getCoach().catch(() => undefined)
    if (!latest) {
      setError('无法读取教练记录，请稍后再试。')
      return
    }
    if (failure.current === 'save' && latest.revision === lastSaved.current) {
      save({ ...current.current, revision: latest.revision })
    } else {
      lastSaved.current = latest.revision
      update(latest)
      failure.current = undefined
      setError('')
    }
  }
  const begin = (id: RouteId) => {
    if (!ready || failure.current) return
    const known = vocabulary.filter((w) => progress[w.id] && w.spanishData).map((w) => w.spanishData!.lemma)
    // The daily records already contain the outcome, never the learner's actual input.
    const recent = [...days].sort((a, b) => b.id.localeCompare(a.id)).slice(0, 7)
    const attempts = new Map<string, string>()
    for (const record of recent)
      for (const [wordId, entry] of Object.entries(record.entries)) {
        if (!attempts.has(wordId)) attempts.set(wordId, entry.outcome)
      }
    const weak = vocabulary.flatMap((w) =>
      w.spanishData && ['forgotten', 'skipped'].includes(attempts.get(w.id) ?? '') ? [w.spanishData.lemma] : [],
    )
    save(start(current.current, id, today(), known, weak))
  }
  const act = (action: Action) => {
    if (failure.current) return
    const next = step(current.current, action, today())
    if (next !== current.current) save(next)
  }
  const clear = () => save({ ...emptyCoach(), revision: current.current.revision })
  return (
    <Context.Provider value={{ coach, day, ready, error, saving, begin, act, clear, retry }}>
      {children}
    </Context.Provider>
  )
}
