import type { VocabularyEntry } from '../types'
import { formNote, tenses, tenseSeries } from './guides'
import { SpanishGrammarLabel } from './SpanishGrammarLabel'
import styles from './Guide.module.css'

interface Props {
  word: VocabularyEntry
  vocabulary: VocabularyEntry[]
  select?: (id: string) => void
  browse?: (scene: string) => void
  prompt?: string
}

export function SpanishGuide({ word, vocabulary, select, browse, prompt }: Props) {
  const data = word.spanishData
  const guide = data?.guide
  if (!data || !guide) return null
  const series = select ? tenseSeries(word, vocabulary) : []
  const note = formNote(word)
  const showExampleFirst = data.kind === 'form'
  return <aside className={styles.guide} aria-label="单词用法">
    {browse && <SpanishGrammarLabel data={data} />}
    {note && (!data.grammar.mood || data.grammar.tense) && <p className={styles.note}>{note}</p>}
    {showExampleFirst && browse && <section className={styles.phrase}>
      <p lang="es">{data.cloze.before}<strong>{data.cloze.answer}</strong>{data.cloze.after}</p>
      <p>{data.cloze.translationZh}</p>
    </section>}
    {select && series.length > 0 && <section className={styles.timeline} aria-label="同一人称的四个时态">
      <h2>换个时间怎么说 <span lang="es">{series[0].spanishData!.grammar.pronoun}</span></h2>
      <div>
        {series.map(item => {
          const tense = tenses[item.spanishData!.grammar.tense!]
          return <button key={item.id} type="button" onClick={() => select(item.id)}
            aria-current={item.id === word.id ? 'true' : undefined}>
            <small>{tense.cue}</small>
            <strong lang="es">{item.term}</strong>
            <small>{tense.label}</small>
          </button>
        })}
      </div>
    </section>}
    <div className={styles.scenes}>
      <h2>{showExampleFirst ? <><span lang="es">{guide.baseTerm}</span> 的用法</> : '日常用法'}</h2>
      {guide.scenes.map(scene => browse
        ? <button type="button" aria-label={'浏览场景 ' + scene} key={scene} onClick={() => browse(scene)}>{scene}</button>
        : <span key={scene}>{scene}</span>)}
    </div>
    {guide.expression !== prompt && <section className={styles.phrase}>
      <p lang="es">{guide.expression}</p>
      <p>{guide.translationZh}</p>
    </section>}
    <p className={styles.tip}>{guide.tipZh}</p>
  </aside>
}
