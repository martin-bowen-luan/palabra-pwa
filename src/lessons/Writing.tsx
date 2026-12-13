import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAi } from '../ai/AiProvider'
import type { CoachAdvice, CoachInput } from '../ai/protocol'
import { useCoach } from './CoachProvider'
import { lessons, type LessonId } from './content'
import s from './Lessons.module.css'

function Correction({ sentence, goal }: { sentence: string; goal: string }) {
  const { service, settings, unlocked, hasCredential, busy } = useAi()
  const [password, setPassword] = useState('')
  const [preview, setPreview] = useState<CoachInput>()
  const [advice, setAdvice] = useState<CoachAdvice>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const controller = useRef<AbortController | undefined>(undefined)
  useEffect(() => {
    setPreview(undefined)
    setError('')
    setAdvice(undefined)
    setLoading(false)
    return () => controller.current?.abort()
  }, [sentence, settings.revision, unlocked])
  async function unlock() {
    try {
      setError('')
      await service.unlock(password)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '解锁失败。')
    } finally {
      setPassword('')
    }
  }
  async function send() {
    if (!preview || preview.sentence !== sentence || busy || loading) return
    const token = new AbortController()
    controller.current = token
    setError('')
    setLoading(true)
    setPreview(undefined)
    try {
      const result = await service.coach(preview, token.signal)
      if (!token.signal.aborted) setAdvice(result)
    } catch (cause) {
      if (!token.signal.aborted)
        setError(cause instanceof Error ? cause.message : '未能获取批改，请对照参考表达。')
    } finally {
      if (controller.current === token) setLoading(false)
    }
  }
  if (!settings.coachEnabled || !hasCredential)
    return (
      <p className={s.subtle}>
        可离线自查。想要逐句建议，可到<Link to="/settings">设置中配置西语批改</Link>，草稿会保留。
      </p>
    )
  return (
    <div className={s.correction}>
      {!unlocked ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void unlock()
          }}
        >
          <p className={s.subtle}>想用 {settings.model} 批改，可以先解锁。</p>
          <input
            type="password"
            autoComplete="current-password"
            aria-label="本地解锁密码"
            placeholder="本地解锁密码"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button disabled={!password}>解锁批改</button>
        </form>
      ) : (
        <>
          {advice && (
            <div role="status" className={s.advice}>
              <small>
                {settings.model} · {advice.meaning === 'unclear' ? '需要澄清' : '表达建议'}，仅供参考
              </small>
              <p className={s.example} lang="es">
                {advice.suggestion}
              </p>
              <p>{advice.explanationZh}</p>
            </div>
          )}
          {loading ? (
            <button onClick={() => controller.current?.abort()}>正在批改，取消请求</button>
          ) : preview ? (
            <div className={s.advice}>
              <strong>确认发送这些内容？</strong>
              <p lang="es" className={s.example}>
                {preview.sentence}
              </p>
              <p>表达目标 · {goal}</p>
              <p className={s.subtle}>
                {settings.model} · {settings.baseUrl}
                <br />
                会产生 API 费用。请先移除隐私信息，不发送其他记录。
              </p>
              <div className={s.controls}>
                <button onClick={() => setPreview(undefined)}>取消</button>
                <button disabled={busy} onClick={() => void send()}>
                  确认发送
                </button>
              </div>
            </div>
          ) : (
            <button disabled={!sentence || busy} onClick={() => setPreview({ sentence, goal })}>
              {advice ? '再次批改' : '请教练批改'}
            </button>
          )}
        </>
      )}
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
    </div>
  )
}
export function Writing({ id }: { id: LessonId }) {
  const { coach, act } = useCoach()
  const lesson = lessons[id],
    text = coach.run!.writing
  return (
    <div className={s.writing}>
      <small>最后一步 · 自己造句</small>
      <h1>{lesson.writing}</h1>
      <textarea
        rows={4}
        value={text}
        onChange={(e) => act({ type: 'write', text: e.target.value })}
        maxLength={300}
        placeholder={id === '3' ? 'Mañana…' : 'Ayer…'}
        aria-label="我的西语练笔"
        lang="es"
        spellCheck={false}
      />
      <small>草稿仅保存在本机，完成后删除。可跳过练笔。</small>
      <details>
        <summary>写完后对照两种说法</summary>
        {lesson.samples.map(([es, zh]) => (
          <div key={es}>
            <p className={s.example} lang="es">
              {es}
            </p>
            <p>{zh}</p>
          </div>
        ))}
        <p className={s.subtle}>其他自然说法也可以。核对时间、主语和词尾，再看重音。</p>
      </details>
      <Correction sentence={text.trim()} goal={lesson.writing} />
    </div>
  )
}
