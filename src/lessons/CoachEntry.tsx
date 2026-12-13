import { Link } from 'react-router-dom'
import { due, recommendation, unfinished } from './coach'
import { lessons } from './content'
import { useCoach } from './CoachProvider'
import s from './Lessons.module.css'

export function CoachEntry() {
  const { coach, day } = useCoach()
  const id = recommendation(coach, day)
  const count = due(coach, day).length
  const label = id === 'review' ? '错题复测' : id ? lessons[id].title : '今日课已完成'
  return (
    <Link className={s.entry} to="/lessons">
      <span>
        <strong>西语教练</strong>
        <small>
          {id && unfinished(coach, id) ? '继续 · ' : ''}
          {label}
        </small>
      </span>
      <span>
        {count ? count + ' 项待复测' : id ? '约 12 分钟' : '课程目录'} <b aria-hidden="true">›</b>
      </span>
    </Link>
  )
}
