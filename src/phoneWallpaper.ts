/**
 * v415 小手机聊天背景（照微信「设置当前聊天背景」，做法照顾祁砚 xsjStoreImage：图缩到 1600px 内的 JPEG 存 IndexedDB，聊天后面单独一层画）。
 * - 和应用/主题/普通聊天的壁纸（weijing.chatWallpapers）完全分开：小手机聊天只看这里，普通聊天不看这里。
 * - IndexedDB durable 键 `weijing.phoneWallpapers` = { all?: 所有小手机聊天的默认, chats: { [对话 id]: 这个聊天自己的 } }，进完整备份。
 * - 一份背景 = { image, dim }：image 为空 = 微信浅灰 #ededed；dim = 盖一层黑的比例（0–0.6），调暗让字更清楚。
 * - 这个聊天没有自己的 → 用「所有聊天」的 → 都没有 → 微信浅灰。
 */
import type { ChatWallpaper } from './chatWallpaper'
import { durableGet, durableSet } from './persistentStore'

export const PHONE_WALLPAPER_KEY = 'weijing.phoneWallpapers'
export const PHONE_WALL_GREY = '#ededed'
export const PHONE_WALL_MAX_SIDE = 1600
export const PHONE_WALL_QUALITY = 0.82
export const PHONE_WALL_DIM_MAX = 0.6

export type PhoneWall = { image: string; dim: number; ts: number }
export type PhoneWallpapers = { all?: PhoneWall; chats: Record<string, PhoneWall> }
export type PhoneWallScope = 'chat' | 'all'

export const clampDim = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? Math.round(Math.max(0, Math.min(PHONE_WALL_DIM_MAX, value)) * 100) / 100 : 0

function normalizeWall(value: unknown): PhoneWall | undefined {
  if (!value || typeof value !== 'object') return undefined
  const raw = value as Partial<PhoneWall>
  const image = typeof raw.image === 'string' && raw.image.startsWith('data:image/') ? raw.image : ''
  return { image, dim: clampDim(raw.dim), ts: typeof raw.ts === 'number' && Number.isFinite(raw.ts) ? raw.ts : 0 }
}

export function normalizePhoneWallpapers(value: unknown): PhoneWallpapers {
  const out: PhoneWallpapers = { chats: {} }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out
  const raw = value as { all?: unknown; chats?: unknown }
  const all = normalizeWall(raw.all)
  if (all) out.all = all
  if (raw.chats && typeof raw.chats === 'object' && !Array.isArray(raw.chats)) {
    for (const [id, wall] of Object.entries(raw.chats as Record<string, unknown>)) {
      const item = normalizeWall(wall)
      if (id && item) out.chats[id] = item
    }
  }
  return out
}

/** 这个聊天实际显示哪一份：自己的 → 所有聊天的 → 没有（微信浅灰）。 */
export function resolvePhoneWall(walls: PhoneWallpapers, conversationId: string | undefined): { wall: PhoneWall | null; from: 'chat' | 'all' | 'grey' } {
  const own = conversationId ? walls.chats[conversationId] : undefined
  if (own) return { wall: own, from: 'chat' }
  if (walls.all) return { wall: walls.all, from: 'all' }
  return { wall: null, from: 'grey' }
}

/** 改一份：wall = undefined 就删掉（当前聊天 → 跟随所有聊天；所有聊天 → 回到微信浅灰）。 */
export function setPhoneWall(walls: PhoneWallpapers, scope: PhoneWallScope, conversationId: string, wall: PhoneWall | undefined): PhoneWallpapers {
  if (scope === 'all') {
    const next: PhoneWallpapers = { chats: walls.chats }
    if (wall) next.all = wall
    return next
  }
  const chats = { ...walls.chats }
  if (wall) chats[conversationId] = wall
  else delete chats[conversationId]
  return walls.all ? { all: walls.all, chats } : { chats }
}

/** 给画布那一套（WallpaperLayers / 深浅取色 / 刘海顶色）用的样子；不写进 chatWallpapers。 */
export function phoneWallAsChatWallpaper(wall: PhoneWall | null): ChatWallpaper {
  if (!wall?.image) return { enabled: true, source: 'none', image: '', imageOpacity: 1, color: PHONE_WALL_GREY, colorOpacity: 0 }
  return { enabled: true, source: 'image', image: wall.image, imageOpacity: 1, color: '#000000', colorOpacity: clampDim(wall.dim) }
}

export async function loadPhoneWallpapers(): Promise<{ ok: boolean; walls: PhoneWallpapers }> {
  try { return { ok: true, walls: normalizePhoneWallpapers(await durableGet<unknown>(PHONE_WALLPAPER_KEY)) } } catch { return { ok: false, walls: { chats: {} } } }
}
export function savePhoneWallpapers(walls: PhoneWallpapers) { return durableSet(PHONE_WALLPAPER_KEY, walls) }

export function looksLikeWallImage(file: Blob & { name?: string }) {
  return /^image\//.test(file.type || '') || /\.(jpe?g|png|gif|webp|heic|heif|bmp|avif)$/i.test(file.name || '')
}

/** 相册里的图缩到长边 1600px 内，出 JPEG（透明的地方垫浅灰），一般 150–450KB。 */
export async function phoneWallFromFile(file: Blob): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      const timer = setTimeout(() => reject(new Error('这张图处理超时')), 20_000)
      img.onload = () => { clearTimeout(timer); resolve(img) }
      img.onerror = () => { clearTimeout(timer); reject(new Error('读不出这张图')) }
      img.src = url
    })
    const scale = Math.min(1, PHONE_WALL_MAX_SIDE / Math.max(image.naturalWidth || 1, image.naturalHeight || 1))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round((image.naturalWidth || 1) * scale))
    canvas.height = Math.max(1, Math.round((image.naturalHeight || 1) * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('浏览器暂时处理不了这张图')
    context.fillStyle = PHONE_WALL_GREY
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const out = canvas.toDataURL('image/jpeg', PHONE_WALL_QUALITY)
    canvas.width = 1; canvas.height = 1
    if (!out.startsWith('data:image/')) throw new Error('读不出这张图')
    return out
  } finally { URL.revokeObjectURL(url) }
}
