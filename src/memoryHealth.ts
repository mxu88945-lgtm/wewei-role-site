/**
 * 记忆健康检查（第 5 条）：三版共用的同一套检查，纯函数，不读存储、不改数据。
 * 跑一次就把孤儿、重复、来源已删、超长、跨处待确认一次性列出来，
 * 由记忆健康卡展示；修不修、删不删，决定权在她手里。
 */
import { personaMemoryNearDuplicate } from './personaWindowMemory'

export type MemoryHealthIssueKind =
  | 'orphan'
  | 'duplicate'
  | 'stale-source'
  | 'oversize'
  | 'empty'
  | 'channel-stale'
export type MemoryHealthIssue = {
  kind: MemoryHealthIssueKind
  severity: 'warn' | 'info'
  label: string
  detail: string
  /** 定位：对话 id / 人格 id / 待确认记录 id。 */
  ref?: string
}

export type MemoryHealthInput = {
  /** 长剧情长期记忆（扁平化，带所属对话）。 */
  longMemories: {
    conversationId: string
    id?: string
    title?: string
    content: string
    createdAt?: number
  }[]
  /** 仍然存在的对话 id（孤儿判定用）。 */
  existingConversationIds: Set<string>
  /** 人格窗口记忆（带来源线程，供“来源已删”判定）。 */
  personaMemories: {
    personaId: string
    personaName: string
    entries: {
      id: string
      title: string
      content: string
      sourceThreadId?: string
      sourceMessageIds?: number[]
    }[]
  }[]
  /** 各人格的线程消息 id（来源判定用）。 */
  personaThreads: Record<string, { id: string; messageIds: number[] }[]>
  /** 跨处待确认的笔数（纠正连锁攒下的）。 */
  channelStalePending: number
}

export const MEMORY_OVERSIZE_CHARS = 3000

export function checkMemoryHealth(input: MemoryHealthInput): {
  issues: MemoryHealthIssue[]
  counts: { long: number; persona: number; issues: number }
} {
  const issues: MemoryHealthIssue[] = []
  const byConversation = new Map<
    string,
    { id?: string; title?: string; content: string }[]
  >()
  for (const entry of input.longMemories) {
    const list = byConversation.get(entry.conversationId) || []
    list.push(entry)
    byConversation.set(entry.conversationId, list)
    if (!entry.content?.trim()) {
      issues.push({
        kind: 'empty',
        severity: 'warn',
        label: '空白记忆',
        detail: `「${entry.title || '未命名'}」没有内容，总结时白占一条。`,
        ref: entry.conversationId,
      })
    } else if (entry.content.length > MEMORY_OVERSIZE_CHARS) {
      issues.push({
        kind: 'oversize',
        severity: 'info',
        label: '单条记忆过长',
        detail: `「${entry.title || '未命名'}」${entry.content.length} 字，超过 ${MEMORY_OVERSIZE_CHARS} 字，注入时容易挤掉别的。`,
        ref: entry.conversationId,
      })
    }
  }
  for (const [conversationId, entries] of byConversation) {
    if (!input.existingConversationIds.has(conversationId)) {
      issues.push({
        kind: 'orphan',
        severity: 'warn',
        label: '孤儿记忆',
        detail: `对话已不在了，但还有 ${entries.length} 条长期记忆留着。`,
        ref: conversationId,
      })
      continue
    }
    const seen: string[] = []
    for (const entry of entries) {
      if (!entry.content?.trim()) continue
      if (personaMemoryNearDuplicate(entry.content, seen)) {
        issues.push({
          kind: 'duplicate',
          severity: 'info',
          label: '疑似重复记忆',
          detail: `「${entry.title || '未命名'}」和同对话里另一条几乎在说同一件事。`,
          ref: conversationId,
        })
      } else {
        seen.push(entry.content)
      }
    }
  }
  for (const persona of input.personaMemories) {
    const threads = input.personaThreads[persona.personaId] || []
    const byId = new Map(
      threads.map((thread) => [thread.id, new Set(thread.messageIds)]),
    )
    for (const entry of persona.entries) {
      if (!entry.sourceThreadId || !entry.sourceMessageIds?.length) continue
      const ids = byId.get(entry.sourceThreadId)
      if (!ids || entry.sourceMessageIds.some((id) => !ids.has(id))) {
        issues.push({
          kind: 'stale-source',
          severity: 'warn',
          label: '来源消息已删',
          detail: `${persona.personaName}的「${entry.title}」来源对话已不在，内容本身还留着。`,
          ref: persona.personaId,
        })
      }
    }
  }
  if (input.channelStalePending > 0) {
    issues.push({
      kind: 'channel-stale',
      severity: 'warn',
      label: '跨处待确认',
      detail: `三处打通后攒了 ${input.channelStalePending} 条“改了一处、别处还没跟上”的待确认，去人格窗口的记忆里看一眼。`,
    })
  }
  const order: Record<MemoryHealthIssueKind, number> = {
    orphan: 0,
    'stale-source': 1,
    'channel-stale': 2,
    empty: 3,
    duplicate: 4,
    oversize: 5,
  }
  issues.sort((a, b) => order[a.kind] - order[b.kind])
  return {
    issues,
    counts: {
      long: input.longMemories.length,
      persona: input.personaMemories.reduce(
        (sum, item) => sum + item.entries.length,
        0,
      ),
      issues: issues.length,
    },
  }
}

/** 两处记忆页共用：把 conversations / memoryEntries / 人格 state 拼成 checkMemoryHealth 的输入。 */
export function buildMemoryHealthInput(input: {
  conversations: { id: string }[]
  memoryEntries: Record<
    string,
    { id?: string; title?: string; content: string; createdAt?: number }[]
  >
  personas: {
    characterId: string
    name: string
    memories: {
      id: string
      title: string
      content: string
      sourceThreadId?: string
      sourceMessageIds?: number[]
    }[]
    threads: { id: string; messages: { id: number }[] }[]
  }[]
  channelStalePending: number
}): MemoryHealthInput {
  const longMemories = Object.entries(input.memoryEntries).flatMap(
    ([conversationId, entries]) =>
      entries.map((entry) => ({
        conversationId,
        id: entry.id,
        title: entry.title,
        content: entry.content,
        createdAt: entry.createdAt,
      })),
  )
  return {
    longMemories,
    existingConversationIds: new Set(
      input.conversations.map((item) => item.id),
    ),
    personaMemories: input.personas.map((persona) => ({
      personaId: persona.characterId,
      personaName: persona.name,
      entries: persona.memories,
    })),
    personaThreads: Object.fromEntries(
      input.personas.map((persona) => [
        persona.characterId,
        persona.threads.map((thread) => ({
          id: thread.id,
          messageIds: thread.messages.map((message) => message.id),
        })),
      ]),
    ),
    channelStalePending: input.channelStalePending,
  }
}
