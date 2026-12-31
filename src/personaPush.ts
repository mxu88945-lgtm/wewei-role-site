import { getPersonaState, hydratePersonaStore, setPersonaState } from './personaWindowStore'
import { taskIsActive } from './personaTasks'
import { stripGuardTags } from './personaGate'
import { fetchRoleWakeInbox, isWakeSkipText, markRoleWakeSeen, readRoleWakeConfig, roleWakeReachable, roleWakeReady, roleWakeSeen, setRoleWakeProactive, syncRoleWake, WAKE_PUSH_RULE, type WakePackage } from './roleWake'
import { deletePushLog, deliverProactive, personaWakeRoleIds, pushLogTarget, queuePendingWakes, readPendingWakes, readPushLog, writePendingWakes } from './wakeDelivery'

/**
 * v297 手机推送（人格窗口）：到点提醒和「TA 主动来找你」都交给 Cloudflare 上的小服务器（和顾祁砚共用一台）。
 * App 被 iPhone 冻住或关掉也能响。设备号、开关只存在这台手机的 localStorage，不进备份和云同步。
 */
export const PUSH_BASE = 'https://push.zhouweiweihome.top'
const ON_KEY = 'weijing.push.on'
const DEVICE_KEY = 'weijing.push.device'
const PROACTIVE_KEY = 'weijing.push.proactive'
const APP_URL = () => (typeof location === 'undefined' ? '' : location.origin + '/wewei-role-site/')

const storage = () => { try { return window.localStorage } catch { return null } }
export const pushOn = () => storage()?.getItem(ON_KEY) === '1'
export function pushProactivePerDay() { const raw = storage()?.getItem(PROACTIVE_KEY); return raw == null ? 3 : Math.max(0, Math.min(6, Number(raw) || 0)) }
export function pushSupported() { return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window }
export function pushStandalone() { return typeof window !== 'undefined' && ((navigator as unknown as { standalone?: boolean }).standalone === true || Boolean(window.matchMedia?.('(display-mode: standalone)').matches)) }

function device() {
  const store = storage()
  let id = store?.getItem(DEVICE_KEY) || ''
  if (!id) {
    const bytes = new Uint8Array(24); crypto.getRandomValues(bytes)
    id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    store?.setItem(DEVICE_KEY, id)
  }
  return id
}
/** role-wake 只在推送已开启时读取现有 device，关闭时绝不生成新设备号。 */
export function pushDeviceId() { return pushOn() ? device() : '' }
export function pushAppUrl() { return APP_URL() }
/** v373：服务器挂住不回时（域名实名/解析问题会这样）别让请求一直吊着。 */
function timeoutSignal(ms: number): AbortSignal | undefined {
  if (typeof AbortController === 'undefined') return undefined
  const controller = new AbortController()
  setTimeout(() => controller.abort(), ms)
  return controller.signal
}
async function post<T = unknown>(path: string, data: Record<string, unknown>): Promise<T> {
  const res = await fetch(PUSH_BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ device: device(), ...data }), signal: timeoutSignal(20000) })
  if (!res.ok) throw new Error('推送服务 ' + res.status)
  return res.json() as Promise<T>
}
function keyBytes(b64: string) { let s = b64.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const raw = atob(s); return Uint8Array.from(raw, (c) => c.charCodeAt(0)) }

export function pushStatus(): string {
  if (!pushSupported()) return pushStandalone() ? '这台设备不支持网页推送（iOS 需 16.4 以上）' : '先把惟境添加到主屏幕，从主屏幕打开再开启'
  if (Notification.permission === 'denied') return '通知被拒绝了：到 iPhone 设置 → 通知 → 惟境 里打开'
  return pushOn() ? '已开启：App 关着也会响' : '提醒到点、TA 想找你时，App 关着也能收到'
}

export async function enablePush(): Promise<string> {
  if (pushOn()) { await post('/test', { title: personaName() || '惟境', body: '我在。以后到点就这样叫你。', url: APP_URL() }); return '测试推送发出去了' }
  if (!pushSupported()) return pushStatus()
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return '没拿到通知权限'
  const reg = await navigator.serviceWorker.ready
  const { publicKey } = await (await fetch(PUSH_BASE + '/vapid')).json() as { publicKey: string }
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) })
  await post('/subscribe', { subscription: sub.toJSON() })
  storage()?.setItem(ON_KEY, '1')
  syncPushTasks(true); syncPushContext()
  return '🔔 手机通知开好了'
}

export function setPushProactive(perDay: number) { storage()?.setItem(PROACTIVE_KEY, String(Math.max(0, Math.min(6, Math.round(perDay) || 0)))); syncPushContext(); void syncRoleWakeProactive(true) }

const personaName = () => contextBuilder?.()?.name || ''

/** 全部人格、全部窗口里还没到点的任务，整体同步给服务器（完成/取消/删掉的自然就没了）。 */
let lastJobsKey = ''
export function syncPushTasks(force = false) {
  if (!pushOn()) return
  const now = Date.now()
  const jobs = getPersonaState().personas.flatMap((persona) => !persona.enabled ? [] : persona.threads.flatMap((thread) => (thread.tasks || [])
    .filter((task) => taskIsActive(task) && task.firedAt === undefined && task.dueAt > now)
    .map((task) => ({ id: `w:${task.id}`.slice(0, 80), at: task.dueAt, title: `${namesById.get(persona.characterId) || '惟境'} · 提醒`, body: task.text }))))
    .sort((a, b) => a.at - b.at).slice(0, 60)
  const key = JSON.stringify(jobs)
  if (!force && key === lastJobsKey) return
  lastJobsKey = key
  void post('/sync', { jobs, url: APP_URL() }).catch(() => { lastJobsKey = '' })
}

/** 人格窗口页登记：怎么拼当前人格的系统提示与最近聊天。 */
export type PushContext = { name: string; personaId: string; threadId: string; system: string; recent: string; wake?: { pkg: WakePackage; lastUserAt: number } }
let contextBuilder: (() => PushContext | null) | null = null
const namesById = new Map<string, string>()
export function registerPushContext(builder: (() => PushContext | null) | null, names?: Array<[string, string]>) {
  contextBuilder = builder
  if (names) for (const [id, name] of names) namesById.set(id, name)
}
export function syncPushContext() {
  if (!pushOn()) return
  let ctx: PushContext | null = null
  try { ctx = contextBuilder?.() || null } catch (error) { console.warn('推送上下文拼装失败', error) }
  const perDay = pushProactivePerDay()
  if (!ctx) { if (!perDay) void post('/context', { perDay: 0 }).catch(() => undefined); return }
  // v371：推送服务的提示词改不到，至少在 system 末尾加「自己醒着时怎么说话」（禁客服腔、看时间；不给 [不发]）
  void post('/context', { perDay, system: `${ctx.system.slice(0, 16000 - WAKE_PUSH_RULE.length - 2)}\n\n${WAKE_PUSH_RULE}`, recent: ctx.recent.slice(-5000), name: ctx.name, conv: `${ctx.personaId}|${ctx.threadId}`, url: APP_URL() }).catch(() => undefined)
}

/** 回到 App：把 TA 在你不在时发的消息放回原来那扇窗口。 */
let pulling = false
export async function pullPushInbox() {
  if (!pushOn() || pulling) return
  pulling = true
  try {
    const { messages } = await post<{ messages?: Array<{ id: string; conv: string; text: string; ts: number }> }>('/inbox', {})
    if (!messages?.length) return
    await hydratePersonaStore()
    const done: string[] = []
    setPersonaState((state) => {
      let next = state
      for (const item of messages) {
        const [personaId, threadId] = String(item.conv || '').split('|')
        const text = stripGuardTags(String(item.text || '')).trim()
        if (isWakeSkipText(text)) { done.push(item.id); continue }
        // v499：sw 兜底已经写过同一段话就不重复（按正文去重）
        const result = deliverProactive(next, { personaId, threadId, text, ts: item.ts || Date.now(), source: 'push', wakeId: `push:${item.id}` })
        if (result.status === 'missing') continue
        next = result.state
        done.push(item.id)
      }
      return next
    })
    if (done.length) await post('/ack', { ids: done })
  } catch (error) { console.warn('推送收件失败', error) }
  finally { pulling = false }
}

/**
 * v318 小心思（role-wake）接人格窗口：聊完后把当前窗口的人设与最近聊天同步过去；
 * 回到前台时把 TA 决定发的话放回原来那扇窗口。只认「小心思」自己的开关，不依赖手机通知。
 */
const WAKE_ROLES_KEY = 'roleWake.personaRoles'
const wakeRoleId = (personaId: string, threadId: string) => `pw|${personaId}|${threadId}`.slice(0, 120)
const readWakeRoles = (): string[] => { try { const v = JSON.parse(storage()?.getItem(WAKE_ROLES_KEY) || '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(-6) : [] } catch { return [] } }
let lastWakeKey = ''
export function syncPersonaRoleWake() {
  const config = readRoleWakeConfig()
  if (!roleWakeReady(config)) return
  let ctx: PushContext | null = null
  try { ctx = contextBuilder?.() || null } catch { return }
  if (!ctx) return
  const persona = getPersonaState().personas.find((p) => p.id === ctx!.personaId)
  const thread = persona?.threads.find((t) => t.id === ctx!.threadId)
  const last = thread?.messages[thread.messages.length - 1]
  if (!thread || !last || last.role !== 'assistant') return
  const lastUser = [...thread.messages].reverse().find((m) => m.role === 'user')
  const roleId = wakeRoleId(ctx.personaId, ctx.threadId)
  const proactive = pushProactivePerDay() > 0
  const key = `${roleId}#${last.id}#${proactive ? 1 : 0}`
  if (key === lastWakeKey) return
  lastWakeKey = key
  const deviceId = pushOn() ? device() : ''
  void syncRoleWake({ roleId, roleName: ctx.name, personaSummary: ctx.system, recentSummary: ctx.recent, lastChatAt: lastUser?.createdAt || last.createdAt || Date.now(), proactive, ...(deviceId ? { pushDevice: deviceId, pushUrl: APP_URL() } : {}), ...(ctx.wake ? { wake: ctx.wake.pkg, ...(ctx.wake.lastUserAt ? { lastUserAt: ctx.wake.lastUserAt } : {}) } : {}) }, config)
    .then((ok) => {
      if (!ok) { lastWakeKey = ''; return }
      const roles = readWakeRoles().filter((id) => id !== roleId)
      try { storage()?.setItem(WAKE_ROLES_KEY, JSON.stringify([...roles, roleId].slice(-6))) } catch { /* ignore */ }
    })
}
/** v499：「TA 会主动来找你」关着就让 role-wake 别再自己发（本机记过的窗口都告诉一遍；同一个值本次打开只发一次）。 */
let proactiveSentKey = ''
export async function syncRoleWakeProactive(force = false) {
  const config = readRoleWakeConfig()
  if (!roleWakeReachable(config)) return
  const on = pushProactivePerDay() > 0
  const roles = readWakeRoles()
  const key = `${on ? 1 : 0}|${roles.join(',')}`
  if (!roles.length || (!force && key === proactiveSentKey)) return
  proactiveSentKey = key
  const results = await Promise.all(roles.map((roleId) => setRoleWakeProactive(roleId, on, config)))
  if (results.some((ok) => !ok)) proactiveSentKey = ''
}

/** v499：把待写队列写进正文；写进去（或已经有了）才出队。窗口暂时找不到的留着下次再试。 */
function flushPendingWakes() {
  const pending = readPendingWakes()
  if (!pending.length) return 0
  const left: typeof pending = []
  const written: string[] = []
  setPersonaState((state) => {
    let next = state
    for (const item of pending) {
      const [, personaId, threadId] = item.roleId.split('|')
      const text = stripGuardTags(item.text).trim()
      if (isWakeSkipText(text)) { written.push(item.id); continue }
      const result = deliverProactive(next, { personaId, threadId, text, ts: item.ts, source: 'role-wake', wakeId: item.id })
      if (result.status === 'missing') { left.push(item); continue }
      next = result.state
      written.push(item.id)
    }
    return next
  })
  writePendingWakes(left)
  markRoleWakeSeen(written)
  return written.length
}

let wakePulling = false
/** 回到前台 / 启动：去 role-wake 取每扇窗口的消息。只要地址和密钥在就取，不看「启用唤醒」开关。 */
export async function pullPersonaRoleWake() {
  const config = readRoleWakeConfig()
  if (wakePulling) return
  wakePulling = true
  try {
    await hydratePersonaStore()
    if (roleWakeReachable(config)) {
      for (const roleId of personaWakeRoleIds(getPersonaState(), readWakeRoles())) {
        const incoming = await fetchRoleWakeInbox(roleId, config)
        if (!incoming?.length) continue
        queuePendingWakes(roleId, incoming.filter((item) => !roleWakeSeen(item.id)))
        if (!readWakeRoles().includes(roleId)) { try { storage()?.setItem(WAKE_ROLES_KEY, JSON.stringify([...readWakeRoles(), roleId].slice(-6))) } catch { /* ignore */ } }
      }
    }
    flushPendingWakes()
  } catch (error) { console.warn('小心思收件失败', error) }
  finally { wakePulling = false }
}

/** v499：sw 收到推送时记下的那份（标题=他的名字）。别的路取不到时（没填唤醒密钥、服务端已清空）也能补进正文。 */
let namesProvider: (() => Array<[string, string]>) | null = null
let pushLogBusy = false
export async function applyPushLog() {
  if (pushLogBusy) return
  pushLogBusy = true
  try {
    await hydratePersonaStore()
    const entries = await readPushLog()
    if (!entries.length) return
    const names = new Map<string, string>([...namesById, ...(namesProvider?.() || [])])
    const done: string[] = []
    const now = Date.now()
    setPersonaState((state) => {
      let next = state
      for (const entry of [...entries].sort((a, b) => a.ts - b.ts)) {
        const target = pushLogTarget(next, entry, (id) => names.get(id) || '', readWakeRoles())
        const text = stripGuardTags(String(entry.body || '')).trim()
        if (!target || !text || isWakeSkipText(text)) { if (!target && now - entry.ts < 7 * 86400000 && !/·\s*提醒$/.test(entry.title)) continue; done.push(entry.key); continue }
        const result = deliverProactive(next, { ...target, text, ts: entry.ts, source: 'push' })
        if (result.status === 'missing') continue
        next = result.state
        done.push(entry.key)
      }
      return next
    })
    await deletePushLog(done)
  } catch (error) { console.warn('推送记录补写失败', error) }
  finally { pushLogBusy = false }
}

/** 先走带编号的两条路（role-wake / 推送收件箱），最后用 sw 记录兜底（按正文去重，不会重复）。 */
export async function collectProactiveMessages() {
  await Promise.all([pullPushInbox(), pullPersonaRoleWake()])
  await applyPushLog()
}

let started = false
/** App 启动时调一次：状态变了就同步任务，切到后台时同步上下文，回到前台收消息。 */
export function startPersonaPush(subscribe: (listener: () => void) => () => void, names?: () => Array<[string, string]>) {
  if (names) namesProvider = names
  if (started || typeof document === 'undefined') return
  started = true
  let timer: ReturnType<typeof setTimeout> | null = null
  let wakeTimer: ReturnType<typeof setTimeout> | null = null
  subscribe(() => {
    if (timer) clearTimeout(timer); timer = setTimeout(() => syncPushTasks(), 1500)
    if (wakeTimer) clearTimeout(wakeTimer); wakeTimer = setTimeout(() => syncPersonaRoleWake(), 4000)
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden) { syncPushTasks(); syncPushContext(); syncPersonaRoleWake() } else { void collectProactiveMessages() } })
  window.addEventListener('pagehide', () => { syncPushContext(); syncPersonaRoleWake() })
  // v499：sw 收到推送时（App 开着）立刻补；启动早一点先补一次，9 秒后再全量取一次
  try { navigator.serviceWorker?.addEventListener('message', (event) => { if (event.data?.type === 'weijing-push') setTimeout(() => void collectProactiveMessages(), 1500) }) } catch { /* ignore */ }
  setTimeout(() => { void applyPushLog() }, 2500)
  setTimeout(() => { syncPushTasks(true); void collectProactiveMessages(); void syncRoleWakeProactive() }, 9000)
}
