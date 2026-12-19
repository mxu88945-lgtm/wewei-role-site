import { mergeLongMemoryLists } from './memoryCleanup'
import type { Conversation } from './conversationLifecycle'

/**
 * v390：卡删了又重新导入后，把旧卡 id 留下的东西（幕后手记、对话里的角色记忆、群成员、单聊归属）
 * 改挂到新卡 id 上。只改 id，不动正文。新卡已有同类内容时合并，不覆盖。
 */
export function remapCharacterIdInConversation(conversation: Conversation, oldId: string, newId: string, options: { membership?: boolean } = {}): Conversation {
  const membership = options.membership !== false
  if (!oldId || !newId || oldId === newId) return conversation
  let changed = false
  const next: Conversation = { ...conversation }
  if (membership && next.characterId === oldId) { next.characterId = newId; changed = true }
  if (membership && next.participantIds?.includes(oldId)) {
    next.participantIds = [...new Set(next.participantIds.map((id) => (id === oldId ? newId : id)))]
    if (next.participantApiIds?.[oldId] && !next.participantApiIds[newId]) {
      const apis = { ...next.participantApiIds, [newId]: next.participantApiIds[oldId] }
      delete apis[oldId]
      next.participantApiIds = apis
    }
    changed = true
  }
  if (next.characterMemories?.[oldId]) {
    const memories = { ...next.characterMemories }
    // v408：重新导入后接回，同一条不要再挂一次。
    memories[newId] = mergeLongMemoryLists(memories[newId] || [], memories[oldId])
    delete memories[oldId]
    next.characterMemories = memories
    changed = true
  }
  const book = next.backstageNotebook
  if (book && (book.writerIds.includes(oldId) || book.notes.some((note) => note.characterId === oldId))) {
    next.backstageNotebook = {
      ...book,
      writerIds: [...new Set(book.writerIds.map((id) => (id === oldId ? newId : id)))],
      notes: book.notes.map((note) => (note.characterId === oldId ? { ...note, characterId: newId } : note)),
    }
    changed = true
  }
  if (next.archivedCharacters?.[oldId] && (next.characterId === newId || next.participantIds?.includes(newId))) {
    const archived = { ...next.archivedCharacters }
    delete archived[oldId]
    next.archivedCharacters = archived
    changed = true
  }
  return changed ? next : conversation
}

/**
 * v390：启动自愈。卡删掉后留在群聊/长剧情里的幕后手记和对话记忆还挂着旧 id；
 * 库里有且只有一张同名卡时，把这些记忆改挂过去（不把人拉回群，成员不动）。
 */
export function healOrphanCharacterData(conversations: Conversation[], characters: readonly { id: string; name: string }[]): { conversations: Conversation[]; moved: number; links: Array<{ conversationId: string; characterId: string }> } {
  const known = new Set(characters.map((character) => character.id))
  let moved = 0
  const links: Array<{ conversationId: string; characterId: string }> = []
  const next = conversations.map((conversation) => {
    let current = conversation
    for (const [oldId, snapshot] of Object.entries(conversation.archivedCharacters || {})) {
      if (known.has(oldId)) continue
      const name = snapshot?.name?.trim()
      const matches = name ? characters.filter((character) => character.name.trim() === name) : []
      if (matches.length !== 1) continue
      const hasData = Boolean(current.characterMemories?.[oldId]?.length) || Boolean(current.backstageNotebook?.notes.some((note) => note.characterId === oldId))
      if (!hasData) continue
      current = remapCharacterIdInConversation(current, oldId, matches[0].id, { membership: false })
      moved += 1
      links.push({ conversationId: conversation.id, characterId: matches[0].id })
    }
    // v392：单聊归属的卡不在库里（删卡前就进了回收站、后来恢复的那种）：
    // 按旧卡快照名或标题里出现的唯一卡名，整段接到新卡上。
    if (current.kind !== 'group' && current.characterId && !known.has(current.characterId)) {
      const oldId = current.characterId
      const snapshotName = current.archivedCharacters?.[oldId]?.name?.trim()
      const byName = snapshotName ? characters.filter((character) => character.name.trim() === snapshotName) : []
      const byTitle = byName.length ? [] : characters.filter((character) => character.name.trim() && (current.title || '').includes(character.name.trim()))
      const longest = byTitle.length ? Math.max(...byTitle.map((character) => character.name.trim().length)) : 0
      const titleMatches = byTitle.filter((character) => character.name.trim().length === longest)
      const matches = byName.length ? byName : titleMatches
      if (matches.length === 1) {
        current = remapCharacterIdInConversation(current, oldId, matches[0].id)
        moved += 1
        links.push({ conversationId: conversation.id, characterId: matches[0].id })
      }
    }
    return current
  })
  return { conversations: moved ? next : conversations, moved, links }
}

/** v390：被接回的新卡重新挂进这些对话所属的剧本项目（删卡时被从项目里摘掉了）。 */
export function relinkStoryProjects<T extends { conversationIds: string[]; characterIds: string[]; updatedAt?: number }>(projects: T[], links: Array<{ conversationId: string; characterId: string }>): T[] {
  if (!links.length) return projects
  let changed = false
  const next = projects.map((project) => {
    const add = links.filter((link) => project.conversationIds.includes(link.conversationId) && !project.characterIds.includes(link.characterId)).map((link) => link.characterId)
    if (!add.length) return project
    changed = true
    return { ...project, characterIds: [...new Set([...project.characterIds, ...add])], updatedAt: Date.now() }
  })
  return changed ? next : projects
}
