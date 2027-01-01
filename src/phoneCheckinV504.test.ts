import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { EMPTY_POINTS, PHONE_POINTS_KEY, applyMessagePoints, buildPointsNote, checkedInToday, checkinDayKey, mergeCheckins, readPoints, stripCheckinLines, writePoints } from './phonePoints'
import { phonePromptHistory } from './phoneGroup'
import type { Message } from './conversationLifecycle'

// 2027-01-01 19:29 北京时间
const AT = Date.UTC(2027, 0, 1, 11, 29)
const store = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) }, removeItem: (k: string) => { store.delete(k) }, clear: () => store.clear() })
vi.stubGlobal('window', { dispatchEvent: () => true })
const count = (text: string) => (text.match(/今日签到/g) || []).length

describe('v504 每人每天最多签到一次，模型抄的签到行吞掉', () => {
  beforeEach(() => localStorage.clear())

  it('同一天第二条起不再签到；模型自己写的签到行不显示、不加分', () => {
    const first = applyMessagePoints(EMPTY_POINTS, 'guhuang', '周导，管管你闺蜜。', AT)
    expect(count(first.text)).toBe(1)
    expect(first.state.balances.guhuang).toBe(10)
    const second = applyMessagePoints(first.state, 'guhuang', '老子戏里再混账也不至于。\n📋 今日签到 +10', AT + 60_000)
    expect(count(second.text)).toBe(0)
    expect(second.text).toBe('老子戏里再混账也不至于。')
    expect(second.state.balances.guhuang).toBe(10)
    expect(second.state.log).toHaveLength(1)
  })

  it('各种签到写法都吞掉，正常话不误伤', () => {
    expect(stripCheckinLines('好啊\n📋 今日签到 +10')).toBe('好啊')
    expect(stripCheckinLines('好啊【签到】')).toBe('好啊')
    expect(stripCheckinLines('好啊\n[今日签到 +10]')).toBe('好啊')
    expect(stripCheckinLines('好啊\n签到+10')).toBe('好啊')
    expect(stripCheckinLines('你今天签到了没，别又忘了')).toBe('你今天签到了没，别又忘了')
  })

  it('只有一行假签到 → 整条空、不签到（交给 v503 当没接话换人）', () => {
    const out = applyMessagePoints(EMPTY_POINTS, 'zhou', '📋 今日签到 +10', AT)
    expect(out.text).toBe('')
    expect(out.state.log).toHaveLength(0)
  })

  it('按北京时间自然日：北京 00:10 算新一天，可以再签一次', () => {
    const night = Date.UTC(2027, 0, 1, 15, 50) // 北京 23:50
    const a = applyMessagePoints(EMPTY_POINTS, 'x', '晚安', night)
    const b = applyMessagePoints(a.state, 'x', '还没睡', night + 5 * 60_000)
    expect(count(b.text)).toBe(0)
    const c = applyMessagePoints(b.state, 'x', '早', night + 20 * 60_000) // 北京 次日 00:10
    expect(count(c.text)).toBe(1)
    expect(checkinDayKey(night)).toBe('2027-1-1')
    expect(checkinDayKey(night + 20 * 60_000)).toBe('2027-1-2')
  })

  it('这个会话今天已经有他的签到行 → 不再签（防本机存储没记上）', () => {
    const messages = [{ id: AT - 3600_000, role: 'assistant', characterId: 'x', text: '嗯\n📋 今日签到 +10' }]
    expect(checkedInToday(messages, 'x', AT)).toBe(true)
    expect(checkedInToday(messages, 'y', AT)).toBe(false)
    expect(checkedInToday([{ ...messages[0], id: AT - 86_400_000 }], 'x', AT)).toBe(false)
    const out = applyMessagePoints(EMPTY_POINTS, 'x', '又来了', AT, { checkedInHere: true })
    expect(count(out.text)).toBe(0)
    expect(out.state.balances.x).toBeUndefined()
  })

  it('旧快照写回不冲掉今天已签到', () => {
    const today = checkinDayKey(Date.now())
    writePoints({ ...EMPTY_POINTS, lastCheckin: { x: today } })
    writePoints({ ...EMPTY_POINTS, balances: { x: 5 }, lastCheckin: { x: '2026-12-31' } })
    expect(readPoints().lastCheckin.x).toBe(today)
    expect(readPoints().balances.x).toBe(5)
    expect(mergeCheckins({ a: '2026-1-1' }, { a: '2026-1-2' }, AT).a).toBe('2026-1-2')
    expect(JSON.parse(localStorage.getItem(PHONE_POINTS_KEY)!).lastCheckin.x).toBe(today)
  })

  it('请求历史里不带签到行，规则段不再诱导签到', () => {
    const messages = [
      { id: AT - 120_000, role: 'user', text: '你们又来了' },
      { id: AT - 60_000, role: 'assistant', characterId: 'x', text: '周导管管你闺蜜。\n📋 今日签到 +10' },
    ] as Message[]
    const history = phonePromptHistory(messages, 24, AT)
    expect(history.map((m) => m.text).join('\n')).not.toContain('签到')
    const note = buildPointsNote(EMPTY_POINTS, [{ id: 'x', name: '顾荒' }], '周惟惟')
    expect(note).not.toContain('签到 +10')
    expect(note).toContain('不要写签到行')
  })

  it('App 把本会话今天的签到记录传进去（排除正在写的这条）', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toMatch(/applyMessagePoints\(pointsBefore, speaker\.id, visibleOutput, Date\.now\(\), \{ checkedInHere: checkedInToday\(.*item\.id !== assistantMessage\.id/)
  })
})
