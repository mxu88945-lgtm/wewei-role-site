/**
 * v500 粘贴表情的原动图不再塞进聊天记录。
 *
 * v498 起粘贴的图一步当表情发，每条消息的 sticker.anim 都带一份 ≤1MB 的 base64 动图。
 * 聊天记录（weijing.conversations）是整份写 IndexedDB 的：回复流式时每 0.8 秒写一次、平时每次改动写一次，
 * 每次都要把整份记录（连同这些动图）在主线程里结构化克隆一遍——表情一多，输入、滚动、流式都卡。
 * 无头 Chromium 4× 降速实测：2000 条 + 40 张粘贴动图，流式 3 秒里长任务 52ms → 1051ms，单次写库同步 5ms → 282ms。
 *
 * 现在：原动图按内容去重存到单独一个键 weijing.stickerAnims（{ id: dataUrl }，durable，进完整备份 / 云备份 / 恢复），
 * 只在粘贴新表情时写一次；消息上只留 sticker.animRef = id。旧消息里的 sticker.anim 启动后搬过去（搬好了才替换）。
 */
import { useEffect, useSyncExternalStore } from 'react'
import { durableGet, durableSet } from './persistentStore'

export const STICKER_ANIMS_KEY = 'weijing.stickerAnims'
/** 小于这个长度的动图留在消息里也无所谓（内置 / 很小的图），不值得搬。 */
export const INLINE_ANIM_KEEP_CHARS = 4096

let anims: Record<string, string> = {}
let loaded = false
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())

/** 内容指纹（两路 32 位哈希过全文 + 长度），同一张表情粘贴多次只存一份；只在粘贴 / 搬旧数据时算。 */
export function stickerAnimId(dataUrl: string) {
  const text = String(dataUrl || '')
  let a = 0x811c9dc5
  let b = 0x01000193 ^ text.length
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    a = Math.imul(a ^ code, 0x01000193) >>> 0
    b = Math.imul(b ^ (code + i), 0x5bd1e995) >>> 0
  }
  return `sa-${text.length.toString(36)}-${a.toString(36)}${b.toString(36)}`
}

export function loadStickerAnims() {
  if (loaded) return Promise.resolve()
  if (!loading) {
    loading = durableGet<Record<string, string>>(STICKER_ANIMS_KEY)
      .then((stored) => { if (stored && typeof stored === 'object' && !Array.isArray(stored)) anims = { ...stored, ...anims } })
      .catch((error) => { console.warn('表情动图读取失败', error) })
      .finally(() => { loaded = true; emit() })
  }
  return loading
}

let putChain: Promise<unknown> = Promise.resolve()
/** 存一批（id → dataUrl）；已有的不重写。写库成功才返回 true。一个接一个写，后写的不会盖掉先写的。 */
export function putStickerAnims(entries: Record<string, string>): Promise<boolean> {
  const run = putChain.catch(() => undefined).then(() => putStickerAnimsNow(entries))
  putChain = run
  return run
}
async function putStickerAnimsNow(entries: Record<string, string>) {
  await loadStickerAnims()
  const fresh = Object.entries(entries).filter(([id, url]) => id && typeof url === 'string' && url.startsWith('data:image/') && anims[id] !== url)
  if (!fresh.length) return true
  const next = { ...anims, ...Object.fromEntries(fresh) }
  try { await durableSet(STICKER_ANIMS_KEY, next) } catch (error) { console.warn('表情动图保存失败', error); return false }
  anims = next
  emit()
  return true
}

/** 粘贴的原动图存起来，返回 id；存不进去返回 ''（调用方只发静图，不再把大图塞进聊天记录）。 */
export async function saveStickerAnim(dataUrl: string) {
  const id = stickerAnimId(dataUrl)
  return await putStickerAnims({ [id]: dataUrl }) ? id : ''
}

export const peekStickerAnim = (id?: string) => (id ? anims[id] || '' : '')

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export function useStickerAnim(id?: string) {
  const value = useSyncExternalStore(subscribe, () => peekStickerAnim(id), () => peekStickerAnim(id))
  useEffect(() => { if (id && !loaded) void loadStickerAnims() }, [id])
  return value
}

type AnimMessage = { sticker?: { anim?: string; animRef?: string } & Record<string, unknown> } & Record<string, unknown>
type AnimConversation = { phone?: unknown; messages: AnimMessage[] } & Record<string, unknown>

/**
 * 纯函数：把小手机聊天里消息上的大 sticker.anim 换成 animRef，返回要存的动图。
 * 没有要搬的就原样返回同一个数组（调用方据此判断不用 setState）。
 */
export function extractInlineAnims<T extends AnimConversation>(conversations: T[]): { conversations: T[]; anims: Record<string, string>; moved: number } {
  const found: Record<string, string> = {}
  let moved = 0
  let changedAny = false
  const next = conversations.map((conversation) => {
    if (!conversation?.phone || !Array.isArray(conversation.messages)) return conversation
    let changed = false
    const messages = conversation.messages.map((message) => {
      const anim = message?.sticker?.anim
      if (typeof anim !== 'string' || anim.length < INLINE_ANIM_KEEP_CHARS || !anim.startsWith('data:image/')) return message
      const id = stickerAnimId(anim)
      found[id] = anim
      moved += 1
      changed = true
      const { anim: _drop, ...rest } = message.sticker!
      void _drop
      return { ...message, sticker: { ...rest, animRef: id } }
    })
    if (!changed) return conversation
    changedAny = true
    return { ...conversation, messages }
  })
  return { conversations: changedAny ? next : conversations, anims: found, moved }
}

/** 测试用：清掉内存里的状态。 */
export function resetStickerAnimsForTest() { anims = {}; loaded = false; loading = null; putChain = Promise.resolve() }
