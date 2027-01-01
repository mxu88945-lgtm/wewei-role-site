const CACHE_NAME = 'weijing-shell-v503'
const APP_ROOT = '/wewei-role-site/'
// v218：布丁来信的两张布丁狗图，安装时先放进缓存，离线也能显示。
// v239：谢聿衡 Q 版立绘 9 张表情也先缓存，换表情离线也不白。
const SPRITE_MOODS = ['cold', 'happy', 'shy', 'love', 'smug', 'angry', 'sad', 'cry', 'surprised']
const PRECACHE = ['pudding-dog.svg', ...SPRITE_MOODS.map((mood) => `sprites/xieyuheng/xie_${mood}.webp`)].map((name) => `${APP_ROOT}${name}`)

async function rememberResponse(key, response) {
  if (!response.ok) return
  try {
    const cache = await caches.open(CACHE_NAME)
    await cache.put(key, response.clone())
  } catch {
    // A full or unavailable cache must never hide a successful network reply.
  }
}

// v373：启动慢/白屏的主因——以前新版 sw 激活时把旧缓存整个删掉（连同外壳和 JS/CSS），
// 新缓存里只有立绘；下一次打开要从 GitHub 重新下 ~2MB 才出画面，网络慢时就是长时间白屏。
// 现在安装时就把新版外壳 + 它引用的 assets 下好（有超时），下不到就把旧外壳和旧 assets 搬进新缓存，
// 保证激活后打开永远有一套完整的本地外壳。
const INSTALL_FETCH_TIMEOUT_MS = 60000
const ASSET_PATTERN = new RegExp(`${APP_ROOT}assets/[^"'\\s)>]+`, 'g')
const shellAssets = (html) => Array.from(new Set(html.match(ASSET_PATTERN) || []))

function fetchWithTimeout(input, ms, init = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer))
}

async function cacheAssets(cache, urls, ms) {
  let complete = true
  await Promise.all(urls.map(async (url) => {
    try {
      if (await cache.match(url)) return
      const old = await caches.match(url)
      if (old) { await cache.put(url, old); return }
      const response = await fetchWithTimeout(url, ms)
      if (!response.ok) { complete = false; return }
      await cache.put(url, response)
    } catch { complete = false }
  }))
  return complete
}

async function installShell(cache) {
  try {
    const response = await fetchWithTimeout(APP_ROOT, INSTALL_FETCH_TIMEOUT_MS, { cache: 'no-store' })
    if (response.ok) {
      const html = await response.clone().text()
      if (await cacheAssets(cache, shellAssets(html), INSTALL_FETCH_TIMEOUT_MS)) {
        await cache.put(APP_ROOT, response)
        return
      }
    }
  } catch {
    // fall through to the previous shell
  }
  const previous = await caches.match(APP_ROOT)
  if (!previous) return
  const html = await previous.clone().text()
  await cacheAssets(cache, shellAssets(html), INSTALL_FETCH_TIMEOUT_MS)
  await cache.put(APP_ROOT, previous)
}

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    await Promise.all([
      cache.addAll(PRECACHE).catch(() => undefined),
      installShell(cache).catch(() => undefined),
    ])
    // Precache is best effort: a failed fetch must never block the new worker.
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((key) => key.startsWith('weijing-') && key !== CACHE_NAME).map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

// v297：人格窗口的到点提醒和 TA 主动发来的话，App 关着也弹通知。
self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch { data = { body: event.data ? event.data.text() : '' } }
  event.waitUntil(Promise.all([
    self.registration.showNotification(data.title || '惟境', { body: data.body || '', tag: data.tag || undefined, data: { url: data.url || APP_ROOT }, icon: `${APP_ROOT}apple-touch-icon.png`, badge: `${APP_ROOT}apple-touch-icon.png` }),
    rememberPush(data),
  ]))
})

// v499：推送弹到锁屏的同时记一份（IndexedDB weijing-sw/pushLog），App 打开时补进对应独立窗口正文——不点通知也不会丢。
function openPushDb() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open('weijing-sw', 1)
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('pushLog')) req.result.createObjectStore('pushLog', { keyPath: 'key' }) }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch { resolve(null) }
  })
}
async function rememberPush(data) {
  try {
    const body = String(data.body || '').trim()
    if (!body) return
    const ts = Date.now()
    const entry = { key: `${ts}-${Math.random().toString(36).slice(2, 8)}`, title: String(data.title || ''), body: body.slice(0, 4000), ts }
    const db = await openPushDb()
    if (db) await new Promise((resolve) => { try { const tx = db.transaction('pushLog', 'readwrite'); tx.objectStore('pushLog').put(entry); tx.oncomplete = resolve; tx.onerror = resolve; tx.onabort = resolve } catch { resolve() } })
    if (db) db.close()
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of list) client.postMessage({ type: 'weijing-push' })
  } catch { /* 记不下也不影响通知 */ }
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = event.notification.data?.url || APP_ROOT
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of list) if ('focus' in client) return client.focus()
    return self.clients.openWindow(url)
  })())
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

// v255：启动秒开。以前每个文件都 no-store 走网络，每次启动要从 GitHub 重下 1.8MB 才出画面。
// 现在：带哈希的 assets/* 永不改名 → 先用缓存；页面本身先等网络 1.5 秒，等不到就用上次的缓存，
// 网络回来后照样写进缓存，下次启动就是新版（发版仍靠 CACHE_NAME 换代 + SKIP_WAITING 刷新）。
const SHELL_NETWORK_WAIT_MS = 1500
const isHashedAsset = (url) => url.pathname.startsWith(`${APP_ROOT}assets/`)

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // v369：frost-test.html 这类独立诊断页不是 App 外壳——不能被存成 APP_ROOT，否则下次打开惟境就成了测试页。
  const standalonePage = /\.html$/i.test(url.pathname) && !url.pathname.endsWith('/index.html')
  if (request.mode === 'navigate' && !standalonePage) {
    // v373：网络上的新外壳只有在它的 JS/CSS 都已经在本机时才拿来用；否则先用本机旧外壳秒开，
    // 后台把新 assets 下好再换外壳，下次打开就是新版。永远不让“新外壳 + 没下好的 2MB 脚本”卡白屏。
    const network = fetch(request, { cache: 'no-store' }).then(async (response) => {
      if (!response.ok) return { response, ready: false }
      const html = await response.clone().text()
      const cache = await caches.open(CACHE_NAME)
      const urls = shellAssets(html)
      const ready = (await Promise.all(urls.map((u) => caches.match(u)))).every(Boolean)
      return { response, ready, html, cache, urls }
    })
    event.waitUntil((async () => {
      try {
        const result = await network
        if (!result.response.ok) return
        if (result.ready || await cacheAssets(result.cache, result.urls, INSTALL_FETCH_TIMEOUT_MS)) await rememberResponse(APP_ROOT, result.response)
      } catch {
        // offline: keep the cached shell
      }
    })())
    event.respondWith((async () => {
      const cached = await caches.match(APP_ROOT)
      if (!cached) {
        try { return (await network).response.clone() } catch { return Response.error() }
      }
      const timeout = new Promise((resolve) => setTimeout(() => resolve(null), SHELL_NETWORK_WAIT_MS))
      try {
        const fresh = await Promise.race([network, timeout])
        return fresh && fresh.response.ok && fresh.ready ? fresh.response.clone() : cached
      } catch {
        return cached
      }
    })())
    return
  }

  if (isHashedAsset(url)) {
    event.respondWith((async () => {
      const cached = await caches.match(request)
      if (cached) return cached
      const response = await fetch(request)
      await rememberResponse(request, response)
      return response
    })())
    return
  }

  event.respondWith((async () => {
    const cached = await caches.match(request)
    try {
      // v373：有本机副本时网络最多等 4 秒（图标、manifest、立绘），网络挂住不再拖着页面。
      const response = cached
        ? await Promise.race([fetch(request, { cache: 'no-store' }), new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000))])
        : await fetch(request, { cache: 'no-store' })
      if (url.pathname.startsWith(APP_ROOT)) await rememberResponse(request, response)
      return response
    } catch {
      return cached || Response.error()
    }
  })())
})
