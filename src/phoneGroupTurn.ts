/**
 * 小手机群聊「谁来回」（v414 照顾祁砚 xsjGroupPlan；v417 像真人微信群那样放开）。纯函数，测试直接调。
 *
 * - @ 了人 → 被 @ 的人全都回（不限人数），按 @ 的顺序；@所有人 = 全员按相关度排。
 * - 没 @ → 先回的那个按打分挑（她叫到名字 / 引用 / 最近说过话 + 一点随机）。
 * - 之后每回完一条，`pickNextPhoneSpeaker` 再挑最可能接话的一个（被上一条点名的、她叫到还没开口的、最近活跃的；
 *   已经说过的人分低一些），被挑到的人可以说话，也可以 [不接话]。有时没人再接，有时好几个人接连插话。
 * - 这一轮停下：连着 PHONE_GROUP_DECLINES_TO_END 个人 [不接话]；或这一次掷出来没人接（越聊越不容易有人接）；
 *   或碰到隐藏上限 PHONE_GROUP_CEILING 次请求（防死循环 / 中继费用，不是给她看的设置）。
 *   出错 / 被停止 / 她又发了 / 离开聊天 → 照旧停。请求始终一个一个来。
 */
export const PHONE_GROUP_CEILING = 12
export const PHONE_GROUP_DECLINES_TO_END = 2
export const PHONE_GROUP_SKIP = '[不接话]'
/** 连发：她最后一次发送 / 打字后等 3 秒；从第一条算起最多等 15 秒。 */
export const PHONE_BURST_MS = 3000
export const PHONE_BURST_MAX_MS = 15000
/** v502 她的连发在等上一轮收完：等过这么久（上一轮卡住）就强行收掉上一轮再回她。 */
export const PHONE_BURST_STUCK_MS = 25000

export type PhoneTurnPlan = { mode: 'mention' | 'natural' | 'none'; order: string[]; banter: boolean }

type Speaker = { id: string; name: string }
type RecentMessage = { role: string; characterId?: string; phoneNotice?: boolean }

function recentSpeakers(messages: RecentMessage[], limit = 3) {
  const recent: string[] = []
  for (let index = messages.length - 1; index >= 0 && recent.length < limit; index -= 1) {
    const message = messages[index]
    if (message?.role === 'assistant' && !message.phoneNotice && message.characterId && !recent.includes(message.characterId)) recent.push(message.characterId)
  }
  return recent
}

export function planPhoneGroupTurn(input: {
  speakers: Speaker[]
  /** 她 @ 到的（含引用的人），按顺序；@所有人 时传 everyone */
  mentionedIds?: string[]
  everyone?: boolean
  /** 她话里直接叫到名字的 */
  namedIds?: string[]
  quotedIds?: string[]
  messages?: RecentMessage[]
  random?: () => number
}): PhoneTurnPlan {
  const rand = input.random || Math.random
  const list = input.speakers.filter((item) => item && item.id)
  if (!list.length) return { mode: 'none', order: [], banter: false }
  const ids = list.map((item) => item.id)
  const named = new Set((input.namedIds || []).filter((id) => ids.includes(id)))
  const quoted = new Set((input.quotedIds || []).filter((id) => ids.includes(id)))
  const score = new Map(ids.map((id) => [id, rand() * 0.9]))
  named.forEach((id) => score.set(id, score.get(id)! + 4))
  quoted.forEach((id) => score.set(id, score.get(id)! + 4))
  recentSpeakers(input.messages || []).forEach((id, k) => { if (score.has(id)) score.set(id, score.get(id)! + (k === 0 ? 1.5 : k === 1 ? 0.8 : 0.4)) })
  const ranked = [...ids].sort((a, b) => score.get(b)! - score.get(a)!)
  if (input.everyone) return { mode: 'mention', order: ranked, banter: false }
  const mentioned = (input.mentionedIds || []).filter((id, index, all) => ids.includes(id) && all.indexOf(id) === index)
  if (mentioned.length) return { mode: 'mention', order: mentioned, banter: false }
  return { mode: 'natural', order: ranked.slice(0, 1), banter: false }
}

/**
 * v417 这一条回完了，下一个接话的是谁（没人接 → null）。
 * replies = 这一轮已经说出口的条数；declinedIds = 上一条之后已经 [不接话] 的人（不再问）；
 * lastNamedIds = 上一条角色消息里点到名字的人；userNamedIds = 她这一串里叫到 / 引用 / @ 的人；
 * spoken = 这一轮每人已经说了几条。
 */
export function pickNextPhoneSpeaker(input: {
  speakers: Speaker[]
  messages: RecentMessage[]
  lastSpeakerId?: string
  replies: number
  declinedIds?: string[]
  lastNamedIds?: string[]
  userNamedIds?: string[]
  spoken?: Record<string, number>
  random?: () => number
}): { id: string; banter: boolean } | null {
  const rand = input.random || Math.random
  const declined = new Set(input.declinedIds || [])
  const candidates = input.speakers.filter((item) => item && item.id && item.id !== input.lastSpeakerId && !declined.has(item.id)).map((item) => item.id)
  if (!candidates.length) return null
  const spoken = input.spoken || {}
  const lastNamed = new Set(input.lastNamedIds || [])
  const userNamed = new Set(input.userNamedIds || [])
  const recent = recentSpeakers(input.messages).filter((id) => id !== input.lastSpeakerId)
  const score = new Map(candidates.map((id) => [id, rand() * 0.9]))
  candidates.forEach((id) => {
    let value = score.get(id)!
    if (lastNamed.has(id)) value += 3
    if (userNamed.has(id) && !spoken[id]) value += 1.5
    const k = recent.indexOf(id)
    if (k >= 0) value += k === 0 ? 0.8 : 0.4
    value -= 0.7 * (spoken[id] || 0)
    score.set(id, value)
  })
  const best = [...candidates].sort((a, b) => score.get(b)! - score.get(a)!)[0]
  // 越聊越不容易有人接；被点到名的 / 她叫到还没开口的更可能接。
  const replies = Math.max(1, input.replies)
  let chance = 0.72 * Math.pow(0.82, replies - 1)
  if (lastNamed.has(best)) chance += 0.4
  else if (userNamed.has(best) && !spoken[best]) chance += 0.25
  if (score.get(best)! < 0) chance *= 0.5
  if (rand() >= Math.min(0.95, chance)) return null
  const last = input.messages[input.messages.length - 1]
  const afterCharacter = last?.role === 'assistant' && Boolean(last.characterId)
  return { id: best, banter: afterCharacter && (lastNamed.has(best) || rand() < 0.5) }
}

/** v417 不同的人回之间停一小会儿，像在打字；有时紧跟着插话。 */
export function phoneReplyGap(random: () => number = Math.random) {
  return random() < 0.35 ? 150 + Math.round(random() * 350) : 400 + Math.round(random() * 1200)
}

/** 这条回复是不是「这轮不说」：只有 [不接话] / [已读]（心声不算内容）。 */
export function isPhoneGroupSkip(text: string) {
  const value = String(text || '').replace(/[[【［]\s*心声\s*[:：][^\]】］\n]*[\]】］]/g, '').trim()
  return !value || /^[[【［]\s*(?:不接话|已读)\s*[\]】］]$/.test(value)
}

/** 私聊里不该出现的 [不接话]：去掉。 */
export function stripPhoneSkipTag(text: string) {
  return String(text || '').replace(/^[ \t]*[[【［]\s*不接话\s*[\]】］][ \t]*\n?/gm, '').trim()
}

/** 每个人这一次请求挂的一句（只进这次请求，不进存储）。 */
export function phoneTurnNudge(input: { userName: string; allowSkip: boolean; banter: boolean; /** v492 接力裁判给的本轮背景（为什么轮到他） */ relay?: string }) {
  const lines: string[] = []
  if (input.relay) lines.push(input.relay)
  else if (input.banter) lines.push(`接着群里别人刚说的话聊一两句，也可以顺带回${input.userName}。`)
  if (input.allowSkip) lines.push(`这轮没什么想说的，就只回一行 ${PHONE_GROUP_SKIP}。`)
  return lines.join('\n')
}

/** 连发计时：这一次要等多久（毫秒）。 */
export function phoneBurstWait(firstAt: number, now: number) {
  return Math.max(0, Math.min(PHONE_BURST_MS, (Number(firstAt) || now) + PHONE_BURST_MAX_MS - now))
}

/** 最后一条角色回复之后、还没人回的她那一串（按时间顺序）。 */
export function phoneUnanswered<T extends { role: string; phoneNotice?: boolean; phoneMute?: unknown }>(messages: T[]) {
  const out: T[] = []
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message) continue
    if (message.phoneMute) continue   // v418 禁言灰字夹在她这串中间不算断开
    if (message.role !== 'user') break
    if (!message.phoneNotice) out.unshift(message)
  }
  return out
}

/** v414 长按群友头像：像微信那样把「@名字 」接到输入框末尾（已经以它结尾就不重复）。 */
export function appendMention(draft: string, name: string) {
  const tag = `@${name} `
  if (!name) return draft
  if (draft.endsWith(tag) || draft.endsWith(tag.trimEnd())) return draft.endsWith(' ') ? draft : `${draft} `
  return `${draft}${draft && !/\s$/.test(draft) ? ' ' : ''}${tag}`
}
/** 长按头像多久算长按（跟气泡菜单一样）。 */
export const AVATAR_PRESS_MS = 460

/**
 * v416 她那边的 @（小手机）：选人框插的「@名字 」、长按头像的、手打的都认。
 * 先去掉零宽字符；@ 和名字之间允许各种空格（不换行空格、iOS 的 U+2005 等）；三字名可以只写后两字（@聿衡）。
 * 返回按出现顺序的 id（去重），everyone = @所有人 / @全员。
 */
const ZERO_WIDTH = /[\u200b-\u200d\u2060\ufeff\u00ad]/g
const AT_GAP = /^[ \t\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]*/
export function normalizeMentionText(text: string) {
  return String(text || '').replace(ZERO_WIDTH, '')
}
export function parsePhoneUserMentions(text: string, participants: Array<{ id: string; name: string }>) {
  const value = normalizeMentionText(text)
  const keys = participants.flatMap(({ id, name }) => {
    const full = String(name || '').replace(ZERO_WIDTH, '').trim()
    if (!full) return []
    return [{ id, key: full }, ...(full.length === 3 ? [{ id, key: full.slice(1) }] : [])]
  }).sort((a, b) => b.key.length - a.key.length)
  const ids: string[] = []
  const spans: Array<[number, number]> = []
  let everyone = false
  for (const match of value.matchAll(/[@＠]/g)) {
    const at = match.index ?? 0
    const rest = value.slice(at + 1)
    const gap = (rest.match(AT_GAP) || [''])[0].length
    const tail = rest.slice(gap)
    const hit = keys.find((item) => tail.startsWith(item.key))
    if (hit) {
      if (!ids.includes(hit.id)) ids.push(hit.id)
      spans.push([at, at + 1 + gap + hit.key.length])
      continue
    }
    const all = tail.match(/^(?:所有人|全员|全体成员|everyone|all)(?![\p{L}\p{N}])/iu)
    if (all) { everyone = true; spans.push([at, at + 1 + gap + all[0].length]) }
  }
  let rest = ''
  let cursor = 0
  for (const [start, end] of spans) { rest += value.slice(cursor, start); cursor = end }
  rest += value.slice(cursor)
  return { ids, everyone, rest }
}
/** 这条只有 @（一个或几个人 / 所有人），没有别的话：发出去不留气泡，只是把人叫出来。 */
export function isPhoneMentionOnly(text: string, participants: Array<{ id: string; name: string }>) {
  const parsed = parsePhoneUserMentions(text, participants)
  if (!parsed.ids.length && !parsed.everyone) return false
  return !parsed.rest.replace(/[\s\u00a0\u2000-\u200a\u202f\u205f\u3000，。、,.:：；;!！?？~～…]/g, '')
}
/** 只 @ 了人时，被叫到的人这一次请求挂的一句（只进这次请求）。 */
export function phoneSummonNudge(userName: string) {
  return `${userName}在群里 @ 了你，接着最近的聊天回她。`
}
/** v503 她刚说了话、这一轮还没人开口，被挑到的人回了 [不接话] / 空内容：再请一次时挂的一句。 */
export function phoneMustReplyNudge(userName: string) {
  return `${userName}刚在群里说了话，还没人回她。你直接回她一两句，一句一行，不许只回 [不接话]。`
}
/** 被 @ 的人回了 [不接话]：再请一次时挂的一句。 */
export function phoneMentionRetryNudge(userName: string) {
  return `${userName}在群里 @ 了你，直接回她，一句一行。`
}
