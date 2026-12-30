/**
 * v447 消息表情回应（像 iMessage tapback）：
 * - 她长按一条消息，菜单上方一排表情，点一个贴上（同一个再点 = 取消，点别的 = 替换）。每人每条最多一个。
 * - 模型想给她最新那条贴表情时，回复最后单独一行写【表情：😂】；这一行不显示、不存进正文，表情贴到她最近一条消息上。
 * - 组 prompt 时，被她贴了表情的消息后面附一行小注「（惟惟给这条回了 😂）」；存储正文不改。
 * 贴表情本身不调用模型。
 */
export type MessageReaction = { by: 'user' | string; name: string; emoji: string }

export const REACTION_EMOJIS = ['❤️', '👍', '👎', '😂', '‼️', '❓', '🥺'] as const

/** 模型写的变体（少了 VS16、全角问号表情等）统一成菜单里的那个。 */
const ALIASES: Record<string, string> = {
  '❤': '❤️', '♥️': '❤️', '♥': '❤️',
  '‼': '‼️', '!!': '‼️', '！！': '‼️',
  '❔': '❓', '?': '❓', '？': '❓',
  '👍🏻': '👍', '👎🏻': '👎',
}

export function normalizeReactionEmoji(raw: string): string | null {
  const value = String(raw || '').trim()
  if ((REACTION_EMOJIS as readonly string[]).includes(value)) return value
  return ALIASES[value] || null
}

/** 旧数据 / 备份里读出来的 reactions：不合规的丢掉，同一个人只留最后一个。 */
export function normalizeReactions(raw: unknown): MessageReaction[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: MessageReaction[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const { by, name, emoji } = item as Partial<MessageReaction>
    const normalized = typeof emoji === 'string' ? normalizeReactionEmoji(emoji) : null
    if (typeof by !== 'string' || !by || !normalized) continue
    const index = out.findIndex((entry) => entry.by === by)
    const next = { by, name: typeof name === 'string' ? name : '', emoji: normalized }
    if (index >= 0) out[index] = next
    else out.push(next)
  }
  return out.length ? out : undefined
}

/** 她点菜单：同一个再点取消，点别的替换。返回 undefined = 这条没有表情了。 */
export function toggleReaction(list: MessageReaction[] | undefined, by: string, name: string, emoji: string): MessageReaction[] | undefined {
  const current = normalizeReactions(list) || []
  const mine = current.find((item) => item.by === by)
  const rest = current.filter((item) => item.by !== by)
  if (mine && mine.emoji === emoji) return rest.length ? rest : undefined
  return [...rest, { by, name, emoji }]
}

/** 模型贴：只设置（不会把自己的取消掉）。 */
export function setReaction(list: MessageReaction[] | undefined, by: string, name: string, emoji: string): MessageReaction[] {
  const current = (normalizeReactions(list) || []).filter((item) => item.by !== by)
  return [...current, { by, name, emoji }]
}

// 只认全角【】（方括号 [表情:x] 是小手机发表情包的写法，不能抢）。
const REACTION_TAG = /[ \t]*【\s*表情\s*[:：]\s*([^】\n]{1,6}?)\s*】[ \t]*/gu

/** 取出【表情：x】：返回去掉合法标签后的正文和第一个合法表情。不在那几个里面的不动。 */
export function takeReactionTag(text: string): { text: string; emoji: string | null } {
  const source = String(text || '')
  if (!source.includes('表情')) return { text: source, emoji: null }
  let emoji: string | null = null
  const lines: string[] = []
  for (const line of source.split('\n')) {
    let hit = false
    const out = line.replace(REACTION_TAG, (all, raw: string) => {
      const normalized = normalizeReactionEmoji(raw)
      if (!normalized) return all
      hit = true
      if (!emoji) emoji = normalized
      return ''
    })
    if (hit && !out.trim()) continue
    lines.push(out)
  }
  if (!emoji) return { text: source, emoji: null }
  return { text: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(), emoji }
}

export function stripReactionTag(text: string) {
  return takeReactionTag(text).text
}

/** 流式中：完整标签去掉；末尾还没写完的「【」「【表」「【表情：😂」先藏起来。 */
export function stripReactionForStreaming(text: string) {
  const out = stripReactionTag(text)
  return out.replace(/【\s*(?:表(?:情\s*(?:[:：][^】\n]{0,6})?)?)?$/u, '').trimEnd()
}

/** 组 prompt：她贴过表情的消息后面附一行小注。 */
export function reactionPromptNote(reactions: MessageReaction[] | undefined, userName: string) {
  const mine = (normalizeReactions(reactions) || []).find((item) => item.by === 'user')
  return mine ? `（${userName || '她'}给这条回了 ${mine.emoji}）` : ''
}

export function withReactionPromptNote(text: string, reactions: MessageReaction[] | undefined, userName: string) {
  const note = reactionPromptNote(reactions, userName)
  return note ? `${text}\n${note}` : text
}

/** 她最近一条消息（不含系统小字）。 */
export function latestUserMessageId<T extends { id: number; role: string; phoneNotice?: boolean; asAlt?: string }>(messages: T[]): number | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    // v489 她用「其他身份」发的不算她本人那条（提示词里说的是给她贴）。
    if (message.role === 'user' && !message.phoneNotice && !message.asAlt) return message.id
  }
  return null
}

/** 模型贴到她最近一条消息上。没有她的消息就原样返回。 */
export function applyModelReaction<T extends { id: number; role: string; phoneNotice?: boolean; reactions?: MessageReaction[] }>(messages: T[], by: string, name: string, emoji: string, targetId: number | null = latestUserMessageId(messages)): T[] {
  if (targetId === null) return messages
  return messages.map((message) => message.id === targetId ? { ...message, reactions: setReaction(message.reactions, by, name, emoji) } : message)
}

/** 新一轮开始时整表覆盖消息：把当前状态里已有的表情留下（她在生成中途点的也不丢）。 */
export function carryReactions<T extends { id: number; reactions?: MessageReaction[] }>(next: T[], current: T[] | undefined): T[] {
  if (!current?.length) return next
  const byId = new Map(current.filter((message) => message.reactions?.length).map((message) => [message.id, message.reactions]))
  if (!byId.size) return next
  return next.map((message) => byId.has(message.id) ? { ...message, reactions: byId.get(message.id) } : message)
}

export const reactionModelNote = (userName: string) => `【表情回应】想给${userName}最新那条消息贴个表情回应（像 iMessage 长按那种）时，在回复最后单独一行写【表情：😂】，只能用 ${REACTION_EMOJIS.join(' ')} 其中一个。偶尔用，不要每条都贴。看到「（${userName}给这条回了 X）」就是她给那条消息贴了表情。`
