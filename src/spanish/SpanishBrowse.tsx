import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAppState } from '../app/AppState'
import type { VocabularyEntry } from '../types'
import { guideOptions, matchesSpanishScope, spanishScope } from './guides'
import { SpanishCategorySwitch } from './SpanishCategorySwitch'
import { SpanishGrammarLabel } from './SpanishGrammarLabel'
import styles from './Guide.module.css'

interface Props {
  category: string
  scene: string
  grammar: string
  setCategory: (v: string) => void
  setScene: (v: string) => void
  setGrammar: (v: string) => void
  count: number
  searching: boolean
  reset: () => void
}

const steps = [
  {scene:'打招呼', grammar:'基础词', title:'见面和道别', phrase:'¡Hola!'},
  {scene:'介绍自己', grammar:'基础词', title:'介绍自己', phrase:'Soy de…'},
  {scene:'点餐', grammar:'基础词', title:'在餐馆点餐', phrase:'Para mí…'},
  {scene:'问路', grammar:'基础词', title:'问路和找地方', phrase:'¿Dónde está…?'},
  {scene:'', grammar:'现在时（我）', title:'说说我的日常', phrase:'Trabajo…'},
  {scene:'', grammar:'简单过去时（我）', title:'昨天做了什么', phrase:'Ayer trabajé…'},
  {scene:'', grammar:'过去未完成时（我）', title:'以前常做什么', phrase:'Antes trabajaba…'},
  {scene:'', grammar:'简单将来时（我）', title:'明天的计划', phrase:'Mañana trabajaré…'},
]

export function SpanishBrowse({ category, scene, grammar, setCategory, setScene, setGrammar, count, searching, reset }: Props) {
  const { categories, vocabulary, progress } = useAppState()
  const [params] = useSearchParams()
  const [showPath, setShowPath] = useState(params.get('path') === 'beginner' && !scene && !grammar && category === '全部' && !searching)
  const path = useMemo(() => steps.flatMap(step => {
    const scope = spanishScope('', step.scene, step.grammar)
    const matching = vocabulary.filter(w => matchesSpanishScope(w, scope))
    const done = matching.filter(w => progress[w.id]).length
    return matching.length ? [{...step, scope, total: matching.length, done}] : []
  }), [progress, vocabulary])
  const scope = spanishScope(category, scene, grammar)
  const pending = useMemo(() => !scope ? 0 : vocabulary.filter(w =>
    !progress[w.id] && matchesSpanishScope(w, scope)).length, [scope, vocabulary, progress])
  const options = useMemo(() => guideOptions(vocabulary), [vocabulary])
  const menus = [
    { label: '主题', items: categories.filter(s => s !== '全部'), value: category === '全部' ? '' : category, set: (v:string) => setCategory(v || '全部') },
    { label: '场景', items: options.scenes, value: scene, set: setScene },
    { label: '语法', items: options.grammar, value: grammar, set: setGrammar },
  ]
  const chooseStep = (step: typeof steps[number]) => {
    reset()
    setScene(step.scene)
    setGrammar(step.grammar)
    setShowPath(false)
  }
  return <section aria-label="筛选西语词库">
    {path.length > 0 && <section className={styles.path}>
      <button className={styles.disclosure} aria-expanded={showPath} onClick={() => setShowPath(!showPath)}>
        <strong>入门路线</strong><span>日常对话 · 四个时态</span><span aria-hidden="true">{showPath ? '−' : '+'}</span>
      </button>
      {showPath && <div className={styles.steps}>
        <p>先用基础词开口，再用“我”练习四个时态。右侧是已练词数，重复出现的词共用进度。</p>
        {path.map((step, i) => <button type="button" key={step.scope} onClick={() => chooseStep(step)}
          aria-pressed={scope === step.scope}>
          <span>{String(i+1).padStart(2,'0')}</span>
          <span><strong>{step.title}</strong><small>{step.scene || step.grammar} · <span lang="es">{step.phrase}</span></small></span>
          <span>{step.done} / {step.total}</span>
        </button>)}
      </div>}
    </section>}
    <div className={styles.menus}>
      {menus.map(m => <select key={m.label} value={m.value} aria-label={'按' + m.label + '筛选'}
        data-active={Boolean(m.value)} onChange={event => m.set(event.target.value)}>
        <option value="">全部{m.label}</option>
        {m.items.map(item => <option key={item} value={item}>{item}</option>)}
      </select>)}
    </div>
    {grammar && <span className={styles.scope}>{[category !== '全部' && category,scene,grammar].filter(Boolean).join(' · ')}</span>}
    <div className={styles.summary}>
      <span aria-live="polite">{count} 个词形{scope && !searching && pending > 0 && pending < count ? ' · 待学 ' + pending : ''}</span>
      {(scope || searching) && <button type="button" onClick={reset}>重置</button>}
      {scope && count > 0 && !searching && (pending
        ? <SpanishCategorySwitch category={scope} compact />
        : <span className={styles.done}>本范围已练完</span>)}
    </div>
    {scope && searching && count > 0 && <p className={styles.hint}>清除搜索并切回全部，就能按所选范围安排新词。</p>}
  </section>
}

export function SpanishRow({word, open}: {word:VocabularyEntry; open: (id: string) => void}) {
  const data = word.spanishData
  const origin = data?.kind === 'form' && data.lemma !== word.term ? data.lemma : ''
  const label = [word.term,word.meaningZh,origin,data?.grammarLabel ?? word.partOfSpeech,...(data?.guide?.scenes ?? [])].filter(Boolean).join(' ')
  return <button type="button" id={'entry-' + word.id} aria-label={label} className={styles.row} onClick={() => open(word.id)}>
    <span><strong lang="es">{word.term}{origin && <i> ← {origin}</i>}</strong><span>{word.meaningZh}</span></span>
    <span>{data ? <SpanishGrammarLabel data={data} /> : word.partOfSpeech}<small>{data?.guide?.scenes.join(' · ')}</small></span>
  </button>
}
