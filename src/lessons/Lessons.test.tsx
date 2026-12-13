import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { DEFAULT_SETTINGS, PalabraStorage } from '../data/storage'
import { spanishFixture } from '../spanish/fixtures'
import { emptyCoach, start, step } from './coach'
import { AiService } from '../ai/service'
import { DEFAULT_AI_SETTINGS } from '../ai/types'
import { questions } from './content'
const stores: PalabraStorage[] = []
function setup() {
  const db = new PalabraStorage(crypto.randomUUID(), {
    vocabularySeeds: { es: [spanishFixture()], en: [{ ...spanishFixture(), id: 'en:test', language: 'en' }] },
  })
  stores.push(db)
  return db
}
function mount(db: PalabraStorage, path = '/today') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App storageClient={db} />
    </MemoryRouter>,
  )
}
afterEach(() => {
  cleanup()
  stores.splice(0).forEach((db) => db.close())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
describe('西语教练页面', () => {
  it('starts from Today, persists draft and feedback, retries without showing the answer, keeps vocabulary separate', async () => {
    const db = setup()
    mount(db)
    await userEvent.click(await screen.findByRole('link', { name: /西语教练/ }))
    await click('开始第 1 课')
    const textbox = await screen.findByRole('textbox', { name: '填入西语' })
    expect(screen.queryByText('tomé')).toBeNull()
    await userEvent.type(textbox, 'tomo')
    await waitFor(async () => expect((await db.getCoach()).run?.draft).toBe('tomo'))
    cleanup()
    mount(db, '/lessons/1')
    await screen.findByDisplayValue('tomo')
    await click('核对答案')
    await screen.findByText(/人称对了/)
    await waitFor(async () => expect((await db.getCoach()).run?.feedback?.outcome).toBe('time'))
    cleanup()
    mount(db, '/lessons/1')
    await click('遮住答案再写')
    expect(screen.queryByText('tomé')).toBeNull()
    await userEvent.type(await screen.findByRole('textbox', { name: '填入西语' }), 'tom')
    await click('é')
    await click('核对答案')
    await click('下一句')
    await screen.findByText('昨天，我在家工作了两小时。')
    expect(await db.getAllProgress()).toEqual([])
    expect(await db.getSpanishDays()).toEqual([])
    expect(await db.getGroupOutbox()).toEqual([])
  })
  it('does not expose Spanish activity or start a session in English', async () => {
    const db = setup()
    await db.saveSettings({ ...DEFAULT_SETTINGS, learningLanguage: 'en' })
    mount(db, '/lessons/2')
    await screen.findByText(/请先切换到西班牙语/)
    expect((await db.getCoach()).run).toBeUndefined()
    expect((await db.getSettings()).learningLanguage).toBe('en')
  })
  it('allows offline writing and applies explicit preview and confirmation only to the current text', async () => {
    const cryptoModule = 'node:crypto'
    const { webcrypto } = await import(/* @vite-ignore */ cryptoModule)
    vi.stubGlobal('crypto', webcrypto)
    const db = setup()
    const day = '2026-12-13'
    let coach = start(emptyCoach(), '3', day, [])
    for (let i = 0; i < 6; i++) {
      coach = step(coach, { type: 'answer', text: questions[coach.run!.queue[0].id].answer }, day)
      coach = step(coach, { type: 'next' }, day)
    }
    await db.saveCoach(coach)
    const setupAi = new AiService(db)
    await setupAi.load()
    await setupAi.configure(
      { ...DEFAULT_AI_SETTINGS, coachEnabled: true, coachConsent: true, model: 'test' },
      'test-key',
      'password123',
    )
    setupAi.dispose()
    const request = vi
      .spyOn(AiService.prototype, 'coach')
      .mockResolvedValue({ meaning: 'clear', suggestion: 'Voy a estudiar.', explanationZh: '需要加上介词 a。' })
    mount(db, '/lessons/3')
    const box = await screen.findByRole('textbox', { name: '我的西语练笔' })
    fireEvent.change(box, { target: { value: 'Voy estudiar.' } })
    await userEvent.type(await screen.findByLabelText('本地解锁密码'), 'password123')
    await click('解锁批改')
    await click('请教练批改')
    expect(request).not.toHaveBeenCalled()
    await screen.findByText('Voy estudiar.', { selector: 'p' })
    fireEvent.change(box, { target: { value: 'Voy estudiar mañana.' } })
    expect(screen.queryByText('确认发送')).toBeNull()
    await click('请教练批改')
    await click('确认发送')
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0][0].sentence).toBe('Voy estudiar mañana.')
    await screen.findByText('需要加上介词 a。')
    await click('完成本课')
    await screen.findByText('本课完成')
    await waitFor(async () => expect((await db.getCoach()).completed['3']?.right).toBe(6))
    expect(JSON.stringify(await db.getCoach())).not.toContain('Voy estudiar')
  })
  it('separates coach setup from English AI', async () => {
    const db = setup()
    mount(db, '/settings')
    await userEvent.click(await screen.findByRole('checkbox', { name: /我已了解/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: '启用西语批改' }))
    await screen.findByLabelText('服务商')
    expect((await db.getAiConfiguration()).settings).toMatchObject({ enabled: false, coachEnabled: true })
  })
})

it('supports optional word blocks, undo, and keyboard entry', async () => {
  const db = setup()
  const day = '2026-12-13'
  let state = start(emptyCoach(), '3', day, [])
  state = step(step(state, { type: 'answer', text: 'voy a trabajar' }, day), { type: 'next' }, day)
  await db.saveCoach(state)
  mount(db, '/lessons/3')
  const box = await screen.findByRole('textbox', { name: '填入西语' })
  await click('vas')
  await click('estudiar')
  await click('撤回一词')
  await click('a')
  await click('estudiar')
  expect(box).toHaveValue('vas a estudiar')
  await click('核对答案')
  await screen.findByText('独立答对')
})
it('can recover after an interrupted draft save without losing the draft', async () => {
  const db = setup()
  await db.saveCoach(start(emptyCoach(), '1', '2026-12-13', []))
  mount(db, '/lessons/1')
  const box = await screen.findByRole('textbox', { name: '填入西语' })
  vi.spyOn(db, 'saveCoach').mockRejectedValueOnce(new Error('no storage'))
  fireEvent.change(box, { target: { value: 'tomo' } })
  await screen.findByText(/保存失败，本页仍保留输入/)
  await click('重新读取或保存')
  await waitFor(async () => expect((await db.getCoach()).run?.draft).toBe('tomo'))
  expect(box).toHaveValue('tomo')
})
it('shows a transformation prompt and defers a skipped item', async () => {
  const db = setup()
  mount(db, '/lessons/2')
  await screen.findByText('Ayer yo compré un billete de tren.')
  await click('暂时跳过')
  await click('下一句')
  await waitFor(async () => expect((await db.getCoach()).reviews.pastShe?.outcome).toBe('skip'))
})
