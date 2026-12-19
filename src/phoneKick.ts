/**
 * v419 小手机群聊「移出群聊」+ 留置区（群主踢人，像微信）。纯函数，测试直接调。
 *
 * - 每个群单独一份：conversation.phone.holding = { [角色id]: PhoneHeld }。跟着对话存 → 完整备份 / 恢复自动带上。
 * - 移出 = 从 participantIds 拿掉（人数、所有「谁来回」自然不算他），角色卡、他在这个群的记忆、绑定、渠道、
 *   他说过的话一样都不删。拉回 / 同意申请 = 放回原来的位置。
 * - 留置区里的人每 5 分钟（App 开着时）被叫醒一次：看被移出前的群聊 + 理由，自己决定要不要写一句入群申请。
 *   App 关着的时间不补叫，重新打开时每人只补叫一次（按 wokeAt 算，过期的只叫一次就重新计时）。
 * - 灰字沿用 v418 的 phoneMute 行（phoneNotice + phoneMute），所以会以一行中性的「〔群消息〕…」进角色们的记录。
 */
import { cleanMuteReason, type PhoneMuteLine } from './phoneMute'

export const PHONE_KICK_WAKE_MS = 5 * 60_000
export const PHONE_KICK_APPLY_MAX = 120
export const PHONE_KICK_HISTORY_LINES = 24

export type PhoneKickApply = { text: string; at: number; /** 申请卡那条消息的 id（还没贴到群里 = 没有） */ msgId?: number }
export type PhoneHeld = {
  /** 被移出的时间 */
  at: number
  reason?: string
  /** 「你已将…移出群聊」那条灰字的 id：叫醒他时只给他看到这条为止的群聊。 */
  kickId: number
  /** 原来在成员里的位置（拉回时放回去） */
  index?: number
  /** 上次叫醒的时间（没叫过 = 按 at 算） */
  wokeAt?: number
  /** 被拒绝过几次（只告诉他一句「她上次拒绝了」） */
  rejected?: number
  /** 等她处理的入群申请（一次只有一份） */
  apply?: PhoneKickApply
}
export type PhoneHoldMap = Record<string, PhoneHeld>
/** 申请卡的结果（存在 phone 上，不改消息本身，免得被一轮聊天的旧列表盖掉）。 */
export type PhoneKickOutcome = 'approved' | 'rejected' | 'closed'
export type PhoneKickCard = { targetId: string; targetName: string; text: string }
export type PhoneKickLineKind = 'kick' | 'rejoin' | 'reject'

export function isPhoneHeld(holding: PhoneHoldMap | undefined, id: string) {
  return Boolean(holding && Object.prototype.hasOwnProperty.call(holding, id) && holding[id])
}

export function heldIds(holding: PhoneHoldMap | undefined) {
  return Object.keys(holding || {}).filter((id) => isPhoneHeld(holding, id))
}

/** 新的留置记录。 */
export function createPhoneHeld(now: number, kickId: number, index: number, reason?: string): PhoneHeld {
  const why = cleanMuteReason(reason)
  return { at: now, kickId, ...(index >= 0 ? { index } : {}), ...(why ? { reason: why } : {}) }
}

/** 拿掉一个成员（保持其他人顺序）。 */
export function removeMember(ids: string[] | undefined, id: string) {
  return (ids || []).filter((item) => item !== id)
}

/** 放回原来的位置（已经在里面就不动）。 */
export function restoreMember(ids: string[] | undefined, id: string, index?: number) {
  const list = [...(ids || [])]
  if (list.includes(id)) return list
  const at = typeof index === 'number' && index >= 0 ? Math.min(index, list.length) : list.length
  list.splice(at, 0, id)
  return list
}

/**
 * 现在该叫醒谁：没有待处理申请、离上次叫醒（或被移出）满 5 分钟。按等得最久的排在前面。
 * App 关了很久再打开 → 每个人照样只出现一次（叫完 wokeAt = now 重新计时）。
 */
export function dueKickWakes(holding: PhoneHoldMap | undefined, now: number, every = PHONE_KICK_WAKE_MS) {
  return heldIds(holding)
    .filter((id) => !holding![id].apply)
    .map((id) => ({ id, last: holding![id].wokeAt ?? holding![id].at }))
    .filter((item) => now - item.last >= every)
    .sort((a, b) => a.last - b.last)
    .map((item) => item.id)
}

/** 申请卡还没贴进群里的（叫醒时群里正在聊 → 先存着，空下来再贴）。 */
export function unpostedApplies(holding: PhoneHoldMap | undefined) {
  return heldIds(holding).filter((id) => holding![id].apply && holding![id].apply!.msgId === undefined)
}

/** 那一行灰字：text = 她看到的，history = 进角色们记录的中性写法。 */
export function phoneKickTexts(kind: PhoneKickLineKind, input: { userName: string; targetName: string; reason?: string }) {
  const who = input.targetName
  const why = cleanMuteReason(input.reason)
  const reason = why ? `（理由：${why}）` : ''
  if (kind === 'kick') return { text: `你已将${who}移出群聊${reason}`, history: `群主${input.userName}将${who}移出群聊${reason}` }
  if (kind === 'reject') return { text: `你拒绝了${who}的入群申请`, history: `群主${input.userName}拒绝了${who}的入群申请` }
  return { text: `${who}已重新加入群聊`, history: `${who}已重新加入群聊` }
}

export function phoneKickMessage(id: number, kind: PhoneKickLineKind, input: { userName: string; targetId: string; targetName: string; reason?: string }) {
  const texts = phoneKickTexts(kind, input)
  return {
    id,
    role: 'assistant' as const,
    text: texts.text,
    phoneNotice: true,
    phoneMute: { kind, targetId: input.targetId, targetName: input.targetName, history: texts.history } as PhoneMuteLine,
  }
}

/** 群里那张申请卡（系统样式，不进角色们的记录，不算发言 / 未读）。 */
export function phoneKickApplyMessage(id: number, input: { targetId: string; targetName: string; text: string }) {
  return {
    id,
    role: 'assistant' as const,
    characterId: input.targetId,
    text: `${input.targetName}申请重新入群：“${input.text}”`,
    phoneNotice: true,
    phoneKickApply: { targetId: input.targetId, targetName: input.targetName, text: input.text } as PhoneKickCard,
  }
}

/** 申请卡现在的状态：holding 里那份申请就是这张 → 等她处理；否则看结果表。 */
export function kickCardState(messageId: number, card: PhoneKickCard, holding: PhoneHoldMap | undefined, outcomes: Record<string, PhoneKickOutcome> | undefined): 'pending' | PhoneKickOutcome {
  const held = holding?.[card.targetId]
  if (held?.apply?.msgId === messageId) return 'pending'
  return outcomes?.[String(messageId)] || 'closed'
}

/** 他回来的那一句：[不申请] / 空 → null；否则一两行原话。 */
export function parseKickWakeReply(raw: string, name = '') {
  let text = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/\r/g, '').trim()
  if (!text || /[[【［]\s*不申请\s*[\]】］]/.test(text) || /^不申请[。.！!]?$/.test(text)) return null
  text = text.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 3).join(' ')
  if (name) text = text.replace(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[：:]\\s*`), '')
  text = text.replace(/^(?:入群申请|申请)\s*[：:]\s*/, '').replace(/^["“「『]+|["”」』]+$/g, '').trim()
  if (!text) return null
  return Array.from(text).slice(0, PHONE_KICK_APPLY_MAX).join('')
}

type WakeInput = {
  name: string
  userName: string
  groupTitle: string
  card: { description?: string; personality?: string; scenario?: string }
  memories: string[]
  /** 被移出前的群聊，已经是「谁：说了什么」或「〔群消息〕…」 */
  history: string[]
  reason?: string
  rejected?: number
}

const clip = (text: string, max: number) => { const chars = Array.from(String(text || '').trim()); return chars.length > max ? `${chars.slice(0, max).join('')}…` : chars.join('') }

/** 叫醒时发给他的那一次请求：人设 + 记忆 + 被移出前的群聊 + 一句话。不加规则。 */
export function buildKickWakeMessages(input: WakeInput) {
  const card = [input.card.description, input.card.personality, input.card.scenario].map((part) => clip(part || '', 1600)).filter(Boolean).join('\n\n')
  const memories = input.memories.map((item) => clip(item, 240)).filter(Boolean).slice(0, 24)
  const system = [`你是${input.name}。`, card, memories.length ? `你记得的：\n${memories.map((item) => `- ${item}`).join('\n')}` : ''].filter(Boolean).join('\n\n')
  const why = cleanMuteReason(input.reason)
  const lines = input.history.slice(-PHONE_KICK_HISTORY_LINES)
  const user = [
    lines.length ? `你被移出前「${input.groupTitle}」里的聊天：\n${lines.join('\n')}` : '',
    `你被${input.userName}移出了群${why ? `（理由：${why}）` : ''}。${input.rejected ? '她上次拒绝了你的入群申请。' : ''}想回去的话写一句入群申请给她；不想就回[不申请]。`,
  ].filter(Boolean).join('\n\n')
  return [{ role: 'system' as const, content: system }, { role: 'user' as const, content: user }]
}
