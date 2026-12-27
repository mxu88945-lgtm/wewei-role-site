/**
 * v464 云备份：QQ 邮箱验证码登录 + 分块上传到她自己的 Cloudflare（sync.zhouweiweihome.top，KV）。
 * 和本机「导出完整备份」不同：不拼整个大 JSON，一个键一个键切成 ≤3MB 的块传，传完就丢，iPhone 不会因为内存被杀。
 * 登录凭证存 localStorage 的 wjcloud.*（不以 weijing. 开头，所以不会进备份）。
 */
import type { BackupFile } from './backupStore'

export const CLOUD_BASE = 'https://sync.zhouweiweihome.top'
const TOKEN_KEY = 'wjcloud.token'
const EMAIL_KEY = 'wjcloud.email'
export const CLOUD_CHUNK_CHARS = 3_000_000

export type CloudBackupEntry = { id: string; createdAt: string; keys: number; chunks: number; size: number; device?: string; withKeys?: boolean }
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
    throw new Error(message)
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
    bodies.push(await call<string>(`/backup/${id}/chunk/${index}`, {}, fetcher))
    onProgress?.(bodies.length, manifest.chunks.length)
  }
  return { format: 'weijing-backup', version: 1, createdAt: manifest.createdAt || '', data: assembleChunks(bodies) }
}
