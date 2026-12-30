/**
 * v452 小手机「撤回」（像微信）：她自己发的消息（文字 / 图片 / 表情）长按 → 撤回。
 *
 * - 不限时间（群里只有她一个真人，没必要卡 2 分钟）。
 * - 撤回后这条消息原地变成一行灰字「你撤回了一条消息」（id 不变，时间不变），
 *   原文、图片（data URL 就存在 message.images 里）、表情、引用、表情回应全部从存储里拿掉。
 * - 成员们之后的聊天记录里只看到一行【周惟惟撤回了一条消息】，看不到内容。
 * - 别人已经回过的话不动；别的消息里引用了这条的快照，改成「该消息已撤回」。
 */
import type { Message } from './conversationLifecycle'
import { parseRedPacketLine, parseTransferLine, withdrawRedPacket, type RedPacket } from './phoneFun'
import { parsePhoneGiftLine } from './phoneGifts'
import { TAKEOUT_USER_LINE } from './phoneTakeout'

export type PhoneRecallLine = { at: number; history: string }

export const PHONE_RECALL_NOTICE = '你撤回了一条消息'
export const PHONE_RECALL_QUOTE_TEXT = '（该消息已撤回）'

export function phoneRecallHistoryText(userName: string) {
  const name = (userName || '').trim() || '她'
  return `【${name}撤回了一条消息】`
}

/** 能不能撤回：她自己发的、还没撤回过的普通消息（灰字 / 拍一拍 / 游戏签不算）。 */
export function canRecallPhoneMessage(message: Pick<Message, 'role' | 'phoneNotice' | 'phoneGame'> & { phoneRecall?: unknown } | undefined) {
  return Boolean(message && message.role === 'user' && !message.phoneNotice && !message.phoneRecall && !message.phoneGame)
}

/** 撤回后的那条：只留 id / role / 时间，加上灰字和给模型看的那一行。 */
export function recallPhoneMessage(message: Message, userName: string, now = Date.now()): Message {
  return {
    id: message.id,
    role: 'user',
    text: PHONE_RECALL_NOTICE,
    phoneNotice: true,
    phoneRecall: { at: now, history: phoneRecallHistoryText(userName) },
  }
}

/** 整个聊天：替换这一条，并把别的消息里引用它的快照清掉。别的不动。 */
export function applyPhoneRecall(messages: Message[], messageId: number, userName: string, now = Date.now()): Message[] {
  const key = String(messageId)
  return messages.map((message) => {
    if (message.id === messageId) return canRecallPhoneMessage(message) ? recallPhoneMessage(message, userName, now) : message
    if (message.quote && message.quote.messageId === key) {
      return { ...message, quote: { ...message.quote, text: PHONE_RECALL_QUOTE_TEXT, ...('full' in message.quote ? { full: PHONE_RECALL_QUOTE_TEXT } : {}) } }
    }
    return message
  })
}

/**
 * 一轮还在回的时候她撤回了：这一轮手里的那份消息列表还是原文。
 * 下一位开口 / 写回存储前，用存储里已撤回的版本盖掉本地那条（含引用快照）。
 */
export function carryPhoneRecalls<T extends Message>(local: T[], live: readonly Message[] | undefined): T[] {
  if (!live?.length) return local
  const recalled = new Map<number, Message>()
  for (const message of live) if (message.phoneRecall) recalled.set(message.id, message)
  if (!recalled.size) return local
  let changed = false
  const out = local.map((message) => {
    const hit = recalled.get(message.id)
    if (hit && !message.phoneRecall) { changed = true; return hit as T }
    if (message.quote && recalled.has(Number(message.quote.messageId)) && message.quote.text !== PHONE_RECALL_QUOTE_TEXT) {
      changed = true
      return { ...message, quote: { ...message.quote, text: PHONE_RECALL_QUOTE_TEXT, ...('full' in message.quote ? { full: PHONE_RECALL_QUOTE_TEXT } : {}) } }
    }
    return message
  })
  return changed ? out : local
}

/**
 * v495「重新编辑」回填什么：只回她自己写的那部分。
 * 红包 / 转账 / 礼物 / 外卖那行是系统拼的（带发送人名字，比如「🧧 周惟惟 发了一个金币红包…」），去掉，只留祝福语 / 留言 / 附言 / 备注。
 * 图片、表情不回填（返回空串 = 没有「重新编辑」）。
 */
export function phoneRecallEditableText(message: Pick<Message, 'text' | 'images' | 'sticker' | 'takeout'>): string {
  if (message.images?.length || message.sticker) return ''
  let text = message.text || ''
  const extra: string[] = []
  const packet = parseRedPacketLine(text)
  if (packet) { text = text.replace(packet.line, ''); if (packet.note) extra.push(packet.note) }
  const transfer = parseTransferLine(text)
  if (transfer) { text = text.replace(transfer.line, '').replace(/^(?:[@＠][^\s@＠]+\s*)+/, ''); if (transfer.note) extra.push(transfer.note) }
  const gift = parsePhoneGiftLine(text)
  if (gift) { text = text.replace(gift.line, ''); if (gift.note) extra.push(gift.note) }
  if (message.takeout) {
    text = text.replace(TAKEOUT_USER_LINE, '').replace(/^(?:[@＠][^\s@＠]+\s*)+/, '')
    if (message.takeout.note) extra.push(message.takeout.note)
  }
  const own = text.replace(/\n{2,}/g, '\n').trim()
  return [...extra, own].filter((item) => item.trim()).join('\n')
}

/** 红包是不是她本人 / 她的「其他身份」发的（角色发的红包她撤回不了）。 */
const userPacketSender = (fromId: string) => fromId === 'user' || fromId.startsWith('alt-')
const packetKey = (fromName: string, total: number, count: number, note: string) => `${fromName}\u0000${total}\u0000${count}\u0000${note}`

/**
 * v496 迁移清理：v495 之前撤回的红包消息，红包本身没跟着收回，还挂在群里（规则段里带着发送人和祝福语）。
 * 打开 App / 进群聊时扫一遍：她发的红包在聊天里已经找不到对应的消息（那条撤回了，而且撤回时间不早于发红包），
 * 就按 v495 撤回逻辑处理（withdrawRedPacket：没人抢的整个删掉，抢过的标记结束）。
 * 只看给到的聊天；同样内容的红包按「聊天里还剩几条」配对，多出来的才收（先收早的）。
 */
export function sweepRecalledRedPackets(list: RedPacket[], conversations: ReadonlyArray<{ id: string; messages: readonly Message[] }>): { list: RedPacket[]; changed: boolean } {
  let out = list
  for (const conversation of conversations) {
    const recallTimes = conversation.messages.flatMap((message) => message.phoneRecall ? [Number(message.phoneRecall.at) || 0] : [])
    if (!recallTimes.length) continue
    const latestRecall = Math.max(...recallTimes)
    const mine = out.filter((packet) => packet.conversationId === conversation.id && userPacketSender(packet.fromId))
    if (!mine.length) continue
    const liveCount = new Map<string, number>()
    for (const message of conversation.messages) {
      if (message.role !== 'user' || message.phoneRecall) continue
      const info = parseRedPacketLine(message.text || '')
      if (!info) continue
      const key = packetKey(info.fromName, info.total, info.count, info.note)
      liveCount.set(key, (liveCount.get(key) || 0) + 1)
    }
    const groups = new Map<string, RedPacket[]>()
    for (const packet of mine) {
      const key = packetKey(packet.fromName, packet.total, packet.count, packet.note)
      groups.set(key, [...(groups.get(key) || []), packet])
    }
    for (const [key, packets] of groups) {
      const surplus = packets.length - (liveCount.get(key) || 0)
      if (surplus <= 0) continue
      const orphans = packets.filter((packet) => packet.at <= latestRecall).sort((a, b) => a.at - b.at).slice(0, surplus)
      for (const packet of orphans) out = withdrawRedPacket(out, packet.id)
    }
  }
  return { list: out, changed: out !== list && JSON.stringify(out) !== JSON.stringify(list) }
}
