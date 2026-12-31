export type RoleWakeConfig = { enabled: boolean; url: string; key: string }
export type RoleWakeMessage = { id: string; text: string; ts?: number }
import { tlAbsDate } from './timeLabels'
import { stripTurnContext } from './promptTail'

/**
 * v371 定时唤醒像真的醒来（移植顾祁砚 1.0.75）：除了旧摘要，再同步一个 wake 包——
 * 和正常聊天逐字同一份的稳定 system、带时间戳的近期原文（标出他主动发的）、这一轮召回的记忆。
 * role-wake 醒来时在最后一条用户位接「此刻几点 / 她上一条多久前说了什么 / 上次主动找她回没回」，可 [不发]。
 */
export type WakeRow = { role: 'user' | 'assistant'; text: string; ts: number; proactive?: true }
export type WakePackage = { v: 2; system: string; history: WakeRow[]; memory: string; facts: { userName: string }; syncedAt: number }
export type WakeSourceMessage = { role: string; text?: string; createdAt?: number; images?: unknown[]; proactive?: boolean }
export const WAKE_HISTORY_LIMIT = 40
export const WAKE_HISTORY_CHARS = 24000
export const WAKE_TEXT_CHARS = 1200
export const WAKE_SYSTEM_CHARS = 80000
export const WAKE_MEMORY_CHARS = 8000
export function wakeHistoryRows(messages: readonly WakeSourceMessage[]): WakeRow[] {
  const rows: WakeRow[] = []
  let used = 0
  for (let i = messages.length - 1; i >= 0 && rows.length < WAKE_HISTORY_LIMIT; i--) {
    const m = messages[i]
    if (m.role !== 'user' && m.role !== 'assistant') continue
    let text = stripTurnContext(String(m.text || '')).trim()
    if (!text && m.images?.length) text = '（发了一张图片）'
    if (!text) continue
    text = text.slice(0, WAKE_TEXT_CHARS)
    if (used + text.length > WAKE_HISTORY_CHARS && rows.length) break
    used += text.length
    rows.unshift({ role: m.role, text, ts: Number(m.createdAt) > 946684800000 ? Number(m.createdAt) : 0, ...(m.role === 'assistant' && m.proactive ? { proactive: true as const } : {}) })
  }
  return rows
}
export function buildWakePackage(input: { system: string; memory?: string; messages: readonly WakeSourceMessage[]; userName?: string; now?: number }): { pkg: WakePackage; lastUserAt: number } {
  const history = wakeHistoryRows(input.messages)
  const lastUser = [...history].reverse().find((row) => row.role === 'user')
  return { pkg: { v: 2, system: input.system.slice(0, WAKE_SYSTEM_CHARS), history, memory: String(input.memory || '').trim().slice(0, WAKE_MEMORY_CHARS), facts: { userName: input.userName && input.userName !== '我' ? input.userName : '' }, syncedAt: input.now ?? Date.now() }, lastUserAt: lastUser?.ts || 0 }
}
export function isWakeSkipText(text: string | undefined) {
  const s = String(text || '').trim()
  return !s || /^[[【〔(（]?\s*(?:不发|NO_SEND|SKIP)\s*[\]】〕)）]?\s*[。.!！]?$/i.test(s)
}
/** 推送服务（push.zhouweiweihome.top，代码不在仓库、提示词改不到）：system 末尾加这条；不给 [不发]，那边可能原样推出去。 */
export const WAKE_PUSH_RULE = '【你自己想找她的时候】有时是你自己空下来想起她、主动给她发消息，不是在回复她。先看最近聊天每句前的时间和现在的时间：她上一条是多久前、说要去做什么（睡觉、上班、吃饭、洗澡），这时候她大概在干嘛。像平时随手发消息一样说：一句碎碎念、你自己在干嘛、接着之前没聊完的、饭点或深夜提一句都行，多数时候一两句。绝对不要客服腔：不说「有什么可以帮你」「需要我做什么」「有需要随时找我」「我一直都在」；不复述、不总结之前聊过的；她没回你上一条主动消息就别连着追问。'
export function wakeTimedRecent(messages: readonly WakeSourceMessage[], names: { me: string; ai: string }, limit = 12) {
  return wakeHistoryRows(messages).slice(-limit).map((row) => `${row.ts ? `〔${tlAbsDate(row.ts, { time: true })}${row.proactive ? '·你主动发的' : ''}〕` : ''}${row.role === 'user' ? names.me : names.ai}：${row.text.replace(/\s+/g, ' ').slice(0, 500)}`).join('\n')
}

/** 长剧情：生成时记下第一条 system（稳定前缀），聊完同步时用。按对话 id 存在内存里。 */
const storySnapshots = new Map<string, { system: string; at: number }>()
export function setStoryWakeSnapshot(conversationId: string, system: string) { if (conversationId && system.trim()) storySnapshots.set(conversationId, { system: system.slice(0, WAKE_SYSTEM_CHARS), at: Date.now() }) }
export function getStoryWakeSnapshot(conversationId: string) { return storySnapshots.get(conversationId) || null }

export type RoleWakeSyncInput = { roleId: string; roleName: string; personaSummary: string; recentSummary: string; lastChatAt: number; pushDevice?: string; pushUrl?: string; wake?: WakePackage; lastUserAt?: number; proactive?: boolean }

// Deliberately not prefixed with `weijing.`: backupStore treats that prefix as durable user data.
const ENABLED_KEY = 'roleWake.enabled'
const URL_KEY = 'roleWake.url'
const KEY_KEY = 'roleWake.key'
const SEEN_KEY = 'roleWake.seen'
const storage = () => { try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }

export function readRoleWakeConfig(): RoleWakeConfig {
  const store = storage()
  return { enabled: store?.getItem(ENABLED_KEY) === '1', url: (store?.getItem(URL_KEY) || '').trim().replace(/\/+$/, ''), key: store?.getItem(KEY_KEY) || '' }
}
export function writeRoleWakeConfig(config: RoleWakeConfig) {
  const store = storage(); if (!store) return
  try { store.setItem(ENABLED_KEY, config.enabled ? '1' : '0'); store.setItem(URL_KEY, config.url.trim().replace(/\/+$/, '')); store.setItem(KEY_KEY, config.key) } catch { /* 配额不足不影响聊天 */ }
}
export function roleWakeReady(config = readRoleWakeConfig()) { return config.enabled && /^https:\/\//i.test(config.url) && Boolean(config.key) }
/** v499：取回已发出的消息 / 关掉主动唤醒，只要地址和密钥在就做——「启用唤醒」关着，服务端已经推到手机的话也要进正文。 */
export function roleWakeReachable(config = readRoleWakeConfig()) { return /^https:\/\//i.test(config.url) && Boolean(config.key) }
const headers = (config: RoleWakeConfig) => ({ Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json' })
const seenIds = () => { try { const value = JSON.parse(storage()?.getItem(SEEN_KEY) || '[]'); return new Set(Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').slice(-120) : []) } catch { return new Set<string>() } }
const saveSeenIds = (seen: Set<string>) => { try { storage()?.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-120))) } catch { /* ignore */ } }

/** v373：服务器挂住不回时（域名实名/解析问题会这样）别让请求一直吊着。 */
function timeoutSignal(ms: number): AbortSignal | undefined {
  if (typeof AbortController === 'undefined') return undefined
  const controller = new AbortController()
  setTimeout(() => controller.abort(), ms)
  return controller.signal
}
export async function syncRoleWake(input: RoleWakeSyncInput, config = readRoleWakeConfig()): Promise<boolean> {
  if (!roleWakeReady(config)) return false
  try {
    const { pushDevice, pushUrl, ...base } = input
    const push = pushDevice?.trim() ? { pushDevice: pushDevice.trim(), pushUrl: pushUrl?.trim() || '' } : {}
    const response = await fetch(`${config.url}/sync`, { method: 'POST', headers: headers(config), body: JSON.stringify({ ...base, ...push, personaSummary: input.personaSummary.slice(0, 6000), recentSummary: input.recentSummary.slice(0, 1800) }), signal: timeoutSignal(20000) })
    return response.ok
  } catch { return false }
}
/** v499：只取不记「已看过」（服务端取完即清，调用方写进正文后再 markRoleWakeSeen）。 */
export async function fetchRoleWakeInbox(roleId: string, config = readRoleWakeConfig()): Promise<RoleWakeMessage[] | null> {
  if (!roleWakeReachable(config)) return null
  try {
    const response = await fetch(`${config.url}/inbox?roleId=${encodeURIComponent(roleId)}`, { headers: { Authorization: `Bearer ${config.key}` }, signal: timeoutSignal(8000) })
    if (!response.ok) return null
    const body = await response.json() as { messages?: RoleWakeMessage[] }
    return (Array.isArray(body.messages) ? body.messages : []).filter((item) => item?.id && String(item.text || '').trim()).map((item) => ({ id: String(item.id), text: String(item.text).trim(), ts: Number(item.ts) || undefined }))
  } catch { return null }
}
export function roleWakeSeen(id: string) { return seenIds().has(id) }
export function markRoleWakeSeen(ids: readonly string[]) { if (!ids.length) return; const seen = seenIds(); for (const id of ids) seen.add(id); saveSeenIds(seen) }
/** v499：「TA 会主动来找你」开/关同步给 role-wake（关 = 服务端不再自己发；他定的事、追问不受影响）。 */
export async function setRoleWakeProactive(roleId: string, on: boolean, config = readRoleWakeConfig()): Promise<boolean> {
  if (!roleWakeReachable(config)) return false
  try {
    const response = await fetch(`${config.url}/proactive`, { method: 'POST', headers: headers(config), body: JSON.stringify({ roleId, on }), signal: timeoutSignal(10000) })
    return response.ok
  } catch { return false }
}
export async function pullRoleWakeInbox(roleId: string, config = readRoleWakeConfig()): Promise<RoleWakeMessage[]> {
  if (!roleWakeReady(config)) return []
  try {
    const response = await fetch(`${config.url}/inbox?roleId=${encodeURIComponent(roleId)}`, { headers: { Authorization: `Bearer ${config.key}` }, signal: timeoutSignal(8000) })
    if (!response.ok) return []
    const body = await response.json() as { messages?: RoleWakeMessage[] }
    const seen = seenIds(); const fresh: RoleWakeMessage[] = []
    for (const item of Array.isArray(body.messages) ? body.messages : []) {
      if (!item?.id || !String(item.text || '').trim() || seen.has(item.id)) continue
      if (isWakeSkipText(item.text)) { seen.add(item.id); continue }   // v371：他决定这次不发
      seen.add(item.id); fresh.push({ id: item.id, text: String(item.text).trim(), ts: item.ts })
    }
    saveSeenIds(seen)
    return fresh
  } catch { return [] }
}
export function roleWakeRecentSummary(messages: Array<{ role: string; text?: string }>) {
  return messages.slice(-8).map((message) => `${message.role === 'user' ? '她' : '他'}：${String(message.text || '').replace(/\s+/g, ' ').trim().slice(0, 220)}`).join('\n').slice(0, 1800)
}
