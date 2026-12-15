import { describe, expect, it } from 'vitest'
import { healOrphanCharacterData, relinkStoryProjects, remapCharacterIdInConversation } from './characterRemap'
import type { Conversation } from './conversationLifecycle'

describe('v390 旧卡 id 改挂新卡', () => {
  it('moves backstage notes, chat memories and group membership', () => {
    const conv = { id: 'c', title: 'x', characterId: 'other', kind: 'group', participantIds: ['other', 'old'], messages: [], createdAt: 1, updatedAt: 1,
      characterMemories: { old: [{ id: 'm1', content: 'a' }], new: [{ id: 'm2', content: 'b' }] },
      backstageNotebook: { writerIds: ['old'], notes: [{ id: 'n1', characterId: 'old', text: '心里话', createdAt: 1 }] },
      archivedCharacters: { old: { id: 'old', name: '谢聿衡' } } } as unknown as Conversation
    const next = remapCharacterIdInConversation(conv, 'old', 'new')
    expect(next.participantIds).toEqual(['other', 'new'])
    expect(next.characterMemories?.new).toHaveLength(2)
    expect(next.characterMemories?.old).toBeUndefined()
    expect(next.backstageNotebook?.writerIds).toEqual(['new'])
    expect(next.backstageNotebook?.notes[0].characterId).toBe('new')
    expect(next.archivedCharacters?.old).toBeUndefined()
  })
  it('leaves unrelated conversations untouched', () => {
    const conv = { id: 'c', characterId: 'a', messages: [] } as unknown as Conversation
    expect(remapCharacterIdInConversation(conv, 'old', 'new')).toBe(conv)
  })
  it('heals orphan backstage notes onto the single same-name card without re-adding to group', () => {
    const conv = { id: 'g', characterId: 'a', kind: 'group', participantIds: ['a'], messages: [],
      backstageNotebook: { writerIds: [], notes: [{ id: 'n', characterId: 'old', text: 'x', createdAt: 1 }] },
      archivedCharacters: { old: { id: 'old', name: '谢聿衡' } } } as unknown as Conversation
    const { conversations, moved } = healOrphanCharacterData([conv], [{ id: 'a', name: '甲' }, { id: 'new', name: '谢聿衡' }])
    expect(moved).toBe(1)
    expect(conversations[0].participantIds).toEqual(['a'])
    expect(conversations[0].backstageNotebook?.notes[0].characterId).toBe('new')
  })
  it('relinks story projects that hold the healed conversation', () => {
    const projects = [{ conversationIds: ['g'], characterIds: ['a'] }, { conversationIds: ['z'], characterIds: [] }]
    const next = relinkStoryProjects(projects, [{ conversationId: 'g', characterId: 'new' }])
    expect(next[0].characterIds).toEqual(['a', 'new'])
    expect(next[1]).toBe(projects[1])
  })
  it('reattaches a restored single chat whose card was deleted, by title', () => {
    const conv = { id: 's', title: '与谢聿衡的对话', characterId: 'gone', messages: [] } as unknown as Conversation
    const { conversations, links } = healOrphanCharacterData([conv], [{ id: 'new', name: '谢聿衡' }, { id: 'b', name: '谢' }])
    expect(conversations[0].characterId).toBe('new')
    expect(links).toEqual([{ conversationId: 's', characterId: 'new' }])
  })
})
