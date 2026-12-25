/**
 * v436 小手机「客串近况」：让戏外群聊 / 私聊里的成员知道长剧情里的客串。
 *
 * 两个方向（都只读，不调模型）：
 * - 宿主：成员绑定的戏里有客串者（在场或说过话）→ 他那份档案里写明「X 来这场戏客串过 / 正在客串」+ 经过。
 * - 客串者：成员本人在别人的长剧情（任何对话，不限绑定）里客串过 / 正在客串 → 他名下加一段
 *   「（你）正在 / 曾在 Y 的戏《标题》里客串」+ 经过，标明那是他演过的、和他自己的戏不是一个故事。
 * 经过优先用记到客串者名下的客串记忆（conversation.characterMemories[他的 id]，cameo 条目优先），
 * 没有就从该剧里他的消息和前后几句截一小段。每段 ≤ PHONE_CAMEO_STINT_MAX 字，全档案最多 PHONE_CAMEO_TOTAL 段，取最近的。
 * 没有任何客串 → 全空，buildPhoneArchive 输出逐字不变。
 */
import type { Character } from './characterCard'
import type { Conversation, Message } from './conversationLifecycle'
import { anyCameoOf, canHostCameos, canHostGroupCameos, groupOriginalMemberIds, normalizeStoryCameos } from './storyCameo'
import { lastPlayedAt, messageTime } from './phoneTime'
import { stripFilmBlocks } from './filmBlock'
import { sanitizeAssistantOutput } from './outputSanitizer'
import { stripInnerVoice } from './phoneInnerVoice'

export const PHONE_CAMEO_STINT_MAX = 400
export const PHONE_CAMEO_TOTAL = 8
const PER_LIST = 3
const EXCERPT_LINES = 6

export type PhoneCameoStint = {
  conversationId: string
  title: string
  /** 宿主（这本戏的主角；群剧情 = 原成员们） */
  hostName: string
  cameoId: string
  cameoName: string
  present: boolean
  background: string
  at: number
  /** 经过（已限长） */
  text: string
  fromMemory: boolean
}

const clip = (value: string, max: number) => value.length > max ? `${value.slice(0, Math.max(0, max - 1))}…` : value
const oneLine = (value: string) => value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
const cleanText = (text: string) => oneLine(stripInnerVoice(stripFilmBlocks(sanitizeAssistantOutput(text || ''))))

/** 这段对话里所有算数的客串（在场，或说过话）。不是长剧情 / 没有客串标记 → 空。 */
export function conversationCameoStints(conversation: Conversation, characters: readonly Pick<Character, 'id' | 'name'>[], userName: string, now = Date.now()): PhoneCameoStint[] {
  if (conversation.phone || !conversation.cameos?.length) return []
  const group = canHostGroupCameos(conversation)
  if (!group && !canHostCameos(conversation)) return []
  const nameOf = (id?: string) => characters.find((item) => item.id === id)?.name || ''
  const hostName = group ? groupOriginalMemberIds(conversation).map(nameOf).filter(Boolean).join('、') : nameOf(conversation.characterId)
  const members = conversation.participantIds || []
  const speakerName = (message: Message) => message.role === 'user' ? userName : nameOf(message.characterId || conversation.characterId) || hostName || '角色'
  return normalizeStoryCameos(conversation.cameos).flatMap((cameo): PhoneCameoStint[] => {
    if (!anyCameoOf(conversation, cameo.characterId)) return []
    const cameoName = nameOf(cameo.characterId)
    if (!cameoName) return []
    const present = cameo.present && (!group || members.includes(cameo.characterId))
    const visible = conversation.messages.filter((message) => !message.phoneNotice && message.text?.trim())
    const own = visible.map((message, index) => ({ message, index })).filter(({ message }) => message.role === 'assistant' && message.characterId === cameo.characterId)
    if (!present && !own.length) return []
    const lastAt = own.length ? messageTime(own[own.length - 1].message, now) : undefined
    const at = lastAt || cameo.joinedAt || lastPlayedAt(conversation, now)
    const stored = (conversation.characterMemories?.[cameo.characterId] || []).filter((entry) => entry.enabled !== false && String(entry.content || '').trim())
    const memories = (stored.some((entry) => entry.cameo) ? stored.filter((entry) => entry.cameo) : stored).slice(-6)
    let text = ''
    let fromMemory = false
    if (memories.length) {
      fromMemory = true
      text = memories.map((entry) => `${entry.title && entry.title !== '客串' ? `${entry.title}：` : ''}${oneLine(String(entry.content))}`).join('；')
    } else if (own.length) {
      // 他最近一次开口前后几句（含他前面那一句引子）。
      const last = own[own.length - 1].index
      const start = Math.max(0, last - (EXCERPT_LINES - 2))
      text = visible.slice(start, Math.min(visible.length, last + 2)).map((message) => {
        const line = cleanText(message.text)
        return line ? `${speakerName(message)}：${clip(line, 120)}` : ''
      }).filter(Boolean).join(' / ')
    }
    return [{
      conversationId: conversation.id,
      title: conversation.title || hostName,
      hostName,
      cameoId: cameo.characterId,
      cameoName,
      present,
      background: oneLine(cameo.background || ''),
      at,
      text: clip(text, PHONE_CAMEO_STINT_MAX),
      fromMemory,
    }]
  })
}

export type PhoneCameoArchive = {
  /** 宿主方向：绑定对话 id → 这场戏里的客串（最近的在前） */
  hosted: Record<string, PhoneCameoStint[]>
  /** 客串者方向：成员 id → 他去别人戏里客串的（最近的在前） */
  visits: Record<string, PhoneCameoStint[]>
}

/**
 * 给小手机档案收集客串近况。members = 档案里出现的成员；boundIds(成员 id) = 他档案用的那几段对话。
 * 全部加起来最多 PHONE_CAMEO_TOTAL 段，取最近的。没有任何客串 → null。
 */
export function collectPhoneCameos(input: { members: readonly Pick<Character, 'id' | 'name'>[]; boundIds: (characterId: string) => readonly string[]; conversations: readonly Conversation[]; characters: readonly Pick<Character, 'id' | 'name'>[]; userName: string; now?: number }): PhoneCameoArchive | null {
  const now = input.now ?? Date.now()
  const hosts = input.conversations.filter((item) => !item.phone && item.cameos?.length)
  if (!hosts.length) return null
  const stints = new Map<string, PhoneCameoStint[]>()
  const stintsOf = (conversation: Conversation) => {
    if (!stints.has(conversation.id)) stints.set(conversation.id, conversationCameoStints(conversation, input.characters, input.userName, now))
    return stints.get(conversation.id) || []
  }
  type Item = { kind: 'hosted' | 'visit'; key: string; stint: PhoneCameoStint }
  const items: Item[] = []
  const seenMembers = new Set<string>()
  for (const member of input.members) {
    if (seenMembers.has(member.id)) continue
    seenMembers.add(member.id)
    const bound = input.boundIds(member.id)
    for (const id of bound) {
      const conversation = hosts.find((item) => item.id === id)
      if (!conversation) continue
      for (const stint of stintsOf(conversation).filter((item) => item.cameoId !== member.id).sort((a, b) => b.at - a.at).slice(0, PER_LIST)) items.push({ kind: 'hosted', key: id, stint })
    }
    const visits = hosts.filter((item) => !bound.includes(item.id)).flatMap((conversation) => stintsOf(conversation).filter((stint) => stint.cameoId === member.id))
    for (const stint of visits.sort((a, b) => b.at - a.at).slice(0, PER_LIST)) items.push({ kind: 'visit', key: member.id, stint })
  }
  if (!items.length) return null
  // 同一段对话可能被两位成员绑定：宿主方向按 (对话, 客串者) 去重。
  const unique = items.filter((item, index) => items.findIndex((other) => other.kind === item.kind && other.key === item.key && other.stint.cameoId === item.stint.cameoId && other.stint.conversationId === item.stint.conversationId) === index)
  const kept = unique.slice().sort((a, b) => b.stint.at - a.stint.at).slice(0, PHONE_CAMEO_TOTAL)
  const out: PhoneCameoArchive = { hosted: {}, visits: {} }
  for (const item of kept) {
    const bucket = item.kind === 'hosted' ? out.hosted : out.visits
    ;(bucket[item.key] ||= []).push(item.stint)
  }
  return out
}

const statusOf = (stint: PhoneCameoStint) => stint.present ? '' : '（已离场）'
const detailOf = (stint: PhoneCameoStint, ago: (at: number) => string) => [
  stint.background && `他在这本戏里：${clip(stint.background, 80)}`,
  ago(stint.at) && `最后出场：${ago(stint.at)}`,
].filter(Boolean).join('｜')
const passageOf = (stint: PhoneCameoStint) => stint.text ? `\n  经过${stint.fromMemory ? '（他记下的）' : '（截一小段）'}：${stint.text}` : ''

/** 宿主方向：放在这段对话那份档案里的「客串近况」。 */
export function formatHostedCameos(stints: readonly PhoneCameoStint[] | undefined, ago: (at: number) => string) {
  if (!stints?.length) return ''
  return `客串近况（别的世界观的角色来这场戏客串）：\n${stints.map((stint) => `· ${stint.cameoName}${stint.present ? '正在这场戏里客串' : '来这场戏客串过，现在已离场'}${detailOf(stint, ago) ? `｜${detailOf(stint, ago)}` : ''}${passageOf(stint)}`).join('\n')}`
}

/** 客串者方向：他名下单独一份「客串近况」。 */
export function formatVisitCameos(name: string, own: boolean, stints: readonly PhoneCameoStint[] | undefined, ago: (at: number) => string) {
  if (!stints?.length) return ''
  const who = own ? '你' : name
  return [
    `【${name}的客串近况｜${own ? '这是你自己演过的客串' : '他去别人的戏里客串'}】`,
    ...stints.map((stint) => `· ${who}${stint.present ? '正在' : '曾在'}${stint.hostName || '别人'}的戏《${stint.title}》里客串${statusOf(stint)}${detailOf(stint, ago) ? `｜${detailOf(stint, ago)}` : ''}${passageOf(stint)}`),
    `这是${who}去别人的长剧情（别人的世界观）里客串演的，跟${who}自己那几场戏是不同的故事，别混在一起。`,
  ].join('\n')
}
