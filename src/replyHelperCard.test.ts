import { describe, expect, it } from 'vitest'
import { buildReplyHelperCardBrief, buildReplyHelperMessages } from './replyHelper'
import type { Character } from './characterCard'

describe('v378 reply helper sees card + world', () => {
  it('includes description and enabled worldbook entries', () => {
    const character = { id: 'h', name: '贺砚川', description: '临江市恒川集团董事长，{{user}}的丈夫', personality: '', scenario: '', mesExample: '', systemPrompt: '', regexScripts: [], tags: [],
      characterBook: { name: 'b', entries: [
        { id: 1, keys: ['陈放'], secondary_keys: [], comment: '陈放', content: '特别助理', constant: false, selective: false, insertion_order: 1, enabled: true, position: 'before_char', use_regex: false, extensions: {} },
        { id: 2, keys: ['x'], secondary_keys: [], comment: '关掉的', content: '不该出现', constant: false, selective: false, insertion_order: 2, enabled: false, position: 'before_char', use_regex: false, extensions: {} },
      ] } } as unknown as Character
    const brief = buildReplyHelperCardBrief(character, '宋允妤')
    expect(brief).toContain('宋允妤的丈夫')
    expect(brief).toContain('特别助理')
    expect(brief).not.toContain('不该出现')
    const messages = buildReplyHelperMessages({ userName: '宋允妤', userDescription: '', conversationTitle: 't', recentMessages: [], characterCard: brief })
    expect(String(messages[0].content)).toContain('【角色卡与世界观｜背景资料】')
  })
})
