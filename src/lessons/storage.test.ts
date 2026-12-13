import { afterEach, it, expect } from 'vitest'
import { PalabraStorage, DEFAULT_SETTINGS, StaleStudySessionError } from '../data/storage'
import { start, step, emptyCoach } from './coach'
const day = '2026-12-13'
const clients: PalabraStorage[] = []
function db(name: string) {
  const c = new PalabraStorage(name)
  clients.push(c)
  return c
}
afterEach(() => clients.splice(0).forEach((c) => c.close()))
it('upgrades v8 preserving settings and active word session, stores drafts separately', async () => {
  const name = crypto.randomUUID()
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.open(name, 8)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('settings', { keyPath: 'id' }).put({ ...DEFAULT_SETTINGS, theme: 'dark' })
      req.result
        .createObjectStore('activeSession', { keyPath: 'id' })
        .put({ id: 'active-session:es', language: 'es', revision: 4 })
    }
    req.onsuccess = () => {
      req.result.close()
      resolve()
    }
    req.onerror = () => reject(req.error)
  })
  const a = db(name)
  const run = start(await a.getCoach(), '1', day, [])
  const saved = await a.saveCoach(step(run, { type: 'draft', text: 'tom' }, day))
  a.close()
  const b = db(name)
  expect(await b.getCoach()).toEqual(saved)
  expect((await b.getSettings()).theme).toBe('dark')
  await b.clearLearningData('en')
  expect((await b.getCoach()).run!.draft).toBe('tom')
  await b.saveCoach({ ...emptyCoach(), revision: saved.revision })
  expect((await b.getActiveSession('es'))?.revision).toBe(4)
  expect(await b.getSpanishDays()).toEqual([])
})
it('serializes competing tabs, rejects old writes even after clearing Spanish', async () => {
  const a = db(crypto.randomUUID())
  const state = start(emptyCoach(), '1', day, [])
  const results = await Promise.allSettled([a.saveCoach(state), a.saveCoach(state)])
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
  const latest = await a.getCoach()
  await a.clearLearningData('es')
  expect((await a.getCoach()).run).toBeUndefined()
  await expect(a.saveCoach(latest)).rejects.toBeInstanceOf(StaleStudySessionError)
  await expect(a.saveCoach(state)).rejects.toBeInstanceOf(StaleStudySessionError)
})
