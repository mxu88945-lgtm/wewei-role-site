/**
 * v450 小手机群聊「愿望板」。纯函数，测试直接调。
 *
 * - 群友在群里说了想要什么 / 希望她做什么，管理员（只有 phone.admins 里的人）可以在消息最后单独一行写
 *   【记下：名字｜愿望内容】，一条最多 2 个，每个 ≤40 字。标签一律从显示 / 存储 / 流式里去掉。
 * - 记到 conversation.phone.wishes；她自己不能当许愿人，名字要能对上群成员（matchPhoneMember）。
 * - 同一个人、意思差不多的（待办 / 延后，或 3 天内完成的）不再记第二次：管理员只写一次，不每天重写。
 * - 状态她自己选：待办（新记的默认）/ 延后 / 完成；也能划掉（删）。
 * - 红点：有「待办」的条目 at > phone.wishesSeenAt（她打开愿望板就算看过）。管理员不私聊她。
 */
import { matchPhoneMember } from './phoneAdmin'

export type PhoneWishStatus = 'todo' | 'later' | 'done'
export type PhoneWish = { id: string; memberId: string; memberName: string; text: string; byAdminId: string; byAdminName?: string; at: number; status: PhoneWishStatus; doneAt?: number }
export type PhoneWishTag = { name: string; text: string }

export const PHONE_WISH_MAX_PER_MESSAGE = 2
export const PHONE_WISH_MAX_CHARS = 40
const DONE_DEDUPE_MS = 3 * 24 * 3_600_000

const WISH_TAG = /[【[]\s*记下\s*[：:]\s*([^】\]\n｜|]{1,24})\s*[｜|]\s*([^】\]\n]{1,120})[】\]]/
const WISH_TAG_GLOBAL = new RegExp(WISH_TAG.source, 'g')
/** 流式中途：写到一半的【记 / 【记下… 之后先不露。 */
const WISH_TAG_OPEN = /[【[]\s*记/

/** 取出管理员写的【记下：名字｜内容】（最多 2 个），并去掉所有标签。 */
export function takePhoneWishTags(text: string): { text: string; tags: PhoneWishTag[] } {
  const tags: PhoneWishTag[] = []
  for (const match of text.matchAll(WISH_TAG_GLOBAL)) {
    const name = match[1].replace(/^[@＠]/, '').trim()
    const body = cleanWishText(match[2])
    if (name && body) tags.push({ name, text: body })
    if (tags.length >= PHONE_WISH_MAX_PER_MESSAGE) break
  }
  return { text: stripPhoneWishTags(text), tags }
}

export function cleanWishText(raw: string) {
  const text = String(raw || '').replace(/\s+/g, ' ').trim()
  return Array.from(text).slice(0, PHONE_WISH_MAX_CHARS).join('')
}

export function stripPhoneWishTags(text: string) {
  if (!WISH_TAG.test(text)) return text
  return text.replace(WISH_TAG_GLOBAL, '').split('\n').map((line) => line.replace(/[ \t]+$/, '')).join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** 流式预览：完整的标签去掉；末尾写到一半的从括号起截掉。 */
export function stripPhoneWishForStreaming(text: string) {
  const out = stripPhoneWishTags(text)
  const open = out.search(WISH_TAG_OPEN)
  if (open < 0) return out
  if (/[】\]]/.test(out.slice(open))) return out
  return out.slice(0, open).replace(/[ \t]+$/, '')
}

const squash = (text: string) => text.replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase()

function bigrams(text: string) {
  const chars = Array.from(text)
  if (chars.length < 2) return chars
  return chars.slice(1).map((char, index) => chars[index] + char)
}

/** 意思差不多：去标点后互相包含，或二字组重合度 ≥ 0.6。 */
export function similarWish(a: string, b: string) {
  const x = squash(a)
  const y = squash(b)
  if (!x || !y) return false
  if (x === y) return true
  if (Math.min(x.length, y.length) >= 3 && (x.includes(y) || y.includes(x))) return true
  const left = bigrams(x)
  const right = bigrams(y)
  const pool = [...right]
  let hit = 0
  for (const gram of left) { const at = pool.indexOf(gram); if (at >= 0) { hit += 1; pool.splice(at, 1) } }
  return (2 * hit) / (left.length + right.length) >= 0.6
}

/**
 * 管理员的标签 → 新条目（去掉重复的）。不是管理员写的、对象是她 / 不在群里的 → 忽略。
 * 返回要追加的条目；重复的直接不记（她的状态和红点都不动）。
 */
export function resolvePhoneWishes(tags: PhoneWishTag[], input: { speakerId: string; speakerName?: string; adminIds: string[]; members: Array<{ id: string; name: string }>; userName: string; userNames?: string[]; existing?: PhoneWish[]; now?: number; makeId?: () => string }): PhoneWish[] {
  if (!tags.length || !input.adminIds.includes(input.speakerId)) return []
  const now = input.now ?? Date.now()
  const herNames = [input.userName, ...(input.userNames || []), '群主', '我'].map(squash).filter(Boolean)
  const pool = [...(input.existing || [])]
  const out: PhoneWish[] = []
  for (const tag of tags.slice(0, PHONE_WISH_MAX_PER_MESSAGE)) {
    const key = squash(tag.name)
    if (!key || herNames.includes(key)) continue
    const member = matchPhoneMember(tag.name, input.members)
    if (!member || herNames.includes(squash(member.name))) continue
    const text = cleanWishText(tag.text)
    if (!text) continue
    const dup = pool.some((item) => item.memberId === member.id && (item.status !== 'done' || now - (item.doneAt || item.at) < DONE_DEDUPE_MS) && similarWish(item.text, text))
    if (dup) continue
    const wish: PhoneWish = { id: input.makeId ? input.makeId() : `wish-${now}-${Math.random().toString(36).slice(2, 8)}`, memberId: member.id, memberName: member.name, text, byAdminId: input.speakerId, ...(input.speakerName ? { byAdminName: input.speakerName } : {}), at: now, status: 'todo' }
    pool.push(wish)
    out.push(wish)
  }
  return out
}

/** 旧数据 / 坏数据清洗：没有 = 空；旧的 open/dropped 之类读成待办。 */
export function readPhoneWishes(raw: unknown): PhoneWish[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((item): item is PhoneWish => Boolean(item) && typeof item === 'object' && typeof (item as PhoneWish).id === 'string' && typeof (item as PhoneWish).text === 'string')
    .map((item) => ({ ...item, status: item.status === 'done' || item.status === 'later' ? item.status : 'todo' }))
}

export function hasNewPhoneWishes(wishes: unknown, seenAt: number | undefined) {
  const seen = seenAt || 0
  return readPhoneWishes(wishes).some((item) => item.status === 'todo' && item.at > seen)
}

export function isNewPhoneWish(wish: PhoneWish, seenAt: number | undefined) {
  return wish.status === 'todo' && wish.at > (seenAt || 0)
}

export function setPhoneWishStatus(wishes: unknown, id: string, status: PhoneWishStatus, now = Date.now()): PhoneWish[] {
  return readPhoneWishes(wishes).map((item) => {
    if (item.id !== id) return item
    const { doneAt: _old, ...rest } = item
    void _old
    return status === 'done' ? { ...rest, status, doneAt: now } : { ...rest, status }
  })
}

export function removePhoneWish(wishes: unknown, id: string) {
  return readPhoneWishes(wishes).filter((item) => item.id !== id)
}

/** 管理员本人的 prompt 说明（接在 buildPhoneAdminNote 后面）。 */
export function buildPhoneWishNote(userName: string) {
  return `【愿望板】群友（不是${userName}）说想要什么、希望${userName}帮他做什么时，你可以替${userName}记下来：在消息最后单独一行写【记下：名字｜愿望内容】（一句话，40 字内；一条消息最多 2 个）。她有空会自己去愿望板看，你不用私聊提醒她，也不用每天重写或追问；已经记过的不要再记，可以在群里自然说一句「记下了」。`
}

/** 只给管理员：现在愿望板上还没完成的（≤8 条，短）。 */
export function buildPhoneWishBoardNote(wishes: unknown, limit = 8) {
  const open = readPhoneWishes(wishes).filter((item) => item.status !== 'done').sort((a, b) => b.at - a.at).slice(0, limit)
  if (!open.length) return ''
  return `【愿望板上已经记下的（别再重复记）】\n${open.map((item) => `- ${item.memberName}：${Array.from(item.text).slice(0, 24).join('')}${item.status === 'later' ? '（延后）' : ''}`).join('\n')}`
}

/** 分组标签：今天 / 昨天 / 12月24日。 */
export function phoneWishDayLabel(at: number, now = Date.now()) {
  const day = new Date(at)
  const today = new Date(now)
  const start = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diff = Math.round((start(today) - start(day)) / 86_400_000)
  if (diff === 0) return '今天'
  if (diff === 1) return '昨天'
  return day.getFullYear() === today.getFullYear() ? `${day.getMonth() + 1}月${day.getDate()}日` : `${day.getFullYear()}年${day.getMonth() + 1}月${day.getDate()}日`
}

export function groupPhoneWishesByDay(wishes: PhoneWish[], now = Date.now()) {
  const groups: Array<{ label: string; items: PhoneWish[] }> = []
  for (const item of [...wishes].sort((a, b) => b.at - a.at)) {
    const label = phoneWishDayLabel(item.at, now)
    const last = groups[groups.length - 1]
    if (last && last.label === label) last.items.push(item)
    else groups.push({ label, items: [item] })
  }
  return groups
}

/* ---------- v450 重新整理：一次请求重读最近群聊，补上漏记的 ---------- */

export const PHONE_WISH_RECHECK_DAYS = 3
export const PHONE_WISH_RECHECK_MAX_MESSAGES = 200
export const PHONE_WISH_RECHECK_MAX_CHARS = 12_000
export const PHONE_WISH_RECHECK_MAX_ADD = 12

export type PhoneWishRecheckLine = { at: number; author: string; text: string; fromUser?: boolean; notice?: boolean }

/** 最近 3 天、最多 200 条（取少的那个），从新往旧塞到 12000 字为止，再按时间正序。 */
export function selectPhoneWishRecheckLines(lines: PhoneWishRecheckLine[], now = Date.now()) {
  const since = now - PHONE_WISH_RECHECK_DAYS * 86_400_000
  const recent = lines.filter((item) => !item.notice && item.text.trim() && item.at >= since).slice(-PHONE_WISH_RECHECK_MAX_MESSAGES)
  const out: string[] = []
  let used = 0
  for (let index = recent.length - 1; index >= 0; index -= 1) {
    const item = recent[index]
    const line = `${item.author}：${Array.from(item.text.replace(/\s+/g, ' ').trim()).slice(0, 300).join('')}`
    if (used + line.length > PHONE_WISH_RECHECK_MAX_CHARS) break
    used += line.length + 1
    out.push(line)
  }
  return out.reverse()
}

/** 只一条 system（她的中转只认第一条）+ 一条 user。 */
export function buildPhoneWishRecheckMessages(input: { adminName: string; userName: string; memberNames: string[]; history: string[]; board: PhoneWish[] }) {
  const board = input.board.length ? input.board.map((item) => `- ${item.memberName}：${item.text}`).join('\n') : '（空）'
  const system = `你是群聊「管理员」${input.adminName}，替${input.userName}整理群友的愿望板。只做整理，不聊天。`
  const user = [
    `群成员：${input.memberNames.join('、')}（${input.userName}是群主，不算许愿人）。`,
    `【愿望板上已经有的】\n${board}`,
    `【最近的群聊】\n${input.history.join('\n') || '（没有）'}`,
    `请找出群聊里群友（不是${input.userName}）明确说出的愿望、想要的东西、希望${input.userName}帮忙做的事，里面「愿望板上已经有的」不要再列。每条一句话、40 字内，不要编。`,
    `只输出 JSON 数组，例如：[{"member":"名字","text":"想要周末一起看电影"}]。没有漏记的就输出 []。`,
  ].join('\n\n')
  return [{ role: 'system' as const, content: system }, { role: 'user' as const, content: user }]
}

/** 解析模型回复：去掉 <think>，取第一个 JSON 数组；读不出 → null（和 [] 区分开）。 */
export function parsePhoneWishRecheck(raw: string): PhoneWishTag[] | null {
  const text = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^[\s\S]*<\/think>/i, '').replace(/```(?:json)?/gi, '')
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start < 0 || end <= start) return null
  try {
    const list = JSON.parse(text.slice(start, end + 1))
    if (!Array.isArray(list)) return null
    return list.map((item) => ({ name: String(item?.member ?? item?.name ?? '').trim(), text: cleanWishText(String(item?.text ?? item?.wish ?? '')) })).filter((item) => item.name && item.text)
  } catch {
    return null
  }
}

/**
 * 合并重新整理的结果：
 * - 漏记的追加成「待办」（at = now，所以有红点）；
 * - 跟已有任何一条（不管什么状态、多久以前）意思差不多的不加；
 * - 已有条目的状态一律不动、不删她的条目；只把「同一个人、都还是待办、意思差不多」的明显重复并成最早那条。
 */
export function mergePhoneWishRecheck(existing: unknown, found: PhoneWishTag[], input: { adminId: string; adminName?: string; members: Array<{ id: string; name: string }>; userName: string; userNames?: string[]; now?: number; makeId?: () => string }) {
  const now = input.now ?? Date.now()
  const list = readPhoneWishes(existing)
  // 明显重复：同一人、两条都是待办、意思差不多 → 留最早的。
  const kept: PhoneWish[] = []
  let merged = 0
  for (const item of [...list].sort((a, b) => a.at - b.at)) {
    if (item.status === 'todo' && kept.some((other) => other.status === 'todo' && other.memberId === item.memberId && similarWish(other.text, item.text))) { merged += 1; continue }
    kept.push(item)
  }
  const keptIds = new Set(kept.map((item) => item.id))
  const base = list.filter((item) => keptIds.has(item.id))
  const herNames = [input.userName, ...(input.userNames || []), '群主', '我'].map(squash).filter(Boolean)
  const added: PhoneWish[] = []
  let seq = 0
  for (const tag of found) {
    if (added.length >= PHONE_WISH_RECHECK_MAX_ADD) break
    const key = squash(tag.name)
    if (!key || herNames.includes(key)) continue
    const member = matchPhoneMember(tag.name, input.members)
    if (!member || herNames.includes(squash(member.name))) continue
    const text = cleanWishText(tag.text)
    if (!text) continue
    if ([...base, ...added].some((item) => item.memberId === member.id && similarWish(item.text, text))) continue
    seq += 1
    added.push({ id: input.makeId ? input.makeId() : `wish-${now}-${seq}-${Math.random().toString(36).slice(2, 6)}`, memberId: member.id, memberName: member.name, text, byAdminId: input.adminId, ...(input.adminName ? { byAdminName: input.adminName } : {}), at: now, status: 'todo' })
  }
  return { wishes: [...base, ...added], added: added.length, merged }
}

export function phoneWishRecheckToast(result: { added: number; merged: number } | { error: string }) {
  if ('error' in result) return `没整理成：${result.error}`
  if (!result.added && !result.merged) return '新增 0 条，没有漏记的'
  return [result.added ? `新增 ${result.added} 条` : '', result.merged ? `合并重复 ${result.merged} 条` : ''].filter(Boolean).join('，')
}
