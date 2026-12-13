import { normalizeSpanish } from '../spanish/course'
import { toLocalDate } from '../domain/stats'
import {
  conjugate,
  lessons,
  questions,
  skills,
  type LessonId,
  type Question,
  type RouteId,
  type Skill,
} from './content'

export const labels = {
  right: '独立答对',
  help: '用过提示',
  skip: '暂时跳过',
  time: '时态',
  person: '人称',
  both: '时间与人称',
  accent: '重音',
  structure: '计划句式',
  alternative: '另一种表达',
  unknown: '待确认',
}
export type Outcome = keyof typeof labels
type Item = { id: string; kind: 'core' | 'review' | 'retest'; reason?: string }
type Result = Item & { outcome: Outcome }
interface Review {
  skill: Skill
  stage: number
  date: string
  lastId: string
  outcome: Outcome
}
export interface Run {
  id: RouteId
  phase: 'practice' | 'write' | 'finish'
  queue: Item[]
  results: Result[]
  draft: string
  writing: string
  hint?: boolean
  retried?: boolean
  feedback?: { outcome: Outcome; text: string }
}
export interface Coach {
  revision: number
  completed: Partial<Record<LessonId, { date: string; right: number; results: Result[] }>>
  reviews: Partial<Record<Skill, Review>>
  run?: Run
  paused: Partial<Record<RouteId, Run>>
}
export type Action =
  | { type: 'draft' | 'write' | 'answer'; text: string }
  | { type: 'hint' | 'skip' | 'show' | 'next' | 'finish' }

export const emptyCoach = (): Coach => ({ revision: 0, completed: {}, reviews: {}, paused: {} })
const intervals = [1, 3, 7, 14, 30]
const bank = Object.values(questions)
const variants = (skill: Skill) => bank.filter((q) => q.skill === skill)
const core = (id: string): Item => ({ id, kind: 'core' })
const clean = (s: string) => normalizeSpanish(s).replace(/\s+/g, ' ')
const withoutAccent = (s: string) => s.replace(/é/g, 'e').replace(/ó/g, 'o')
export function diagnose(q: Question, input: string): Outcome {
  const v = clean(input)
  if (v === q.answer) return 'right'
  if (q.id === 'train' && /^ayer (yo )?fui a (pekín|beijing) en tren[.!]?$/.test(v)) return 'alternative'
  if (q.plan) {
    if (['planYo', 'planTu', 'planShe'].some((k) => conjugate(q.verb, k as Skill) === v)) return 'person'
    if (/^(voy|va|vas)\b/.test(v) || v === q.verb) return 'structure'
    return 'unknown'
  }
  const stem = q.verb.slice(0, -2)
  if (!v.startsWith(stem)) return 'unknown'
  const end = v.slice(stem.length)
  // Only unambiguous forms in this exercise. "amos" can also be present.
  const present = ['o', 'as', 'a', '', 'áis', 'an']
  const past = ['é', 'aste', 'ó', '', 'asteis', 'aron']
  const actual = present.includes(end) ? present : past
  if (!actual.includes(end) || !end) return withoutAccent(q.answer) === withoutAccent(v) ? 'accent' : 'unknown'
  const time = actual !== (q.skill === 'habit' ? present : past)
  const person = actual.indexOf(end) !== (q.skill === 'pastShe' ? 2 : q.skill === 'pastTu' ? 1 : 0)
  return time && person ? 'both' : time ? 'time' : person ? 'person' : 'unknown'
}
export const notes: Record<Outcome, string> = {
  right: '这次用对了。',
  help: '看清变化，下一次试着自己写。',
  skip: '先记下这道题，稍后换个场景再练。',
  time: '人称对了，看看这件事是平时做，还是已经做完了。',
  person: '时间选对了，再看动作是谁做的。',
  both: '把时间和人称拆开看，先确定谁做，再选词尾。',
  accent: '和目标形式相差一个重音。可以直接点输入框下方的重音字母。',
  structure: '先让 ir 跟着人称变，再加 a，最后的动词保留原形。',
  alternative: '用 fui 表达也对。这里另外练习 tomar，请只填动词。',
  unknown: '这里只检查指定动词的形式，先对照例句，再试一次。',
}
export function due(state: Coach, day: string) {
  return Object.values(state.reviews)
    .filter((r) => r.date <= day)
    .sort((a, b) => a.date.localeCompare(b.date) || Number(b.outcome === 'skip') - Number(a.outcome === 'skip'))
}
function shift(day: string, days: number) {
  const d = new Date(day + 'T12:00:00')
  d.setDate(d.getDate() + days)
  return toLocalDate(d)
}
function record(state: Coach, q: Question, outcome: Outcome, day: string) {
  const prev = state.reviews[q.skill]
  if (outcome === 'right' && (!prev || prev.date > day)) return
  const stage = outcome === 'right' ? Math.min((prev?.stage ?? 0) + 1, intervals.length - 1) : 0
  state.reviews[q.skill] = { skill: q.skill, date: shift(day, intervals[stage]), stage, lastId: q.id, outcome }
}
function chooseVariant(skill: Skill, avoid: Set<string>, last: string, recent = new Set<string>()) {
  const options = variants(skill).filter((q) => q.id !== last)
  const available = options.filter((q) => !avoid.has(q.id))
  const fresh = available.filter((q) => !recent.has(q.id))
  const pool = fresh.length ? fresh : available.length ? available : options
  return pool.find((q) => q.verb !== questions[last]?.verb) ?? pool[0]
}
export function unfinished(s: Coach, id: RouteId) {
  return s.run?.id === id && s.run.phase !== 'finish' ? s.run : s.paused[id]
}
export function recommendation(state: Coach, day: string): RouteId | undefined {
  if (state.run && state.run.phase !== 'finish') return state.run.id
  const paused = Object.keys(state.paused) as RouteId[]
  if (paused.length) return paused[paused.length - 1]
  const remaining = (Object.keys(lessons) as LessonId[]).find((id) => !state.completed[id])
  const learnedToday = Object.values(state.completed).some((c) => c.date === day)
  if (!learnedToday && remaining) return remaining
  if (due(state, day).length) return 'review'
  return undefined
}
export function start(state: Coach, id: RouteId, day: string, known: string[], weak: string[] = []): Coach {
  const old = unfinished(state, id)
  const paused = { ...state.paused }
  if (state.run && state.run.phase !== 'finish') paused[state.run.id] = state.run
  delete paused[id]
  if (old) {
    // A different lesson may have completed the same due skill while this one was paused.
    // Always keep the item currently being edited or showing feedback.
    const queue = old.queue.filter((item, i) => {
      if (item.kind !== 'review' || (i === 0 && (old.feedback || old.draft || old.hint || old.retried)))
        return true
      const review = state.reviews[questions[item.id].skill]
      return review && review.date <= day
    })
    return {
      ...state,
      paused,
      run: { ...old, queue, phase: queue.length || old.phase !== 'practice' ? old.phase : 'finish' },
    }
  }
  const deck = id === 'review' ? [] : lessons[id].deck.map(core)
  // Keep the opening diagnostic and the final transfer question intact.
  const seen = new Set(deck.map((x) => x.id))
  for (const item of deck.slice(1, -1)) {
    const q = questions[item.id]
    const candidates = variants(q.skill).filter((p) => !seen.has(p.id))
    const extra = candidates.find((p) => weak.includes(p.verb))
    const familiar = candidates.find((p) => known.includes(p.verb))
    const chosen = weak.includes(q.verb) ? q : (extra ?? (known.includes(q.verb) ? q : (familiar ?? q)))
    item.id = chosen.id
    seen.add(item.id)
    if (weak.includes(chosen.verb)) item.reason = '最近背词时遇到过难点，换句话再练 ' + chosen.verb + '。'
    else if (known.includes(chosen.verb)) item.reason = '用你背过的 ' + chosen.verb + ' 练一次。'
  }
  const recent = new Set(
    [
      ...Object.values(state.completed).flatMap((x) => x.results),
      ...Object.values(paused).flatMap((x) => x.results),
      ...(state.run?.results ?? []),
    ].map((x) => x.id),
  )
  const reserved = new Set(
    Object.values(paused).flatMap((r) => {
      const item = r.queue[0]
      return item?.kind === 'review' && (r.draft || r.feedback || r.hint || r.retried)
        ? [questions[item.id].skill]
        : []
    }),
  )
  const review: Item[] = due(state, day)
    .filter((r) => !reserved.has(r.skill))
    .slice(0, id === 'review' ? undefined : 2)
    .map((r) => {
      const q = chooseVariant(r.skill, seen, r.lastId, recent)
      seen.add(q.id)
      return {
        id: q.id,
        kind: 'review',
        reason: '上次练“' + skills[r.skill] + '”时需要再看一次，今天换个场景。',
      }
    })
  const queue = [...review, ...deck]
  return {
    ...state,
    paused,
    run: { id, phase: queue.length ? 'practice' : 'finish', queue, results: [], draft: '', writing: '' },
  }
}
function branch(run: Run, outcome: Outcome) {
  const rest = run.queue.slice(1)
  const want =
    run.id === '1'
      ? outcome === 'time' || outcome === 'accent'
        ? 'pastYo'
        : outcome === 'person' || outcome === 'right'
          ? 'pastShe'
          : 'habit'
      : run.id === '2'
        ? outcome === 'right'
          ? 'pastTu'
          : outcome === 'person'
            ? 'pastYo'
            : 'pastShe'
        : outcome === 'right'
          ? 'planTu'
          : outcome === 'person'
            ? 'planShe'
            : 'planYo'
  const match = rest.findIndex((x) => x.kind === 'core' && questions[x.id].skill === want)
  const reserved = new Set([...run.results, ...run.queue].map((x) => x.id))
  const next =
    match >= 0 ? run.queue.splice(match + 1, 1)[0] : core(chooseVariant(want, reserved, run.queue[0].id).id)
  if (match < 0) run.queue.splice(1, 1)
  const why: Record<string, string> = {
    pastYo:
      run.id === '2'
        ? '同样是昨天，这次换成我来做。'
        : outcome === 'accent'
          ? '换个动词，单独练一次重音。'
          : '还是我做的事，先把时间说对。',
    pastShe: run.id === '2' ? '再写一次过去时第三人称，换个动词。' : '保持过去的时间，换个人来做。',
    habit: '先说平时的习惯，接着再换时间。',
    planYo: '先保持“我”不变，检查计划短语里的三个词。',
    planShe: '这次换成她的计划，看看 ir 怎么变。',
    pastTu: '仍然讲过去，这次换成你。',
    planTu: '试着问对方的打算，注意 ir 的形式。',
  }
  next.reason = why[want] + (next.reason ?? '')
  run.queue.splice(1, 0, next)
}
function submit(s: Coach, r: Run, outcome: Outcome, text: string, day: string) {
  const item = r.queue[0],
    q = questions[item.id]
  const first = !r.retried
  const evidence = r.hint && outcome === 'right' ? 'help' : outcome
  if (first) {
    if (item.kind === 'core' && !r.results.some((x) => x.kind === 'core')) branch(r, evidence)
    r.results.push({ ...item, outcome: evidence })
    record(s, q, evidence, day)
    if (evidence !== 'right' && item.kind !== 'retest') {
      const avoid = new Set([...r.results, ...r.queue].map((x) => x.id))
      const replacement =
        q.id === 'train' && !avoid.has('bus') ? questions.bus : chooseVariant(q.skill, avoid, item.id)
      const position = Math.min(3, r.queue.length)
      r.queue.splice(position, 0, { id: replacement.id, kind: 'retest', reason: '换个场景，再试一次。' })
    }
  }
  r.feedback = { outcome, text }
  r.draft = ''
}

// One action produces a complete snapshot. The storage layer checks its revision before commit.
export function step(state: Coach, a: Action, day: string): Coach {
  if (!state.run || state.run.phase === 'finish') return state
  const run = {
    ...state.run,
    queue: state.run.queue.map((item) => ({ ...item })),
    results: [...state.run.results],
  }
  const s = { ...state, run, reviews: { ...state.reviews }, completed: { ...state.completed } }
  if (run.phase === 'write') {
    if (a.type === 'write') run.writing = a.text
    if (a.type === 'finish' && run.id !== 'review') {
      const right = run.results.filter((x) => x.kind === 'core' && x.outcome === 'right').length
      s.completed[run.id] = { date: day, right, results: run.results }
      run.phase = 'finish'
      run.writing = ''
    }
    return s
  }
  if (run.feedback) {
    if (a.type !== 'next') return state
    if (['right', 'skip'].includes(run.feedback.outcome)) {
      run.queue.shift()
      run.retried = false
      if (!run.queue.length) run.phase = run.id === 'review' ? 'finish' : 'write'
    } else run.retried = true
    run.feedback = undefined
    run.hint = false
    return s
  }
  switch (a.type) {
    case 'draft':
      run.draft = a.text
      break
    case 'hint':
      run.hint = true
      break
    case 'answer':
      if (!a.text.trim()) return state
      submit(s, run, diagnose(questions[run.queue[0].id], a.text), a.text, day)
      break
    case 'skip':
    case 'show':
      submit(s, run, a.type === 'skip' ? 'skip' : 'help', '', day)
      break
  }
  return s
}
