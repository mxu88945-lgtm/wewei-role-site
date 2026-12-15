import { describe, expect, it } from 'vitest'
import { recoverGreetingsFromConversations } from './greetingRecovery'
import { createEmptyCharacterWorkshopDraft, updatedCharacterFromDraft } from './characterWorkshop'
import type { Character } from './characterCard'

const card = (over: Partial<Character>) => ({ id: 'x', name: '谢聿衡', greeting: '', alternateGreetings: [], tags: [], regexScripts: [], ...over } as unknown as Character)

describe('v388 开场白找回 + 更新原卡不拿空值覆盖', () => {
  it('restores greetings from first assistant message of each own chat', () => {
    const convs = [
      { characterId: 'x', createdAt: 2, messages: [{ role: 'assistant', text: '开场B' }] },
      { characterId: 'x', createdAt: 1, messages: [{ role: 'assistant', text: '开场A' }, { role: 'user', text: 'hi' }] },
      { characterId: 'x', createdAt: 3, messages: [{ role: 'assistant', text: '开场A' }] },
      { characterId: 'y', createdAt: 0, messages: [{ role: 'assistant', text: '别人' }] },
    ]
    const { characters, restored } = recoverGreetingsFromConversations([card({}), card({ id: 'z', name: '有', greeting: '在' })], convs)
    expect(restored).toEqual(['谢聿衡'])
    expect(characters[0].greeting).toBe('开场A')
    expect(characters[0].alternateGreetings).toEqual(['开场B'])
    expect(characters[1].greeting).toBe('在')
  })
  it('update keeps original greetings when draft has none, and merge keeps extra worldbook', () => {
    const base = card({ greeting: '原开场', alternateGreetings: ['备选'], characterBook: { name: 'b', entries: [{ id: 1, comment: '旧条目', keys: [], content: '旧', enabled: true } as never] } as never })
    const draft = { ...createEmptyCharacterWorkshopDraft(), name: '谢聿衡', description: '新档案', worldbook: [{ title: '新条目', keywords: [], content: '新', constant: false }] }
    const merged = updatedCharacterFromDraft(base, draft, undefined, { merge: true })
    expect(merged.greeting).toBe('原开场')
    expect(merged.alternateGreetings).toEqual(['备选'])
    expect(merged.description).toBe('新档案')
    expect(merged.characterBook?.entries.map((e) => e.comment)).toEqual(['新条目', '旧条目'])
  })
})
