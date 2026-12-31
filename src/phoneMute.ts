/**
 * v418 小手机群聊「禁言」（像微信群主禁言）。纯函数，测试直接调。
 *
 * - 每个群单独一份：conversation.phone.mutes = { [角色id]: { until, at, label, reason? } }，until 为 null = 直到解除。
 *   跟着对话存，所以完整备份 / 恢复自动带上。
 * - 禁言中的人不进任何「谁来回」：自己插话、被叫到 / 引用、被群友 @、@所有人、只发 @。
 * - 禁言 / 解除 / 到期都在聊天里留一条居中灰字（phoneNotice + phoneMute）。她看到的是「你已将秦放禁言1小时」，
 *   角色们的聊天记录里是中性的「群主周惟惟将秦放禁言1小时」——不往提示词里加任何规则，只有这一行记录。
 */
export type PhoneMute = { until: number | null; at: number; label: string; reason?: string }
export type PhoneMuteMap = Record<string, PhoneMute>
export type PhoneMuteKind = 'mute' | 'unmute' | 'expire'
/** v419 移出群聊 / 重新加入 / 拒绝申请 也走这一行（kick | rejoin | reject）。 */
/** v453 小剧场开演 / 落幕也走这一行（theater-start | theater-end，targetId 空）。v461 中途加人 / 请下台（theater-join | theater-leave）。 */
export type PhoneMuteLine = { kind: PhoneMuteKind | 'kick' | 'rejoin' | 'reject' | 'theater-start' | 'theater-end' | 'theater-join' | 'theater-leave' | 'bigtwo-start' | 'bigtwo-end' | 'undercover-start' | 'undercover-end' | 'away'; targetId: string; targetName: string; history: string }

export const PHONE_MUTE_DURATIONS: Array<{ key: string; label: string; ms: number | null }> = [
  { key: '10m', label: '10分钟', ms: 10 * 60_000 },
  { key: '1h', label: '1小时', ms: 3_600_000 },
  { key: '12h', label: '12小时', ms: 12 * 3_600_000 },
  { key: '1d', label: '1天', ms: 24 * 3_600_000 },
  { key: 'forever', label: '直到解除', ms: null },
]
export const PHONE_MUTE_REASON_MAX = 30
/** 群聊里显示 / 写进记录的前缀（角色们看到的那一行）。 */
export const PHONE_MUTE_HISTORY_TAG = '〔群消息〕'

export function cleanMuteReason(reason: string | undefined) {
  return String(reason || '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, PHONE_MUTE_REASON_MAX)
}

export function isPhoneMuted(mutes: PhoneMuteMap | undefined, id: string, now = Date.now()) {
  const mute = mutes?.[id]
  if (!mute) return false
  return mute.until === null || mute.until === undefined || mute.until > now
}

export function mutedIds(mutes: PhoneMuteMap | undefined, now = Date.now()) {
  return Object.keys(mutes || {}).filter((id) => isPhoneMuted(mutes, id, now))
}

/** 去掉禁言中的人（谁来回的候选、@ 到的、被群友叫到的…都先过这一道）。 */
export function withoutMuted<T extends string | { id: string }>(list: T[], mutes: PhoneMuteMap | undefined, now = Date.now()): T[] {
  if (!mutes || !Object.keys(mutes).length) return list
  return list.filter((item) => !isPhoneMuted(mutes, typeof item === 'string' ? item : item.id, now))
}

/** 新的禁言。durationKey 不认得时按 1 小时。 */
export function createPhoneMute(durationKey: string, now: number, reason?: string): PhoneMute {
  const duration = PHONE_MUTE_DURATIONS.find((item) => item.key === durationKey) || PHONE_MUTE_DURATIONS[1]
  const why = cleanMuteReason(reason)
  return { until: duration.ms === null ? null : now + duration.ms, at: now, label: duration.label, ...(why ? { reason: why } : {}) }
}

/** 到期的拿掉：返回剩下的和到期的 id（按到期先后）。 */
export function sweepPhoneMutes(mutes: PhoneMuteMap | undefined, now = Date.now()) {
  const kept: PhoneMuteMap = {}
  const expired: string[] = []
  for (const [id, mute] of Object.entries(mutes || {})) {
    if (isPhoneMuted(mutes, id, now)) kept[id] = mute
    else expired.push(id)
  }
  expired.sort((a, b) => Number(mutes?.[a]?.until || 0) - Number(mutes?.[b]?.until || 0))
  return { mutes: kept, expired }
}

/** 下一个会到期的时间（没有会自己到期的 → null）。 */
export function nextMuteExpiry(mutes: PhoneMuteMap | undefined) {
  const times = Object.values(mutes || {}).map((mute) => mute.until).filter((until): until is number => typeof until === 'number')
  return times.length ? Math.min(...times) : null
}

/** 卡片上的「还剩多久」。 */
export function phoneMuteRemaining(mute: PhoneMute | undefined, now = Date.now()) {
  if (!mute) return ''
  if (mute.until === null || mute.until === undefined) return '直到解除'
  const left = Math.max(0, mute.until - now)
  const minutes = Math.ceil(left / 60_000)
  if (minutes < 60) return `还剩 ${Math.max(1, minutes)} 分钟`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours < 24) return `还剩 ${hours} 小时${rest ? ` ${rest} 分钟` : ''}`
  const days = Math.floor(hours / 24)
  const restHours = hours % 24
  return `还剩 ${days} 天${restHours ? ` ${restHours} 小时` : ''}`
}

/**
 * 那一行灰字：text = 她自己看到的（WeChat 式「你已将…」），history = 记进聊天记录给角色们看的中性写法。
 */
export function phoneMuteTexts(kind: PhoneMuteKind, input: { userName: string; targetName: string; label?: string; reason?: string }) {
  const who = input.targetName
  const why = cleanMuteReason(input.reason)
  const reason = why ? `（理由：${why}）` : ''
  if (kind === 'mute') {
    const span = !input.label || input.label === '直到解除' ? '' : input.label
    const until = span ? '' : '（直到解除）'
    return { text: `你已将${who}禁言${span}${until}${reason}`, history: `群主${input.userName}将${who}禁言${span}${until}${reason}` }
  }
  if (kind === 'unmute') return { text: `你已解除${who}的禁言`, history: `群主${input.userName}解除了${who}的禁言` }
  return { text: `${who}的禁言已到期`, history: `${who}的禁言已到期` }
}

/** 做成一条聊天里的系统小字（不算发言、不算未读，但会进角色们的聊天记录）。 */
export function phoneMuteMessage(id: number, kind: PhoneMuteKind, input: { userName: string; targetId: string; targetName: string; label?: string; reason?: string }) {
  const texts = phoneMuteTexts(kind, input)
  return {
    id,
    role: 'assistant' as const,
    text: texts.text,
    phoneNotice: true,
    phoneMute: { kind, targetId: input.targetId, targetName: input.targetName, history: texts.history } as PhoneMuteLine,
  }
}

/** 给模型看的那一行。 */
export function phoneMuteHistoryText(line: PhoneMuteLine) {
  return `${PHONE_MUTE_HISTORY_TAG}${line.history}`
}

/**
 * 一轮进行中她点了禁言 / 到期了：存储里多了一条灰字，这一轮自己手里的消息列表里没有。
 * 下一位开口前把它接到末尾，免得被这一轮覆盖掉。
 */
export function mergeMuteLines<T extends { id: number; phoneMute?: unknown; phoneKickApply?: unknown; phoneForumPost?: unknown }>(local: T[], live: T[] | undefined) {
  if (!live?.length) return local
  const have = new Set(local.map((message) => message.id))
  const extra = live.filter((message) => (message.phoneMute || message.phoneKickApply || message.phoneForumPost) && !have.has(message.id))
  if (!extra.length) return local
  return [...local, ...extra]
}
