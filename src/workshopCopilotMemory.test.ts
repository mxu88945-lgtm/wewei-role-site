// v500：这些用例的时间都写在 2026 年 12 月；跨年后标签会带「2026年」（这是对的：不是今年的日期要写年份），所以把「现在」钉在 2026-12-20。
import { afterAll as pinAfterAll, beforeAll as pinBeforeAll, vi as pinVi } from 'vitest'
pinBeforeAll(() => { pinVi.useFakeTimers({ toFake: ['Date'] }); pinVi.setSystemTime(new Date(2026, 11, 20, 12, 0)) })
pinAfterAll(() => { pinVi.useRealTimers() })
import { describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import {
  COPILOT_MEMORIES_KEY, LEGACY_COPILOT_PROFILE_KEY, applyDistilledMemory, createCopilotMemory, keywordScore, loadCopilotMemories, memoryHash,
  mentionedCards, migrateProfileText, parseDistilledMemory, recallReadCardsHint, renderCopilotRecall, selectCopilotRecall, semanticMemoryScores, syncMemoryVectors,
  type CopilotMemoryEntry, type MemoryVector, type MemoryVectorStore,
} from './workshopCopilotMemory'
import { buildWorkshopCopilotMemoryDistillPrompt, buildWorkshopCopilotPrompt, createEmptyCharacterWorkshopDraft, parseWorkshopCopilotResponse } from './characterWorkshop'

const memStorage = (init: Record<string, string> = {}) => {
  const data = new Map(Object.entries(init))
  return { data, getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value) } }
}
const day = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime()

describe('v386 记忆库迁移', () => {
  it('旧整段按行/条目拆开，分组标题当分类，去重，旧键不删', () => {
    const legacy = '- 喜欢淡紫和玫瑰粉\n- 状态栏要简洁\n一起做过的卡：\n- 顾祁砚：民国少帅，定了紫灰气泡\n• 喜欢淡紫和玫瑰粉\n\n不要替她决定台词'
    const storage = memStorage({ [LEGACY_COPILOT_PROFILE_KEY]: legacy })
    const { entries, migrated } = loadCopilotMemories(storage)
    expect(migrated).toBe(true)
    expect(entries.map((entry) => entry.text)).toEqual(['喜欢淡紫和玫瑰粉', '状态栏要简洁', '顾祁砚：民国少帅，定了紫灰气泡', '不要替她决定台词'])
    expect(entries[2].kind).toBe('卡片档案')
    expect(entries[3].kind).toBe('禁区')
    expect(storage.data.get(LEGACY_COPILOT_PROFILE_KEY)).toBe(legacy)
    expect(JSON.parse(storage.data.get(COPILOT_MEMORIES_KEY)!)).toHaveLength(4)
    // 第二次读新键，不再迁移
    expect(loadCopilotMemories(storage).migrated).toBe(false)
  })
  it('新键写不进去时不算迁移成功、旧键还在', () => {
    const storage = { getItem: (key: string) => key === LEGACY_COPILOT_PROFILE_KEY ? '喜欢淡紫' : null, setItem: () => { throw new Error('quota') } }
    const result = loadCopilotMemories(storage)
    expect(result.migrated).toBe(false)
    expect(result.entries[0].text).toBe('喜欢淡紫')
  })
  it('空旧键 → 空记忆库', () => {
    expect(loadCopilotMemories(memStorage()).entries).toEqual([])
    expect(migrateProfileText('')).toEqual([])
  })
})

describe('v386 提炼结果解析与合并', () => {
  const win = { minTs: day(2026, 12, 14, 20), maxTs: day(2026, 12, 15, 19), anchor: day(2026, 12, 15, 19) }
  it('解析 add/update/remove，带日期、卡名；相对说法换成绝对日期；经过类一定有日期', () => {
    const raw = '```json\n{"add":[{"kind":"经过","text":"今天一起给傅宴寒捏了配套 NPC 导演卡","date":"2026-12-15","cards":["傅宴寒"]},{"kind":"经过","text":"昨天否掉了状态栏","date":""},{"kind":"卡片档案","text":"傅宴寒：云京浮局世界观，状态栏不要","cards":["傅宴寒","傅宴寒"]},{"kind":"偏好","text":"喜欢淡紫","date":"2025-01-01"}],"update":[{"id":"a","text":"状态栏最多三栏"}],"remove":["b",3]}\n```'
    const ops = parseDistilledMemory(raw, win)
    expect(ops.add[0]).toMatchObject({ kind: '经过', text: '12月15日一起给傅宴寒捏了配套 NPC 导演卡', cards: ['傅宴寒'], happenedAt: day(2026, 12, 15) })
    expect(ops.add[1].text).toBe('12月14日否掉了状态栏')
    expect(ops.add[1].happenedAt).toBe(day(2026, 12, 15))
    expect(ops.add[2].cards).toEqual(['傅宴寒'])
    expect(ops.add[3].happenedAt).toBeUndefined() // 不在这批对话范围里的日期不收
    expect(ops.update).toEqual([{ id: 'a', text: '状态栏最多三栏' }])
    expect(ops.remove).toEqual(['b'])
  })
  it('不是 JSON 时每行当新增', () => {
    const ops = parseDistilledMemory('- 喜欢淡紫\n- 状态栏要简洁')
    expect(ops.add.map((item) => item.text)).toEqual(['喜欢淡紫', '状态栏要简洁'])
  })
  it('合并：按 id 更新、近似重复不新增、同卡档案合并、置顶不被删', () => {
    const now = day(2026, 12, 15)
    const a = { ...createCopilotMemory('状态栏要简洁', '偏好', now - 1000), id: 'a' }
    const b = { ...createCopilotMemory('喜欢紫灰', '偏好', now - 1000), id: 'b', pinned: true }
    const c = { ...createCopilotMemory('傅宴寒：云京浮局', '卡片档案', now - 1000, false, { cards: ['傅宴寒'] }), id: 'c' }
    const next = applyDistilledMemory([a, b, c], {
      add: [{ text: '状态栏要简洁！', kind: '偏好' }, { text: '傅宴寒：云京浮局世界观，状态栏不要，已配导演 NPC 沈砚', kind: '卡片档案', cards: ['傅宴寒'] }, { text: '12月15日 一起捏了导演卡', kind: '经过', happenedAt: now }],
      update: [{ id: 'a', text: '状态栏最多三栏' }],
      remove: ['b'],
    }, now)
    expect(next.find((entry) => entry.id === 'a')!.text).toBe('状态栏最多三栏')
    expect(next.find((entry) => entry.id === 'b')).toBeTruthy()
    expect(next.find((entry) => entry.id === 'c')!.text).toContain('沈砚')
    expect(next.filter((entry) => entry.kind === '卡片档案')).toHaveLength(1)
    expect(next.find((entry) => entry.kind === '经过')!.happenedAt).toBe(now)
    expect(next).toHaveLength(4)
  })
  it('提炼提示词要求卡片档案、经过带日期，转录每天第一句标日期', () => {
    const prompt = buildWorkshopCopilotMemoryDistillPrompt({ existing: 'a｜偏好｜喜欢淡紫', draftName: '傅宴寒', referenceNames: ['沈砚'], now: day(2026, 12, 15, 19), messages: [{ id: '1', role: 'user', content: '给傅宴寒配个导演', createdAt: day(2026, 12, 14, 21) }, { id: '2', role: 'assistant', content: '好', createdAt: day(2026, 12, 14, 21) }, { id: '3', role: 'user', content: '状态栏不要', createdAt: day(2026, 12, 15, 9) }] })
    for (const text of ['卡片档案', '属于哪个故事/分组', '已经给它配好的 NPC', '她明确否掉', 'TODO', '经过', 'YYYY-MM-DD', '"cards"', '〔12月14日 周一 21:00〕用户：给傅宴寒配个导演', '〔12月15日 周二 09:00〕用户：状态栏不要', '这次读过的参考卡：沈砚']) expect(prompt).toContain(text)
    expect(prompt.match(/〔12月14日/g)).toHaveLength(1)
  })
  it('助手历史也标日期、回复里照抄的日期标记会剥掉', () => {
    const prompt = buildWorkshopCopilotPrompt({ draft: createEmptyCharacterWorkshopDraft(), request: 'x', messages: [{ id: '1', role: 'user', content: '你好', createdAt: day(2026, 12, 15, 9) }], now: day(2026, 12, 15, 19) })
    expect(prompt).toContain('〔12月15日 周二 09:00〕用户：你好')
    expect(prompt).toContain('此刻：12月15日 周二 19:00')
    expect(parseWorkshopCopilotResponse('{"reply":"〔12月15日 周二 09:00〕好的","next":"","patch":null}').reply).toBe('好的')
  })
})

describe('v386 召回挑选', () => {
  const now = day(2026, 12, 15)
  const mk = (id: string, text: string, extra: Partial<CopilotMemoryEntry> = {}): CopilotMemoryEntry => ({ id, text, kind: '偏好', createdAt: now - 1e7, updatedAt: now - 1e7, pinned: false, ...extra })
  it('置顶总带 + 关键词 top K + 最近补位，受 K 和字数预算约束', () => {
    const entries = [mk('p', '永远先问我再动手', { pinned: true }), mk('k1', '状态栏要简洁最多三栏'), mk('k2', '气泡用紫灰色'), ...Array.from({ length: 20 }, (_, i) => mk(`r${i}`, `无关记忆${i}`, { updatedAt: now - i }))]
    const picks = selectCopilotRecall({ entries, queries: ['状态栏改一下'], topK: 3 })
    expect(picks.map((pick) => pick.entry.id)).toEqual(['p', 'k1', 'r0', 'r1'])
    expect(picks[1].reason).toBe('keyword')
    const tight = selectCopilotRecall({ entries, queries: ['状态栏'], topK: 8, budget: 30 })
    expect(tight[0].entry.id).toBe('p')
    expect(tight.reduce((sum, pick) => sum + pick.entry.text.length, 0)).toBeLessThanOrEqual(30)
  })
  it('有语义分时先按语义（阈值以上），再关键词', () => {
    const entries = [mk('a', '喜欢冷色调'), mk('b', '状态栏要简洁'), mk('c', '开场白要慢热')]
    const picks = selectCopilotRecall({ entries, queries: ['状态栏'], semanticScores: new Map([['c', .8], ['a', .3]]), topK: 2 })
    expect(picks.map((pick) => [pick.entry.id, pick.reason])).toEqual([['c', 'semantic'], ['b', 'keyword']])
  })
  it('卡名加权：她提到的卡、正在做的卡的记忆排最前', () => {
    const entries = [mk('x', '喜欢淡紫'), mk('f', '傅宴寒：云京浮局世界观，状态栏不要', { kind: '卡片档案', cards: ['傅宴寒'] }), mk('e', '12月10日 一起给傅宴寒配了导演 NPC', { kind: '经过', cards: ['傅宴寒'], happenedAt: day(2026, 12, 10) }), mk('g', '顾祁砚：民国', { kind: '卡片档案', cards: ['顾祁砚'] })]
    expect(mentionedCards(['给傅宴寒再配一个NPC'], ['傅宴寒', '傅宴', '顾祁砚'])).toEqual(['傅宴寒'])
    const picks = selectCopilotRecall({ entries, queries: ['给傅宴寒再配一个NPC'], cardNames: ['傅宴寒', '顾祁砚'], topK: 2 })
    expect(picks.map((pick) => pick.entry.id)).toEqual(['f', 'e'])
    expect(picks[0].reason).toBe('card')
    const active = selectCopilotRecall({ entries, queries: ['那张卡开场白再改改'], cardNames: ['傅宴寒', '顾祁砚'], activeCards: ['顾祁砚'], topK: 1 })
    expect(active[0].entry.id).toBe('g')
    // 召回提到角色库里的卡、但还没读进来 → 提醒 readCards
    const hint = recallReadCardsHint(picks, ['傅宴寒', '顾祁砚'], [])
    expect(hint).toContain('readCards'); expect(hint).toContain('傅宴寒')
    expect(recallReadCardsHint(picks, ['傅宴寒'], ['傅宴寒'])).toBe('')
  })
  it('渲染带日期和今天/昨天/N天前', () => {
    const text = renderCopilotRecall([
      { entry: mk('e', '一起捏了导演卡', { kind: '经过', happenedAt: day(2026, 12, 8), cards: ['傅宴寒'] }), reason: 'card', score: 1 },
      { entry: mk('p', '先问再动手', { pinned: true, updatedAt: day(2026, 12, 14, 9) }), reason: 'pinned', score: 1 },
    ], 3000, day(2026, 12, 15, 19))
    expect(text).toContain('[12月8日 周二·7天前]【经过】〈傅宴寒〉一起捏了导演卡')
    expect(text).toContain('📌[记于12月14日 周一·昨天]【偏好】先问再动手')
  })
  it('关键词分：中文二字词重合', () => {
    expect(keywordScore('状态栏要简洁', ['状态栏改一下'])).toBeGreaterThan(.2)
    expect(keywordScore('喜欢淡紫', ['状态栏改一下'])).toBe(0)
  })
})

describe('v386 记忆向量缓存', () => {
  it('只嵌入新的/改过的条目，删掉已不存在的', async () => {
    const rows = new Map<string, MemoryVector>()
    const store: MemoryVectorStore = { all: async () => [...rows.values()], put: async (list) => { for (const row of list) rows.set(row.id, row) }, remove: async (ids) => { for (const id of ids) rows.delete(id) } }
    const calls: string[][] = []
    const embed = async (texts: string[]) => { calls.push(texts); return texts.map((text) => [text.length, 1, 0]) }
    const a = createCopilotMemory('喜欢淡紫', '偏好'); const b = createCopilotMemory('状态栏要简洁', '偏好')
    await syncMemoryVectors([a, b], 'm', embed, store)
    expect(calls).toHaveLength(1)
    await syncMemoryVectors([a, b], 'm', embed, store)
    expect(calls).toHaveLength(1)
    const vectors = await syncMemoryVectors([{ ...a, text: '喜欢淡紫和玫瑰粉' }], 'm', embed, store)
    expect(calls[1]).toEqual(['【偏好】喜欢淡紫和玫瑰粉'])
    expect([...rows.keys()]).toEqual([a.id])
    expect(rows.get(a.id)!.hash).toBe(memoryHash('【偏好】喜欢淡紫和玫瑰粉', 'm'))
    expect(semanticMemoryScores([[11, 1, 0]], vectors).get(a.id)).toBeGreaterThan(.99)
  })
})
