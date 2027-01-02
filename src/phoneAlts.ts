/**
 * v489 小手机群「我的其他身份」（真人马甲）：她在某个群里另开几个真人身份（比如扮成她的朋友）说话。
 * 角色们知道这些是真人用户，但不知道是她本人——发给模型的记录、提示词里只出现马甲的名字。
 * 数据：conversation.phone.alts / speakingAs / altsGone；消息上 asAlt（马甲 id）+ altName（发言时的名字，删了也能显示）。
 * 旧数据没有这些字段 = 一切照旧。
 */

export type PhoneAltGender = '男' | '女'
export type PhoneAlt = { id: string; name: string; avatar?: string; bio?: string; gender?: PhoneAltGender }
/** 删掉的马甲：只留名字 / 头像 / 性别，历史消息照样显示、提示词照样署名。 */
export type PhoneAltGone = Record<string, { name: string; avatar?: string; gender?: PhoneAltGender }>
export type PhoneAltState = { alts?: PhoneAlt[]; speakingAs?: string; altsGone?: PhoneAltGone }
type AltMessage = { role: string; asAlt?: string; altName?: string; altAvatar?: string; phoneNotice?: boolean }

export const PHONE_ALT_MAX = 8
export const PHONE_ALT_NAME_MAX = 16
export const PHONE_ALT_BIO_MAX = 80
export const PHONE_ALT_AVATAR_SIZE = 128

const text = (value: unknown, max: number) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''
const genderOf = (value: unknown): PhoneAltGender | undefined => value === '男' || value === '女' ? value : undefined

/** 读存档里的马甲列表（坏数据丢掉、同名 / 同 id 只留第一个）。 */
export function readPhoneAlts(value: unknown): PhoneAlt[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const result: PhoneAlt[] = []
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue
    const item = raw as Record<string, unknown>
    const id = text(item.id, 40)
    const name = text(item.name, PHONE_ALT_NAME_MAX)
    if (!id || !name || seen.has(id) || seen.has(`n:${name}`)) continue
    seen.add(id); seen.add(`n:${name}`)
    const alt: PhoneAlt = { id, name }
    if (typeof item.avatar === 'string' && item.avatar.startsWith('data:image/')) alt.avatar = item.avatar
    const bio = text(item.bio, PHONE_ALT_BIO_MAX)
    if (bio) alt.bio = bio
    const gender = genderOf(item.gender)
    if (gender) alt.gender = gender
    result.push(alt)
    if (result.length >= PHONE_ALT_MAX) break
  }
  return result
}

/** 现在用哪个马甲说话（空 / 找不到 = 她本人）。 */
export function currentPhoneAlt(phone: PhoneAltState | undefined): PhoneAlt | undefined {
  if (!phone?.speakingAs) return undefined
  return readPhoneAlts(phone.alts).find((alt) => alt.id === phone.speakingAs)
}

export function newPhoneAltId(now = Date.now(), random = Math.random) {
  return `alt-${now.toString(36)}${Math.floor(random() * 1296).toString(36).padStart(2, '0')}`
}

/** 名字能不能用：必填、不能跟她本人 / 群友 / 别的马甲重名。返回错误提示，空串 = 可以。 */
export function phoneAltNameError(name: string, taken: string[]) {
  const clean = text(name, 100)
  if (!clean) return '名字要填'
  if (clean.length > PHONE_ALT_NAME_MAX) return `名字最多 ${PHONE_ALT_NAME_MAX} 个字`
  if (/[@＠【】｜\n]/.test(clean)) return '名字里不能有 @ 【】｜'
  if (taken.some((item) => item.trim() && item.trim() === clean)) return '跟群里已有的名字重了'
  return ''
}

/** 新建或改一个马甲（id 相同就替换）。 */
export function savePhoneAlt(phone: PhoneAltState | undefined, alt: PhoneAlt): Pick<PhoneAltState, 'alts' | 'altsGone'> {
  const list = readPhoneAlts(phone?.alts)
  const clean = readPhoneAlts([alt])[0]
  if (!clean) return { alts: list, altsGone: phone?.altsGone }
  const exists = list.some((item) => item.id === clean.id)
  const alts = exists ? list.map((item) => item.id === clean.id ? clean : item) : [...list, clean].slice(0, PHONE_ALT_MAX)
  return { alts, altsGone: phone?.altsGone }
}

/** 删掉一个马甲：历史消息不动；名字 / 头像挪进 altsGone；正在用它说话就切回本人。 */
export function removePhoneAlt(phone: PhoneAltState | undefined, id: string): PhoneAltState {
  const list = readPhoneAlts(phone?.alts)
  const gone = list.find((item) => item.id === id)
  return {
    alts: list.filter((item) => item.id !== id),
    speakingAs: phone?.speakingAs === id ? undefined : phone?.speakingAs,
    altsGone: gone ? { ...(phone?.altsGone || {}), [id]: { name: gone.name, ...(gone.avatar ? { avatar: gone.avatar } : {}), ...(gone.gender ? { gender: gone.gender } : {}) } } : phone?.altsGone,
  }
}

/** 她这条用马甲发：消息上带的字段。 */
export function phoneAltMessageFields(alt: PhoneAlt | undefined, options: { avatar?: boolean } = {}): { asAlt?: string; altName?: string; altAvatar?: string } {
  if (!alt) return {}
  return { asAlt: alt.id, altName: alt.name, ...(options.avatar && alt.avatar ? { altAvatar: alt.avatar } : {}) }
}

/**
 * v495 红包 / 转账 / 礼物 / 外卖这类「＋」卡片：这个群里正用身份说话（浮动圆点蓝圈）就以身份名义发。
 * 返回发送人名字 + 消息上要带的字段；本人 = 名字是她本人、字段为空。私聊没有身份。
 * 金币照旧走她本人的钱包（fromId 'user' 的账），这里只管名字。
 */
export function phoneCardSender(phone: (PhoneAltState & { dm?: boolean }) | undefined, userName: string): { alt?: PhoneAlt; name: string; fields: { asAlt?: string; altName?: string; altAvatar?: string } } {
  const alt = phone && !phone.dm ? currentPhoneAlt(phone) : undefined
  return alt ? { alt, name: alt.name, fields: phoneAltMessageFields(alt, { avatar: true }) } : { name: userName, fields: {} }
}

/** 一条消息的马甲（现存的优先，删掉的从 altsGone 找，再不行只有存下的名字）。 */
export function phoneAltOf(message: AltMessage, phone: PhoneAltState | undefined): { id: string; name: string; avatar?: string; gender?: PhoneAltGender; bio?: string } | undefined {
  if (message.role !== 'user' || !message.asAlt) return undefined
  const live = readPhoneAlts(phone?.alts).find((alt) => alt.id === message.asAlt)
  if (live) return live
  const gone = phone?.altsGone?.[message.asAlt]
  const name = gone?.name || message.altName || '群友'
  const avatar = gone?.avatar || message.altAvatar
  return { id: message.asAlt, name, ...(avatar ? { avatar } : {}), ...(gone?.gender ? { gender: gone.gender } : {}) }
}

/** 记录里这一条是谁说的：她本人 = userName；马甲 = 马甲名（tag 时加「（真人群友）」）。 */
export function phoneAuthorName(message: AltMessage, userName: string, phone?: PhoneAltState, options: { tag?: boolean } = {}) {
  const alt = phoneAltOf(message, phone)
  if (!alt) return userName
  return options.tag ? `${alt.name}（真人群友）` : alt.name
}

/** 发给模型的马甲发言：带一行署名，跟群友发言一样的写法，绝不提她本人。 */
export function phoneAltPromptText(message: AltMessage & { text: string }, phone?: PhoneAltState) {
  const alt = phoneAltOf(message, phone)
  if (!alt) return message.text
  return `【${alt.name}｜群里另一位真人用户的发言】\n${message.text}`
}

/** 最近这串没人回的话里，最后一条是谁发的（决定「回她」还是「回 XX」）。 */
export function lastUserAuthor(messages: AltMessage[], userName: string, phone?: PhoneAltState) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message.role !== 'user' || message.phoneNotice) continue
    return phoneAuthorName(message, userName, phone)
  }
  return userName
}

const describe = (alt: { name: string; gender?: PhoneAltGender; bio?: string }) => [alt.name, alt.gender, alt.bio].filter(Boolean).join('，')

/**
 * 「群里的真人用户」那段：只要群里有马甲（现存的，或最近记录里说过话的已删马甲）就加；没有 = 空串，提示词逐字不变。
 * 写法刻意不提「马甲」「另一个身份」：对角色来说他们就是另外的真人。
 */
export function buildPhoneAltsNote(input: { phone?: PhoneAltState; userName: string; history?: AltMessage[] }) {
  const alts: Array<{ name: string; gender?: PhoneAltGender; bio?: string }> = readPhoneAlts(input.phone?.alts)
  const names = new Set(alts.map((alt) => alt.name))
  for (const message of input.history || []) {
    const alt = phoneAltOf(message, input.phone)
    if (alt && !names.has(alt.name)) { names.add(alt.name); alts.push(alt) }
  }
  if (!alts.length) return ''
  const user = input.userName
  return [
    '【群里的真人用户】',
    `这个群里除了你们这些 AI 角色，还有几位真人用户：${user}（主用户），以及${alts.map((alt) => `「${describe(alt)}」`).join('、')}。他们都是现实里的真人，彼此是不同的人。`,
    `聊天记录里开头标着【名字｜群里另一位真人用户的发言】的，就是那位真人自己发的，不是你写的；没标的用户消息是${user}发的。`,
    `像对待群里另一个真人群友那样跟他们自然互动：可以回应、接话、调侃、@ 他们（用他们的名字），也可以有你自己真实的反应和情绪——对他是谁、跟${user}什么关系，你怎么想就怎么表现。叫他们时用他们自己的名字。`,
    `你和${user}之间的戏、关系和记忆只属于${user}，别套到他们身上；他们说过的话也是他们自己说的，别算到${user}头上。`,
  ].join('\n')
}

/** 把选好的图压成小方图（data URL）。浏览器里用；测试里不跑。 */
export async function compressPhoneAltAvatar(file: Blob, size = PHONE_ALT_AVATAR_SIZE): Promise<string> {
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error || new Error('读不了这张图'))
    reader.readAsDataURL(file)
  })
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('这张图打不开'))
    img.src = src
  })
  const canvas = document.createElement('canvas')
  canvas.width = size; canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return src
  const side = Math.min(image.naturalWidth, image.naturalHeight)
  context.fillStyle = '#fff'
  context.fillRect(0, 0, size, size)
  context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, size, size)
  return canvas.toDataURL('image/jpeg', 0.82)
}

/* ---------- v490 浮动小圆点（PhoneAltFloat）的纯计算：位置、拖动阈值、吸边、菜单朝向 ---------- */

export const ALT_FLOAT_SIZE = 40
/** 手指移动超过这么多像素算拖动，不算点。 */
export const ALT_FLOAT_DRAG_PX = 6
export const ALT_FLOAT_KEY = 'wj.phoneAltFloat'
const ALT_FLOAT_EDGE = 6
export type AltFloatSide = 'left' | 'right'
/** 存的是「贴哪边 + 在可用高度里的比例」，换屏幕 / 键盘弹起都还在差不多的位置。 */
export type AltFloatPos = { side: AltFloatSide; ratio: number }
export type AltFloatBounds = { left: number; right: number; top: number; bottom: number }
export const ALT_FLOAT_DEFAULT: AltFloatPos = { side: 'right', ratio: 0.72 }

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))

export function readAltFloatPos(raw: string | null | undefined): AltFloatPos {
  if (!raw) return ALT_FLOAT_DEFAULT
  try {
    const value = JSON.parse(raw) as Partial<AltFloatPos>
    const side = value?.side === 'left' || value?.side === 'right' ? value.side : ALT_FLOAT_DEFAULT.side
    const ratio = typeof value?.ratio === 'number' && Number.isFinite(value.ratio) ? clamp01(value.ratio) : ALT_FLOAT_DEFAULT.ratio
    return { side, ratio }
  } catch { return ALT_FLOAT_DEFAULT }
}

export const altFloatIsDrag = (dx: number, dy: number) => Math.hypot(dx, dy) > ALT_FLOAT_DRAG_PX

/** 圆点左上角坐标（像素）。可用范围太窄（键盘 + 横屏）时贴着 top。 */
export function altFloatPlace(pos: AltFloatPos, bounds: AltFloatBounds, size = ALT_FLOAT_SIZE) {
  const x = pos.side === 'left' ? bounds.left + ALT_FLOAT_EDGE : bounds.right - ALT_FLOAT_EDGE - size
  const span = Math.max(0, bounds.bottom - bounds.top - size)
  return { x, y: bounds.top + span * clamp01(pos.ratio) }
}

/** 拖动中跟手：夹在可用区域里。 */
export function altFloatClamp(point: { x: number; y: number }, bounds: AltFloatBounds, size = ALT_FLOAT_SIZE) {
  return {
    x: Math.max(bounds.left, Math.min(bounds.right - size, point.x)),
    y: Math.max(bounds.top, Math.min(Math.max(bounds.top, bounds.bottom - size), point.y)),
  }
}

/** 松手：吸到近的那一边，y 记成比例。 */
export function altFloatSnap(point: { x: number; y: number }, bounds: AltFloatBounds, size = ALT_FLOAT_SIZE): AltFloatPos {
  const center = point.x + size / 2
  const side: AltFloatSide = center < (bounds.left + bounds.right) / 2 ? 'left' : 'right'
  const span = bounds.bottom - bounds.top - size
  return { side, ratio: span > 0 ? clamp01((point.y - bounds.top) / span) : 0 }
}

/** 菜单往屏幕里面开；圆点在下半就往上开。 */
export const altFloatMenuPlacement = (pos: AltFloatPos) => ({ toward: pos.side === 'right' ? 'left' as const : 'right' as const, up: pos.ratio > 0.45 })

/** v491 量出来跟上次一样（差不到半像素）就不 setState：每 1.2 秒补量 / 键盘滚动时不让圆点白白重画。 */
export function sameAltFloatBounds(old: AltFloatBounds | null, next: AltFloatBounds) {
  return Boolean(old) && Math.abs(old!.left - next.left) < 0.5 && Math.abs(old!.right - next.right) < 0.5 && Math.abs(old!.top - next.top) < 0.5 && Math.abs(old!.bottom - next.bottom) < 0.5
}

/** v511 这个群里她所有马甲的名字（现有的 + 删掉的，历史里还会出现）：表格记忆里一律标「（真人群友）」。 */
export function phoneAltNamesOf(phone: PhoneAltState | undefined | null): string[] {
  if (!phone) return []
  const gone = phone.altsGone && typeof phone.altsGone === 'object' ? Object.values(phone.altsGone).map((item) => (item && typeof item.name === 'string' ? item.name.trim() : '')) : []
  return [...new Set([...readPhoneAlts(phone.alts).map((alt) => alt.name), ...gone].filter(Boolean))]
}
