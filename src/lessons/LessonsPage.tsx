import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAppState } from '../app/AppState'
import { StudyFrame } from '../study/StudyFrame'
import base from '../styles/App.module.css'
import { useCoach } from './CoachProvider'
import { due, labels, notes, recommendation, unfinished, type Run } from './coach'
import {
  conjugate,
  lessons,
  questions,
  skills,
  transformations,
  type LessonId,
  type RouteId,
  type Skill,
} from './content'
import { Writing } from './Writing'
import s from './Lessons.module.css'

const ids = Object.keys(lessons) as LessonId[]
const title = (id: RouteId) => (id === 'review' ? '错题复测' : lessons[id].title)
function Notice() {
  const { error, retry } = useCoach()
  return error ? (
    <div role="alert" className={s.error}>
      {error} <button onClick={retry}>重新读取或保存</button>
    </div>
  ) : null
}
function Contents() {
  const { coach, begin, day, clear, saving, error } = useCoach()
  const { vocabulary, progress } = useAppState()
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState(false)
  const recommended = recommendation(coach, day)
  const upcoming = Object.values(coach.reviews).sort((a, b) => a.date.localeCompare(b.date))
  const count = due(coach, day).length
  const next = recommended ?? ids.find((id) => !coach.completed[id])
  const matching =
    next && next !== 'review'
      ? new Set(lessons[next].deck.map((id) => questions[id].verb as string))
      : new Set<string>()
  const learned = [
    ...new Set(
      vocabulary.flatMap((w) =>
        progress[w.id] && w.spanishData && matching.has(w.spanishData.lemma) ? [w.spanishData.lemma] : [],
      ),
    ),
  ]
  const go = (id: RouteId) => {
    begin(id)
    navigate('/lessons/' + id)
  }
  const resume = next && unfinished(coach, next)
  const disabled = saving || !!error
  return (
    <main className={base.page + ' ' + s.page}>
      <header className={base.pageHeader}>
        <h1>西语教练</h1>
        <Link to="/today">回到今日</Link>
      </header>
      <Notice />
      <section className={s.hero}>
        <div className={s.train} aria-hidden="true" />
        <small>
          {resume
            ? '继续上次的练习'
            : recommended === 'review'
              ? '今天先回想一下'
              : recommended
                ? '今天的加练 · 约 12 分钟'
                : next
                  ? '今天已经学过一课，下一课可选'
                  : '三课已完成，随时可以重练'}
        </small>
        <h2>{next ? title(next) : '从习惯说到计划'}</h2>
        <p>
          {next && next !== 'review'
            ? lessons[next].goal
            : next
              ? '用不同的情境，看看上次卡住的地方是否还记得。'
              : '试着用三句话，讲讲平时、昨天和明天。'}
        </p>
        {!!learned.length && <p className={s.subtle}>可以用你背过的 {learned.join('、')} 来造句。</p>}
        {next && (
          <button className={s.main} disabled={disabled} onClick={() => go(next)}>
            {resume
              ? '继续练习'
              : next === 'review'
                ? '开始复测'
                : recommended
                  ? '开始第 ' + next + ' 课'
                  : '额外学一课'}
          </button>
        )}
        <small>每课 6 道练习和一次造句，单独记录，不占背词目标。</small>
      </section>
      <h2 className={s.sectionTitle}>
        我的课程 <small>已完成 {Object.keys(coach.completed).length} / 3</small>
      </h2>
      {ids.map((id) => {
        const session = unfinished(coach, id),
          result = coach.completed[id]
        return (
          <button key={id} disabled={disabled} className={s.row} onClick={() => go(id)}>
            <b>{id}</b>
            <span>
              {title(id)}
              <small>
                {session ? '已保留进度' : result ? '上次独立答对 ' + result.right + ' / 6' : lessons[id].goal}
              </small>
            </span>
            <em>{session ? '继续' : result ? '重练' : '开始'}</em>
          </button>
        )
      })}
      <h2 className={s.sectionTitle}>
        待复测 <small>{count} 项已到期</small>
      </h2>
      {!upcoming.length ? (
        <p className={s.subtle}>用过提示、跳过或答错的内容，会安排在次日复测。</p>
      ) : (
        upcoming.map((r) => (
          <div key={r.skill} className={s.schedule}>
            <span>
              {skills[r.skill]} <small>{labels[r.outcome]}</small>
            </span>
            <small>{r.date <= day ? '已到期' : r.date}</small>
          </div>
        ))
      )}
      {(count > 0 || unfinished(coach, 'review')) && next !== 'review' && (
        <button className={s.secondary} disabled={disabled} onClick={() => go('review')}>
          去复测
        </button>
      )}
      <div className={s.bottom}>
        <Link to="/settings">设置可选的 AI 批改</Link>
        {confirm ? (
          <div>
            <p>确认删除全部教练课程进度、草稿和复测记录？背词进度与模型配置会保留。</p>
            <div className={s.controls}>
              <button onClick={() => setConfirm(false)}>取消</button>
              <button
                disabled={disabled}
                onClick={() => {
                  clear()
                  setConfirm(false)
                }}
              >
                确认删除
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setConfirm(true)}>清空教练记录</button>
        )}
      </div>
    </main>
  )
}

function Practice({ run }: { run: Run }) {
  const { act } = useCoach()
  const { vocabulary } = useAppState()
  const item = run.queue[0],
    q = questions[item.id],
    feedback = run.feedback
  const input = useRef<HTMLInputElement>(null)
  const [pre, post] = q.line.split('_')
  const transform = item.kind === 'core' && !run.retried && !feedback ? transformations[q.id] : undefined
  const blocks =
    item.kind === 'core' &&
    !run.retried &&
    ['planStudyYou', 'planTakeYou', 'planCall', 'planOffice', 'planHome'].includes(q.id)
  const parts = blocks ? [q.verb, 'va', 'a', 'voy', 'vas'] : []
  useEffect(() => {
    if (!feedback && !blocks && run.results.length && input.current) {
      input.current.focus({ preventScroll: true })
    }
  }, [feedback, blocks, run.results.length])
  const setDraft = (text: string) => act({ type: 'draft', text })
  const theme =
    run.id === 'review' || item.kind === 'review'
      ? q.plan
        ? '3'
        : q.skill === 'pastShe' || q.skill === 'pastTu'
          ? '2'
          : '1'
      : run.id
  const example = lessons[theme]
  const comparisonLabel = (skill: Skill) => {
    if (skill === 'habit') return '平时我'
    const who = skill.endsWith('Tu') ? '你' : skill.endsWith('She') ? '他 / 她' : '我'
    return q.plan ? who + '打算' : '昨天' + who
  }
  const compare: Skill[] = q.plan
    ? ['planYo', 'planTu', 'planShe']
    : q.skill === 'pastTu' || theme === '2'
      ? ['pastYo', 'pastTu', 'pastShe']
      : ['habit', 'pastYo', 'pastShe']
  const form = vocabulary.find((w) => w.id === q.formId)
  const add = (letter: string) => {
    const el = input.current
    if (!el) return
    el.focus()
    const start = el.selectionStart ?? el.value.length,
      end = el.selectionEnd ?? start
    if (el.value.length - (end - start) >= 60) return
    el.setRangeText(letter, start, end, 'end')
    setDraft(el.value)
  }
  const help = q.plan
    ? '先选 voy、vas 或 va，再写 a 和动词原形。'
    : q.skill === 'habit'
      ? '描述我的习惯，用现在时，词尾是 -o。'
      : q.skill === 'pastYo'
        ? '我做完了这件事，去掉 -ar，加上 -é。'
        : q.skill === 'pastTu'
          ? '是你做的，简单过去时的词尾是 -aste。'
          : '是他或她做的，简单过去时的词尾是 -ó。'
  return (
    <div className={s.practice}>
      {!feedback && (!transform || item.reason) && (
        <p className={s.reason}>
          {run.retried
            ? '遮住答案，自己再写一次。'
            : (item.reason ??
              (run.results.length === 0
                ? '先试一句，再看讲解。'
                : q.plan
                  ? '用 ir a 加动词原形表达计划。'
                  : '先看是谁做的，再看时间。'))}
        </p>
      )}
      {transform && (
        <div className={s.transform}>
          <small>{transform[1]}</small>
          <p lang="es" className={s.example}>
            {transform[0]}
          </p>
        </div>
      )}
      <h1>{q.zh}</h1>
      <p lang="es" className={s.sentence}>
        {pre}
        {feedback ? <strong>{q.answer}</strong> : <span className={s.blank} aria-label="空白" role="img" />}
        {post}
      </p>
      {!feedback ? (
        <form
          id="coach-form"
          onSubmit={(e) => {
            e.preventDefault()
            act({ type: 'answer', text: run.draft })
          }}
          autoComplete="off"
        >
          <label htmlFor="coach-answer">
            {q.plan ? '用 ir a 加 ' : '填入 '}
            <b lang="es">{q.verb}</b>（{q.meaning}）{q.plan ? '，写出完整短语' : ' 的适当形式'}
          </label>
          <input
            id="coach-answer"
            ref={input}
            value={run.draft}
            aria-label="填入西语"
            lang="es"
            maxLength={60}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            placeholder={q.plan ? '写下三个词' : '写下一个词'}
            onChange={(e) => setDraft(e.target.value)}
          />
          {blocks ? (
            <div className={s.blocks}>
              <small>按顺序点选 3 个词，也可以直接输入。</small>
              <div>
                {parts.map((word) => (
                  <button
                    key={word}
                    type="button"
                    lang="es"
                    disabled={
                      run.draft.split(/\s+/).includes(word) || run.draft.trim().split(/\s+/).length >= 3
                    }
                    onClick={() => setDraft([run.draft.trim(), word].filter(Boolean).join(' '))}
                  >
                    {word}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={!run.draft}
                onClick={() => setDraft(run.draft.trim().split(/\s+/).slice(0, -1).join(' '))}
              >
                撤回一词
              </button>
            </div>
          ) : (
            <div className={s.accents}>
              {[...'áéíóúñ'].map((letter) => (
                <button
                  type="button"
                  key={letter}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => add(letter)}
                >
                  {letter}
                </button>
              ))}
            </div>
          )}
          {run.hint && (
            <p className={s.reason} role="status">
              {help}
            </p>
          )}
          <div className={s.controls}>
            <button type="button" disabled={run.hint} onClick={() => act({ type: 'hint' })}>
              提示
            </button>
            <button type="button" onClick={() => act({ type: 'show' })}>
              看讲解
            </button>
            <button type="button" onClick={() => act({ type: 'skip' })}>
              暂时跳过
            </button>
          </div>
        </form>
      ) : (
        <div className={s.feedback}>
          <div role="status">
            <strong
              className={
                feedback.outcome === 'right' || feedback.outcome === 'alternative' ? s.correct : s.error
              }
            >
              {feedback.outcome === 'right'
                ? run.retried
                  ? '这次写对了'
                  : run.hint
                    ? '借助提示写对了'
                    : '独立答对'
                : feedback.outcome === 'alternative'
                  ? '这个说法也对'
                  : feedback.text
                    ? '你写的是 ' + feedback.text
                    : labels[feedback.outcome]}
            </strong>
            <p>
              {feedback.outcome !== 'right' && notes[feedback.outcome]} {help}
            </p>
          </div>
          <div className={s.compare}>
            {compare.map((skill) => (
              <div key={skill} className={q.skill === skill ? s.selected : ''}>
                <small>{comparisonLabel(skill)}</small>
                <b lang="es">
                  {q.plan
                    ? conjugate(q.verb, skill).split(' ').slice(0, 2).join(' ')
                    : conjugate(q.verb, skill)}
                </b>
              </div>
            ))}
          </div>
          {form && (
            <p className={s.subtle}>
              {form.term} · {form.spanishData?.grammarLabel}
            </p>
          )}
          <details>
            <summary>本课讲解和例句</summary>
            <p>{example.rule}</p>
            {example.examples.map(([es, zh]) => (
              <div key={es}>
                <p lang="es" className={s.example}>
                  {es}
                </p>
                <small>{zh}</small>
              </div>
            ))}
          </details>
        </div>
      )}
    </div>
  )
}

function Summary({ run }: { run: Run }) {
  const { coach, day } = useCoach()
  const primary = run.results.filter((x) => x.kind === (run.id === 'review' ? 'review' : 'core'))
  const right = primary.filter((x) => x.outcome === 'right').length
  const issues = [
    ...new Set(run.results.filter((x) => x.outcome !== 'right').map((x) => questions[x.id].skill)),
  ]
  const independent = [
    ...new Set(primary.filter((x) => x.outcome === 'right').map((x) => questions[x.id].skill)),
  ].filter((k) => !issues.includes(k))
  return (
    <div className={s.summary}>
      <div className={s.train} aria-hidden="true" />
      <h1>{run.id === 'review' ? '复测完成' : '本课完成'}</h1>
      {!!primary.length && (
        <p className={s.score}>
          {right} / {primary.length} <small>首次独立答对</small>
        </p>
      )}
      {independent.length > 0 && <p>这次能独立写出“{independent.map((k) => skills[k]).join('”、“')}”。</p>}
      {issues.length > 0 ? (
        <>
          <h2>下次再试</h2>
          {issues.map((k) => (
            <div className={s.schedule} key={k}>
              <span>{skills[k]}</span>
              <small>{coach.reviews[k]?.date}</small>
            </div>
          ))}
        </>
      ) : (
        <p>下次换一个场景，试试不看动词原形，自己说两句话。</p>
      )}
      {run.id !== 'review' && <p className={s.subtle}>课程单独记录，今天的背词目标不变。</p>}
      {due(coach, day).length > 0 && <p>还有 {due(coach, day).length} 项已到期，可回目录复测。</p>}
    </div>
  )
}

function Classroom({ id }: { id: RouteId }) {
  const { coach, begin, act, error, saving } = useCoach()
  const navigate = useNavigate()
  const run = coach.run?.id === id ? coach.run : undefined
  const started = useRef(false)
  useEffect(() => {
    if (run) started.current = false
    if (!started.current && !run && !error) {
      started.current = true
      begin(id)
    }
  }, [begin, id, run, error])
  if (!run)
    return (
      <main className={base.page}>
        <Link to="/lessons">课程目录</Link>
        <Notice />
      </main>
    )
  const isCore = id !== 'review'
  if (!isCore && !run.queue.length && !run.results.length)
    return (
      <main className={base.page + ' ' + s.page}>
        <header className={base.pageHeader}>
          <h1>错题复测</h1>
          <Link to="/lessons">课程目录</Link>
        </header>
        <p>暂时没有单独待复测的题目。若在其他课中已开始作答，请从目录继续原课。</p>
      </main>
    )
  const items = run.results.filter((x) => x.kind === (isCore ? 'core' : 'review'))
  const feedback = run.feedback
  const kind = run.queue[0]?.kind
  const done = run.phase !== 'practice'
  const counted = Boolean(feedback || run.retried)
  const total = isCore
    ? lessons[id].deck.length
    : items.length +
      run.queue.filter((x) => x.kind === 'review').length -
      (kind === 'review' && counted ? 1 : 0)
  const primary = kind === (isCore ? 'core' : 'review')
  const position = done ? total : items.length + (primary && !counted ? 1 : 0)
  const heading = (
    <header className={s.head}>
      <div>
        <Link to="/lessons">‹ 目录</Link>
        <strong>{title(id)}</strong>
        <small>
          {kind === 'review' && isCore
            ? '课前复测'
            : kind === 'retest'
              ? '再试一次'
              : done
                ? run.phase === 'write'
                  ? '造句'
                  : '小结'
                : position + ' / ' + total}
        </small>
      </div>
      <div className={s.track}>
        {Array.from({ length: total }, (_, i) => (
          <i key={i} data-active={i < position} />
        ))}
      </div>
      <Notice />
    </header>
  )
  const actions = (
    <div className={s.actions}>
      {run.phase === 'finish' ? (
        <button className={s.main} onClick={() => navigate('/lessons')}>
          回到课程目录
        </button>
      ) : run.phase === 'write' ? (
        <button className={s.main} onClick={() => act({ type: 'finish' })}>
          完成本课
        </button>
      ) : feedback ? (
        <button className={s.main} onClick={() => act({ type: 'next' })}>
          {!['right', 'skip'].includes(feedback.outcome)
            ? '遮住答案再写'
            : run.queue.length > 1
              ? '下一句'
              : isCore
                ? '试着自己造句'
                : '查看小结'}
        </button>
      ) : (
        <button type="submit" form="coach-form" className={s.main} disabled={!run.draft.trim()}>
          核对答案
        </button>
      )}
      <span className={s.saveState}>{error ? '进度尚未保存' : saving ? '本机保存中…' : '已保存在本机'}</span>
    </div>
  )
  const key = [run.phase, run.queue.length, feedback?.outcome, run.retried].join('.')
  return (
    <StudyFrame key={key} label="西语教练" header={heading} actions={actions}>
      {run.phase === 'finish' ? (
        <Summary run={run} />
      ) : run.phase === 'write' && isCore ? (
        <Writing id={id} />
      ) : (
        <Practice run={run} />
      )}
    </StudyFrame>
  )
}
export function LessonsPage() {
  const { lessonId } = useParams()
  const { settings } = useAppState()
  const { ready } = useCoach()
  if (settings.learningLanguage !== 'es')
    return (
      <main className={base.page}>
        <p>请先切换到西班牙语，再打开西语教练。</p>
        <Link to="/today">回到今日</Link>
      </main>
    )
  if (!ready)
    return (
      <main className={base.page}>
        <p>正在读取课程…</p>
        <Notice />
      </main>
    )
  if (!lessonId) return <Contents />
  if (lessonId !== 'review' && !ids.includes(lessonId as LessonId)) return <Navigate to="/lessons" replace />
  return <Classroom key={lessonId} id={lessonId as RouteId} />
}
