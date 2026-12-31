import { nextPersonaMessageId, updatePersonaThread, type PersonaMessage, type PersonaWindowState } from './personaWindow'

/**
 * v499 主动消息补进独立窗口正文：
 * 以前 role-wake（小心思）只在「启用唤醒」开着、且本机记过这扇窗口时才去取；取到就先记「已看过」再写，
 * 服务端取完即清空，写不进（窗口还没读出来 / 找不到）就永远丢了。推送弹到锁屏的那条，正文里没有。
 * 现在：取到的先进本机待写队列，写进正文才出队；按来源 id + 正文去重；推送本身也由 sw 记一份兜底。
 */
export type ProactiveDelivery = { personaId: string; threadId: string; text: string; ts: number; source: 'role-wake' | 'push'; wakeId?: string }

const squash = (text: string) => String(text || '').replace(/\s+/g, '').trim()

/** 同一人格的任一窗口里已经有这条（同 wakeId，或同一段正文）就算已写过。 */
export function proactiveAlreadyThere(state: PersonaWindowState, personaId: string, text: string, wakeId?: string) {
  const persona = state.personas.find((p) => p.id === personaId)
  if (!persona) return false
  const body = squash(text)
  return persona.threads.some((thread) => thread.messages.slice(-300).some((m) => m.role === 'assistant' && ((wakeId && m.wakeId === wakeId) || (body && squash(m.text) === body))))
}

/** 写进正文：按推送时间插到对应位置（一般就是末尾）；已有就不动。 */
export function deliverProactive(state: PersonaWindowState, item: ProactiveDelivery): { state: PersonaWindowState; status: 'added' | 'duplicate' | 'missing' } {
  const text = String(item.text || '').trim()
  const thread = state.personas.find((p) => p.id === item.personaId)?.threads.find((t) => t.id === item.threadId)
  if (!thread || !text) return { state, status: 'missing' }
  if (proactiveAlreadyThere(state, item.personaId, text, item.wakeId)) return { state, status: 'duplicate' }
  const createdAt = Number(item.ts) > 946684800000 ? Number(item.ts) : Date.now()
  const id = Math.max(nextPersonaMessageId(thread.messages), (thread.messageSequence || 0) + 1)
  const message: PersonaMessage = { id, role: 'assistant', text, createdAt, proactiveSource: item.source, ...(item.wakeId ? { wakeId: item.wakeId.slice(0, 120) } : {}) }
  const next = updatePersonaThread(state, item.personaId, item.threadId, (t) => {
    let at = t.messages.length
    while (at > 0 && (Number(t.messages[at - 1].createdAt) || 0) > createdAt) at--
    const messages = [...t.messages.slice(0, at), message, ...t.messages.slice(at)]
    return { ...t, messages, messageSequence: id, updatedAt: Math.max(t.updatedAt, createdAt) }
  })
  return { state: next, status: 'added' }
}

/** 本机记过的 / 当前所有窗口，都去 role-wake 取（服务端只认白名单，其余秒回空）。 */
export function personaWakeRoleIds(state: PersonaWindowState, remembered: readonly string[], limit = 16) {
  const ids = new Set(remembered)
  for (const persona of state.personas) {
    if (!persona.enabled) continue
    for (const thread of persona.threads) ids.add(`pw|${persona.id}|${thread.id}`.slice(0, 120))
  }
  return [...ids].slice(0, limit)
}

/** sw 记下的推送（只有标题=人名、正文）→ 找到对应人格和窗口：优先登记过唤醒的那扇，否则最近聊过的那扇。 */
export type PushLogEntry = { key: string; title: string; body: string; ts: number }
export function pushLogTarget(state: PersonaWindowState, entry: PushLogEntry, nameOf: (characterId: string) => string, wakeRoles: readonly string[]) {
  const title = String(entry.title || '').trim()
  if (!title || /·\s*提醒$/.test(title)) return null // 到点提醒本来就在任务里，不当消息补
  const persona = state.personas.find((p) => p.enabled && nameOf(p.characterId).trim() === title)
  if (!persona || !persona.threads.length) return null
  const registered = wakeRoles.map((id) => id.split('|')).find(([, pid, tid]) => pid === persona.id && persona.threads.some((t) => t.id === tid))
  const threadId = registered?.[2] || [...persona.threads].sort((a, b) => b.updatedAt - a.updatedAt)[0].id
  return { personaId: persona.id, threadId }
}

// ---- 本机待写队列（服务端取完即清，写进正文前先存这里）----
export type PendingWake = { roleId: string; id: string; text: string; ts: number; queuedAt: number }
const PENDING_KEY = 'roleWake.pending'
const PENDING_TTL = 14 * 86400000
const storage = () => { try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }
export function readPendingWakes(now = Date.now()): PendingWake[] {
  try {
    const raw = JSON.parse(storage()?.getItem(PENDING_KEY) || '[]')
    return (Array.isArray(raw) ? raw : []).filter((x): x is PendingWake => x && typeof x.id === 'string' && typeof x.roleId === 'string' && typeof x.text === 'string' && now - (Number(x.queuedAt) || 0) < PENDING_TTL).slice(-60)
  } catch { return [] }
}
export function writePendingWakes(items: readonly PendingWake[]) { try { storage()?.setItem(PENDING_KEY, JSON.stringify(items.slice(-60))) } catch { /* 配额不足就算了 */ } }
export function queuePendingWakes(roleId: string, items: ReadonlyArray<{ id: string; text: string; ts?: number }>, now = Date.now()) {
  const current = readPendingWakes(now)
  const seen = new Set(current.map((x) => x.id))
  for (const item of items) if (!seen.has(item.id)) { current.push({ roleId, id: item.id, text: item.text, ts: Number(item.ts) || now, queuedAt: now }); seen.add(item.id) }
  writePendingWakes(current)
  return current
}

// ---- sw 推送记录（IndexedDB weijing-sw / pushLog，sw.js 收到推送时写）----
const SW_DB = 'weijing-sw'
const SW_STORE = 'pushLog'
function openSwDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null)
      const req = indexedDB.open(SW_DB, 1)
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(SW_STORE)) req.result.createObjectStore(SW_STORE, { keyPath: 'key' }) }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch { resolve(null) }
  })
}
export async function readPushLog(): Promise<PushLogEntry[]> {
  const db = await openSwDb(); if (!db) return []
  return new Promise((resolve) => {
    try {
      const req = db.transaction(SW_STORE, 'readonly').objectStore(SW_STORE).getAll()
      req.onsuccess = () => { resolve((req.result || []).filter((x: PushLogEntry) => x && x.key && typeof x.body === 'string')); db.close() }
      req.onerror = () => { resolve([]); db.close() }
    } catch { resolve([]); db.close() }
  })
}
export async function deletePushLog(keys: readonly string[]) {
  if (!keys.length) return
  const db = await openSwDb(); if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(SW_STORE, 'readwrite'); const store = tx.objectStore(SW_STORE)
      for (const key of keys) store.delete(key)
      tx.oncomplete = () => resolve(); tx.onerror = () => resolve(); tx.onabort = () => resolve()
    } catch { resolve() }
  })
  db.close()
}
