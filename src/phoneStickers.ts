/**
 * v413 小手机表情包（照顾祁砚 1.0.118 / 1.0.120 / 1.0.129 的小手机表情）。
 * - 她存的表情库：IndexedDB `weijing.phoneStickers`（durable，进完整备份）。动图 gif/webp/apng ≤3MB 原样存（会动），
 *   ≤400KB 的 png 原样存（保留透明、可能是 apng），其余压成 ≤512px 的静图。
 * - 她从库里点一张发出去：消息 text = `[表情:名字]`，sticker = { name, favId }（不把图拷进聊天）。
 * - 她粘贴一张图「当表情发」：images = 一张 ≤360px 的静态 png（给模型看这一轮），sticker.anim = ≤1MB 的原动图（聊天里会动）；
 *   同时存进表情库时只记 favId，不再存第二份。
 * - 他单独一行写 `[表情:描述]` 就是发表情：她库里同名/相近 → 内置会动的 Noto 相近 → 库里按名字固定挑一张 → 内置固定挑一张 → 小文字表情。
 *   他照抄「（发了一个表情：哼）」也认。
 */
import { durableGet, durableSet } from './persistentStore'

export type PhoneStickerItem = { id: string; name: string; dataUrl: string; ts: number }
/** 消息上的表情：favId = 她库里的一张；noto = 内置动态表情码点；anim = 粘贴来的原动图；small = 只剩小文字表情。 */
export type MessageSticker = { name: string; favId?: string; noto?: string; anim?: string; /** v500：原动图存在 weijing.stickerAnims 里的 id（不再把大图塞进聊天记录） */ animRef?: string; small?: boolean }

export const PHONE_STICKER_KEY = 'weijing.phoneStickers'
export const STICKER_ANIM_MAX_BYTES = 3 * 1024 * 1024
export const STICKER_PNG_KEEP_BYTES = 400 * 1024
export const STICKER_MAX_SIDE = 512
export const PASTE_ANIM_MAX_BYTES = 1024 * 1024
export const PASTE_STILL_SIDE = 360
export const STICKER_NAME_MAX = 16
/** 聊天里只让最近这么多条消息里的内置表情会动，更早的换成系统字形（512 动图每张 0.3–1MB）。 */
export const NOTO_ANIM_RECENT = 30

/** 内置动态表情：Google Noto Animated Emoji（CC BY 4.0）。不打包，发出去才从 Google 字体 CDN 取 512.webp。每项 [码点, 名字, 别名…]。 */
export const PHONE_NOTO: ReadonlyArray<readonly string[]> = [
  ["1f60a", "微笑", "开心"],
  ["1f602", "笑哭", "哈哈哈"],
  ["1f923", "笑到打滚", "笑死"],
  ["1f979", "感动", "忍泪"],
  ["1f97a", "委屈", "可怜", "拜托"],
  ["1f62d", "大哭", "哭哭"],
  ["1f60d", "花痴", "喜欢"],
  ["1f970", "爱你", "幸福"],
  ["1f618", "飞吻", "亲亲"],
  ["1f61a", "害羞亲亲", "么么"],
  ["1f609", "眨眼", "wink"],
  ["1f60f", "坏笑", "得意"],
  ["1f60c", "安心", "舒服"],
  ["1f633", "脸红", "震惊"],
  ["1f631", "惊恐", "吓死"],
  ["1f624", "哼", "生气"],
  ["1f621", "愤怒", "气死"],
  ["1f634", "睡觉", "晚安"],
  ["1f971", "打哈欠", "困"],
  ["1f914", "思考", "想想"],
  ["1f644", "翻白眼", "无语"],
  ["1f62e_200d_1f4a8", "叹气", "唉"],
  ["1fae0", "融化", "化了"],
  ["1f917", "抱抱", "拥抱"],
  ["1fae1", "敬礼", "收到"],
  ["1f92d", "偷笑", "捂嘴笑"],
  ["1f92b", "嘘", "保密"],
  ["1f60e", "酷", "墨镜"],
  ["1f924", "流口水", "馋"],
  ["1f60b", "好吃", "美味"],
  ["1f972", "含泪微笑", "苦笑"],
  ["1f605", "尴尬", "汗"],
  ["1f606", "大笑", "哈哈"],
  ["1f643", "倒脸", "反话"],
  ["1f607", "天使", "乖"],
  ["1f92f", "炸了", "头大"],
  ["1f973", "庆祝", "生日快乐"],
  ["1f927", "打喷嚏", "感冒"],
  ["1f612", "不高兴", "嫌弃"],
  ["1f629", "累", "疲惫"],
  ["2764_fe0f", "爱心", "心"],
  ["1f494", "心碎", "伤心"],
  ["1f495", "两颗心", "心心"],
  ["1f525", "火", "厉害"],
  ["2728", "闪闪", "亮晶晶"],
  ["1f389", "撒花", "恭喜"],
  ["1f44d", "点赞", "好的"],
  ["1f44f", "鼓掌", "棒"],
  ["1f64f", "拜托", "谢谢"],
  ["1f44b", "挥手", "你好", "拜拜"],
  ["1faf6", "比心"],
  ["1f4af", "一百分", "满分"],
  ["1f339", "玫瑰", "送你花"],
  ["2615", "喝茶", "咖啡"],
  ["1f425", "小鸡", "鸟"],
  ["1f431", "小猫", "猫"],
  ["1f31b", "月亮", "晚安"],
  ["1f327_fe0f", "下雨", "雨天"],
];
export const NOTO_HOSTS = ['https://fonts.gstatic.cn', 'https://fonts.gstatic.com']
export const NOTO_CREDIT = '会动的表情来自 Google Noto Animated Emoji（CC BY 4.0），联网时加载。'

export function notoChar(code: string) {
  try { return String(code || '').split('_').map((hex) => String.fromCodePoint(parseInt(hex, 16))).join('') } catch { return '🙂' }
}
export function notoUrl(code: string, host = 0) {
  return `${NOTO_HOSTS[host] || NOTO_HOSTS[0]}/s/e/notoemoji/latest/${encodeURIComponent(String(code || ''))}/512.webp`
}
export function notoByCode(code: string | undefined) { return PHONE_NOTO.find((item) => item[0] === code) || null }

const trimName = (name: string) => String(name || '').trim().replace(/[。！!～~，,…]+$/u, '').toLowerCase()

/** 名字/别名/字形一样 → 互相包含（≥2 字）→ null。 */
export function matchNoto(name: string) {
  const n = trimName(name)
  if (!n) return null
  return PHONE_NOTO.find((item) => item.slice(1).includes(n) || notoChar(item[0]) === n)
    || (n.length >= 2 ? PHONE_NOTO.find((item) => item.slice(1).some((alias) => alias.length >= 2 && (n.includes(alias) || alias.includes(n)))) : undefined)
    || null
}

/** 她库里同名 → 互相包含 → null。 */
export function matchFavSticker(name: string, list: readonly PhoneStickerItem[]) {
  const n = trimName(name)
  if (!n || !list.length) return null
  return list.find((item) => trimName(item.name) === n)
    || list.find((item) => { const key = trimName(item.name); return Boolean(key) && (key.includes(n) || n.includes(key)) })
    || null
}

/** 他写的 [表情:x] 配哪一张（顾祁砚 xsjPickSticker 同一顺序）。 */
export function pickSticker(name: string, favs: readonly PhoneStickerItem[]): MessageSticker {
  const list = favs.filter((item) => item && item.id)
  const hit = matchFavSticker(name, list)
  if (hit) return { name: hit.name, favId: hit.id }
  const noto = matchNoto(name)
  if (noto) return { name: noto[1], noto: noto[0] }
  let hash = 0
  for (const ch of String(name || '')) hash = (hash * 31 + (ch.codePointAt(0) || 0)) >>> 0
  if (list.length) { const fav = list[hash % list.length]; return { name: fav.name, favId: fav.id } }
  const fixed = PHONE_NOTO[hash % PHONE_NOTO.length]
  if (fixed) return { name: fixed[1], noto: fixed[0] }
  return { name: String(name || '').trim(), small: true }
}

export function stickerToken(name: string) { return `[表情:${String(name || '').replace(/[\]\n]/g, '').trim().slice(0, STICKER_NAME_MAX) || '表情'}]` }

const STICKER_TAG = /[[［]\s*(?:表情包|表情|贴纸|sticker)\s*[:：]\s*([^\]］\n]{1,24}?)\s*[\]］]/gi
const STICKER_NOTE = /[（(]\s*发了?\s*(?:一\s*)?个?\s*(?:动画)?(?:表情包?|贴纸)\s*[:：]\s*([^）)\n]{1,20}?)\s*[）)]/g

export type StickerSegment = { kind: 'text'; text: string } | { kind: 'sticker'; name: string }

/** 他的回复拆成 文字 / 表情 段（表情单独成段，前后文字照旧走气泡拆分）。 */
export function splitStickerSegments(text: string): StickerSegment[] {
  const source = String(text || '')
  if (!/表情|贴纸|sticker/i.test(source)) return source.trim() ? [{ kind: 'text', text: source }] : []
  const MARK = '\u0000'
  const STK = '\u0001'
  const marked = source.replace(STICKER_TAG, (_all, name: string) => `${MARK}${STK}${name.trim()}${MARK}`)
    .replace(STICKER_NOTE, (_all, name: string) => `${MARK}${STK}${name.trim()}${MARK}`)
  const out: StickerSegment[] = []
  for (const part of marked.split(MARK)) {
    if (!part) continue
    if (part[0] === STK) { const name = part.slice(1).trim(); if (name) out.push({ kind: 'sticker', name }); continue }
    if (part.trim()) out.push({ kind: 'text', text: part })
  }
  return out
}

/** 列表预览/通知里：表情写成 [动画表情]，像微信。 */
export function stickerPreviewText(text: string) {
  return String(text || '').replace(STICKER_TAG, '[动画表情]').replace(STICKER_NOTE, '[动画表情]')
}

/** 每轮给他的一句：怎么发表情、能发哪些（她起过名字的库 + 内置）。 */
export function phoneStickerNote(favs: readonly PhoneStickerItem[]) {
  const named = favs.map((item) => String(item.name || '').trim()).filter((name) => name && !/^表情\d*$/.test(name))
  const names = [...new Set([...named.slice(0, 40), ...PHONE_NOTO.map((item) => item[1])])]
  return `【表情】想发表情包就单独一行写 [表情:名字]，比如 [表情:弹脑门]，偶尔发，别每轮都发。顺手的有：${names.join('、')}。`
}

export function isMaybeAnimated(file: Blob & { name?: string }) {
  return /(gif|webp|apng)$/i.test(file.type || '') || /\.(gif|webp|apng)$/i.test(file.name || '')
}
export function looksLikeImage(file: Blob & { name?: string }) {
  return /^image\//.test(file.type || '') || /\.(png|jpe?g|gif|webp|heic|heif|apng|bmp)$/i.test(file.name || '')
}
/** 库里存原图还是压成静图。 */
export function stickerKeepsOriginal(file: Blob & { name?: string }) {
  return (isMaybeAnimated(file) && file.size <= STICKER_ANIM_MAX_BYTES) || (/png$/i.test(file.type || '') && file.size <= STICKER_PNG_KEEP_BYTES)
}
export function stickerNameFromFile(file: { name?: string }, count: number) {
  const base = String(file.name || '').replace(/\.[^.]+$/, '').trim()
  const generic = !base || /^(img|image|photo|粘贴|pasted?|表情)[_\- ]?\d*/i.test(base) || /^[\w-]{20,}$/.test(base)
  return (generic ? `表情${count + 1}` : base).slice(0, STICKER_NAME_MAX)
}

export function normalizeStickerList(value: unknown): PhoneStickerItem[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is PhoneStickerItem => Boolean(item && typeof item === 'object' && typeof (item as PhoneStickerItem).id === 'string' && typeof (item as PhoneStickerItem).dataUrl === 'string' && (item as PhoneStickerItem).dataUrl.startsWith('data:image/')))
    .map((item) => ({ id: item.id, name: String(item.name || '表情').slice(0, STICKER_NAME_MAX), dataUrl: item.dataUrl, ts: Number(item.ts) || 0 }))
}

/** 读失败 ≠ 没有：ok=false 时不许保存（顾祁砚 1.0.129 一收藏就把旧的全盖掉的教训）。 */
export async function loadPhoneStickers(): Promise<{ ok: boolean; list: PhoneStickerItem[] }> {
  try { return { ok: true, list: normalizeStickerList(await durableGet<unknown>(PHONE_STICKER_KEY)) } } catch { return { ok: false, list: [] } }
}
export function savePhoneStickers(list: PhoneStickerItem[]) { return durableSet(PHONE_STICKER_KEY, list) }

export function readDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error || new Error('读不出这张图'))
    reader.readAsDataURL(blob)
  })
}

function loadBitmap(blob: Blob) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const image = new Image()
    const timer = setTimeout(() => { URL.revokeObjectURL(url); reject(new Error('这张图处理超时')) }, 20_000)
    image.onload = () => { clearTimeout(timer); URL.revokeObjectURL(url); resolve(image) }
    image.onerror = () => { clearTimeout(timer); URL.revokeObjectURL(url); reject(new Error('读不出这张图')) }
    image.src = url
  })
}

/** 缩到 maxSide 以内；png/gif/webp 出 png（保留透明），其余出 jpeg。 */
export async function shrinkSticker(blob: Blob, maxSide: number, forcePng = false) {
  const image = await loadBitmap(blob)
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth || 1, image.naturalHeight || 1))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round((image.naturalWidth || 1) * scale))
  canvas.height = Math.max(1, Math.round((image.naturalHeight || 1) * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('浏览器暂时处理不了这张图')
  const png = forcePng || /png|gif|webp/i.test(blob.type || '')
  if (!png) { context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height) }
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const out = { dataUrl: png ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.9), width: canvas.width, height: canvas.height }
  canvas.width = 1; canvas.height = 1
  return out
}

/** 一张图进表情库：能原样存就原样存（动图会动），不然压成静图。flattened = 动图太大被压成了静图。 */
export async function stickerFromFile(file: File, count: number): Promise<{ item: PhoneStickerItem; flattened: boolean }> {
  const keep = stickerKeepsOriginal(file)
  const dataUrl = keep ? await readDataUrl(file) : (await shrinkSticker(file, STICKER_MAX_SIDE)).dataUrl
  if (!dataUrl.startsWith('data:image/')) throw new Error('不是图片')
  return { item: { id: `stk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, name: stickerNameFromFile(file, count), dataUrl, ts: Date.now() }, flattened: isMaybeAnimated(file) && !keep }
}

// ---------- v498：像微信一样，粘贴直接当表情发；长按聊天里的表情 →「添加」 ----------

/** 粘贴 / 输入法塞进来的图片：clipboardData / beforeinput 的 dataTransfer，files 和 items 都看（同一张不重复）。 */
export function imageFilesFromTransfer(data: Pick<DataTransfer, 'files' | 'items'> | null | undefined): File[] {
  if (!data) return []
  const files = Array.from(data.files || []).filter(looksLikeImage)
  if (!files.length && data.items) for (const item of Array.from(data.items)) if (item.kind === 'file' && /^image\//.test(item.type || '')) { const file = item.getAsFile(); if (file) files.push(file) }
  return files
}

/** 粘贴进来的 HTML 里内嵌的图（输入法 / 网页插的 <img src="data:… / blob:…">）；http 外链不取（跨域读不出来）。 */
export function pastedImageSources(html: string | null | undefined): string[] {
  const out: string[] = []
  const re = /<img\b[^>]*?\bsrc\s*=\s*(["'])((?:data:image\/|blob:)[^"']+)\1/gi
  let hit: RegExpExecArray | null
  while ((hit = re.exec(String(html || '')))) if (!out.includes(hit[2])) out.push(hit[2])
  return out.slice(0, 9)
}

type CollectableMessage = { role: string; text?: string; sticker?: MessageSticker; images?: ReadonlyArray<{ dataUrl: string }> }
/** 长按这条消息能不能「添加到表情」：saved = 已经在收藏里；dataUrl = 要存的那张（动图优先）；null = 不是表情 / 内置表情 / 读不到图。 */
export function stickerToCollect(message: CollectableMessage, favs: readonly PhoneStickerItem[], resolveAnim: (id: string) => string = () => ''): { saved: true } | { saved: false; dataUrl: string } | null {
  const sticker = message.sticker
  if (sticker) {
    if (sticker.favId && favs.some((item) => item.id === sticker.favId)) return { saved: true }
    const src = sticker.anim || (sticker.animRef ? resolveAnim(sticker.animRef) : '') || message.images?.[0]?.dataUrl || ''
    if (!src.startsWith('data:image/')) return null
    if (favs.some((item) => item.dataUrl === src)) return { saved: true }
    return { saved: false, dataUrl: src }
  }
  if (message.role !== 'assistant' || !message.text) return null
  const picked = splitStickerSegments(message.text).filter((segment) => segment.kind === 'sticker').map((segment) => pickSticker((segment as { name: string }).name, favs))
  return picked.some((item) => item.favId) ? { saved: true } : null
}

/** 从聊天里收一张表情进库（名字按库里第几个起，跟「＋」加的一样，长按表情面板里能改名）。 */
export function collectedSticker(dataUrl: string, count: number): PhoneStickerItem {
  return { id: `stk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, name: `表情${count + 1}`, dataUrl, ts: Date.now() }
}
