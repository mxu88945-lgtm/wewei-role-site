import type { Character } from './characterCard'

type ConvLike = { characterId: string; createdAt?: number; kind?: string; messages: Array<{ role: string; text?: string }> }

/**
 * v388：开场白被工坊「更新原卡」清空后的找回——每段跟这张卡的单聊，第一条助手消息就是当时用的开场白。
 * 只修 greeting 为空的卡；按聊天创建时间排，最早那条做主开场白，其余去重放进备选。
 */
export function recoverGreetingsFromConversations<T extends Character>(characters: T[], conversations: ConvLike[]): { characters: T[]; restored: string[] } {
  const restored: string[] = []
  const next = characters.map((card) => {
    if ((card.greeting || '').trim() || (card.alternateGreetings || []).some((item) => item.trim())) return card
    const texts: string[] = []
    const own = conversations.filter((conv) => conv.characterId === card.id && conv.kind !== 'group').sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
    for (const conv of own) {
      const first = conv.messages?.[0]
      const text = first && first.role === 'assistant' ? (first.text || '').trim() : ''
      if (text && !texts.includes(text)) texts.push(text)
    }
    if (!texts.length) return card
    restored.push(card.name)
    return { ...card, greeting: texts[0], alternateGreetings: texts.slice(1, 30) }
  })
  return { characters: restored.length ? next : characters, restored }
}
