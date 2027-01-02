// v500：这些用例的时间都写在 2026 年 12 月；跨年后标签会带「2026年」（这是对的：不是今年的日期要写年份），所以把「现在」钉在 2026-12-20。
import { afterAll as pinAfterAll, beforeAll as pinBeforeAll, vi as pinVi } from 'vitest'
pinBeforeAll(() => { pinVi.useFakeTimers({ toFake: ['Date'] }); pinVi.setSystemTime(new Date(2026, 11, 20, 12, 0)) })
pinAfterAll(() => { pinVi.useRealTimers() })
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { buildWakePackage, isWakeSkipText, pullRoleWakeInbox, wakeHistoryRows, wakeTimedRecent, WAKE_PUSH_RULE, setStoryWakeSnapshot, getStoryWakeSnapshot } from './roleWake'
import { tlProactiveMarker, tlStripDayMarker } from './timeLabels'
import { stripTurnContext } from './promptTail'

// v371 定时唤醒像真的醒来：wake 包 / [不发] / 主动消息时间标记 / 推送近况带时间
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime()
const SYSTEM = '你是TA（人格窗口稳定前缀）\n\n【时间判断】…'
const msgs = [
  { role: 'user', text: '早呀', createdAt: at(7, 9) },
  { role: 'assistant', text: '早，腰好点没', createdAt: at(7, 9, 1) },
  { role: 'assistant', text: '醒了没，懒猫', createdAt: at(8, 9, 30), proactive: true },
  { role: 'user', text: '', createdAt: at(8, 10), images: [{}] },
  { role: 'user', text: '我去睡个午觉\n\n【本轮背景（系统提供，非她原话）】\n…\n【/本轮背景】', createdAt: at(8, 10, 5) },
]

describe('wake 包', () => {
  it('稳定 system 原样 + 召回记忆；原文带时间、标出主动发的；剥本轮背景', () => {
    const { pkg, lastUserAt } = buildWakePackage({ system: SYSTEM, memory: '· [12月6日 周日 08:05·前天] 闪到腰', messages: msgs, userName: '惟惟' })
    expect(pkg.system).toBe(SYSTEM)
    expect(pkg.memory).toContain('闪到腰')
    expect(pkg.history.map((r) => r.text)).toEqual(['早呀', '早，腰好点没', '醒了没，懒猫', '（发了一张图片）', '我去睡个午觉'])
    expect(pkg.history[2]).toEqual({ role: 'assistant', text: '醒了没，懒猫', ts: at(8, 9, 30), proactive: true })
    expect(lastUserAt).toBe(at(8, 10, 5))
    expect(pkg.facts.userName).toBe('惟惟')
  })
  it('长剧情消息没时间戳 → ts 0（worker 按同步时间算）；测试里 createdAt: 1 也当没有', () => {
    expect(wakeHistoryRows([{ role: 'user', text: 'hi' }, { role: 'assistant', text: 'yo', createdAt: 1 }]).map((r) => r.ts)).toEqual([0, 0])
  })
  it('有上限：≤40 句、≤24000 字，留最新的', () => {
    const many = Array.from({ length: 120 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: 'x'.repeat(900), createdAt: at(8, 0) + i * 60000 }))
    const rows = wakeHistoryRows(many)
    expect(rows.length).toBeLessThanOrEqual(40)
    expect(rows.reduce((n, r) => n + r.text.length, 0)).toBeLessThanOrEqual(24000)
    expect(rows[rows.length - 1]?.ts).toBe(at(8, 0) + 119 * 60000)
  })
  it('[不发] 识别；收件箱里的 [不发] 不进窗口', async () => {
    for (const t of ['[不发]', '【不发】', '不发', 'NO_SEND', '〔不发〕。', '']) expect(isWakeSkipText(t)).toBe(true)
    expect(isWakeSkipText('不发脾气了，抱抱')).toBe(false)
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) })
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ messages: [{ id: 'a', text: '[不发]', ts: at(8, 12) }, { id: 'b', text: '吃了没', ts: at(8, 13) }] }) }))
    const got = await pullRoleWakeInbox('r', { enabled: true, url: 'https://wake.example.test', key: 'k' })
    expect(got).toEqual([{ id: 'b', text: '吃了没', ts: at(8, 13) }])
    vi.unstubAllGlobals()
  })
  it('主动消息标记：绝对时间（每轮一样）、照抄能剥', () => {
    expect(tlProactiveMarker(at(8, 9, 30))).toBe('〔12月8日 周二 09:30·你主动发的〕')
    expect(tlStripDayMarker('〔12月8日 周二 09:30·你主动发的〕\n醒了没')).toBe('醒了没')
    expect(stripTurnContext('〔12月8日 周二 09:30·你主动发的〕\n醒了没')).toBe('醒了没')
  })
  it('推送近况每句带时间、规则禁客服腔且不给 [不发]', () => {
    const recent = wakeTimedRecent(msgs, { me: '她', ai: 'TA' })
    expect(recent).toContain('〔12月8日 周二 09:30·你主动发的〕TA：醒了没，懒猫')
    expect(recent).toContain('〔12月8日 周二 10:05〕她：我去睡个午觉')
    expect(WAKE_PUSH_RULE).toContain('客服腔')
    expect(WAKE_PUSH_RULE).not.toContain('[不发]')
  })
  it('长剧情快照按对话存', () => {
    setStoryWakeSnapshot('c1', '稳定前缀')
    expect(getStoryWakeSnapshot('c1')?.system).toBe('稳定前缀')
    expect(getStoryWakeSnapshot('c2')).toBeNull()
  })
  it('和 role-wake worker 对上（同一工作区有 worker 时）', async () => {
    const workerPath = new URL('../../role-wake/src/wake-prompt.mjs', import.meta.url)
    let worker: any
    try { readFileSync(workerPath.pathname, 'utf8'); worker = await import(/* @vite-ignore */ workerPath.href) } catch { return }
    const { pkg } = buildWakePackage({ system: SYSTEM, memory: 'MEM', messages: msgs, userName: '惟惟' })
    const m = worker.buildWakeMessages({ pkg: worker.normalizeWakePackage(pkg), state: { roleName: 'TA' }, thought: '想念', now: at(8, 13, 2) })
    expect(m[0].content.startsWith(SYSTEM)).toBe(true)
    const tail = m[m.length - 1].content
    expect(tail).toContain('3 小时前')
    expect(tail).toContain('「我去睡个午觉」')
    expect(tail).toContain('MEM')
  })
})

describe('接线（静态）', () => {
  const runtime = readFileSync('src/personaWindowRuntime.ts', 'utf8')
  const page = readFileSync('src/PersonaWindowPage.tsx', 'utf8')
  const push = readFileSync('src/personaPush.ts', 'utf8')
  const app = readFileSync('src/App.tsx', 'utf8')
  it('人格窗口：主动消息带标记、plan 交出稳定 system + 召回、同步带 wake', () => {
    expect(runtime).toContain("item.role === 'assistant' && item.proactiveSource ? tlProactiveMarker(item.createdAt) : ''")
    expect(runtime).toContain("part[0] === 'memory-turn' || part[0] === 'people'")
    expect(page).toContain('buildWakePackage({ system: plan.wake.system, memory: plan.wake.memory')
    expect(push).toContain("wake: ctx.wake.pkg")
    expect(push).toContain("source: 'role-wake', wakeId: item.id")
    expect(push).toContain("source: 'push'")
    expect(push).toContain('WAKE_PUSH_RULE')
  })
  it('长剧情：生成时记快照、同步带 wake', () => {
    expect(app).toContain('setStoryWakeSnapshot(conversation.id, promptMessages[0].content)')
    expect(app).toContain('getStoryWakeSnapshot(conversation.id)?.system || personaSummary')
  })
  it('版本号三处', () => {
    expect(readFileSync('public/sw.js', 'utf8')).toContain("const CACHE_NAME = 'weijing-shell-v511'")
    expect(readFileSync('src/main.tsx', 'utf8')).toContain('memory-tables-chat-v511')
    expect(app).toContain('当前版本：v511')
  })
})
