import { describe, expect, it } from 'vitest'
import { spanishVocabulary } from '../spanish/vocabulary'
import { lessons, questions, type Skill } from './content'
import { start, step, emptyCoach, due, diagnose, type Coach, type Action } from './coach'

const now = '2026-12-13'
const apply = (state: Coach, action: Action, day = now) => step(state, action, day)
const lesson = () => start(emptyCoach(), '1', now, [])
const current = (state: Coach) => questions[state.run!.queue[0].id]
const next = (s: Coach) => apply(s, { type: 'next' })
const answer = (s: Coach, text: string, day = now) => apply(s, { type: 'answer', text }, day)
const solve = (s: Coach) => next(answer(s, current(s).answer))
describe('西语教练', () => {
  it('ships 3 lessons with verified vocabulary links, comparison sentences and fresh transfer material', () => {
    const byId = new Map(spanishVocabulary.map((w) => [w.id, w.term]))
    expect(Object.keys(lessons)).toHaveLength(3)
    const sentences = new Set<string>()
    for (const lesson of Object.values(lessons)) {
      expect(lesson.examples).toHaveLength(3)
      expect(lesson.samples).toHaveLength(2)
      expect(lesson.deck).toHaveLength(6)
      expect(lesson.deck.every((id) => questions[id])).toBe(true)
    }
    for (const q of Object.values(questions)) {
      expect(q.line.split('_')).toHaveLength(2)
      expect(sentences.has(q.line)).toBe(false)
      sentences.add(q.line)
      if (q.verb !== 'tomar') expect(byId.get(q.lemmaId!)).toBe(q.verb)
      if (q.formId) expect(byId.get(q.formId)).toBe(q.answer.split(' ')[0])
      expect(Object.values(questions).filter((p) => p.skill === q.skill).length).toBeGreaterThanOrEqual(3)
    }
  })
  it.each([
    ['tomo', 'time'],
    ['tomó', 'person'],
    ['toma', 'both'],
    ['tome', 'accent'],
    ['tomañ', 'unknown'],
    [' TOME\u0301 ', 'right'],
    ['Ayer fui a Pekín en tren.', 'alternative'],
  ])('diagnoses %s without guessing', (text, expected) => {
    expect(diagnose(current(lesson()), text)).toBe(expected)
  })
  it('branches, retries immediately, then tests in a new context without promoting the first attempt', () => {
    const a = answer(lesson(), 'toma')
    expect(a.run!.queue[1].id).not.toBe(answer(lesson(), 'tomó').run!.queue[1].id)
    expect(a.run!.feedback?.outcome).toBe('both')
    const retry = next(a)
    expect(current(retry).id).toBe('train')
    const b = solve(retry)
    expect(current(b).skill).toBe('habit')
    const transfer = solve(solve(b))
    expect(current(transfer).skill).toBe('pastYo')
    expect(current(transfer).id).not.toBe('train')
    expect(transfer.run!.queue[0].kind).toBe('retest')
    expect(due(solve(transfer), now)).toHaveLength(0)
    expect(due(solve(transfer), '2026-12-14')).toHaveLength(1)
    expect(transfer.run!.results[0].outcome).toBe('both')
  })
  it('counts help, skips and delayed retries once, avoids unbounded queues', () => {
    let s = apply(lesson(), { type: 'hint' })
    s = solve(s)
    expect(s.run!.results[0].outcome).toBe('help')
    let n = 0
    while (s.run!.phase === 'practice' && n++ < 18) s = next(apply(s, { type: 'skip' }))
    expect(s.run!.phase).toBe('write')
    expect(s.run!.results.filter((x) => x.kind === 'core')).toHaveLength(6)
    expect(n).toBeLessThanOrEqual(12)
    expect(due(s, '2026-12-14').length).toBeGreaterThan(0)
    s = apply(s, { type: 'write', text: 'Mi texto privado' })
    s = apply(s, { type: 'finish' })
    expect(s.completed['1']!.date).toBe(now)
    expect(JSON.stringify(s)).not.toContain('Mi texto privado')
  })
  it('schedules by local date, no same-day promotion or overdue catch-up', () => {
    let s = answer(lesson(), 'tomo')
    let date = '2026-12-14'
    for (const expected of ['2026-12-17', '2026-12-24', '2027-01-07', '2027-02-06']) {
      s = start(s, 'review', date, [])
      s = answer(s, current(s).answer, date)
      expect(due(s, date)).toHaveLength(0)
      expect(s.reviews.pastYo!.date).toBe(expected)
      s = apply(s, { type: 'next' }, date)
      expect(s.run!.phase).toBe('finish')
      date = expected
    }
  })
  it('carries at most two due items into a lesson, remembers drafts and prioritizes familiar verbs', () => {
    let s = apply(lesson(), { type: 'draft', text: 'tom' })
    for (const skill of ['habit', 'pastShe', 'pastTu'] as Skill[])
      s.reviews[skill] = { skill, stage: 0, date: now, lastId: 'train', outcome: 'skip' }
    s = start(s, '2', now, [])
    expect(s.run!.queue.filter((x) => x.kind === 'review')).toHaveLength(2)
    expect(start(s, '1', now, []).run!.draft).toBe('tom')
    const known = start(emptyCoach(), '1', now, ['comprar'])
    expect(known.run!.queue.some((x) => questions[x.id].verb === 'comprar')).toBe(true)
  })
  it('allows all three courses to finish without exposing core answers through review or feedback', () => {
    let s = emptyCoach()
    for (const id of ['1', '2', '3'] as const) {
      s = start(s, id, now, [])
      for (let i = 0; i < 6; i++) s = solve(s)
      expect(s.run!.phase).toBe('write')
      s = apply(s, { type: 'finish' })
      expect(s.completed[id]!.right).toBe(6)
    }
    expect(due(s, now)).toEqual([])
  })
})

it('prioritizes unseen questions after finishing even when a retest shares the skill', () => {
  let s = start(emptyCoach(), '1', now, [])
  s = solve(next(answer(s, 'tomo')))
  while (s.run!.phase === 'practice') s = solve(s)
  s = apply(s, { type: 'finish' })
  const reviewed = start(s, 'review', '2026-12-14', [])
  expect(s.completed['1']!.results.map((x) => x.id)).not.toContain(current(reviewed).id)
})
it.each([
  ['2', 'compré', 'pastYo'],
  ['3', 'voy trabajar', 'planYo'],
] as const)('changes the next skill when the opening answer needs work in lesson %s', (id, text, skill) => {
  const s = start(emptyCoach(), id, now, [])
  const failed = answer(s, text)
  expect(questions[failed.run!.queue[1].id].skill).toBe(skill)
  expect(failed.run!.queue[1].id).not.toBe(solve(s).run!.queue[0].id)
})
it('uses a recent vocabulary error to choose a matching exercise without revealing its answer', () => {
  const s = start(emptyCoach(), '1', now, [], ['hablar'])
  const item = s.run!.queue.find((item) => questions[item.id].verb === 'hablar')
  expect(item?.reason).toContain('背词')
  expect(item?.reason).not.toContain('hablé')
})
it('keeps a failed cross-midnight retry from advancing the review stage', () => {
  const s = answer(lesson(), 'tomo')
  const a = apply(s, { type: 'next' }, '2026-12-14')
  const b = answer(a, 'tomé', '2026-12-14')
  expect(b.reviews.pastYo?.date).toBe('2026-12-14')
})
it('recommends unfinished work first, keeps day goals separate and never drops a deferred review', async () => {
  const { recommendation } = await import('./coach')
  let state = lesson()
  expect(recommendation(state, now)).toBe('1')
  state = next(apply(state, { type: 'skip' }))
  while (state.run!.phase === 'practice') state = solve(state)
  state = apply(state, { type: 'finish' })
  expect(recommendation(state, now)).toBeUndefined()
  expect(recommendation(state, '2026-12-14')).toBe('2')
  const later = start(state, '2', '2026-12-14', [])
  expect(later.run?.queue[0].kind).toBe('review')
  const paused = start(later, 'review', '2026-12-14', [])
  expect(paused.run?.queue[0].kind).toBe('review')
  const done = apply(answer(paused, current(paused).answer, '2026-12-14'), { type: 'next' }, '2026-12-14')
  const resume = start(done, '2', '2026-12-14', [])
  expect(resume.run?.queue[0].kind).toBe('core')
})
it('never loses an unfinished review when the user studies a different lesson', () => {
  const scheduled = answer(lesson(), 'tomo')
  const review = start(scheduled, 'review', '2026-12-14', [])
  const draft = apply(review, { type: 'draft', text: 'mi' }, '2026-12-14')
  const other = start(draft, '3', '2026-12-14', [])
  expect(other.run?.queue[0].kind).toBe('core')
  expect(start(other, 'review', '2026-12-14', []).run?.draft).toBe('mi')
})
