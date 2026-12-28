/**
 * v464 云备份：QQ 邮箱验证码登录 + 分块上传到她自己的 Cloudflare（sync.zhouweiweihome.top，KV）。
 * 和本机「导出完整备份」不同：不拼整个大 JSON，一个键一个键切成 ≤3MB 的块传，传完就丢，iPhone 不会因为内存被杀。
 * 登录凭证存 localStorage 的 wjcloud.*（不以 weijing. 开头，所以不会进备份）。
 */
import { DURABLE_KEYS, stripSecrets, type BackupFile } from './backupStore'
import { durableGet, durableKeys } from './persistentStore'
import { FILM_BACKUP_KEY, filmGalleryGet, filmGalleryKeys, sanitizeFilmGalleries } from './filmGallery'

export const CLOUD_BASE = 'https://sync.zhouweiweihome.top'
const TOKEN_KEY = 'wjcloud.token'
const EMAIL_KEY = 'wjcloud.email'
export const CLOUD_CHUNK_CHARS = 3_000_000

export type CloudBackupEntry = { id: string; createdAt: string; keys: number; chunks: number; size: number; device?: string; withKeys?: boolean; scope?: CloudScope }
/** v467 light = 只备独立窗口 + 小手机 + 设置（长剧情会话不传）；full = 整份。 */
export type CloudScope = 'light' | 'full'
/** v467 light 备份里留下的会话：小手机群聊 / 私聊（带 phone 字段）。 */
export const isPhoneConversation = (item: unknown) => Boolean(item && typeof item === 'object' && (item as { phone?: unknown }).phone)
const LIGHT_SKIP = new Set(['weijing.conversationTrash', 'weijing.memoryCleanupSnapshot'])
type Segment = [key: string, part: number, length: number]

export const cloudToken = () => { try { return localStorage.getItem(TOKEN_KEY) || '' } catch { return '' } }
export const cloudEmail = () => { try { return localStorage.getItem(EMAIL_KEY) || '' } catch { return '' } }
const setSession = (token: string, email: string) => { localStorage.setItem(TOKEN_KEY, token); localStorage.setItem(EMAIL_KEY, email) }
export const clearCloudSession = () => { try { localStorage.removeItem(TOKEN_KEY) } catch { /* ignore */ } }

async function call<T>(path: string, init: RequestInit = {}, fetcher: typeof fetch = fetch): Promise<T> {
  const token = cloudToken()
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> || {}) }
  if (token) headers.authorization = `Bearer ${token}`
  let response: Response
  try { response = await fetcher(`${CLOUD_BASE}${path}`, { ...init, headers }) } catch { throw new Error('连不上云端（网络或 VPN？）') }
  const text = await response.text()
  let data: unknown = text
  if ((response.headers.get('content-type') || '').includes('json')) { try { data = JSON.parse(text) } catch { /* keep text */ } }
  if (!response.ok) {
    if (response.status === 401) clearCloudSession()
    const message = data && typeof data === 'object' && 'error' in data ? String((data as { error: unknown }).error) : `云端出错（${response.status}）`
    throw Object.assign(new Error(message), { status: response.status })
  }
  return data as T
}

export const requestCloudCode = (email: string, fetcher?: typeof fetch) => call<{ ok: true }>('/auth/request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email.trim() }) }, fetcher)
export async function verifyCloudCode(email: string, code: string, fetcher?: typeof fetch) {
  const result = await call<{ token: string; email: string }>('/auth/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email.trim(), code: code.trim() }) }, fetcher)
  setSession(result.token, result.email)
  return result.email
}
export async function cloudLogout(fetcher?: typeof fetch) { try { await call('/auth/logout', { method: 'POST' }, fetcher) } catch { /* 本机照样退出 */ } clearCloudSession() }
export const listCloudBackups = async (fetcher?: typeof fetch) => (await call<{ backups: CloudBackupEntry[] }>('/backups', {}, fetcher)).backups
export const deleteCloudBackup = (id: string, fetcher?: typeof fetch) => call(`/backup/${id}`, { method: 'DELETE' }, fetcher)

/** 把数据切成块：小键拼在一起，大键切开。每块 = 一行 JSON 头 {"s":[[键,第几段,长度],…]} + 换行 + 原文拼接。 */
export function planChunks(data: Record<string, string>, limit = CLOUD_CHUNK_CHARS) {
  const chunks: Array<{ segments: Segment[]; size: number }> = []
  let current: { segments: Segment[]; size: number } = { segments: [], size: 0 }
  const flush = () => { if (current.segments.length) chunks.push(current); current = { segments: [], size: 0 } }
  for (const key of Object.keys(data).sort()) {
    const total = data[key].length
    let offset = 0, part = 0
    do {
      if (limit - current.size <= 0) flush()
      const room = limit - current.size
      const length = Math.min(room, total - offset)
      current.segments.push([key, part, length])
      current.size += length
      offset += length; part += 1
      if (current.size >= limit) flush()
    } while (offset < total)
  }
  flush()
  return chunks
}

/** 按 planChunks 的顺序切出每块的正文（各键的 offset 依次推进）。 */
export function chunkBodies(data: Record<string, string>, plan = planChunks(data)) {
  const offsets: Record<string, number> = {}
  return plan.map(({ segments }) => {
    let raw = JSON.stringify({ s: segments }) + '\n'
    for (const [key, , length] of segments) {
      const start = offsets[key] || 0
      raw += data[key].slice(start, start + length)
      offsets[key] = start + length
    }
    return raw
  })
}

/** 把下载回来的块拼回 { 键: 原文 }。 */
export function assembleChunks(bodies: string[]) {
  const parts: Record<string, string[]> = {}
  for (const body of bodies) {
    const cut = body.indexOf('\n')
    if (cut < 0) throw new Error('云端备份有一块坏了')
    const segments = (JSON.parse(body.slice(0, cut)) as { s: Segment[] }).s
    let offset = cut + 1
    for (const [key, part, length] of segments) {
      ;(parts[key] ||= [])[part] = body.slice(offset, offset + length)
      offset += length
    }
  }
  return Object.fromEntries(Object.entries(parts).map(([key, list]) => [key, list.join('')]))
}

export async function uploadCloudBackup(data: Record<string, string>, meta: { withKeys: boolean; device?: string }, onProgress?: (done: number, total: number) => void, fetcher?: typeof fetch) {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  const plan = planChunks(data)
  const offsets: Record<string, number> = {}
  let size = 0
  onProgress?.(0, plan.length)
  for (let index = 0; index < plan.length; index += 1) {
    // 一块一块现切现传，不把所有块同时放在内存里
    let raw = JSON.stringify({ s: plan[index].segments }) + '\n'
    for (const [key, , length] of plan[index].segments) {
      const start = offsets[key] || 0
      raw += data[key].slice(start, start + length)
      offsets[key] = start + length
    }
    size += raw.length
    await call(`/backup/${id}/chunk/${index}`, { method: 'PUT', headers: { 'content-type': 'text/plain; charset=utf-8' }, body: raw }, fetcher)
    onProgress?.(index + 1, plan.length)
  }
  const result = await call<{ backups: CloudBackupEntry[] }>(`/backup/${id}/commit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chunks: plan.map((_, i) => i), keyCount: Object.keys(data).length, size, createdAt: new Date().toISOString(), device: meta.device || '', withKeys: meta.withKeys }) }, fetcher)
  return { id, backups: result.backups }
}

export async function downloadCloudBackup(id: string, onProgress?: (done: number, total: number) => void, fetcher?: typeof fetch): Promise<BackupFile> {
  const manifest = await call<{ chunks: number[]; createdAt?: string }>(`/backup/${id}`, {}, fetcher)
  const bodies: string[] = []
  onProgress?.(0, manifest.chunks.length)
  for (const index of manifest.chunks) {
    bodies.push(await withRetry(() => call<string>(`/backup/${id}/chunk/${index}`, {}, fetcher)))
    onProgress?.(bodies.length, manifest.chunks.length)
  }
  return { format: 'weijing-backup', version: 1, createdAt: manifest.createdAt || '', data: assembleChunks(bodies) }
}

/**
 * v464b 一边序列化一边切块：输出和 JSON.stringify 完全一样，但只往下拆到第 4 层，
 * 不先生成整段大字符串（她 iPhone 上「正在整理数据…」时就被杀了）。redact = 把 apiKey 字符串写成 ""。
 */
export function* jsonPieces(value: unknown, redact: boolean, depth = 0): Generator<string> {
  const plain = value !== null && typeof value === 'object' && typeof (value as { toJSON?: unknown }).toJSON !== 'function'
  if (!plain || depth >= 4) {
    const text = JSON.stringify(redact && plain ? stripSecrets(value) : value)
    yield text === undefined ? 'null' : text
    return
  }
  if (Array.isArray(value)) {
    yield '['
    for (let i = 0; i < value.length; i += 1) {
      if (i) yield ','
      const item = value[i]
      if (item === undefined || typeof item === 'function' || typeof item === 'symbol') yield 'null'
      else yield* jsonPieces(item, redact, depth + 1)
    }
    yield ']'
    return
  }
  yield '{'
  let first = true
  for (const [field, child] of Object.entries(value as Record<string, unknown>)) {
    if (child === undefined || typeof child === 'function' || typeof child === 'symbol') continue
    yield `${first ? '' : ','}${JSON.stringify(field)}:`
    first = false
    if (redact && field === 'apiKey' && typeof child === 'string') yield '""'
    else yield* jsonPieces(child, redact, depth + 1)
  }
  yield '}'
}

/** 攒满一块就 PUT 出去；同一块里同一个键连续的片段合成一段。 */
export class ChunkWriter {
  private text = ''
  private segments: Segment[] = []
  private parts: Record<string, number> = {}
  index = 0
  size = 0
  constructor(private put: (index: number, body: string) => Promise<void>, private limit = CLOUD_CHUNK_CHARS) {}
  async write(key: string, piece: string) {
    let rest = piece
    do {
      if (this.text.length >= this.limit) await this.flush()
      const take = rest.slice(0, this.limit - this.text.length)
      rest = rest.slice(take.length)
      const last = this.segments[this.segments.length - 1]
      if (last && last[0] === key) last[2] += take.length
      else { this.segments.push([key, this.parts[key] = (this.parts[key] ?? -1) + 1, take.length]) }
      this.text += take
    } while (rest.length)
  }
  /** 空值的键也要留一段，恢复时才知道它存在。 */
  touch(key: string) { if (!(key in this.parts)) { this.segments.push([key, this.parts[key] = 0, 0]) } }
  async flush() {
    if (!this.segments.length) return
    const body = JSON.stringify({ s: this.segments }) + '\n' + this.text
    this.text = ''; this.segments = []
    this.size += body.length
    await this.put(this.index, body)
    this.index += 1
  }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * 逐键产出整份备份：[键, 片段]。片段按顺序拼起来 = 原来 collectBackupData 里那个键的字符串（再按需去掉 apiKey）。
 * 来源：本机 localStorage → IndexedDB（逐键读，App 内存里有的用内存里的）→ 胶片图（逐角色）。
 */
export async function* backupPieces(live: Record<string, unknown>, redact: boolean, onKey?: (index: number, total: number) => void, scope: CloudScope = 'full'): AsyncGenerator<[string, string]> {
  const localKeys: string[] = []
  for (let i = 0; i < localStorage.length; i += 1) { const key = localStorage.key(i); if (key?.startsWith('weijing.')) localKeys.push(key) }
  const dbKeys = (await durableKeys()).filter((key) => key !== 'weijing.memoryCleanupSnapshot')
  const order = [...new Set([...localKeys, ...dbKeys, ...Object.keys(live).filter((key) => key.startsWith('weijing.'))])].filter((key) => scope === 'full' || !LIGHT_SKIP.has(key)).sort()
  for (let index = 0; index < order.length; index += 1) {
    const key = order[index]
    onKey?.(index + 1, order.length)
    let value: unknown
    if (key in live) value = live[key]
    else if (dbKeys.includes(key) && (DURABLE_KEYS.has(key) || !localKeys.includes(key))) value = await durableGet(key)
    else {
      const text = localStorage.getItem(key)
      if (text === null) continue
      let out = text
      if (redact && text.includes('apiKey')) { try { out = JSON.stringify(stripSecrets(JSON.parse(text))) } catch { /* 不是 JSON 就原样 */ } }
      yield [key, out]
      continue
    }
    if (scope === 'light' && key === 'weijing.conversations' && Array.isArray(value)) value = value.filter(isPhoneConversation)
    let n = 0
    for (const piece of jsonPieces(value, redact)) { yield [key, piece]; if (++n % 2000 === 0) await tick() }
    value = undefined
  }
  const filmKeys = await filmGalleryKeys()
  let wrote = 0
  for (const characterId of filmKeys) {
    const images = sanitizeFilmGalleries({ [characterId]: await filmGalleryGet(characterId).catch(() => []) })[characterId] || []
    if (!images.length) continue
    yield [FILM_BACKUP_KEY, `${wrote ? ',' : '{'}${JSON.stringify(characterId)}:`]
    for (const piece of jsonPieces(images, false, 1)) yield [FILM_BACKUP_KEY, piece]
    wrote += 1
  }
  if (wrote) yield [FILM_BACKUP_KEY, '}']
}

/** 云备份上传（流式）。 */
/** v467 每块最多试 5 次（2s/5s/10s/20s 退避），网络抖一下不再让整份白传。 */
export async function withRetry<T>(run: () => Promise<T>, onRetry?: (attempt: number) => void, waits = [2000, 5000, 10000, 20000]) {
  for (let attempt = 0; ; attempt += 1) {
    try { return await run() } catch (error) {
      const status = (error as { status?: number }).status || 0
      // 4xx（没登录、分块太大…）重试也没用；5xx / 断网才重试
      if (attempt >= waits.length || (status >= 400 && status < 500)) throw error
      onRetry?.(attempt + 1)
      await new Promise((resolve) => setTimeout(resolve, waits[attempt]))
    }
  }
}

export async function streamCloudBackup(live: Record<string, unknown>, meta: { withKeys: boolean; device?: string; scope?: CloudScope }, onProgress?: (text: string) => void, fetcher?: typeof fetch, waits?: number[]) {
  const scope: CloudScope = meta.scope || 'full'
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  let keyNote = ''
  const writer = new ChunkWriter(async (index, body) => {
    await withRetry(() => call(`/backup/${id}/chunk/${index}`, { method: 'PUT', headers: { 'content-type': 'text/plain; charset=utf-8' }, body }, fetcher), (n) => onProgress?.(`${keyNote} · 第 ${index + 1} 块网络不稳，重试 ${n}…`), waits)
    onProgress?.(`${keyNote} · 已上传 ${index + 1} 块`)
  })
  const keys = new Set<string>()
  for await (const [key, piece] of backupPieces(live, !meta.withKeys, (i, total) => { keyNote = `整理 ${i}/${total}`; onProgress?.(`${keyNote}…`) }, scope)) {
    if (!keys.has(key)) { keys.add(key); writer.touch(key) }
    await writer.write(key, piece)
  }
  await writer.flush()
  const chunks = Array.from({ length: writer.index }, (_, i) => i)
  const result = await withRetry(() => call<{ backups: CloudBackupEntry[] }>(`/backup/${id}/commit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chunks, keyCount: keys.size, size: writer.size, createdAt: new Date().toISOString(), device: meta.device || '', withKeys: meta.withKeys, scope }) }, fetcher), undefined, waits)
  return { id, keyCount: keys.size, backups: result.backups }
}

/** 本机导出也走流式：文件格式不变（data 里每个值仍是一段 JSON 字符串），只是边生成边转义，不先拼整份。 */
export async function backupFileParts(live: Record<string, unknown>, withKeys: boolean, onProgress?: (text: string) => void) {
  const parts: string[] = [`{"format":"weijing-backup","version":1,"createdAt":${JSON.stringify(new Date().toISOString())},"data":{`]
  let current = ''
  let count = 0
  for await (const [key, piece] of backupPieces(live, !withKeys, (i, total) => onProgress?.(`整理 ${i}/${total}…`))) {
    if (key !== current) { parts.push(`${current ? '",' : ''}${JSON.stringify(key)}:"`); current = key; count += 1 }
    parts.push(JSON.stringify(piece).slice(1, -1))
  }
  parts.push(current ? '"}}' : '}}')
  return { parts, count }
}
