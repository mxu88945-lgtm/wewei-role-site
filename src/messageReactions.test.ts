import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Character } from './characterCard'
import { applyModelReaction, carryReactions, latestUserMessageId, normalizeReactions, reactionModelNote, reactionPromptNote, stripReactionForStreaming, stripReactionTag, takeReactionTag, toggleReaction, type MessageReaction } from './messageReactions'
import { cleanPhoneOutput, phoneStreamPreview } from './phoneGroup'
import { buildChatPrompt } from './promptBuilder'

const character: Character = {
  id: 'gu', name: '顾荒', tagline: '', description: '乐队主唱。', personality: '', scenario: '', greeting: '', alternateGreetings: [], mesExample: '', creatorNotes: '',
  systemPrompt: '', postHistoryInstructions: '', beautificationProtocol: '', tags: [], creator: '', characterVersion: '', regexScripts: [],
  characterBook: { name: '', entries: [] },
}

describe('v447 表情回应：解析标签', () => {
  it('取出最后一行的【表情：😂】并去掉这一行', () => {
    expect(takeReactionTag('好啊。\n今晚见。\n【表情：😂】')).toEqual({ text: '好啊。\n今晚见。', emoji: '😂' })
    expect(takeReactionTag('行\n【表情:❤️】')).toEqual({ text: '行', emoji: '❤️' })
    expect(takeReactionTag('知道了 【表情：👍】')).toEqual({ text: '知道了', emoji: '👍' })
  })
  it('变体统一成菜单里的那个；只认第一个', () => {
    expect(takeReactionTag('嗯\n【表情：❤】').emoji).toBe('❤️')
    expect(takeReactionTag('嗯\n【表情：‼】').emoji).toBe('‼️')
    expect(takeReactionTag('嗯\n【表情：❓】\n【表情：🥺】')).toEqual({ text: '嗯', emoji: '❓' })
  })
  it('不在那几个里的、方括号表情包写法都不动', () => {
    expect(takeReactionTag('嗯\n【表情：哼】')).toEqual({ text: '嗯\n【表情：哼】', emoji: null })
    expect(takeReactionTag('注意\n[表情:😂]')).toEqual({ text: '注意\n[表情:😂]', emoji: null })
    expect(takeReactionTag('没有标签')).toEqual({ text: '没有标签', emoji: null })
  })
})

describe('v447 表情回应：去标签', () => {
  it('cleanPhoneOutput 不留这一行', () => {
    expect(cleanPhoneOutput('好啊。\n今晚见。\n【表情：😂】')).toBe('好啊。\n今晚见。')
    expect(cleanPhoneOutput('【表情：👎】\n不行')).toBe('不行')
    // 小手机表情包写法照旧保留
    expect(cleanPhoneOutput('注意：今晚下雨。\n[表情:哼]')).toBe('注意：今晚下雨。\n[表情:哼]')
  })
  it('主聊天去标签', () => {
    expect(stripReactionTag('他看着你笑了。\n\n“好。”\n【表情：❤️】')).toBe('他看着你笑了。\n\n“好。”')
  })
  it('流式中半截标签不露出来', () => {
    expect(stripReactionForStreaming('好啊。\n【')).toBe('好啊。')
    expect(stripReactionForStreaming('好啊。\n【表')).toBe('好啊。')
    expect(stripReactionForStreaming('好啊。\n【表情：')).toBe('好啊。')
    expect(stripReactionForStreaming('好啊。\n【表情：😂')).toBe('好啊。')
    expect(stripReactionForStreaming('好啊。\n【表情：😂】')).toBe('好啊。')
    expect(stripReactionForStreaming('【场景】雨夜')).toBe('【场景】雨夜')
    expect(phoneStreamPreview('好啊。\n【表情：😂')).toBe('好啊。')
    expect(phoneStreamPreview('好啊。\n【表情：😂】\n')).toBe('好啊。')
  })
})

describe('v447 表情回应：贴 / 取消 / 替换', () => {
  it('她点同一个取消，点别的替换', () => {
    const one = toggleReaction(undefined, 'user', '惟惟', '😂')
    expect(one).toEqual([{ by: 'user', name: '惟惟', emoji: '😂' }])
    expect(toggleReaction(one, 'user', '惟惟', '❤️')).toEqual([{ by: 'user', name: '惟惟', emoji: '❤️' }])
    expect(toggleReaction(one, 'user', '惟惟', '😂')).toBeUndefined()
    const mixed = [{ by: 'gu', name: '顾荒', emoji: '👍' }, { by: 'user', name: '惟惟', emoji: '😂' }]
    expect(toggleReaction(mixed, 'user', '惟惟', '😂')).toEqual([{ by: 'gu', name: '顾荒', emoji: '👍' }])
  })
  it('模型贴到她最近一条消息上，群里每人各一个', () => {
    const messages: Array<{ id: number; role: string; text: string; phoneNotice?: boolean; reactions?: MessageReaction[] }> = [
      { id: 1, role: 'user', text: 'a' },
      { id: 2, role: 'assistant', text: 'b' },
      { id: 3, role: 'user', text: 'c' },
      { id: 4, role: 'user', text: '剧情更新', phoneNotice: true },
      { id: 5, role: 'assistant', text: 'd' },
    ]
    expect(latestUserMessageId(messages)).toBe(3)
    const a = applyModelReaction(messages, 'gu', '顾荒', '😂')
    const b = applyModelReaction(a, 'lu', '陆屿', '❤️')
    const c = applyModelReaction(b, 'gu', '顾荒', '👍')
    expect(c.find((item) => item.id === 3)?.reactions).toEqual([{ by: 'lu', name: '陆屿', emoji: '❤️' }, { by: 'gu', name: '顾荒', emoji: '👍' }])
    expect(c.find((item) => item.id === 1)).not.toHaveProperty('reactions')
  })
  it('旧数据没有字段 / 坏数据兼容；新一轮覆盖消息时留住表情', () => {
    expect(normalizeReactions(undefined)).toBeUndefined()
    expect(normalizeReactions([{ by: 'user', emoji: '❤' }, { emoji: '😂' }, null])).toEqual([{ by: 'user', name: '', emoji: '❤️' }])
    const current = [{ id: 1, reactions: [{ by: 'user', name: '惟惟', emoji: '😂' }] }, { id: 2 }]
    expect(carryReactions([{ id: 1 }, { id: 2 }, { id: 3 }], current)).toEqual([{ id: 1, reactions: [{ by: 'user', name: '惟惟', emoji: '😂' }] }, { id: 2 }, { id: 3 }])
  })
})

describe('v447 表情回应：prompt 附注', () => {
  it('她贴过的消息后面附一行小注，别人的不附', () => {
    expect(reactionPromptNote([{ by: 'user', name: '惟惟', emoji: '😂' }], '惟惟')).toBe('（惟惟给这条回了 😂）')
    expect(reactionPromptNote([{ by: 'gu', name: '顾荒', emoji: '😂' }], '惟惟')).toBe('')
  })
  it('buildChatPrompt 里带小注，存储正文不变', () => {
    const messages = [
      { role: 'assistant' as const, text: '今晚别熬夜。', reactions: [{ by: 'user', name: '惟惟', emoji: '😂' }] },
      { role: 'user' as const, text: '知道啦' },
    ]
    for (const mode of ['phone', 'story'] as const) {
      const result = buildChatPrompt({ mode, character, user: { name: '惟惟', description: '' }, messages, preset: '', globalWorldbook: '', memory: { entries: [], injectPosition: 'after-main-prompt', injectPrompt: '' }, memoryLength: 24 })
      const turn = result.find((message) => message.role === 'assistant')
      expect(turn?.content).toBe('今晚别熬夜。\n（惟惟给这条回了 😂）')
    }
    expect(messages[0].text).toBe('今晚别熬夜。')
  })
  it('给模型的说明写清格式和可用表情', () => {
    const note = reactionModelNote('惟惟')
    expect(note).toContain('【表情：😂】')
    expect(note).toContain('❤️ 👍 👎 😂 ‼️ ❓ 🥺')
    expect(note).toContain('偶尔用')
  })
})

describe('v447 表情回应：App 接线', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  it('小手机 funNote 旁边、主聊天都带说明；解析后贴到她最近一条', () => {
    expect(app).toContain('const reactNote = reactionModelNote(identity.name)')
    expect(app).toContain("if (!isPhone && !isDirector) promptMessages.push({ role: 'system', content: reactionModelNote(identity.name) })")
    expect(app).toContain('takeReactionTag(cleanOutput || output).emoji')
    expect(app).toContain('applyModelReaction(list, speaker.id, speaker.name, modelReaction, reactionTargetId)')
  })
  it('两个菜单都有表情一排；贴表情不调用模型', () => {
    expect(app).toContain('reaction={target.phoneNotice ? undefined')
    expect(app).toContain('<ReactionPicker className="in-sheet"')
    const handler = app.slice(app.indexOf('const reactToMessage'), app.indexOf('const startQuoteReply'))
    expect(handler).toContain('toggleReaction')
    expect(handler).not.toMatch(/generateAssistant|sendMessage|runPhone/)
  })
})
