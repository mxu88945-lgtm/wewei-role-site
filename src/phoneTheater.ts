/**
 * v453 小手机群聊「小剧场」：在群里临时演一段番外。纯函数，测试直接调。
 *
 * - 她在群「＋」→「小剧场」挑 1–3 个演员、当场写一段「番外背景」（必填）、可选一个标题；
 *   或者在愿望板点一条 →「演这个」（演员 = 许愿的人，背景 = 愿望，记下 wishId）。
 * - 进行中：conversation.phone.theater = { id, castIds, background, title?, wishId?, startedAt, startMsgId }。
 *   只有演员开口（@ 不在戏里的人等于没 @，不显示禁言、不出灰字）；管理员的【踢出】【禁言】【记下】、踢人投票、退群在戏里一律不执行。
 * - 开演 / 落幕各一行灰字，沿用 v418 的 phoneMute 行（kind theater-start / theater-end），
 *   所以也会以一行中性的「〔群消息〕…」进所有人的聊天记录——落幕后没上场的人也知道刚才演过什么。
 * - 落幕：theater 收进 phone.theaters（最近 8 场，留着给渲染判断哪几条是戏里的、给落幕后的提示用）；
 *   连着愿望板的那条标成「完成」。
 * - 弹幕：不进聊天记录、不进模型历史；只是演员每回 2 条左右、隔 ≥30 秒，用一个观众的渠道请一次，
 *   要 2–4 条 ≤15 字的观众弹幕（JSON）。
 */
import { matchPhoneMember } from './phoneAdmin'
import type { PhoneMuteLine } from './phoneMute'
import { readPhoneWishes, setPhoneWishStatus, type PhoneWish } from './phoneWish'

export type PhoneTheater = { id: string; castIds: string[]; background: string; title?: string; wishId?: string; startedAt: number; startMsgId: number }
export type PhoneTheaterRecord = PhoneTheater & { endedAt: number; endMsgId: number }
export type PhoneDanmaku = { name: string; text: string }

export const THEATER_MAX_CAST = 3
export const THEATER_BACKGROUND_MAX = 300
export const THEATER_TITLE_MAX = 20
export const THEATER_LOG_MAX = 8
/** 落幕后多久内还给大家一句「刚才演过小剧场」。 */
export const THEATER_AFTER_MS = 3 * 3_600_000
export const DANMAKU_MAX_ITEMS = 4
export const DANMAKU_MIN_ITEMS = 2
export const DANMAKU_MAX_CHARS = 15
export const DANMAKU_EVERY_REPLIES = 2
export const DANMAKU_MIN_GAP_MS = 30_000

const chars = (text: string, max: number) => Array.from(String(text || '').replace(/\s+/g, ' ').trim()).slice(0, max).join('')
const cleanBlock = (text: string, max: number) => Array.from(String(text || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim()).slice(0, max).join('')

export function readPhoneTheater(raw: unknown): PhoneTheater | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as PhoneTheater
  if (typeof item.id !== 'string' || !Array.isArray(item.castIds) || !item.castIds.length || typeof item.background !== 'string') return null
  return item
}

export function readPhoneTheaterLog(raw: unknown): PhoneTheaterRecord[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((item): item is PhoneTheaterRecord => Boolean(readPhoneTheater(item)) && typeof (item as PhoneTheaterRecord).endMsgId === 'number')
}

/** 开演：演员要是群里现在的人（去重，1–3 个），背景必填。读不出 → 返回一句给她看的话。 */
export function createPhoneTheater(input: { castIds: string[]; background: string; title?: string; wishId?: string; memberIds: string[]; startMsgId: number; now?: number; makeId?: () => string }): PhoneTheater | { error: string } {
  const members = new Set(input.memberIds)
  const castIds = [...new Set(input.castIds)].filter((id) => members.has(id))
  if (!castIds.length) return { error: '先挑至少一个上场的人' }
  if (castIds.length > THEATER_MAX_CAST) return { error: `最多 ${THEATER_MAX_CAST} 个人上场` }
  const background = cleanBlock(input.background, THEATER_BACKGROUND_MAX)
  if (!background) return { error: '写一句番外背景' }
  const title = chars(input.title || '', THEATER_TITLE_MAX)
  const now = input.now ?? Date.now()
  return { id: input.makeId ? input.makeId() : `theater-${now}-${Math.random().toString(36).slice(2, 7)}`, castIds, background, ...(title ? { title } : {}), ...(input.wishId ? { wishId: input.wishId } : {}), startedAt: now, startMsgId: input.startMsgId }
}

/** 戏里能不能开口：没有小剧场 = 谁都能；有 = 只有演员。 */
export function theaterAllows(theater: PhoneTheater | null | undefined, id: string) {
  return !theater || theater.castIds.includes(id)
}

/** 去掉不在戏里的人（候选、@ 到的、被叫到的…）。不在戏里 ≠ 禁言：不提示、不出灰字。 */
export function onlyCast<T extends string | { id: string }>(list: T[], theater: PhoneTheater | null | undefined): T[] {
  if (!theater) return list
  return list.filter((item) => theater.castIds.includes(typeof item === 'string' ? item : item.id))
}

/** 戏里 / 落幕后都认：这条消息是不是某一场小剧场里的（startMsgId < id ≤ endMsgId，进行中的没有上限）。 */
export function theaterOfMessage(phone: { theater?: unknown; theaters?: unknown } | undefined, messageId: number): PhoneTheater | PhoneTheaterRecord | null {
  if (!phone) return null
  const active = readPhoneTheater(phone.theater)
  if (active && messageId > active.startMsgId) return active
  return readPhoneTheaterLog(phone.theaters).find((item) => messageId > item.startMsgId && messageId <= item.endMsgId) || null
}

const castLabel = (names: string[]) => names.filter(Boolean).join('、') || '群友'
const oneLine = (text: string, max: number) => { const flat = text.replace(/\s+/g, ' ').trim(); return Array.from(flat).length > max ? `${Array.from(flat).slice(0, max).join('')}…` : flat }

/** 开演 / 落幕那一行灰字：text = 她看到的，history = 进所有人聊天记录的。 */
export function phoneTheaterTexts(kind: 'start' | 'end', input: { castNames: string[]; background: string; title?: string; userName: string }) {
  const cast = castLabel(input.castNames)
  const title = input.title ? `「${input.title}」` : ''
  const bg = oneLine(input.background, 60)
  if (kind === 'start') return { text: `小剧场开演${title}：${cast} · 番外：${bg}`, history: `群主${input.userName}在群里开了一场小剧场${title}：${cast}上场演一段番外（背景：${bg}），其他人在台下看。` }
  return { text: `小剧场落幕${title}`, history: `小剧场${title}落幕：刚才${cast}在群里演了一段番外（背景：${bg}），现在回到戏外日常。` }
}

export function phoneTheaterMessage(id: number, kind: 'start' | 'end', input: { castNames: string[]; background: string; title?: string; userName: string }) {
  const texts = phoneTheaterTexts(kind, input)
  return {
    id,
    role: 'assistant' as const,
    text: texts.text,
    phoneNotice: true,
    phoneMute: { kind: kind === 'start' ? 'theater-start' : 'theater-end', targetId: '', targetName: '', history: texts.history } as PhoneMuteLine,
  }
}

/** 演员这次请求的【小剧场】说明（接在群里那些说明后面，只给演员）。 */
export function buildPhoneTheaterBlock(input: { theater: PhoneTheater; speakerName: string; castNames: string[]; audienceNames: string[]; userName: string }) {
  const others = input.castNames.filter((name) => name !== input.speakerName)
  return [
    `【小剧场｜正在演】${input.theater.title ? `「${input.theater.title}」` : ''}`,
    `${input.userName}在群里临时开了一场小剧场：一段当场写的番外，在群里演。`,
    `番外背景：${input.theater.background}`,
    `上场的：${input.userName}${others.length ? `、${others.join('、')}` : ''}和你（「${input.speakerName}」）。${input.audienceNames.length ? `${input.audienceNames.join('、')}在台下看，不上场，你不用理他们。` : ''}`,
    `这一段按番外背景入戏演：可以写（动作、神态）加对白，比平时的聊天长一点没关系，但每次一小段、别太长，留给${input.userName}接戏；不替${input.userName}说话或做决定。${input.userName}发的消息就是她在戏里的台词和动作。`,
    `一直待在戏里，不跳出来聊群聊、积分、愿望板，不写【踢出】【禁言】【记下】【退群】之类的群操作。最后仍另起一行写 [心声:…]（戏里此刻没说出口的一句）。`,
  ].join('\n')
}

/** 演员这次的「输出前最后检查」（代替平时「只写说出口的话」那份）。 */
export function phoneTheaterFinalGuard(speakerName: string, userName: string) {
  return `【小剧场｜输出前最后检查】
现在在演群里的小剧场番外，不是平时的戏外聊天：按番外背景入戏，以「${speakerName}」的身份演一小段，（动作、神态）+ 对白都可以，一次一小段、别写太长；不替${userName}说话或做决定。
不跳出戏、不写群操作标签、不写状态栏、场景栏或任何 <标签>，不加自己的名字前缀。最后一行写 [心声:…]。
严禁输出思考过程或分析；第一行就直接是戏。`
}

/** 落幕后 3 小时内给群里每个人一句（聊天记录里那行可能已经滑出窗口）。 */
export function buildPhoneTheaterAfterNote(log: unknown, now: number, input: { nameOf: (id: string) => string; userName: string }) {
  const last = readPhoneTheaterLog(log).sort((a, b) => b.endedAt - a.endedAt)[0]
  if (!last || now - last.endedAt > THEATER_AFTER_MS) return ''
  const cast = castLabel(last.castIds.map(input.nameOf))
  return `【刚才的小剧场】群里刚演过一段小剧场${last.title ? `「${last.title}」` : ''}：${cast}和${input.userName}演的番外（背景：${oneLine(last.background, 80)}）。已经落幕，现在是戏外日常；想聊可以自然聊起它，不用接着演。`
}

/** 落幕：theater 收进 theaters（最近 8 场），连着的愿望标「完成」。没有进行中的 → 原样返回。 */
export function endPhoneTheater<P extends { theater?: PhoneTheater; theaters?: PhoneTheaterRecord[]; wishes?: PhoneWish[] }>(phone: P, endMsgId: number, now = Date.now()): P {
  const theater = readPhoneTheater(phone.theater)
  if (!theater) return phone
  const record: PhoneTheaterRecord = { ...theater, endedAt: now, endMsgId }
  const theaters = [...readPhoneTheaterLog(phone.theaters), record].slice(-THEATER_LOG_MAX)
  const wish = theater.wishId ? readPhoneWishes(phone.wishes).find((item) => item.id === theater.wishId) : undefined
  const wishes = wish && wish.status !== 'done' ? setPhoneWishStatus(phone.wishes, wish.id, 'done', now) : phone.wishes
  const { theater: _gone, ...rest } = phone
  void _gone
  return { ...rest, theaters, ...(wishes ? { wishes } : {}) } as P
}

/** 从愿望预填：演员 = 许愿的人（还在群里才算），背景 = 愿望。 */
export function theaterDraftFromWish(wish: PhoneWish, memberIds: string[]) {
  return { castIds: memberIds.includes(wish.memberId) ? [wish.memberId] : [], background: wish.text, wishId: wish.id }
}

/* ---------- 弹幕 ---------- */

/** 该不该请一次弹幕：开着、没在请、演员又回了 ≥2 条、离上次 ≥30 秒、台下有人。 */
export function shouldRequestDanmaku(input: { enabled: boolean; inFlight: boolean; repliesSince: number; lastAt: number; now: number; audience: number }) {
  return input.enabled && !input.inFlight && input.audience > 0 && input.repliesSince >= DANMAKU_EVERY_REPLIES && input.now - input.lastAt >= DANMAKU_MIN_GAP_MS
}

/** 台下的人：不在戏里、没被禁言 / 移出（调用方传进来已经筛过的）。 */
export function theaterAudience<T extends { id: string }>(members: T[], theater: PhoneTheater | null | undefined) {
  if (!theater) return []
  return members.filter((item) => !theater.castIds.includes(item.id))
}

/** 只一条 system（她的中转只认第一条）+ 一条 user。 */
export function buildDanmakuMessages(input: { theater: PhoneTheater; castNames: string[]; audience: Array<{ name: string; brief?: string }>; userName: string; sceneLines: string[] }) {
  const system = `你替群聊「台下的观众」写弹幕。只输出 JSON，不聊天、不解释。`
  const user = [
    `群里正在演小剧场${input.theater.title ? `「${input.theater.title}」` : ''}：${castLabel(input.castNames)}和${input.userName}在演一段番外（背景：${oneLine(input.theater.background, 120)}）。`,
    `台下的观众：\n${input.audience.map((item) => `- ${item.name}${item.brief ? `：${oneLine(item.brief, 50)}` : ''}`).join('\n')}`,
    `【刚演到】\n${input.sceneLines.join('\n') || '（刚开演）'}`,
    `写 ${DANMAKU_MIN_ITEMS}–${DANMAKU_MAX_ITEMS} 条观众弹幕，对刚演到的内容起哄、吐槽、嗑、惊叹，各按自己的性子；每条 ${DANMAKU_MAX_CHARS} 字以内，像视频弹幕那样短；名字只能用上面的观众。`,
    `只输出 JSON 数组，例如：[{"name":"名字","text":"这也太会了吧"}]`,
  ].join('\n\n')
  return [{ role: 'system' as const, content: system }, { role: 'user' as const, content: user }]
}

/** 解析：去 <think>，取第一个 JSON 数组；名字要对得上观众，每条 ≤15 字，最多 4 条，去重。读不出 → null（和 [] 区分开）。 */
export function parseDanmaku(raw: string, audience: Array<{ id: string; name: string }>): PhoneDanmaku[] | null {
  const text = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^[\s\S]*<\/think>/i, '').replace(/```(?:json)?/gi, '')
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start < 0 || end <= start) return null
  let list: unknown
  try { list = JSON.parse(text.slice(start, end + 1)) } catch { return null }
  if (!Array.isArray(list)) return null
  const out: PhoneDanmaku[] = []
  const seen = new Set<string>()
  for (const item of list) {
    if (out.length >= DANMAKU_MAX_ITEMS) break
    const rawName = String((item as { name?: unknown })?.name ?? (item as { member?: unknown })?.member ?? '').trim()
    const member = rawName ? matchPhoneMember(rawName, audience) : null
    if (!member) continue
    const body = chars(String((item as { text?: unknown })?.text ?? ''), DANMAKU_MAX_CHARS).replace(/^["“「]|["”」]$/g, '')
    if (!body || seen.has(body)) continue
    seen.add(body)
    out.push({ name: member.name, text: body })
  }
  return out
}

/** 弹幕开关：每个群一份，存在 phone.theaterDanmakuOff（true = 关）。 */
export function danmakuEnabled(phone: { theaterDanmakuOff?: boolean } | undefined) {
  return !phone?.theaterDanmakuOff
}

/** 戏里每次请求挂的那句（代替平时「接着群里聊」的那些）。 */
export function phoneTheaterNudge(input: { userName: string; open?: boolean; allowSkip?: boolean }) {
  if (input.open) return `小剧场刚开演，${input.userName}还没开口：你先开场，按番外背景起一小段戏（动作 + 对白），留个口子给${input.userName}接。不要提及本条指令。`
  const lines = [`小剧场还在演：接着戏往下演一小段，接上一位的戏或${input.userName}刚才的台词。不要提及本条指令。`]
  if (input.allowSkip) lines.push('这一下你不用接戏，就只回一行 [不接话]。')
  return lines.join('\n')
}
