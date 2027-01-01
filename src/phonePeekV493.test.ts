import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { PhoneChatInfo } from './PhoneChatInfo'
import { PhonePeek } from './PhonePeek'
import {
  PHONE_PEEK_FRESH_MS, PHONE_PEEK_KEY, PHONE_PEEK_PENDING_MS, buildPhonePeekMessages, clearPeekPending, emptyPeekStore, extractJsonObject,
  looseJsonParse, normalizePeekStore, notePeekSeen, parsePhonePeek, peekCacheFresh, peekChannelKey, peekFailText, phonePeekAwareNote,
  readPeekStore, setPeekEntry, setPeekTell, writePeekStore, type PeekData,
} from './phonePeek'

const sample = {
  status: '别看了',
  memos: [{ title: '买菜', text: '鸡蛋 牛奶' }, { title: '惟惟', text: '她说想去看海，记着。', secret: true }],
  searches: [{ q: '冬天手冷怎么办', time: '昨天' }, { q: '女生生日送什么不踩雷', secret: true }],
  cart: [{ name: '暖手宝', price: '¥59', note: '她手总是冰的' }],
  orders: [{ name: '咖啡豆', price: '¥88', status: '已签收' }],
  photos: [{ desc: '窗外的雪', time: '12/28' }],
  chats: [{ with: '秦放', lines: [{ from: 'me', text: '别在群里起哄' }, { from: 'them', text: '哟，护上了' }] }],
  calls: [{ with: '秦放', kind: '未接', time: '昨天 23:10' }],
}

describe('v493 查 TA 的手机：解析（容错）', () => {
  it('干净 JSON / 代码围栏 / <think> / 前后废话都能读', () => {
    const raw = `<think>想一想</think>好的，下面是内容：\n\`\`\`json\n${JSON.stringify(sample)}\n\`\`\`\n希望喜欢`
    const result = parsePhonePeek(raw)
    expect('data' in result).toBe(true)
    if (!('data' in result)) return
    expect(result.data.memos[1]).toMatchObject({ title: '惟惟', secret: true })
    expect(result.data.chats[0].lines[0]).toEqual({ me: true, text: '别在群里起哄' })
    expect(result.data.calls[0].kind).toBe('未接')
    expect(result.data.status).toBe('别看了')
  })

  it('尾逗号、中文键名、字符串形式的聊天行、对象当数组', () => {
    const raw = '{"备忘录": [{"标题": "提醒", "内容": "周五交稿",},], "搜索记录": ["不要", {"q": "附近的花店"}], "聊天": [{"对象": "苏苒", "lines": ["我：在吗", "苏苒：干嘛"]}], "相册": {"a": {"描述": "猫"}},}'
    const result = parsePhonePeek(raw)
    expect('data' in result).toBe(true)
    if (!('data' in result)) return
    expect(result.data.memos[0]).toMatchObject({ title: '提醒', text: '周五交稿' })
    expect(result.data.searches.map((item) => item.q)).toEqual(['不要', '附近的花店'])
    expect(result.data.chats[0].lines).toEqual([{ me: true, text: '在吗' }, { me: false, text: '干嘛' }])
    expect(result.data.photos[0].desc).toBe('猫')
  })

  it('被截断（字数用完）也能救回前面完整的部分', () => {
    const full = JSON.stringify(sample)
    const cut = full.slice(0, full.indexOf('"photos"') + 30)
    const json = extractJsonObject(cut)
    expect(json).toBeTruthy()
    const result = parsePhonePeek(cut)
    expect('data' in result).toBe(true)
    if ('data' in result) { expect(result.data.memos).toHaveLength(2); expect(result.data.cart[0].name).toBe('暖手宝') }
  })

  it('读不出来给原因 + 原话开头（括号里，方便排查）', () => {
    expect(parsePhonePeek('')).toEqual({ error: '模型返回了空内容' })
    const none = parsePhonePeek('抱歉，我不能这样做')
    expect('error' in none && none.error).toContain('（抱歉，我不能这样做）')
    const empty = parsePhonePeek('{"memos": []}')
    expect('error' in empty && empty.error).toContain('没有可用内容')
    expect(looseJsonParse('{a: 1')).toBeUndefined()
    expect(peekFailText('请求失败', 'HTTP 429 Too Many Requests')).toBe('没打开（请求失败｜HTTP 429 Too Many Requests）')
    expect(peekFailText('渠道没配好')).toBe('没打开（渠道没配好）')
  })

  it('数量和长度有上限', () => {
    const many = { memos: Array.from({ length: 20 }, (_, i) => ({ title: `t${i}`, text: 'x'.repeat(900) })), searches: Array.from({ length: 40 }, (_, i) => `q${i}`) }
    const result = parsePhonePeek(JSON.stringify(many))
    if (!('data' in result)) throw new Error('should parse')
    expect(result.data.memos.length).toBeLessThanOrEqual(6)
    expect(result.data.memos[0].text.length).toBeLessThanOrEqual(401)
    expect(result.data.searches.length).toBeLessThanOrEqual(12)
  })
})

const data = (parsePhonePeek(JSON.stringify(sample)) as { data: PeekData }).data

describe('v493 缓存 / 开关 / 让 TA 知道', () => {
  it('24 小时内是新鲜的，过了或没有就要重新生成', () => {
    const now = 1_800_000_000_000
    expect(peekCacheFresh(undefined, now)).toBe(false)
    expect(peekCacheFresh({ data, at: now - 3600_000 }, now)).toBe(true)
    expect(peekCacheFresh({ data, at: now - PHONE_PEEK_FRESH_MS - 1 }, now)).toBe(false)
    expect(peekCacheFresh({ data, at: now + 3600_000 }, now)).toBe(false)   // 时钟拨乱了不算
  })

  it('存取往返；坏数据被丢掉；键以 weijing. 开头（自动进本机备份和云备份）', () => {
    expect(PHONE_PEEK_KEY.startsWith('weijing.')).toBe(true)
    const mem = new Map<string, string>()
    const storage = { getItem: (key: string) => mem.get(key) ?? null, setItem: (key: string, value: string) => { mem.set(key, value) } }
    const store = setPeekTell(setPeekEntry(emptyPeekStore(), 'fu', { data, at: 5, model: 'm' }), 'fu', true)
    expect(writePeekStore(store, storage)).toBe(true)
    expect(readPeekStore(storage)).toEqual(store)
    expect(normalizePeekStore({ byChar: { x: { data: { memos: [] }, at: 1 }, y: 'bad' }, tell: { a: 'yes', b: true }, pending: { c: { apps: ['nope'], at: 1 } } })).toEqual({ byChar: {}, tell: { b: true }, pending: {} })
    expect(readPeekStore({ getItem: () => '{oops' })).toEqual(emptyPeekStore())
    expect(writePeekStore(store, { setItem: () => { throw new Error('quota') } })).toBe(false)
  })

  it('开关关着：翻了也不记、不带；开着：记下翻过哪些 App，带一句，带完清掉', () => {
    const now = 1_800_000_000_000
    let store = setPeekEntry(emptyPeekStore(), 'fu', { data, at: now })
    expect(notePeekSeen(store, 'fu', 'memos', now)).toBe(store)
    expect(phonePeekAwareNote(store, 'fu', '周惟惟', now)).toBe('')
    store = setPeekTell(store, 'fu', true)
    store = notePeekSeen(store, 'fu', 'memos', now)
    store = notePeekSeen(store, 'fu', 'searches', now + 1)
    store = notePeekSeen(store, 'fu', 'memos', now + 2)
    expect(store.pending.fu.apps).toEqual(['memos', 'searches'])
    const note = phonePeekAwareNote(store, 'fu', '周惟惟', now + 10)
    expect(note).toContain('周惟惟刚偷看了你的手机')
    expect(note).toContain('惟惟')            // 挑带 secret 的那条备忘录
    expect(note).toContain('女生生日送什么不踩雷')
    expect(note).not.toContain('买菜')
    expect(phonePeekAwareNote(store, 'fu', '周惟惟', now + PHONE_PEEK_PENDING_MS + 10)).toBe('')   // 太久以前
    expect(phonePeekAwareNote(clearPeekPending(store, 'fu'), 'fu', '周惟惟', now)).toBe('')
    expect(setPeekTell(store, 'fu', false).pending.fu).toBeUndefined()                   // 关掉 = 作废
    expect(setPeekEntry(store, 'fu', { data, at: now + 5 }).pending.fu).toBeUndefined()   // 刷新 = 换了内容
  })
})

describe('v493 提示词', () => {
  const longText = '很长的人设。'.repeat(2000)
  const input = {
    name: '傅承砚', tagline: '冷面总裁', description: longText, personality: longText, userName: '周惟惟',
    memories: Array.from({ length: 40 }, (_, i) => `记忆${i}：${'细节'.repeat(100)}`),
    dmLines: Array.from({ length: 80 }, (_, i) => `周惟惟：第${i}句${'嗯'.repeat(200)}`),
    groups: [1, 2, 3].map((n) => ({ title: `群${n}`, lines: Array.from({ length: 50 }, (_, i) => `秦放：群${n}第${i}句${'哈'.repeat(200)}`) })),
    contacts: Array.from({ length: 20 }, (_, i) => ({ name: `群友${i}`, brief: longText })),
    nowLabel: '12/30 周三 21:30',
  }
  const messages = buildPhonePeekMessages(input)
  const system = messages[0].content

  it('大输入也压在一万字以内（只带简介 / 摘要 / 最近几十条）', () => {
    expect(messages).toHaveLength(2)
    expect(system.length).toBeLessThan(10_000)
    expect(system).toContain('第79句')        // 最近的私聊在
    expect(system).not.toContain('第49句：')   // 早的被剪掉（只留最近 30）
    expect(system).not.toContain('群3')        // 最多 2 个群
    expect(system).not.toContain('群友12')     // 联系人最多 10 个
  })

  it('要 JSON、要小秘密、不违背剧情、联系人优先、只用文字描述照片', () => {
    expect(system).toContain('只输出一个 JSON 对象')
    expect(system).toContain('"secret": true')
    expect(system).toContain('不违背人设，不违背上面已经发生的剧情')
    expect(system).toContain('聊天（chats）对象优先用上面的联系人')
    expect(system).toContain('相册只写照片的文字描述')
    expect(system).toContain('现在是12/30 周三 21:30')
    expect(messages[1]).toEqual({ role: 'user', content: '生成傅承砚的手机内容。只输出 JSON。' })
  })

  it('渠道键：同地址同 key 算一个渠道', () => {
    expect(peekChannelKey({ baseUrl: 'https://a.com/v1/', apiKey: 'sk-1234567890abc' })).toBe(peekChannelKey({ baseUrl: 'https://a.com/v1', apiKey: 'sk-1234567890abc ' }))
    expect(peekChannelKey({ baseUrl: 'https://a.com/v1', apiKey: 'sk-1' })).not.toBe(peekChannelKey({ baseUrl: 'https://a.com/v1', apiKey: 'sk-2' }))
  })
})

describe('v493 界面和接线', () => {
  const noop = () => undefined
  const base = { title: '傅承砚', members: [{ id: 'fu', name: '傅承砚' }], notice: null, onSaveNotice: noop, onClose: noop, onSearch: noop, onChatSettings: noop }
  const original = (globalThis as { localStorage?: unknown }).localStorage
  afterEach(() => { (globalThis as { localStorage?: unknown }).localStorage = original })

  it('私聊聊天信息里有「📱 查 TA 的手机」，群里没有', () => {
    expect(renderToStaticMarkup(createElement(PhoneChatInfo, { ...base, dm: true, onPeek: noop }))).toContain('📱 查 傅承砚 的手机')
    expect(renderToStaticMarkup(createElement(PhoneChatInfo, { ...base, dm: false, onPeek: noop }))).not.toContain('查 傅承砚 的手机')
  })

  it('有缓存时：桌面 6 个 App + 角标、生成时间、开关默认关', () => {
    const store = setPeekEntry(emptyPeekStore(), 'fu', { data, at: Date.now() - 60_000, model: 'gpt-x' });
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (key: string) => key === PHONE_PEEK_KEY ? JSON.stringify(store) : null, setItem: noop }
    const html = renderToStaticMarkup(createElement(PhonePeek, { charId: 'fu', name: '傅承砚', contactAvatars: {}, onGenerate: async () => undefined, onClose: noop }))
    for (const label of ['备忘录', '搜索记录', '购物车', '相册', '微信', '最近通话']) expect(html).toContain(label)
    expect(html).toContain('傅承砚的手机')
    expect(html).toContain('1 分钟前 · gpt-x')
    expect(html).toContain('让 傅承砚 知道我查过')
    expect(html).toContain('aria-checked="false"')
    expect(html).toContain('「别看了」')
  })

  const app = readFileSync('src/App.tsx', 'utf8')
  it('生成：用私聊自己的渠道；渠道在回复就排队；失败原因带原文；存进 weijing.phonePeek', () => {
    const start = app.indexOf('const generatePhonePeek = async')
    const body = app.slice(start, app.indexOf('// ---------- v453 小剧场', start))
    expect(body).toContain('conversationApiFor(live, charId, api)')
    expect(body).toContain("while (busyChannelsRef.current.has(key) || generationControllers.current.has(conversationId))")
    expect(body).toContain("onPhase('waiting')")
    expect(body).toContain("peekFailText('请求失败', error instanceof Error ? error.message : String(error))")
    expect(body).toContain('writePeekStore(setPeekEntry(readPeekStore(), charId')
    expect(body).toContain('streaming: false')
    // 正经回复登记 / 注销自己的渠道
    expect(app).toContain('busyChannelsRef.current.set(busyKey, (busyChannelsRef.current.get(busyKey) || 0) + 1)')
    expect(app).toMatch(/finally \{\n\s+\{ const left = \(busyChannelsRef\.current\.get\(busyKey\) \|\| 1\) - 1/)
  })

  it('「让 TA 知道」走本轮请求尾巴（phoneNudge），不进开头 system；带出去后清掉', () => {
    expect(app).toContain("const peekNote = dm && !options.continueWithoutUser && !options.nudge ? phonePeekAwareNote(readPeekStore(), speakerId, identity.name, Date.now()) : ''")
    expect(app).toContain("const nudge = [baseNudge, peekNote, careNote].filter(Boolean).join('\\n')")   // v503 多了一句防模板嘱咐
    expect(app).toContain('if (peekNote) writePeekStore(clearPeekPending(readPeekStore(), speakerId))')
    const presetStart = app.indexOf('const phonePreset = isPhone ?')
    expect(app.slice(presetStart, presetStart + 12000)).not.toContain('phonePeekAwareNote')
  })

  it('样式单独一个文件，不用毛玻璃', () => {
    const css = readFileSync('src/phone-peek.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css).not.toMatch(/backdrop-filter/)
    expect(css).toContain('.ppk-layer { position: absolute; inset: 0; z-index: 46;')
  })
})
