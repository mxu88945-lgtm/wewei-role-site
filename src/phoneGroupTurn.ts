/**
 * v414 小手机群聊「谁来回」（照顾祁砚 1.0.124 xsjGroupPlan / 1.0.121 连发）。纯函数，测试直接调。
 *
 * - @ 了人 → 只有被 @ 的人回，按 @ 的顺序（@所有人 = 全员按相关度排），最多 PHONE_GROUP_CALLS 个。
 * - 没 @ → 1–2 个：她这句话里叫到名字的 / 她引用了谁 / 最近说过话的优先，再加一点随机；
 *   之后有 PHONE_GROUP_BANTER_P 的概率再多一个人接别人的话。
 * - 第二个人起可以回 [不接话]（这轮不出声，气泡不留）。
 * - 一轮（她这一串消息）最多 PHONE_GROUP_CALLS 次请求，角色互相 @ 叫人也算在里面；
 *   出错 / 被停止 → 后面的人不再接着请。
 */
export const PHONE_GROUP_CALLS = 3
export const PHONE_GROUP_BANTER_P = 0.3
export const PHONE_GROUP_SKIP = '[不接话]'
/** 连发：她最后一次发送 / 打字后等 3 秒；从第一条算起最多等 15 秒。 */
export const PHONE_BURST_MS = 3000
export const PHONE_BURST_MAX_MS = 15000

export type PhoneTurnPlan = { mode: 'mention' | 'natural' | 'none'; order: string[]; banter: boolean }

type Speaker = { id: string; name: string }
type RecentMessage = { role: string; characterId?: string; phoneNotice?: boolean }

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
  cap?: number
  banterP?: number
}): PhoneTurnPlan {
  const rand = input.random || Math.random
  const cap = Math.max(1, Math.min(PHONE_GROUP_CALLS, input.cap || PHONE_GROUP_CALLS))
  const list = input.speakers.filter((item) => item && item.id)
  if (!list.length) return { mode: 'none', order: [], banter: false }
  const ids = list.map((item) => item.id)
  const named = new Set((input.namedIds || []).filter((id) => ids.includes(id)))
  const quoted = new Set((input.quotedIds || []).filter((id) => ids.includes(id)))
  const score = new Map(ids.map((id) => [id, rand() * 0.9]))
  named.forEach((id) => score.set(id, score.get(id)! + 4))
  quoted.forEach((id) => score.set(id, score.get(id)! + 4))
  const recent: string[] = []
  const messages = input.messages || []
  for (let index = messages.length - 1; index >= 0 && recent.length < 3; index -= 1) {
    const message = messages[index]
    if (message?.role === 'assistant' && !message.phoneNotice && message.characterId && !recent.includes(message.characterId)) recent.push(message.characterId)
  }
  recent.forEach((id, k) => { if (score.has(id)) score.set(id, score.get(id)! + (k === 0 ? 1.5 : k === 1 ? 0.8 : 0.4)) })
  const ranked = [...ids].sort((a, b) => score.get(b)! - score.get(a)!)
  if (input.everyone) return { mode: 'mention', order: ranked.slice(0, cap), banter: false }
  const mentioned = (input.mentionedIds || []).filter((id, index, all) => ids.includes(id) && all.indexOf(id) === index)
  if (mentioned.length) return { mode: 'mention', order: mentioned.slice(0, cap), banter: false }
  let count = list.length === 1 ? 1 : (named.size >= 2 || rand() < 0.45 ? 2 : 1)
  count = Math.min(count, cap, ranked.length)
  const banter = ranked.length > 1 && count < cap && rand() < (Number.isFinite(input.banterP) ? input.banterP! : PHONE_GROUP_BANTER_P)
  const order = ranked.slice(0, count)
  if (banter) {
    const next = ranked.find((id) => !order.includes(id)) || (order.length > 1 ? order[0] : '')
    if (next) order.push(next)
  }
  return { mode: 'natural', order, banter: banter && order.length > count }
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
export function phoneTurnNudge(input: { userName: string; allowSkip: boolean; banter: boolean }) {
  const lines: string[] = []
  if (input.banter) lines.push(`接着群里别人刚说的话聊一两句，也可以顺带回${input.userName}。`)
  if (input.allowSkip) lines.push(`这轮没什么想说的，就只回一行 ${PHONE_GROUP_SKIP}。`)
  return lines.join('\n')
}

/** 连发计时：这一次要等多久（毫秒）。 */
export function phoneBurstWait(firstAt: number, now: number) {
  return Math.max(0, Math.min(PHONE_BURST_MS, (Number(firstAt) || now) + PHONE_BURST_MAX_MS - now))
}

/** 最后一条角色回复之后、还没人回的她那一串（按时间顺序）。 */
export function phoneUnanswered<T extends { role: string; phoneNotice?: boolean }>(messages: T[]) {
  const out: T[] = []
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message) continue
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
/** 被 @ 的人回了 [不接话]：再请一次时挂的一句。 */
export function phoneMentionRetryNudge(userName: string) {
  return `${userName}在群里 @ 了你，直接回她，一句一行。`
}
