// v500：这些用例的时间都写在 2026 年 12 月；跨年后标签会带「2026年」（这是对的：不是今年的日期要写年份），所以把「现在」钉在 2026-12-20。
import { afterAll as pinAfterAll, beforeAll as pinBeforeAll, vi as pinVi } from 'vitest'
pinBeforeAll(() => { pinVi.useFakeTimers({ toFake: ['Date'] }); pinVi.setSystemTime(new Date(2026, 11, 20, 12, 0)) })
pinAfterAll(() => { pinVi.useRealTimers() })
import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import type { Character } from './characterCard'
import type { ChatApiMessage } from './chatApi'
import { activeThread, emptyPersonaState, enablePersona, parsePersonaMemoryCandidates, type PersonaMessage, type PersonaWindow } from './personaWindow'
import { buildPersonaMemoryContext, personaContinuityTranscript, personaMemoryDate, personaMemorySaves } from './personaWindowMemory'
import { planPersonaRequest } from './personaWindowRuntime'
import { evictedRecap } from './historyWindow'
import { stripTurnContext } from './promptTail'
import { TIME_JUDGEMENT_RULE, tlAbsDate, tlAbsolutizeRelative, tlDateWithin, tlHistoryDayMarkers, tlMemoryDateText, tlMemoryPromptTag, tlRecallTime, tlRelativeDay } from './timeLabels'

// 本机时区计算（测试里的日期都按本地时间构造，结果与时区无关）。
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime()
const NOW = at(7, 18, 49)
const card: Character = { id: 'yu', name: '虞山行', tagline: '', description: '寡言护短。', personality: '冷淡', scenario: '', greeting: '', alternateGreetings: [], mesExample: '', creatorNotes: '', systemPrompt: '', postHistoryInstructions: '', tags: [], creator: '', characterVersion: '', regexScripts: [] }
const deps = { character: card, characters: [card], user: { name: '周惟惟', description: '写剧情' }, api: { baseUrl: 'https://example.com/v1', apiKey: 'k', modelName: 'gpt-4o' }, memoryApi: { baseUrl: '', apiKey: '', modelName: '' }, temperature: 1, topP: 1, maxTokens: 100, streaming: false, memoryLength: 40, pastLife: () => '' }
const contentOf = (message: ChatApiMessage | undefined) => !message ? '' : typeof message.content === 'string' ? message.content : message.content.map((part) => part.type === 'text' ? part.text : '').join('')

const history: PersonaMessage[] = [
  { id: 1, role: 'user', text: '早上闪到腰了，好疼', createdAt: at(6, 8, 5) },
  { id: 2, role: 'assistant', text: '快坐下别动。', createdAt: at(6, 8, 6) },
  { id: 3, role: 'user', text: '好多了', createdAt: at(6, 21) },
  { id: 4, role: 'assistant', text: '早安。', createdAt: at(7, 9) },
  { id: 5, role: 'user', text: '下班了', createdAt: at(7, 18, 49) },
]

describe('时间标记 (v370)', () => {
  it('absolute dates, relative labels, recall time', () => {
    expect(tlAbsDate(at(6, 8, 5), { time: true, now: NOW })).toMatch(/^12月6日 周[日一二三四五六] 08:05$/)
    expect(tlRelativeDay(at(6, 8), NOW)).toBe('昨天')
    expect(tlRelativeDay(at(5, 23), NOW)).toBe('前天')
    expect(tlRelativeDay(at(1, 9), NOW)).toBe('6天前')
    expect(tlRecallTime(at(6, 8, 5), NOW)).toMatch(/^12月6日 .+ 08:05（昨天）$/)
    expect(tlAbsDate(new Date(2025, 11, 31).getTime(), { now: NOW })).toMatch(/^2025年/)
  })

  it('history day markers: her first message each day, absolute and stable', () => {
    const markers = tlHistoryDayMarkers(history, NOW)
    expect([...markers.keys()].map((item) => item.id)).toEqual([1, 5])
    expect(tlHistoryDayMarkers(history, NOW + 3600_000).get(history[0])).toBe(markers.get(history[0]))
    expect(tlHistoryDayMarkers([{ role: 'user', createdAt: 1 }]).size).toBe(0)
    expect(stripTurnContext('〔12月7日 周一 18:49〕\n嗯，下班了？')).toBe('嗯，下班了？')
    expect(stripTurnContext('〔停顿〕好')).toBe('〔停顿〕好')
  })

  it('relative words become absolute dates', () => {
    expect(tlAbsolutizeRelative('她今天早上闪到腰', at(6, 9))).toBe('她12月6日早上闪到腰')
    expect(tlAbsolutizeRelative('昨晚失眠，明天要复查', at(7, 9))).toBe('12月6日晚上失眠，12月8日要复查')
    expect(tlAbsolutizeRelative('喜欢吃辣', at(7, 9))).toBe('喜欢吃辣')
    const saved = personaMemorySaves('嗯[记忆:她今天早上闪到腰]', 't', [1, 2], at(6, 9))
    expect(saved[0].content).toBe('她12月6日早上闪到腰')
    expect(saved[0].happenedAt).toBe(at(6, 9))
  })

  it('memory dates: given → source messages → created → unknown', () => {
    const persona = { threads: [{ id: 't', messages: history }] } as unknown as PersonaWindow
    const base = { id: 'm', title: '腰', content: '闪到腰', createdAt: at(7, 10) }
    expect(personaMemoryDate(persona, { ...base, sourceThreadId: 't', sourceMessageIds: [1] })).toMatchObject({ start: at(6, 8, 5), source: 'message' })
    const range = personaMemoryDate(persona, { ...base, sourceThreadId: 't', sourceMessageIds: [1, 5] })
    expect(range).toMatchObject({ start: at(6, 8, 5), end: at(7, 18, 49) })
    expect(tlMemoryDateText(range, NOW)).toBe('12月6日–12月7日间')
    expect(personaMemoryDate(persona, base)).toMatchObject({ start: at(7, 10), source: 'recorded' })
    expect(personaMemoryDate(persona, { ...base, createdAt: 0 })).toMatchObject({ source: 'unknown' })
    expect(tlMemoryPromptTag({ start: 0, source: 'unknown' })).toBe('[日期未知]')
    expect(personaMemoryDate(persona, { ...base, happenedAt: at(5, 12) })).toMatchObject({ start: at(5, 12), source: 'given' })
    expect(tlMemoryPromptTag({ start: at(6, 8, 5), source: 'message' }, NOW)).toMatch(/^\[12月6日 .+ 08:05·昨天\]$/)
    expect(tlMemoryPromptTag({ start: at(6, 8, 5), source: 'message' }, NOW, false)).not.toContain('昨天')
    expect(tlDateWithin(at(6, 12), at(6, 8), at(7, 19))).toBe(true)
    expect(tlDateWithin(at(1, 12), at(6, 8), at(7, 19))).toBe(false)
    const parsed = parsePersonaMemoryCandidates('{"memories":[{"title":"腰","content":"12月6日早上闪到腰","date":"2026-12-06"}]}')
    expect(parsed?.[0].happenedAt).toBe(new Date(2026, 11, 6, 12).getTime())
  })

  it('continuity/extraction transcript and evicted recap carry day stamps', () => {
    const transcript = personaContinuityTranscript(history, { char: '虞山行', user: '周惟惟' })
    const lines = transcript.split('\n')
    expect(lines[0]).toMatch(/^〔12月6日 .+ 08:05〕\[1\] 周惟惟：早上闪到腰了/)
    expect(lines[1]).toMatch(/^\[2\]/)
    expect(lines[3]).toMatch(/^〔12月7日 .+ 09:00〕\[4\]/)
    const recap = evictedRecap(history.map((message) => ({ speaker: message.role === 'user' ? '周惟惟' : '虞山行', text: message.text, at: message.createdAt })))
    expect(recap).toContain('〔12月6日')
    expect(recap).toContain('〔12月7日')
    expect(evictedRecap(history.map((message) => ({ speaker: 'x', text: message.text })))).not.toContain('〔')
  })

  it('persona request: dated history, dated memories in the tail, time rule in the stable system', () => {
    let persona = enablePersona(emptyPersonaState(), 'yu').personas[0]
    persona = { ...persona, memories: [
      { id: 'a', title: '闪到腰', content: '12月6日早上闪到腰', createdAt: at(6, 9), happenedAt: at(6, 8, 5), autoGenerated: true, cues: ['闪到腰'] },
      { id: 'b', title: '称呼', content: '她喜欢被叫惟惟', createdAt: at(1, 9), pinned: true },
    ] }
    const thread = { ...activeThread(persona), messages: [...history, { id: 6, role: 'user' as const, text: '闪到腰的地方还疼', createdAt: at(7, 18, 50) }] }
    const messages = planPersonaRequest(persona, thread.messages, deps, thread).messages
    const system = contentOf(messages[0])
    expect(system).toContain(TIME_JUDGEMENT_RULE)
    expect(system).toMatch(/· \[12月1日 [^\]·]+\] 称呼：她喜欢被叫惟惟/)
    expect(system).not.toMatch(/·(?:今天|昨天|前天|\d+天前)\]/)
    const users = messages.filter((item) => item.role === 'user').map(contentOf)
    expect(users[0]).toMatch(/^〔12月6日 .+ 08:05〕\n早上闪到腰了/)
    expect(users[1]).toBe('好多了')
    const last = users[users.length - 1]
    expect(last).toMatch(/^〔12月7日 .+ 18:49〕\n下班了|^闪到腰的地方还疼/)
    expect(JSON.stringify(messages)).toMatch(/\[12月6日 [^\]]*·\d*[天今昨前]+[^\]]*\] 闪到腰：12月6日早上闪到腰/)
    // 下一轮重建：历史部分逐字一样（缓存前缀不变）
    const again = planPersonaRequest(persona, thread.messages, deps, thread).messages
    expect(contentOf(again[0])).toBe(system)
    expect(contentOf(again[1])).toBe(contentOf(messages[1]))
    const ctx = buildPersonaMemoryContext(persona, thread, thread.messages, thread.messages.slice(-2), { char: '虞山行', user: '周惟惟' }, NOW)
    expect(ctx.stableText).not.toMatch(/·(?:今天|昨天|前天|\d+天前)\]/)
  })
})
