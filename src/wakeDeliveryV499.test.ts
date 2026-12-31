import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPersonaWindow, emptyPersonaState, type PersonaWindowState } from './personaWindow'

// v499：独立窗口的自动唤醒推到锁屏了，正文里却没有 → 取到先进待写队列、按 id/正文去重、按推送时间写入；
// 「启用唤醒」关着也取；「TA 会主动来找你」关 → 告诉 role-wake 别再自己发。

const store = vi.hoisted(() => ({ state: null as unknown as PersonaWindowState }))
vi.mock('./personaWindowStore', () => ({
  getPersonaState: () => store.state,
  setPersonaState: (update: (s: PersonaWindowState) => PersonaWindowState) => { store.state = update(store.state) },
  hydratePersonaStore: () => Promise.resolve(),
}))

import { deliverProactive, personaWakeRoleIds, pushLogTarget, readPendingWakes } from './wakeDelivery'
import { pullPersonaRoleWake, syncRoleWakeProactive } from './personaPush'

const local = new Map<string, string>()
const T0 = new Date(2026, 11, 31, 21, 45).getTime()
function seed() {
  const persona = createPersonaWindow('xie', T0 - 86400000 * 5)
  const thread = persona.threads[0]
  thread.messages = [
    { id: 1, role: 'user', text: '晚安', createdAt: T0 - 86400000 * 5 },
    { id: 2, role: 'assistant', text: '晚安，惟惟', createdAt: T0 - 86400000 * 5 + 1000 },
  ]
  thread.messageSequence = 2
  store.state = { ...emptyPersonaState(), personas: [persona] }
  return { personaId: persona.id, threadId: thread.id, roleId: `pw|${persona.id}|${thread.id}` }
}
const msgs = () => store.state.personas[0].threads[0].messages

beforeEach(() => {
  local.clear()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => local.set(k, v), removeItem: (k: string) => local.delete(k) } })
  vi.unstubAllGlobals()
  Object.defineProperty(globalThis, 'window', { configurable: true, value: globalThis }) // personaPush 读 window.localStorage
})

describe('deliverProactive', () => {
  it('写进正文：时间按推送时间，带 wakeId；同 id 或同正文不重复；窗口找不到 = missing', () => {
    const { personaId, threadId } = seed()
    const first = deliverProactive(store.state, { personaId, threadId, text: '惟惟，跨年夜又想起你了。', ts: T0, source: 'role-wake', wakeId: 'w1' })
    expect(first.status).toBe('added')
    store.state = first.state
    expect(msgs()[msgs().length - 1]).toMatchObject({ role: 'assistant', text: '惟惟，跨年夜又想起你了。', createdAt: T0, proactiveSource: 'role-wake', wakeId: 'w1', id: 3 })
    expect(deliverProactive(store.state, { personaId, threadId, text: '别的话', ts: T0, source: 'role-wake', wakeId: 'w1' }).status).toBe('duplicate')
    expect(deliverProactive(store.state, { personaId, threadId, text: '惟惟，跨年夜\n又想起你了。', ts: T0, source: 'push' }).status).toBe('duplicate')
    expect(deliverProactive(store.state, { personaId, threadId: 'nope', text: 'x', ts: T0, source: 'push' }).status).toBe('missing')
  })
  it('她后来又聊过：按时间插到中间', () => {
    const { personaId, threadId } = seed()
    store.state = deliverProactive(store.state, { personaId, threadId, text: '中间那条', ts: T0 - 86400000 * 5 + 500, source: 'push' }).state
    expect(msgs().map((m) => m.text)).toEqual(['晚安', '中间那条', '晚安，惟惟'])
  })
})

describe('推送记录对应窗口 / 要取的窗口', () => {
  it('标题=人名 → 那个人格，优先登记过唤醒的那扇；到点提醒不算', () => {
    const { personaId, threadId, roleId } = seed()
    const nameOf = (id: string) => (id === 'xie' ? '谢聿衡' : '')
    expect(pushLogTarget(store.state, { key: 'k', title: '谢聿衡', body: 'hi', ts: T0 }, nameOf, [roleId])).toEqual({ personaId, threadId })
    expect(pushLogTarget(store.state, { key: 'k', title: '谢聿衡 · 提醒', body: 'hi', ts: T0 }, nameOf, [])).toBeNull()
    expect(pushLogTarget(store.state, { key: 'k', title: '别人', body: 'hi', ts: T0 }, nameOf, [])).toBeNull()
  })
  it('本机没记过也会去取所有窗口', () => {
    const { roleId } = seed()
    expect(personaWakeRoleIds(store.state, [])).toEqual([roleId])
  })
})

describe('pullPersonaRoleWake', () => {
  it('「启用唤醒」关着、本机没记过这扇窗口，也取回并写进正文；再取不重复', async () => {
    const { roleId } = seed()
    local.set('roleWake.enabled', '0'); local.set('roleWake.url', 'https://wake.example.com'); local.set('roleWake.key', 'k')
    const inbox = [{ id: 'a1', text: '惟惟，跨年夜又想起你了。', ts: T0 }, { id: 'a2', text: '[不发]', ts: T0 }]
    const fetchMock = vi.fn(async (url: string) => ({ ok: true, json: async () => ({ messages: url.includes(encodeURIComponent(roleId)) ? inbox : [] }) }))
    vi.stubGlobal('fetch', fetchMock)
    await pullPersonaRoleWake()
    expect(fetchMock).toHaveBeenCalled()
    expect(msgs().filter((m) => m.proactiveSource === 'role-wake').map((m) => [m.text, m.createdAt, m.wakeId])).toEqual([['惟惟，跨年夜又想起你了。', T0, 'a1']])
    expect(readPendingWakes()).toEqual([])
    await pullPersonaRoleWake() // 服务端（模拟）还给同样两条：不重复
    expect(msgs().filter((m) => m.proactiveSource === 'role-wake')).toHaveLength(1)
  })
  it('取到时窗口还没读出来：留在待写队列，下次补上（服务端已清空也不丢）', async () => {
    const { roleId } = seed()
    const saved = store.state
    local.set('roleWake.url', 'https://wake.example.com'); local.set('roleWake.key', 'k')
    local.set('roleWake.personaRoles', JSON.stringify([roleId]))
    store.state = emptyPersonaState()
    let served = false
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ messages: served ? [] : (served = true, [{ id: 'b1', text: '想你了', ts: T0 }]) }) })))
    await pullPersonaRoleWake()
    expect(readPendingWakes().map((x) => x.id)).toEqual(['b1'])
    store.state = saved
    await pullPersonaRoleWake()
    expect(msgs()[msgs().length - 1]).toMatchObject({ text: '想你了', wakeId: 'b1', createdAt: T0 })
    expect(readPendingWakes()).toEqual([])
  })
})

describe('「TA 会主动来找你」开关同步到 role-wake', () => {
  it('关 → POST /proactive { on:false }（「启用唤醒」关着也发）', async () => {
    const { roleId } = seed()
    local.set('roleWake.url', 'https://wake.example.com'); local.set('roleWake.key', 'k')
    local.set('roleWake.personaRoles', JSON.stringify([roleId]))
    local.set('weijing.push.proactive', '0')
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ ok: true }) }))
    vi.stubGlobal('fetch', fetchMock)
    await syncRoleWakeProactive(true)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, { body: string }]
    expect(url).toBe('https://wake.example.com/proactive')
    expect(JSON.parse(init.body)).toEqual({ roleId, on: false })
  })
  it('静态：同步 /sync 带 proactive；sw 收到推送记一份；启动/回前台走 collectProactiveMessages', () => {
    const push = readFileSync('src/personaPush.ts', 'utf8')
    const sw = readFileSync('public/sw.js', 'utf8')
    expect(push).toContain('lastChatAt: lastUser?.createdAt || last.createdAt || Date.now(), proactive,')
    expect(push).toContain('void syncRoleWakeProactive(true)')
    expect(push).toContain('else { void collectProactiveMessages() }')
    expect(sw).toContain('rememberPush(data)')
    expect(sw).toContain("indexedDB.open('weijing-sw', 1)")
  })
})
