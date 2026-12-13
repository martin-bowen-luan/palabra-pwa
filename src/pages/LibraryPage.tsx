import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { BackIcon, SearchIcon } from '../components/Icons'
import { LanguageSwitch } from '../components/LanguageSwitch'
import { PronunciationButton } from '../components/PronunciationButton'
import { WordRelations } from '../components/WordRelations'
import { SentenceSpeechButton } from '../components/SentenceSpeechButton'
import { useAi } from '../ai/AiProvider'
import { useAppState } from '../app/AppState'
import { pronunciationPlayer } from '../audio/pronunciation'
import styles from '../styles/App.module.css'
import { SpanishDictionary, groupSpanishResults } from '../spanish/SpanishDictionary'
import spanishStyles from '../spanish/Spanish.module.css'
import { WordbookSwitch } from '../wordbooks/WordbookSwitch'
import { PrimaryRangeFilter } from '../wordbooks/PrimaryRangeFilter'
import { EditorialExampleNote, EditorialMeaningNote } from '../components/EditorialNote'
import { projectWordbook } from '../wordbooks/catalog'
import type { PrimaryRange } from '../wordbooks/types'
import { SpanishCategorySwitch } from '../spanish/SpanishCategorySwitch'
import { filterSpanish, spanishScope } from '../spanish/guides'
import { SpanishBrowse, SpanishRow } from '../spanish/SpanishBrowse'
import { SpanishGuide } from '../spanish/SpanishGuide'
import guideStyles from '../spanish/Guide.module.css'
import { englishGuide, englishTags } from '../wordbooks/englishGuides'

export function LibraryPage() {
  const { categories, progress, settings, vocabulary, bookVocabulary,selectedWordbook,wordbooks } = useAppState()
  const [range,setRange]=useState<PrimaryRange>({})
  const { settings: aiSettings } = useAi()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('全部')
  const [scene, setScene] = useState('')
  const [grammar, setGrammar] = useState('')
  const [englishTag, setEnglishTag] = useState('')
  const guided = settings.learningLanguage === 'es' && vocabulary.some(w => w.spanishData?.guide)
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const selectedId = searchParams.get('word')
  const contextBook=wordbooks.find(b=>b.id===searchParams.get('book'))??selectedWordbook
  const selected = useMemo(() => {
    if (!selectedId) return undefined
    const projected = contextBook && settings.learningLanguage === 'en'
      ? contextBook === selectedWordbook ? bookVocabulary : projectWordbook(vocabulary, contextBook)
      : vocabulary
    return projected.find(w => w.id === selectedId) ?? vocabulary.find(w => w.id === selectedId)
  }, [selectedId, contextBook, selectedWordbook, settings.learningLanguage, vocabulary, bookVocabulary])
  const browseWords=useMemo(()=>settings.learningLanguage==='en'&&selectedWordbook?.id==='en-oxford-primary'?projectWordbook(vocabulary,selectedWordbook,range):bookVocabulary,[vocabulary,bookVocabulary,selectedWordbook,range,settings.learningLanguage])
  const heading = useRef<HTMLHeadingElement>(null)
  const library = useRef<HTMLElement>(null)
  const englishIndex = useMemo(() => {
    const index = new Map<string, string[]>()
    const labels = new Set<string>()
    if (settings.learningLanguage === 'en') {
      for (const w of browseWords) {
        const tags = englishTags(w)
        index.set(w.id, tags)
        for (const label of tags) labels.add(label)
      }
    }
    return { index, labels: [...labels] }
  }, [browseWords, settings.learningLanguage])
  const from = location.state?.wordLinkFrom
  const backLabel = from === '/study' ? '返回学习' : typeof from === 'string' && from.startsWith('/library?') ? '返回上一词' : '返回词库'
  const goBack = () => {
    if (from === '/study' || from === '/library' || typeof from === 'string' && from.startsWith('/library?')) navigate(-1)
    else navigate('/library', { replace: true })
  }
  const [visibleCount, setVisibleCount] = useState(80)
  const [view, setView] = useState<'all' | 'learned'>('all')
  const reset = () => {
    setCategory('全部')
    setScene('')
    setGrammar('')
    setEnglishTag('')
    setQuery('')
    setView('all')
    setVisibleCount(80)
  }
  const lastOpened = useRef<string | null>(null)
  const open = (id:string) => {
    lastOpened.current = id
    setSearchParams({word:id},{state:{wordLinkFrom:'/library'}})
  }
  const selectForm = (id:string) => {
    if (id !== selectedId) setSearchParams({word:id},{state:{wordLinkFrom:location.pathname+location.search}})
  }
  const browseScene = (tag:string) => {
    lastOpened.current = null
    reset()
    setScene(tag)
    navigate('/library')
  }
  const filtered = useMemo(() => {
    if (guided) {
      const pool = view === 'all' ? browseWords : browseWords.filter(w => progress[w.id])
      return filterSpanish(pool, query, spanishScope(category, scene, grammar))
    }
    const needle = query.trim().toLocaleLowerCase('es')
    return browseWords.filter((word) =>
      (view === 'all' || Boolean(progress[word.id])) &&
      (category === '全部' || word.category === category) &&
      (!englishTag || englishIndex.index.get(word.id)?.includes(englishTag)) &&
      (!needle || word.term.toLocaleLowerCase(word.language).includes(needle) || word.meaningZh.includes(needle) || englishIndex.index.get(word.id)?.includes(needle) || word.spanishData?.lemma.toLocaleLowerCase('es').includes(needle) || word.spanishData?.grammarLabel.includes(needle) || word.spellingVariants?.some((variant) => variant.toLocaleLowerCase('en').includes(needle))),
    )
  }, [category, scene, grammar, guided, progress, query, view, browseWords, englishTag, englishIndex])
  useEffect(() => {
    reset()
    setRange({})
  }, [settings.learningLanguage,settings.englishWordbook])
  useEffect(() => setVisibleCount(80), [category, scene, grammar, englishTag, query, view,range])
  useEffect(() => () => pronunciationPlayer.stop(), [selectedId])
  useEffect(() => {
    if (!selectedId && lastOpened.current) {
      const row = document.getElementById('entry-' + lastOpened.current)
      const group = row?.closest('details')
      if (group) group.open = true
      row?.focus({ preventScroll: true })
      row?.scrollIntoView?.({block:'center',behavior:'instant'})
      lastOpened.current = null
    } else if (!selectedId) library.current?.scrollIntoView?.({block:'start',behavior:'instant'})
    heading.current?.focus({ preventScroll: true })
    heading.current?.closest('main')?.scrollIntoView?.({ block: 'start', behavior: 'instant' })
  }, [selectedId])
  const visibleWords = filtered.slice(0, visibleCount)
  const spanishGroups = settings.learningLanguage === 'es' && vocabulary.some(word=>word.spanishData) ? groupSpanishResults(filtered) : undefined

  if (selectedId && !selected) return <main className={styles.page}>
    <button className={styles.backButton} onClick={goBack}><BackIcon />{backLabel}</button>
    <div className={styles.emptyState}><h1>词库未收录这个词</h1><p>请返回词库搜索当前语言的词汇。</p></div>
  </main>

  if (selected) {
    const stage = progress[selected.id]?.stage
    return <main className={styles.page}>
      <button className={styles.backButton} onClick={goBack}><BackIcon />{backLabel}</button>
      <section className={`${styles.wordDetail} ${guided ? guideStyles.detail : ''}`}>
        <p>{selected.category}</p>
        {selected.language==='en'&&!bookVocabulary.some(w=>w.id===selected.id)&&<p className={styles.bookNote}>当前词书未收录 · 记忆仍与英语词库共享</p>}
        <h1 ref={heading} tabIndex={-1} lang={selected.language}>{selected.term}</h1>
        {selected.language === 'en' && <div className={styles.pronunciationRow}>
          <span>{selected.pronunciation?.ipa || '美式发音'}</span>
          <PronunciationButton word={selected} />
        </div>}
        <span className={styles.annotationLine} />
        <div><span>{selected.partOfSpeech}</span><strong>{selected.meaningZh}</strong></div>
        <EditorialMeaningNote word={selected} />
        {selected.language === 'en' && <aside className={styles.englishGuide} aria-label="用法提示">
          <span>{englishTags(selected).join(' · ')}</span>
          <p>{englishGuide(selected)}</p>
        </aside>}
        <SpanishGuide word={selected} vocabulary={vocabulary} select={selectForm} browse={browseScene} />
        {selected.examples.slice(selected.spanishData?.guide && selected.spanishData.kind === 'form' ? 1 : 0, 3).map((example) => <div className={styles.examplePair} key={`${example.text}-${example.translationZh}`}>
          <EditorialExampleNote example={example} />
          <blockquote lang={selected.language}>{example.text}</blockquote>
          {aiSettings.enabled && selected.language === 'en' && <SentenceSpeechButton text={example.text} />}
          <p>{example.translationZh}</p>
        </div>)}
        <WordRelations key={selected.id} word={selected} vocabulary={vocabulary} bookContext={contextBook?.id==='en-highschool'?undefined:contextBook?.id} />
        <SpanishDictionary word={selected} vocabulary={vocabulary} progress={progress} select={selectForm} />
        <footer>{progress[selected.id]?.skipReview ? '已标为熟练 · 无需复习' : stage === undefined ? '还没有学习' : `记忆阶段 ${stage + 1} / ${progress[selected.id]?.scheduleVersion === 1 ? 7 : 5}`}{progress[selected.id]?.reviewPriority === 'skipped' && ' · 拼写跳过，优先复习'}</footer>
      </section>
    </main>
  }

  return <main ref={library} className={`${styles.page} ${guided ? guideStyles.library : ''}`}>
    <header className={styles.pageHeader}><h1>词库</h1><span>{guided ? `${bookVocabulary.filter(w => w.spanishData?.kind === 'lemma').length} 基础词 · ${bookVocabulary.length} 词形` : `${bookVocabulary.length} 个词`}</span></header>
    <LanguageSwitch />
    <WordbookSwitch />
    {settings.learningLanguage==='en'&&selectedWordbook?.id==='en-oxford-primary'&&<PrimaryRangeFilter value={range} onChange={next=>{setRange(next);setEnglishTag('')}} label="浏览"/>}
    <div className={styles.libraryViews} role="group" aria-label="词库范围">
      <button type="button" className={view === 'all' ? styles.libraryViewActive : ''} aria-pressed={view === 'all'} onClick={() => setView('all')}>全部</button>
      <button type="button" className={view === 'learned' ? styles.libraryViewActive : ''} aria-pressed={view === 'learned'} onClick={() => setView('learned')}>已背</button>
    </div>
    <label className={styles.searchBox}>
      <SearchIcon />
      <input type="search" aria-label="搜索词库" placeholder={settings.learningLanguage === 'en' ? '搜索英语或中文' : guided ? '搜单词、中文、场景或用法' : '搜索西语或中文'} value={query} onChange={(event) => setQuery(event.target.value)} />
    </label>
    {guided ? <SpanishBrowse {...{category, scene, grammar, setCategory, setScene, setGrammar, reset}}
      count={filtered.length} searching={view !== 'all' || Boolean(query.trim())} /> : <>
    {settings.learningLanguage === 'en' && <div className={styles.tagFilter}>
      <select aria-label="按英语标签筛选" value={englishTag} onChange={event=>setEnglishTag(event.target.value)}>
        <option value="">全部词性与用法</option>
        {englishIndex.labels.map(tag=><option key={tag} value={tag}>{tag}</option>)}
      </select>
      <span aria-live="polite">{filtered.length} 个词条</span>
    </div>}
    {(settings.learningLanguage !== 'en' || categories.length > 2) && <div className={styles.categoryRail} aria-label="词库分类">
      {categories.map((item) => <button key={item} className={category === item ? styles.categoryActive : ''} onClick={() => setCategory(item)}>{item}</button>)}
    </div>}
    <SpanishCategorySwitch category={category} />
    </>}
    <div className={styles.dictionaryList}>
      {spanishGroups ? spanishGroups.slice(0, visibleCount).map(group => group.words.length === 1
        ? <SpanishRow key={group.term} word={group.words[0]} open={open} />
        : <details key={group.term} className={spanishStyles.searchGroup}>
          <summary><strong lang="es">{group.term}</strong><span>{group.words.length} 种语法用法</span>
            <span>{[...new Set(group.words.map(w => w.meaningZh))].join(' / ')}</span></summary>
          {group.words.map(word => <SpanishRow key={word.id} word={word} open={open} />)}
        </details>) : visibleWords.map((word) => <button key={word.id} id={'entry-' + word.id} className={styles.dictionaryRow} onClick={() => open(word.id)}>
        <span><strong>{word.term}</strong><small>{word.partOfSpeech} {englishIndex.index.get(word.id)?.[0]}</small></span>
        <span>{word.meaningZh}</span>
      </button>)}
      {visibleCount < (spanishGroups?.length??filtered.length) && <button className={styles.loadMoreButton} onClick={() => setVisibleCount((count) => count + 80)}>显示更多</button>}
      {!filtered.length && <div className={styles.emptyState}>
        <h2>{view === 'learned' && !Object.keys(progress).length ? '还没有背过单词' : '没有找到这个词'}</h2>
        <p>{view === 'learned' && !Object.keys(progress).length ? '开始学习后，背过的词会出现在这里。' : '换一个关键词或分类试试。'}</p>
      </div>}
    </div>
  </main>
}
