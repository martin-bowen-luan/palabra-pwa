import { afterEach, expect, it } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { DEFAULT_SETTINGS, PalabraStorage } from '../data/storage'
import { spanishVocabulary as words } from './vocabulary'
import { buildSpanishGroup, createSpanishSession, normalizeSpanish, scheduleSpanishReview } from './course'
import { filterSpanish, formNote, matchesSpanishScope, scenes, tenseSeries } from './guides'

const base = words.filter(w => w.spanishData!.kind === 'lemma')
const byId = (id: string) => words.find(w => w.id === id)!
const clients: PalabraStorage[] = []
afterEach(() => { cleanup(); clients.splice(0).forEach(db => db.close()) })

it('gives every Spanish entry two scenes, an original bilingual expression and a beginner note', () => {
  expect(base).toHaveLength(300)
  expect(words).toHaveLength(1396)
  expect(new Set(base.map(w => w.spanishData!.guide?.tipZh)).size).toBe(300)
  expect(new Set(base.map(w => w.spanishData!.guide?.expression)).size).toBe(300)
  expect(new Set(base.flatMap(w => w.spanishData!.guide!.scenes))).toEqual(new Set(scenes))
  for (const word of words) {
    const guide = word.spanishData!.guide!
    expect(new Set(guide.scenes).size).toBe(2)
    expect(guide.translationZh).toMatch(/[\u4e00-\u9fff]/)
    expect(guide.expression).toMatch(/[a-z]/i)
    expect(guide.tipZh.length).toBeGreaterThan(12)
    expect(guide.baseTerm).toBe(byId(guide.baseId).term)
    expect(word.id === guide.baseId || word.id.startsWith('es:form:' + guide.baseId + ':')).toBe(true)
    if (word.spanishData!.kind === 'form') expect(formNote(word)).toContain(word.term)
  }
  expect(byId('people-05').spanishData!.guide!.baseTerm).toBe('niña')
  expect(byId('people-04').spanishData!.guide!.baseTerm).toBe('niño')
})

it('helps compare the same speaker across four tenses and handles agreement and ambiguous forms', () => {
  const fui = byId('es:form:verbs-05:preterite:1')
  expect(tenseSeries(fui, words).map(w => w.term)).toEqual(['voy','fui','iba','iré'])
  expect(formNote(fui)).toMatch(/ser.*ir/)
  expect(formNote(byId('food-01'))).toContain('el agua')
  expect(formNote(byId('es:form:food-01:p'))).toContain('las aguas')
  expect(formNote(byId('es:form:people-10:p'))).toContain('父母')
  expect(formNote(byId('es:form:verbs-09:present:4'))).toContain('同形')
  expect(formNote(byId('es:form:verbs-06:present:4'))).not.toContain('同形')
  expect(formNote(byId('es:form:verbs-18:preterite:1'))).toContain('-é')
  expect(formNote(byId('es:form:verbs-16:preterite:3'))).toContain('durm-')
  expect(formNote(byId('es:form:verbs-03:future:1'))).toContain('tendr-')
  expect(formNote(byId('es:form:people-05:p'))).toContain('las niñas')
  expect(filterSpanish(words, '牛奶咖啡', '').map(w=>w.term)).toEqual(['café'])
})

it('searches scenes, tips, expressions, meanings and grammar without weakening spelling', () => {
  const search = (q:string) => filterSpanish(words, q, '')
  expect(search('CAFE')[0].term).toBe('café')
  expect(search('打招呼 你好')[0].term).toBe('hola')
  expect(search('cafe con leche')[0].term).toBe('café')
  expect(search('mi marido y yo')[0].term).toBe('marido')
  expect(search('ir a pie')[0].term).toBe('ir')
  expect(search('海浪')[0].term).toBe('hola')
  expect(search('fui').slice(0,2).map(w => w.spanishData?.lemma).sort()).toEqual(['ir','ser'])
  expect(search('hablar 过去未完成时')).toHaveLength(6)
  expect(normalizeSpanish('cafe')).not.toBe(normalizeSpanish('café'))
  expect(filterSpanish(words, '', '语法·基础词')).toHaveLength(300)
  expect(filterSpanish(words, '', '语法·现在时')).toHaveLength(192)
})

it('combines a scene, topic and grammar for new items and keeps unrelated reviews', () => {
  const scope = '饮食 / 场景·点餐 / 语法·基础词'
  const plan = buildSpanishGroup(words, { 'basic-01': scheduleSpanishReview(undefined,'basic-01','skipped',new Date(0)) },
    {id:'2026-12-13',entries:{}}, 50, new Date(), false, 'learn', scope)
  expect(plan.review.map(w => w.term)).toEqual(['hola'])
  expect(plan.newWords.map(w => w.term)).toContain('café')
  expect(plan.newWords.every(w => w.category === '饮食' && w.spanishData!.guide!.scenes.includes('点餐') && w.spanishData!.kind === 'lemma')).toBe(true)
  expect(matchesSpanishScope(byId('food-02'), '场景·未收录')).toBe(false)
})

it('uses checked scene clozes for all 300 base words only when a scene is chosen', () => {
  for (const word of base) {
    const data = word.spanishData!
    const task = buildSpanishGroup([word], {}, {id:'2026-12-13',entries:{}}, 50, new Date(), false, 'learn', '场景·' + data.guide!.scenes[0])
    const exercise = task.all[0].spanishData!.cloze
    expect(exercise.id).not.toBe(data.cloze.id)
    expect(normalizeSpanish(exercise.answer)).toBe(word.term)
    expect(exercise.translationZh).toMatch(/[\u4e00-\u9fff]/)
    expect((exercise.before + ' ' + exercise.after).toLowerCase().split(/[^\p{L}]+/u)).not.toContain(word.term)
    expect(exercise.cueZh).not.toContain(word.term)
  }
  const plan = buildSpanishGroup([byId('basic-04')], {}, {id:'2026-12-13',entries:{}}, 50, new Date(), false, 'learn', '场景·点餐')
  expect(plan.all[0].spanishData!.cloze.before).toContain('carta')
  expect(byId('basic-04').spanishData!.cloze.before).toContain('puerta')
  expect(plan.all).toEqual(plan.newWords)
  const promptFor = (id:string) => {
    const w = byId(id)
    return buildSpanishGroup([w], {}, {id:'2026-12-13',entries:{}}, 50,new Date(),false,'learn','场景·'+w.spanishData!.guide!.scenes[0]).all[0].spanishData!
  }
  expect(promptFor('time-01').grammar.noteZh ?? '').not.toContain('camino')
  expect(promptFor('people-22').grammar.noteZh ?? '').not.toContain('la/las')
  expect(promptFor('verbs-25').cloze.cueZh).toContain('接人')
  expect(promptFor('basic-30').cloze.cueZh).toContain('首字母 t')
})

function open(scope: string, seed = words, revision?: number) {
  const db = new PalabraStorage(scope, { vocabularySeeds: { es: seed, en: [] }, vocabularyRevisions: { es: revision } })
  clients.push(db)
  return db
}
function mount(db: PalabraStorage, path: string) {
  render(<MemoryRouter initialEntries={[path]}><App storageClient={db} /></MemoryRouter>)
}

it('refreshes a revision 3 corpus without dropping progress, and shows new help only after recall in an old session', async () => {
  const name = crypto.randomUUID(), hola = byId('basic-01'), legacy = structuredClone(hola)
  delete legacy.spanishData!.guide
  const old = open(name,[legacy],3)
  await old.getVocabulary()
  await old.saveSettings({...DEFAULT_SETTINGS, spanishNewCategory: '饮食'})
  const fluent = scheduleSpanishReview(undefined,'basic-02','fluent',new Date())
  await old.putProgress(fluent)
  await old.createActiveSession(createSpanishSession({all:[legacy],newWords:[legacy],review:[]}))
  old.close()
  const db = open(name,[hola])
  expect((await db.getVocabulary())[0].spanishData!.guide).toEqual(hola.spanishData!.guide)
  expect((await db.getSettings()).spanishNewCategory).toBe('饮食')
  expect(await db.getAllProgress('es')).toEqual([fluent])
  mount(db, '/study')
  const answer = await screen.findByRole('button',{name:'不认识'})
  const phrase = hola.spanishData!.guide!.expression
  expect(screen.queryByText(phrase)).toBeNull()
  await userEvent.click(answer)
  expect(await screen.findByText(phrase)).toBeVisible()
  await userEvent.click(screen.getByRole('button',{name:'重新拼写'}))
  expect(screen.queryByText(phrase)).toBeNull()
})

it('explores related scenes from an entry and starts a matching group through Today', async () => {
  const db = open(crypto.randomUUID(), [byId('basic-01'),byId('food-01'),byId('food-02'),byId('es:form:food-01:p')])
  const user = userEvent.setup()
  mount(db,'/library')
  await user.type(await screen.findByRole('searchbox'), 'cafe')
  await user.click(screen.getByRole('button',{name:/café/}))
  expect(await screen.findByText(byId('food-02').spanishData!.guide!.tipZh)).toBeVisible()
  await user.click(screen.getByRole('button',{name:'浏览场景 点餐'}))
  expect(await screen.findByRole('combobox',{name:'按场景筛选'})).toHaveValue('点餐')
  await user.selectOptions(screen.getByRole('combobox',{name:'按语法筛选'}),'基础词')
  expect(screen.getByRole('button',{name:/agua /})).toBeVisible()
  expect(screen.queryByRole('button',{name:/aguas /})).toBeNull()
  await user.click(screen.getByRole('button',{name:'按此范围学习'}))
  expect(await screen.findByRole('combobox',{name:'新词学习类别'})).toHaveValue('场景·点餐 / 语法·基础词')
  expect(screen.getByText('2 个待学词形')).toBeVisible()
  await user.click(screen.getByRole('button',{name:'开始今天的学习'}))
  await screen.findByRole('textbox',{name:'填写缺少的西语词'})
  expect(screen.getByText('请给我们来点不带气的水，好吗？')).toBeVisible()
  expect(screen.queryByText(/el agua fría/)).toBeNull()
  expect((await db.getActiveSession('es'))?.wordIds).toEqual(['food-01','food-02'])
  cleanup()
  mount(db, '/study')
  expect(await screen.findByText('请给我们来点不带气的水，好吗？')).toBeVisible()
  await user.click(screen.getByRole('button',{name:'不认识'}))
  expect(await screen.findByText(byId('food-01').spanishData!.guide!.tipZh)).toBeVisible()
  expect(screen.getAllByText('请给我们来点不带气的水，好吗？')).toHaveLength(1)
})

it('uses real progress for beginner steps and can isolate the four yo tenses', async () => {
  const user = userEvent.setup()
  const db = open(crypto.randomUUID(), words.filter(w => w.id.startsWith('basic-') || w.spanishData!.lemma === 'ir'))
  await db.putProgress(scheduleSpanishReview(undefined,'basic-01','fluent',new Date()))
  mount(db, '/today')
  await user.click(await screen.findByRole('link', {name:'入门路线'}))
  expect(await screen.findByRole('button',{name:/打招呼.*1.*2/})).toBeVisible()
  await user.click(screen.getByRole('button',{name:/昨天.*简单过去时/}))
  expect(screen.getByRole('button',{name:/^fui 去/})).toBeVisible()
  expect(screen.queryByRole('button',{name:/^fuiste /})).toBeNull()
  await user.click(screen.getByRole('button',{name:/^fui 去/}))
  await user.click(await screen.findByRole('button',{name:/平时.*voy/}))
  expect(await screen.findByRole('heading',{name:'voy'})).toBeVisible()
  await user.click(screen.getByRole('button',{name:'返回上一词'}))
  expect(await screen.findByRole('heading',{name:'fui'})).toBeVisible()
  expect(filterSpanish(words, '', '语法·过去未完成时（我）')).toHaveLength(32)
})

it('shows when all the matching words have been practised',async () => {
  const db = open(crypto.randomUUID(), [byId('food-01'),byId('basic-01')])
  await db.putProgress(scheduleSpanishReview(undefined,'food-01','fluent',new Date()))
  mount(db, '/library')
  await userEvent.selectOptions(await screen.findByRole('combobox',{name:'按场景筛选'}),'点餐')
  expect(screen.getByText('本范围已练完')).toBeVisible()
  expect(screen.queryByRole('button',{name:'按此范围学习'})).toBeNull()
})
