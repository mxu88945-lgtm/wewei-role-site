/**
 * v448 小手机群聊「AI 管理员」。纯函数，测试直接调。
 *
 * - 她在群设置里把某几个 AI 成员设成管理员：conversation.phone.admins = [角色id]（旧数据没有 = 没有管理员）。
 * - 管理员发言时可以在消息最后单独一行写【踢出：名字】或【禁言：名字 10分钟】。
 *   标签行一律从显示 / 存储 / 流式里去掉；只有管理员写的才执行，一条发言最多一个动作。
 * - 不能对她、自己、其他管理员、不在群里的人用；时长只认 PHONE_MUTE_DURATIONS，写错取最接近的。
 * - 执行复用 v419 移出群聊（留置区）和 v418 禁言，只是灰字写成「XX 被管理员 YY …」。
 */
import { PHONE_MUTE_DURATIONS, cleanMuteReason, type PhoneMuteLine } from './phoneMute'

export type PhoneAdminKind = 'kick' | 'mute'
export type PhoneAdminTag = { kind: PhoneAdminKind; name: string; duration: string; reason: string }
export type PhoneAdminAction = { kind: PhoneAdminKind; targetId: string; targetName: string; durationKey: string; reason: string }

const ADMIN_TAG = /[【[]\s*(踢出|禁言)\s*[：:]\s*([^】\]\n]{1,40})[】\]]/
const ADMIN_TAG_GLOBAL = new RegExp(ADMIN_TAG.source, 'g')
/** 流式中途：写到一半的【踢出 / 【禁言 之后全部先不露。 */
const ADMIN_TAG_OPEN = /[【[]\s*(?:踢|禁言)/

/** 有效的管理员：只留还在群里的成员（旧数据 / 被移出的人自动失效）。 */
export function phoneAdminIds(admins: string[] | undefined, participantIds: string[] | undefined) {
  const members = new Set(participantIds || [])
  return [...new Set(admins || [])].filter((id) => members.has(id))
}

export function isPhoneAdmin(admins: string[] | undefined, participantIds: string[] | undefined, id: string) {
  return phoneAdminIds(admins, participantIds).includes(id)
}

function splitTagBody(kind: PhoneAdminKind, body: string) {
  // 理由可以跟在「，/,/｜/|」后面（可选）。
  const [main, ...rest] = body.split(/[，,｜|]/)
  const reason = rest.join('，').trim()
  let name = main.trim()
  let duration = ''
  if (kind === 'mute') {
    const span = name.match(/\s*(\d+(?:\.\d+)?\s*(?:分钟|分|min|小时|个小时|时|h|天|日|d)|永久|直到解除|一直|半小时|半天)\s*$/i)
    if (span && span.index !== undefined) { duration = span[1].replace(/\s+/g, ''); name = name.slice(0, span.index).trim() }
    else if (rest.length) {   // 【禁言：秦放，10分钟】
      const first = rest[0].trim()
      if (/^(\d+(?:\.\d+)?\s*(?:分钟|分|min|小时|个小时|时|h|天|日|d)|永久|直到解除|一直|半小时|半天)$/i.test(first)) return { name: name.replace(/^[@＠]/, '').trim(), duration: first.replace(/\s+/g, ''), reason: rest.slice(1).join('，').trim() }
    }
  }
  return { name: name.replace(/^[@＠]/, '').trim(), duration, reason }
}

/** 取出第一个管理员标签（不管是谁写的），并去掉所有标签行。 */
export function takePhoneAdminTag(text: string): { text: string; tag: PhoneAdminTag | null } {
  const match = text.match(ADMIN_TAG)
  const tag = match ? { kind: (match[1] === '踢出' ? 'kick' : 'mute') as PhoneAdminKind, ...splitTagBody(match[1] === '踢出' ? 'kick' : 'mute', match[2]) } : null
  return { text: stripPhoneAdminTags(text), tag: tag && tag.name ? tag : null }
}

export function stripPhoneAdminTags(text: string) {
  if (!ADMIN_TAG.test(text)) return text
  return text.replace(ADMIN_TAG_GLOBAL, '').split('\n').map((line) => line.replace(/[ \t]+$/, '')).join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** 流式预览：完整的标签去掉；末尾写到一半的标签从开头那个括号起截掉。 */
export function stripPhoneAdminForStreaming(text: string) {
  const out = stripPhoneAdminTags(text)
  const open = out.search(ADMIN_TAG_OPEN)
  if (open < 0) return out
  const tail = out.slice(open)
  if (/[】\]]/.test(tail)) return out
  return out.slice(0, open)
}

/** 「10分钟」「2小时」「3天」「永久」→ PHONE_MUTE_DURATIONS 里最接近的 key。读不出来按最短的 10 分钟。 */
export function normalizeMuteDuration(raw: string | undefined) {
  const value = String(raw || '').replace(/\s+/g, '').toLowerCase()
  const exact = PHONE_MUTE_DURATIONS.find((item) => item.label === value || item.key === value)
  if (exact) return exact.key
  if (/永久|直到解除|一直/.test(value)) return 'forever'
  let ms: number | null = null
  if (value === '半小时') ms = 30 * 60_000
  else if (value === '半天') ms = 12 * 3_600_000
  else {
    const match = value.match(/^(\d+(?:\.\d+)?)(分钟|分|min|小时|个小时|时|h|天|日|d)$/)
    if (match) {
      const n = Number(match[1])
      const unit = match[2]
      ms = n * (/^(分钟|分|min)$/.test(unit) ? 60_000 : /^(天|日|d)$/.test(unit) ? 24 * 3_600_000 : 3_600_000)
    }
  }
  const finite = PHONE_MUTE_DURATIONS.filter((item) => item.ms !== null)
  if (ms === null || !Number.isFinite(ms) || ms <= 0) return finite[0].key
  return finite.reduce((best, item) => Math.abs((item.ms as number) - ms!) < Math.abs((best.ms as number) - ms!) ? item : best).key
}

const squash = (name: string) => name.replace(/[\s@＠·・.]/g, '').toLowerCase()

/** 名字 → 群成员（去空格宽松匹配：全名 → 三字名的名 → 唯一包含）。 */
export function matchPhoneMember(name: string, members: Array<{ id: string; name: string }>) {
  const key = squash(name)
  if (!key) return null
  const list = members.filter((item) => item.name)
  return list.find((item) => squash(item.name) === key)
    || list.find((item) => { const full = squash(item.name); return full.length === 3 && full.slice(1) === key })
    || (() => { const hits = list.filter((item) => { const full = squash(item.name); return key.length >= 2 && (full.includes(key) || key.includes(full)) }); return hits.length === 1 ? hits[0] : null })()
}

/**
 * 只有管理员的标签才执行。对象是她、自己、其他管理员、不在群里的人 → null（忽略）。
 */
export function resolvePhoneAdminAction(tag: PhoneAdminTag | null, input: { speakerId: string; adminIds: string[]; members: Array<{ id: string; name: string }>; userName: string; userNames?: string[] }): PhoneAdminAction | null {
  if (!tag || !input.adminIds.includes(input.speakerId)) return null
  const key = squash(tag.name)
  const herNames = [input.userName, ...(input.userNames || []), '群主', '我'].map(squash).filter(Boolean)
  if (!key || herNames.includes(key)) return null
  const target = matchPhoneMember(tag.name, input.members)
  if (!target || target.id === input.speakerId || input.adminIds.includes(target.id)) return null
  if (herNames.includes(squash(target.name))) return null
  return { kind: tag.kind, targetId: target.id, targetName: target.name, durationKey: tag.kind === 'mute' ? normalizeMuteDuration(tag.duration) : '', reason: cleanMuteReason(tag.reason) }
}

/** 管理员本人的 prompt 说明（放在小手机 funNote 旁边）。 */
export function buildPhoneAdminNote(userName: string, otherAdminNames: string[] = []) {
  const spans = PHONE_MUTE_DURATIONS.map((item) => item.label).join('、')
  const others = otherAdminNames.length ? `、其他管理员（${otherAdminNames.join('、')}）` : '、其他管理员'
  return `【管理员】你是这个群的管理员。有人刷屏、捣乱、越界时，可以在消息最后单独一行写【踢出：名字】或【禁言：名字 10分钟】（时长只能是：${spans}）。要有理由（在正文里说清楚为什么）、慎用，一条消息最多一个；不能对${userName}、你自己${others}用。`
}

/** 灰字：她看到的和角色们记录里的写法一样。 */
export function phoneAdminTexts(action: { kind: PhoneAdminKind; targetName: string; durationKey?: string; reason?: string }, adminName: string) {
  const why = cleanMuteReason(action.reason)
  const reason = why ? `（理由：${why}）` : ''
  if (action.kind === 'kick') return `${action.targetName} 被管理员 ${adminName} 移出群聊${reason}`
  const label = PHONE_MUTE_DURATIONS.find((item) => item.key === action.durationKey)?.label || PHONE_MUTE_DURATIONS[0].label
  const span = label === '直到解除' ? '（直到解除）' : ` ${label.replace(/^(\d+)/, '$1 ')}`
  return `${action.targetName} 被管理员 ${adminName} 禁言${span}${reason}`
}

/** 跟 phoneMuteMessage / phoneKickMessage 同样的灰字结构（phoneNotice + phoneMute）。 */
export function phoneAdminMessage(id: number, action: PhoneAdminAction, adminName: string) {
  const text = phoneAdminTexts(action, adminName)
  return {
    id,
    role: 'assistant' as const,
    text,
    phoneNotice: true,
    phoneMute: { kind: action.kind, targetId: action.targetId, targetName: action.targetName, history: text } as PhoneMuteLine,
  }
}
