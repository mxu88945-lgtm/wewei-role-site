/**
 * v245 安全模式 + 启动崩溃检测。
 * - 安全模式：不加载立绘、开场模板、歌词（这些是可选功能，内存大户）。
 * - iOS 内存不够时会直接杀掉网页进程，JS 来不及报错 → 用「启动未正常结束」计数：
 *   每次启动 +1，正常运行 20 秒或切到后台就清零；连续 2 次没清零 → 下次自动进安全模式。
 * key 不用 weijing.* 前缀，免得被备份带走。
 */
export const SAFE_MODE_KEY = 'wj-safe-mode'
export const BOOT_PENDING_KEY = 'wj-boot-pending'
/** v509：进安全模式时记下当时的版本；发了新版本再打开就自动退出，让新版本有机会正常跑。 */
export const SAFE_MODE_VER_KEY = 'wj-safe-mode-ver'
export const BOOT_OK_MS = 20_000
export const CRASH_BOOTS_FOR_SAFE = 2

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const storage = (): Store | null => { try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }

let cached: boolean | null = null

export function isSafeMode(): boolean {
  if (cached !== null) return cached
  const store = storage()
  let on = false
  try { on = store?.getItem(SAFE_MODE_KEY) === '1' } catch { /* ignore */ }
  try { if (typeof location !== 'undefined' && /[?&]safe=1\b/.test(location.search)) on = true } catch { /* ignore */ }
  cached = on
  return on
}

export function setSafeMode(on: boolean, store: Store | null = storage(), version = '') {
  try {
    if (on) { store?.setItem(SAFE_MODE_KEY, '1'); if (version) store?.setItem(SAFE_MODE_VER_KEY, version) }
    else { store?.removeItem(SAFE_MODE_KEY); store?.removeItem(SAFE_MODE_VER_KEY) }
  } catch { /* ignore */ }
  cached = null
}

/**
 * 启动时调用：返回这次是否因为连续异常退出而自动进了安全模式。
 * v509：安全模式是在旧版本里进的（记录的版本 ≠ 现在的版本，或老数据没记版本）→ 先退出、计数清零，给新版本一次正常启动的机会；
 * 新版本要是也连续 2 次没跑稳，照旧再进安全模式。
 */
export function noteBootStart(store: Store | null = storage(), version = ''): boolean {
  if (!store) return false
  try {
    if (version && store.getItem(SAFE_MODE_KEY) === '1' && store.getItem(SAFE_MODE_VER_KEY) !== version) {
      setSafeMode(false, store)
      store.removeItem(BOOT_PENDING_KEY)
    }
  } catch { /* ignore */ }
  let pending = 0
  try { pending = Number(store.getItem(BOOT_PENDING_KEY)) || 0 } catch { /* ignore */ }
  let auto = false
  if (pending >= CRASH_BOOTS_FOR_SAFE && store.getItem(SAFE_MODE_KEY) !== '1') { setSafeMode(true, store, version); auto = true }
  try { store.setItem(BOOT_PENDING_KEY, String(pending + 1)) } catch { /* ignore */ }
  return auto
}

export function noteBootOk(store: Store | null = storage()) {
  try { store?.removeItem(BOOT_PENDING_KEY) } catch { /* ignore */ }
}

export function reloadApp(safe?: boolean) {
  if (safe !== undefined) setSafeMode(safe)
  try { location.replace(location.pathname) } catch { location.reload() }
}

/**
 * v410 崩溃面包屑：记下最后进入的页面/阶段 + 版本（很小，只一条）。
 * iOS 内存不够直接杀进程时 JS 来不及做任何事，所以每次进页面「之前」就先写好；
 * 正常切后台标记 clean，下次启动只显示没正常结束的那一条。key 不带 weijing. 前缀，不进备份。
 */
export const BREADCRUMB_KEY = 'wj-last-stage'
export type Breadcrumb = { s: string; v: string; t: number; clean?: boolean }

export function readBreadcrumb(store: Store | null = storage()): Breadcrumb | null {
  try {
    const raw = store?.getItem(BREADCRUMB_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Breadcrumb
    return parsed && typeof parsed.s === 'string' ? parsed : null
  } catch { return null }
}

let currentVersion = ''
export function setBreadcrumbVersion(version: string) { currentVersion = version }

export function noteStage(stage: string, store: Store | null = storage()) {
  try { store?.setItem(BREADCRUMB_KEY, JSON.stringify({ s: stage.slice(0, 40), v: currentVersion, t: Date.now() })) } catch { /* ignore */ }
}

export function markBreadcrumbClean(clean: boolean, store: Store | null = storage()) {
  const crumb = readBreadcrumb(store)
  if (!crumb || Boolean(crumb.clean) === clean) return
  try { store?.setItem(BREADCRUMB_KEY, JSON.stringify({ ...crumb, clean })) } catch { /* ignore */ }
}

const STAGE_LABELS: Record<string, string> = { home: '首页', more: '设置', settings: '应用设置', chat: '聊天', 'persona-window': '人格窗口', memory: '长记忆', 'memory-list': '记忆库', 'memory-tables': '表格记忆', 'memory-api': '记忆 API', api: 'API 连接', model: '模型设置', preset: '模型预设', worldbook: '全局世界书', identity: '用户身份', trash: '回收站', help: '使用说明', appearance: '外观', font: '字体', phone: '小手机', characters: '角色库', 'story-projects': '剧本项目', 'workshop-copilot': 'AI 工坊助手', boot: '启动中' }
export function stageLabel(stage: string) {
  const [page, sub] = stage.split(':')
  return (STAGE_LABELS[page] || page) + (sub ? `·${sub}` : '')
}

/**
 * v410 安全模式里的「检查更新」：不用进设置。更新并注销 Service Worker、清掉页面缓存、带参数重新打开。数据都在 IndexedDB/localStorage，不受影响。
 * v509：以前更新完还卡在安全模式（开关没清），顶条一直在、像没更新成功。现在更新时一起退出安全模式、启动计数清零；
 * 新版本要是还连续打不开，会自动再进安全模式。
 */
export async function safeUpdate() {
  setSafeMode(false)
  noteBootOk()
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations()
      await Promise.all(registrations.map(async (registration) => { try { await registration.update() } catch { /* offline */ } try { await registration.unregister() } catch { /* ignore */ } }))
    }
    if (typeof caches !== 'undefined') {
      const names = await caches.keys()
      await Promise.all(names.filter((name) => name.startsWith('weijing-')).map((name) => caches.delete(name)))
    }
  } catch { /* still reload */ }
  try { location.replace(`${location.pathname}?_refresh=${Date.now()}`) } catch { location.reload() }
}
