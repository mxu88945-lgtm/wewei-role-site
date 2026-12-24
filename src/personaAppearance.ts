import type { ChatWallpaper, ChatWallpapers } from './chatWallpaper'
import { normalizeWallpaper, themeWallpaperKey, themeWallpaperWithFallback } from './chatWallpaper'

export type PersonaTheme = { id: string; name: string; mode: 'mist' | 'pearl' | 'sage' | 'pudding' | 'strawberry' | 'blueberry' | 'liquid' | 'paper' | 'scrapbook' | 'academy' | 'vinyl' | 'mobile' | 'letter' | 'mistnote' | 'nightglow' | 'warmtea' | 'greynote' | 'frostnote' | 'ember' | 'rosearcana' | 'creamink' | 'shanhe'; baseColor: string; textColor: string; narrationColor: string; quoteColor: string; frost: number }
export type PersonaAppearance = { theme?: PersonaTheme; fontSize?: number; uiScale?: number; uiWeight?: number; baseColor?: string; textColor?: string; narrationColor?: string; quoteColor?: string }
export type PersonaAppearanceValues = { theme: PersonaTheme; fontSize: number; uiScale: number; uiWeight: number; baseColor: string; textColor: string; narrationColor: string; quoteColor: string }
const record = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value))
const validColor = (value: unknown): value is string => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)

export const CHAT_FONT_MIN = 13
export const CHAT_FONT_MAX = 22
export const CHAT_FONT_STEP = .5
/** v227：聊天正文字号按 0.5px 一档（14、14.5、15…），超范围夹回 13–22；旧的整数值原样有效。 */
export function normalizeChatFontSize(value: unknown, fallback = 16): number {
  const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN
  if (!Number.isFinite(number)) return fallback
  return Math.round(Math.max(CHAT_FONT_MIN, Math.min(CHAT_FONT_MAX, number)) / CHAT_FONT_STEP) * CHAT_FONT_STEP
}
/** 显示用：14 → 14px，14.5 → 14.5px。 */
export const formatChatFontSize = (value: number) => `${Number.isInteger(value) ? value : value.toFixed(1)}px`

/** Only presentation data is accepted; legacy personas continue to follow app defaults. */
export function normalizePersonaAppearance(raw: unknown): PersonaAppearance | undefined {
  if (!record(raw)) return undefined
  const result: PersonaAppearance = {}
  for (const key of ['baseColor', 'textColor', 'narrationColor', 'quoteColor'] as const) if (validColor(raw[key])) result[key] = raw[key]
  if (typeof raw.fontSize === 'number' && Number.isFinite(raw.fontSize)) result.fontSize = normalizeChatFontSize(raw.fontSize)
  for (const [key, min, max] of [['uiScale', 80, 115], ['uiWeight', 400, 700]] as const) {
    const value = raw[key]
    if (typeof value === 'number' && Number.isFinite(value)) result[key] = Math.round(Math.max(min, Math.min(max, value)))
  }
  const theme = raw.theme
  if (record(theme) && typeof theme.id === 'string' && theme.id.trim() && typeof theme.name === 'string' && ['mist', 'pearl', 'sage', 'pudding', 'strawberry', 'blueberry', 'liquid', 'paper', 'scrapbook', 'academy', 'vinyl', 'mobile', 'letter', 'mistnote', 'nightglow', 'warmtea', 'greynote', 'frostnote', 'ember', 'rosearcana', 'creamink', 'shanhe'].includes(String(theme.mode)) && validColor(theme.baseColor) && validColor(theme.textColor) && validColor(theme.narrationColor) && validColor(theme.quoteColor)) {
    result.theme = { id: theme.id.slice(0, 160), name: theme.name.slice(0, 80), mode: theme.mode as PersonaTheme['mode'], baseColor: theme.baseColor, textColor: theme.textColor, narrationColor: theme.narrationColor, quoteColor: theme.quoteColor, frost: typeof theme.frost === 'number' && Number.isFinite(theme.frost) ? Math.max(0, Math.min(1, theme.frost)) : .72 }
  }
  return Object.keys(result).length ? result : undefined
}

export function resolvePersonaAppearance(appearance: PersonaAppearance | undefined, defaults: PersonaAppearanceValues): PersonaAppearanceValues {
  const theme = appearance?.theme || defaults.theme
  return { theme, fontSize: appearance?.fontSize ?? defaults.fontSize, uiScale: appearance?.uiScale ?? defaults.uiScale, uiWeight: appearance?.uiWeight ?? defaults.uiWeight, baseColor: appearance?.baseColor ?? (appearance?.theme ? theme.baseColor : defaults.baseColor), textColor: appearance?.textColor ?? (appearance?.theme ? theme.textColor : defaults.textColor), narrationColor: appearance?.narrationColor ?? (appearance?.theme ? theme.narrationColor : defaults.narrationColor), quoteColor: appearance?.quoteColor ?? (appearance?.theme ? theme.quoteColor : defaults.quoteColor) }
}

export const personaWallpaperKey = (personaId: string, themeId: string) => `persona:${personaId}:theme:${themeId || 'default'}`
/**
 * Shared theme wallpapers are read-only defaults; edits get their own persona key.
 *
 * v384：真正的病根——v376 以前，人格在某个主题下还没设过壁纸时，窗口里显示的是主题共用那张（她在主聊天
 * 里给谢聿衡设的形象图），这时在人格窗口里动一下壁纸开关/透明度/底色，updateChatWallpaper 就会把
 * 「共用那张 + 改动」整份存成 persona:<人格>:theme:<主题>。从此这个人格在这个主题下「自己的」壁纸就是谢聿衡
 * 的图；v376 的回退只在「这个主题下没有自己那份」时才生效，所以没修好，而且「借自己别的主题的」也可能借到
 * 另一份这样的副本。人格自己真正设过的照片（别的主题下那份、角色聊天里那张）其实都还在库里，没被删。
 * 现在挑图时先认「真是他自己的」：和主题共用图、别的角色聊天壁纸、别的人格壁纸是同一张的，算借来的副本，
 * 只有这个人格什么自己的照片都没有时才用。只读挑选，不改、不删任何一份存档。
 */
export function personaWallpaper(wallpapers: ChatWallpapers, personaId: string, themeId: string, baseColor: string, characterId = ''): ChatWallpaper {
  const ownKey = personaWallpaperKey(personaId, themeId)
  const own = wallpapers[ownKey]
  const fallbackColor = normalizeWallpaper(undefined, baseColor).color
  const foreign = (item: ChatWallpaper) => isForeignPersonaPhoto(wallpapers, personaId, characterId, item)
  // 1. 这个主题下自己那份：是照片且不是别人的副本，或者根本不是照片（底色/头像/关闭）→ 照用。
  if (own && !(hasPhoto(own) && foreign(own))) return normalizeWallpaper(own, baseColor)
  // 2. 自己在别的主题里设过的真照片（只读借用，改了就存成这个主题自己的一份）。
  const borrowed = personaOwnPhoto(wallpapers, personaId, characterId)
  if (borrowed) return { ...normalizeWallpaper(borrowed, baseColor), color: fallbackColor }
  // 3. 这个角色自己聊天里的壁纸（没绑主题时设的那张）。
  const charOwn = characterId ? wallpapers[`character:${characterId}`] : undefined
  if (charOwn && charOwn.enabled !== false && (charOwn.source === 'avatar' || (charOwn.source === 'image' && charOwn.image))) return { ...normalizeWallpaper(charOwn, baseColor), color: fallbackColor }
  // 4. 什么自己的都没有：这个主题下存过的那份（哪怕是共用图的副本，是她当时自己存的）→ 主题共用。
  if (own) return normalizeWallpaper(own, baseColor)
  return normalizeWallpaper(themeId ? themeWallpaperWithFallback(wallpapers, themeWallpaperKey(themeId)) : undefined, baseColor)
}
const hasPhoto = (item: ChatWallpaper | undefined): item is ChatWallpaper => Boolean(item && item.source === 'image' && item.image)
/**
 * 这张照片是不是从别处来的副本：和某个主题共用壁纸、别的角色聊天壁纸、别的人格壁纸是同一张图，
 * 而且不是这个角色自己聊天里那张。头像来源不算（头像本来就按人格各显示各的）。
 */
export function isForeignPersonaPhoto(wallpapers: ChatWallpapers, personaId: string, characterId: string, item: ChatWallpaper): boolean {
  if (!hasPhoto(item)) return false
  const owners = photoOwners(wallpapers).get(item.image)
  if (!owners) return false
  if (characterId && owners.has(`character:${characterId}`)) return false
  for (const owner of owners) {
    if (owner === 'theme') return true
    if (owner.startsWith('character:')) return true
    if (owner.startsWith('persona:') && owner !== `persona:${personaId}`) return true
  }
  return false
}
const ownersCache = new WeakMap<ChatWallpapers, Map<string, Set<string>>>()
/** image → 谁有这张图（'theme' / 'character:<id>' / 'persona:<id>'）。按壁纸表对象缓存。 */
function photoOwners(wallpapers: ChatWallpapers): Map<string, Set<string>> {
  const hit = ownersCache.get(wallpapers)
  if (hit) return hit
  const map = new Map<string, Set<string>>()
  for (const [key, item] of Object.entries(wallpapers)) {
    if (!hasPhoto(item)) continue
    const owner = key.startsWith('theme:') ? 'theme' : key.startsWith('character:') ? key : key.startsWith('persona:') ? key.slice(0, key.indexOf(':theme:') > 0 ? key.indexOf(':theme:') : key.length) : ''
    if (!owner) continue
    const set = map.get(item.image) || new Set<string>()
    set.add(owner)
    map.set(item.image, set)
  }
  ownersCache.set(wallpapers, map)
  return map
}
/** 这个人格在任一主题下自己设过的、开着的真照片壁纸（不是别人的副本；最后设的那张优先）。 */
export function personaOwnPhoto(wallpapers: ChatWallpapers, personaId: string, characterId = ''): ChatWallpaper | undefined {
  const prefix = `persona:${personaId}:theme:`
  const mine = Object.entries(wallpapers).filter(([key, item]) => key.startsWith(prefix) && item && item.enabled !== false && (item.source === 'image' ? Boolean(item.image) && !isForeignPersonaPhoto(wallpapers, personaId, characterId, item) : item.source === 'avatar'))
  return mine.length ? mine[mine.length - 1][1] : undefined
}
