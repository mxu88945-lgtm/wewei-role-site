/**
 * v492 小手机群聊「接力裁判」（纯规则版，不额外调用模型、不加请求）。
 *
 * 借鉴潮汐小镇 Tide Town 的「读空气 → 下一个谁接话（banter 拌嘴 / add_on 补充 / answer 回答 / stop 停）」思路，代码自己写。
 * 只在 runPhoneTurn 里「排好的人说完了、要不要有人接着说」那一步替换 v417 的 pickNextPhoneSpeaker（@ 的人、引用、游戏顺序、小剧场都不动）。
 *
 * 每次只看上一条群友发言（和它前面一条），按下面顺序找该接话的人：
 *   1. 上一条点了谁的名字（含 @、三字名后两字）：在怼 / 调侃（含带刺的反问）→ banter；问句 → answer；否则 → answer（被提到了）。
 *   2. 上一条没点名但对着「你」说、而它前面那条是另一个群友 A（A→B，B 回 A）：A 可以回嘴（A→B→A）。正经问句 → answer，其他 → banter（不带刺的概率低）。
 *   3. 上一条问「大家 / 你们 / 有没有人」：挑最近活跃、这轮说得少的人 answer。
 *   4. 她这一串叫到 / @ / 引用了谁、那个人这轮还没开口：answer。
 *   5. 上一条跟某人自己最近说的话有关（共享两个以上的双字词）：add_on。
 *   6. 都没有：小概率有人顺嘴补一句（越聊越少）；上一条在问她，就更少（把话筒交还给她）。
 * 拌嘴：同两个人来回（A B A B…）最多 RELAY_PINGPONG_MAX 条，越往后越不容易接。
 * 上限：这一轮群友已经说了 max 条（不等她说话）→ 停。她（本人或马甲）一发言，App 那边照旧马上打断这一轮，下一轮重新判定。
 */

export const RELAY_DEFAULT_MAX = 6
export const RELAY_MIN = 2
export const RELAY_MAX_LIMIT = 12
/** 同两个人来回最多几条（A B A B = 4）。 */
export const RELAY_PINGPONG_MAX = 4
/**
 * v500 群里太安静（她真机 2027-01-01：她发一句，一个人回完就没人接了）。
 * v492 的兜底「顺嘴补一句」只有 0.32（第 n 条 ×0.6^(n-1)），上一条没点名、没问句、跟谁都不沾边时，
 * 她一句话有约七成只换来一个人回——比 v417（第一条后 0.72 有人接）安静一大截。
 * 现在：她刚说完、才一个人回过（还没两个人接她的话）→ 0.75 有人再接；之后 0.62×0.72^(n-1)（0.62 / 0.45 / 0.32 / 0.23…）；话题相关 0.5→0.7。
 * 点名 / 拌嘴 / 问她就停 / 上限这些规则不变。
 */
export const RELAY_FILLER_AFTER_USER = 0.75
export const RELAY_FILLER_BASE = 0.62
export const RELAY_FILLER_DECAY = 0.72
export const RELAY_TOPIC_BASE = 0.7
/** 给定这一轮已说条数 + 她之后有几条群友发言，兜底接话的概率。 */
export function relayFillerChance(replies: number, sinceUser: number) {
  if (sinceUser >= 1 && sinceUser < 2) return RELAY_FILLER_AFTER_USER
  return RELAY_FILLER_BASE * Math.pow(RELAY_FILLER_DECAY, Math.max(0, replies - 1))
}
/** 末尾连着几条群友发言（到她最后一句为止；历史里没有她就返回全部条数）。 */
export function linesSinceUser(history: RelayLine[]) {
  let n = 0
  for (let i = history.length - 1; i >= 0 && history[i].who !== 'user'; i -= 1) n += 1
  return n
}

export type RelayStyle = 'answer' | 'banter' | 'add_on'
export type RelayReason = 'named_question' | 'named_tease' | 'named' | 'retort' | 'group_question' | 'user_named' | 'topic' | 'filler'
export type RelayPick = { id: string; style: RelayStyle; reason: RelayReason; note: string }
export type RelayStop = { id: null; reason: 'off' | 'cap' | 'no_candidate' | 'no_trigger' | 'dice' | 'pingpong' | 'ask_user' }

/** 群里一条发言：who = 'user'（她本人或马甲）或群友 id。 */
export type RelayLine = { who: string; text: string }
type Speaker = { id: string; name: string }

export function clampRelayMax(value: unknown) {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return RELAY_DEFAULT_MAX
  return Math.max(RELAY_MIN, Math.min(RELAY_MAX_LIMIT, n))
}

/** 群设置：phone.relayOff（true = 关；没有 = 开）、phone.relayMax（没有 = 6）。 */
export function readRelaySettings(phone: { relayOff?: boolean; relayMax?: number } | undefined) {
  return { enabled: !phone?.relayOff, max: phone?.relayMax === undefined ? RELAY_DEFAULT_MAX : clampRelayMax(phone.relayMax) }
}

const QUESTION_END = /[?？][\s~～…。!！]*$/
const QUESTION_WORD = /(吗|么|呢|吧[?？]|谁|啥|什么|怎么|为什么|为啥|咋|哪|几|多少|是不是|有没有|要不要|能不能|会不会|对不对|行不行|好不好)/
const TEASE = /(切|呵呵|啧|滚|闭嘴|少来|得了吧|拉倒|就你|你行你上|你懂什么|你懂个|笑死|丢人|菜|幼稚|自恋|做梦|想得美|有病|神经|嘴硬|装|凭什么|不服|服了|无语|离谱|白眼|鄙视|嫌弃|嘲|怼|呸|哼|略略|你才|你也配|蠢|笨|傻)/
const GROUP_ASK = /(大家|你们|各位|有没有人|有人|谁要|谁想|谁来|谁会|谁有|咱们|我们几个)/
const YOU = /你(?!们)/

export function isRelayQuestion(text: string) {
  const value = String(text || '').trim()
  if (!value) return false
  if (QUESTION_END.test(value)) return true
  const last = value.split(/\n/).pop() || ''
  return /[?？]/.test(last) || (last.length <= 30 && /(吗|么|呢)[\s~～…。]*$/.test(last)) || (QUESTION_WORD.test(last) && /[?？]/.test(value))
}
export function isRelayTease(text: string) {
  return TEASE.test(String(text || ''))
}

/** 名字（或三字名后两字）出现在话里的群友，按出现顺序。 */
export function namedIn(text: string, speakers: Speaker[], excludeId = '') {
  const value = String(text || '')
  const hits: Array<{ id: string; at: number }> = []
  for (const { id, name } of speakers) {
    if (!name || id === excludeId) continue
    const keys = [name, name.length === 3 ? name.slice(1) : ''].filter(Boolean)
    const at = Math.min(...keys.map((key) => { const n = value.indexOf(key); return n < 0 ? Infinity : n }))
    if (Number.isFinite(at)) hits.push({ id, at })
  }
  return hits.sort((a, b) => a.at - b.at).map((hit) => hit.id)
}

function bigrams(text: string) {
  const han = String(text || '').replace(/[^\u4e00-\u9fff]/g, ' ').split(/\s+/).filter(Boolean)
  const out = new Set<string>()
  const stop = new Set(['我们', '你们', '他们', '什么', '怎么', '这个', '那个', '就是', '不是', '没有', '还是', '一下', '可以', '知道', '觉得', '现在', '今天', '真的', '一个', '自己', '时候', '然后', '已经', '哈哈'])
  for (const run of han) for (let i = 0; i + 1 < run.length; i += 1) { const b = run.slice(i, i + 2); if (!stop.has(b)) out.add(b) }
  return out
}
/** 两句话共享的双字词数（话题相关度，粗略）。 */
export function topicOverlap(a: string, b: string) {
  const x = bigrams(a)
  let n = 0
  bigrams(b).forEach((item) => { if (x.has(item)) n += 1 })
  return n
}

/** 末尾同两个人来回的条数（A B A B → 4；A B → 2；她插过话就断开）。 */
export function pingpongLength(history: RelayLine[]) {
  const tail: string[] = []
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const who = history[i].who
    if (who === 'user') break
    tail.push(who)
  }
  if (tail.length < 2 || tail[0] === tail[1]) return tail.length ? 1 : 0
  let n = 2
  while (n < tail.length && tail[n] === tail[n - 2]) n += 1
  return n
}

function snippet(text: string, max = 22) {
  const one = String(text || '').replace(/\s+/g, ' ').trim()
  const chars = Array.from(one)
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : one
}

/** 被选中的人这一次请求挂的「本轮背景」（只进这次请求的尾巴，不进 system、不存）。 */
export function relayNote(pick: { style: RelayStyle; reason: RelayReason }, ctx: { lastName: string; lastText: string; userName: string; pingpong: number }) {
  const said = snippet(ctx.lastText)
  const quote = said ? `（「${said}」）` : ''
  let line = ''
  switch (pick.reason) {
    case 'named_question': line = `${ctx.lastName}刚点名问你${quote}，轮到你回他。`; break
    case 'named_tease': line = `${ctx.lastName}刚怼了你${quote}，可以回嘴，一两句就好。`; break
    case 'named': line = `${ctx.lastName}刚提到了你${quote}，你可以接一句。`; break
    case 'retort': line = pick.style === 'answer' ? `${ctx.lastName}刚回你的话时反问了你${quote}，接着回他。` : `${ctx.lastName}刚回了你的话${quote}，想接就接着跟他拌两句。`; break
    case 'group_question': line = `${ctx.lastName}在问大家${quote}，你可以答。`; break
    case 'user_named': line = `${ctx.userName}刚才叫到了你，你这轮还没开口。`; break
    case 'topic': line = `${ctx.lastName}说的跟你刚才聊的有关${quote}，顺着补一两句。`; break
    default: line = `接着群里${ctx.lastName}刚说的话，顺嘴补一两句。`
  }
  const tail = ['不要复述别人刚说的话，直接给新的反应。']
  if (ctx.pingpong >= RELAY_PINGPONG_MAX - 1) tail.push('你们俩来回好几句了，这句说完可以收住。')
  return `本轮背景：${line}${tail.join('')}`
}

/**
 * 下一个谁接话。history = 最近的群聊发言（含她的，时间顺序，最后一条是刚说完的那句）；
 * speakers = 现在能说话的群友（不在群 / 禁言 / 台下已经去掉）；replies = 这一轮群友已经说了几条；
 * userNamedIds = 她这一串 @ / 叫到 / 引用的人；spoken = 这一轮每人说了几条；declinedIds = 刚 [不接话] 的人。
 */
export function judgeNextSpeaker(input: {
  enabled?: boolean
  speakers: Speaker[]
  history: RelayLine[]
  userName: string
  userNames?: string[]
  replies: number
  max: number
  userNamedIds?: string[]
  spoken?: Record<string, number>
  declinedIds?: string[]
  random?: () => number
}): RelayPick | RelayStop {
  if (input.enabled === false) return { id: null, reason: 'off' }
  if (input.replies >= clampRelayMax(input.max)) return { id: null, reason: 'cap' }
  const rand = input.random || Math.random
  const history = input.history.filter((line) => line && String(line.text || '').trim())
  const last = history[history.length - 1]
  const lastId = last && last.who !== 'user' ? last.who : ''
  const declined = new Set(input.declinedIds || [])
  const candidates = input.speakers.filter((item) => item && item.id && item.name && item.id !== lastId && !declined.has(item.id))
  if (!candidates.length) return { id: null, reason: 'no_candidate' }
  const spoken = input.spoken || {}
  const nameOf = (id: string) => input.speakers.find((item) => item.id === id)?.name || '群友'
  const lastText = last?.text || ''
  const lastName = last ? (last.who === 'user' ? input.userName : nameOf(last.who)) : ''
  const prev = history[history.length - 2]
  const pingpong = pingpongLength(history)
  const decay = Math.pow(0.85, Math.max(0, input.replies - 1))
  const question = isRelayQuestion(lastText)
  const tease = isRelayTease(lastText)
  const userNames = [input.userName, ...(input.userNames || [])].filter(Boolean)
  const asksUser = Boolean(lastId) && question && userNames.some((name) => lastText.includes(name))
  const candidateIds = new Set(candidates.map((item) => item.id))

  /** 拌嘴同两个人：第三条起越来越难接，满 RELAY_PINGPONG_MAX 条就不让这两人再接。 */
  const pairBlocked = (id: string) => pingpong >= RELAY_PINGPONG_MAX && prev?.who === id
  const pairFactor = (id: string) => prev?.who === id && pingpong >= 2 ? Math.pow(0.7, pingpong - 1) : 1
  const roll = (chance: number) => rand() < Math.min(0.97, Math.max(0, chance))
  const make = (id: string, style: RelayStyle, reason: RelayReason): RelayPick => ({ id, style, reason, note: relayNote({ style, reason }, { lastName, lastText, userName: input.userName, pingpong: prev?.who === id ? pingpong : 0 }) })

  if (lastId) {
    // 1. 点名
    const named = namedIn(lastText, candidates, lastId).filter((id) => candidateIds.has(id))
    for (const id of named) {
      if (pairBlocked(id)) continue
      // 带刺的反问（「就你？」）算怼，不算正经提问。
      const style: RelayStyle = tease ? 'banter' : 'answer'
      const reason: RelayReason = tease ? 'named_tease' : question ? 'named_question' : 'named'
      const base = question ? 0.95 : tease ? 0.9 : 0.72
      if (roll(base * pairFactor(id))) return make(id, style, reason)
      return { id: null, reason: pingpong >= 2 && prev?.who === id ? 'pingpong' : 'dice' }
    }
    // 2. A→B→A：B 对着「你」回 A
    if (!named.length && prev && prev.who !== 'user' && prev.who !== lastId && candidateIds.has(prev.who) && YOU.test(lastText) && !asksUser) {
      const id = prev.who
      if (pairBlocked(id)) return { id: null, reason: 'pingpong' }
      const style: RelayStyle = question && !tease ? 'answer' : 'banter'
      const base = question ? 0.85 : tease ? 0.75 : 0.45
      if (roll(base * pairFactor(id) * (question ? 1 : decay))) return make(id, style, 'retort')
      return { id: null, reason: pingpong >= 2 ? 'pingpong' : 'dice' }
    }
    // 话筒交还给她
    if (asksUser) {
      const quiet = candidates.filter((item) => !spoken[item.id] && (input.userNamedIds || []).includes(item.id))
      if (quiet.length && roll(0.5)) return make(quiet[0].id, 'answer', 'user_named')
      return { id: null, reason: 'ask_user' }
    }
    // 3. 问大家
    if (question && GROUP_ASK.test(lastText)) {
      const ranked = rankByActivity(candidates, history, spoken, rand)
      if (ranked[0] && roll(0.8 * decay)) return make(ranked[0], 'answer', 'group_question')
    }
  }
  // 4. 她叫到还没开口的
  const waiting = (input.userNamedIds || []).filter((id) => candidateIds.has(id) && !spoken[id] && !pairBlocked(id))
  if (waiting.length && roll(0.85)) return make(waiting[0], 'answer', 'user_named')
  if (!lastId) return { id: null, reason: 'no_trigger' }
  // 5. 话题相关
  let best = ''
  let bestScore = 1
  for (const item of candidates) {
    if (pairBlocked(item.id)) continue
    const own = [...history].reverse().find((line) => line.who === item.id && line !== last)
    const score = own ? topicOverlap(own.text, lastText) : 0
    if (score > bestScore) { best = item.id; bestScore = score }
  }
  if (best && roll(RELAY_TOPIC_BASE * decay * pairFactor(best))) return make(best, 'add_on', 'topic')
  // 6. 顺嘴补一句（越聊越少；她刚说完、才一个人接过时更容易有第二个人接）
  const filler = rankByActivity(candidates.filter((item) => !pairBlocked(item.id)), history, spoken, rand)[0]
  const sinceUser = history.some((line) => line.who === 'user') ? linesSinceUser(history) : Infinity
  if (filler && roll(relayFillerChance(input.replies, sinceUser))) return make(filler, 'add_on', 'filler')
  return { id: null, reason: 'no_trigger' }
}

/** 最近说过话的靠前、这一轮说得多的靠后，带一点随机。 */
function rankByActivity(candidates: Speaker[], history: RelayLine[], spoken: Record<string, number>, rand: () => number) {
  const recent: string[] = []
  for (let i = history.length - 1; i >= 0 && recent.length < 4; i -= 1) { const who = history[i].who; if (who !== 'user' && !recent.includes(who)) recent.push(who) }
  const score = new Map(candidates.map((item) => {
    const k = recent.indexOf(item.id)
    return [item.id, rand() * 0.6 + (k < 0 ? 0 : k === 0 ? 0.9 : k === 1 ? 0.6 : 0.3) - 0.7 * (spoken[item.id] || 0)]
  }))
  return candidates.map((item) => item.id).sort((a, b) => score.get(b)! - score.get(a)!)
}

/** 从群聊记录取最近几条发言给裁判看（灰字 / 禁言行 / 空的跳过；群友的先用 clean 去掉心声、标签）。 */
export function relayHistoryFrom(messages: Array<{ role: string; characterId?: string; text?: string; phoneNotice?: boolean; phoneMute?: unknown }>, clean: (text: string) => string = (text) => text, limit = 10) {
  const out: RelayLine[] = []
  for (let index = messages.length - 1; index >= 0 && out.length < limit; index -= 1) {
    const message = messages[index]
    if (!message || message.phoneNotice || message.phoneMute) continue
    if (message.role === 'user') { const text = String(message.text || '').trim(); if (text) out.unshift({ who: 'user', text }); continue }
    if (message.role !== 'assistant' || !message.characterId) continue
    const text = clean(String(message.text || '')).trim()
    if (text) out.unshift({ who: message.characterId, text })
  }
  return out
}
