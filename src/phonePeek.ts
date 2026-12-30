// v493 查 TA 的手机：纯函数（解析、缓存判断、提示词组装、「让 TA 知道」的那句背景）。没有 React、没有请求。
// 思路参考猫箱「查Ta手机」、筑梦岛「Ta的手机」：备忘录 / 搜索记录 / 购物 / 相册（只写文字）/ 聊天 / 最近通话。

export const PHONE_PEEK_KEY = 'weijing.phonePeek'   // weijing. 开头：自动进本机完整备份和云备份
export const PHONE_PEEK_EVENT = 'weijing:phone-peek'
/** 缓存多久内再打开直接看（24 小时）。 */
export const PHONE_PEEK_FRESH_MS = 24 * 3600_000
/** 「让 TA 知道」那句背景最多留多久（过了就当她没提起过，不再带）。 */
export const PHONE_PEEK_PENDING_MS = 2 * 24 * 3600_000

export type PeekMemo = { title: string; text: string; time?: string; secret?: boolean }
export type PeekSearch = { q: string; time?: string; secret?: boolean }
export type PeekShop = { name: string; price?: string; status?: string; note?: string; secret?: boolean }
export type PeekPhoto = { desc: string; time?: string; album?: string; secret?: boolean }
export type PeekChatLine = { me: boolean; text: string }
export type PeekChat = { with: string; lines: PeekChatLine[]; time?: string; secret?: boolean }
export type PeekCall = { with: string; kind: '呼出' | '呼入' | '未接'; time?: string; duration?: string }
export type PeekData = {
  memos: PeekMemo[]
  searches: PeekSearch[]
  cart: PeekShop[]
  orders: PeekShop[]
  photos: PeekPhoto[]
  chats: PeekChat[]
  calls: PeekCall[]
  /** 锁屏 / 桌面上那句小字（可空）。 */
  status?: string
}
export type PeekApp = 'memos' | 'searches' | 'shop' | 'photos' | 'chats' | 'calls'
export const PEEK_APPS: Array<{ key: PeekApp; label: string; icon: string }> = [
  { key: 'memos', label: '备忘录', icon: '📝' },
  { key: 'searches', label: '搜索记录', icon: '🔍' },
  { key: 'shop', label: '购物车', icon: '🛒' },
  { key: 'photos', label: '相册', icon: '🖼️' },
  { key: 'chats', label: '微信', icon: '💬' },
  { key: 'calls', label: '最近通话', icon: '📞' },
]

export type PeekEntry = { data: PeekData; at: number; model?: string }
export type PeekPending = { apps: PeekApp[]; at: number }
export type PeekStore = {
  byChar: Record<string, PeekEntry>
  /** 「让 TA 知道我查过」：按角色记，默认关。 */
  tell: Record<string, boolean>
  /** 开着开关时她翻过哪些 App，等 TA 下次在私聊里回她时带一句。 */
  pending: Record<string, PeekPending>
}

const MAX = { memos: 6, searches: 12, cart: 6, orders: 6, photos: 8, chats: 4, lines: 10, calls: 8 }

const str = (value: unknown, max: number) => {
  if (typeof value === 'number' && Number.isFinite(value)) value = String(value)
  if (typeof value !== 'string') return ''
  const text = value.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
  return text.length > max ? `${text.slice(0, max)}…` : text
}
const opt = (value: unknown, max: number) => str(value, max) || undefined
const truthy = (value: unknown) => value === true || value === 'true' || value === 1 || value === '是'
const pick = (obj: Record<string, unknown>, keys: string[]) => { for (const key of keys) if (obj[key] !== undefined && obj[key] !== null) return obj[key]; return undefined }
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : value && typeof value === 'object' ? Object.values(value as Record<string, unknown>) : []
const asObj = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : typeof value === 'string' ? { text: value } : {}

/** 从模型输出里拿出 JSON 文本：去掉 <think>、```json 围栏，取第一个配平的 {…}。 */
export function extractJsonObject(raw: string): string | null {
  const text = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^[\s\S]*?<\/think>/i, '').replace(/```(?:json)?/gi, '')
  const start = text.indexOf('{')
  if (start < 0) return null
  let depth = 0
  let inStr = false
  let esc = false
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i]
    if (inStr) {
      if (esc) esc = false
      else if (ch === '\\') esc = true
      else if (ch === '"') inStr = false
      continue
    }
    if (ch === '"') inStr = true
    else if (ch === '{') depth += 1
    else if (ch === '}') { depth -= 1; if (depth === 0) return text.slice(start, i + 1) }
  }
  // 截断了（字数用完）：补齐括号再试。
  return closeTruncated(text.slice(start))
}

/** 被截断的 JSON：丢掉最后一个不完整的值，补上缺的 ] }。 */
function closeTruncated(text: string): string | null {
  const stack: string[] = []
  let inStr = false
  let esc = false
  let lastSafe = -1
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (inStr) {
      if (esc) esc = false
      else if (ch === '\\') esc = true
      else if (ch === '"') inStr = false
      continue
    }
    if (ch === '"') inStr = true
    else if (ch === '{' || ch === '[') stack.push(ch === '{' ? '}' : ']')
    else if (ch === '}' || ch === ']') { stack.pop(); lastSafe = i }
    else if (ch === ',') lastSafe = i - 1
  }
  if (lastSafe < 0) return null
  const head = text.slice(0, lastSafe + 1)
  // 重新数一遍 head 里没闭合的括号
  const open: string[] = []
  inStr = false; esc = false
  for (const ch of head) {
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue }
    if (ch === '"') inStr = true
    else if (ch === '{' || ch === '[') open.push(ch === '{' ? '}' : ']')
    else if (ch === '}' || ch === ']') open.pop()
  }
  return head.replace(/,\s*$/, '') + open.reverse().join('')
}

/** 宽松 JSON.parse：尾逗号、// 注释、全角引号当分隔符、单引号键。 */
export function looseJsonParse(text: string): unknown {
  const tries = [
    (t: string) => t,
    (t: string) => t.replace(/,\s*([}\]])/g, '$1'),
    (t: string) => t.replace(/^\s*\/\/.*$/gm, '').replace(/,\s*([}\]])/g, '$1'),
    (t: string) => t.replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1'),
    (t: string) => t.replace(/'([^'\n]*?)'\s*:/g, '"$1":').replace(/:\s*'([^'\n]*?)'/g, ': "$1"').replace(/,\s*([}\]])/g, '$1'),
  ]
  for (const fix of tries) {
    try { return JSON.parse(fix(text)) } catch { /* next */ }
  }
  return undefined
}

const callKind = (value: unknown): PeekCall['kind'] => {
  const text = String(value || '')
  if (/未接|missed|拒/.test(text)) return '未接'
  if (/呼入|来电|in/i.test(text) && !/呼出/.test(text)) return '呼入'
  return '呼出'
}

/** 把模型给的对象整理成 PeekData；字段名中英都认。完全没内容返回 null。 */
export function normalizePeekData(input: unknown): PeekData | null {
  const root = asObj(input)
  const memos = list(pick(root, ['memos', 'notes', 'memo', '备忘录'])).map(asObj).map((item) => ({
    title: str(pick(item, ['title', '标题']), 30) || str(pick(item, ['text', 'content', '内容']), 14),
    text: str(pick(item, ['text', 'content', 'body', '内容']), 400),
    time: opt(pick(item, ['time', 'date', '时间']), 20),
    ...(truthy(pick(item, ['secret', '秘密'])) ? { secret: true } : {}),
  })).filter((item) => item.text || item.title).slice(0, MAX.memos)
  const searches = list(pick(root, ['searches', 'search', 'searchHistory', '搜索记录', '搜索'])).map(asObj).map((item) => ({
    q: str(pick(item, ['q', 'query', 'text', 'keyword', '内容']), 60),
    time: opt(pick(item, ['time', 'date', '时间']), 20),
    ...(truthy(pick(item, ['secret', '秘密'])) ? { secret: true } : {}),
  })).filter((item) => item.q).slice(0, MAX.searches)
  const shop = (value: unknown, max: number) => list(value).map(asObj).map((item) => ({
    name: str(pick(item, ['name', 'item', 'title', 'text', '商品']), 50),
    price: opt(pick(item, ['price', '价格']), 16),
    status: opt(pick(item, ['status', '状态']), 16),
    note: opt(pick(item, ['note', 'remark', '备注']), 60),
    ...(truthy(pick(item, ['secret', '秘密'])) ? { secret: true } : {}),
  })).filter((item) => item.name).slice(0, max)
  const cart = shop(pick(root, ['cart', '购物车']), MAX.cart)
  const orders = shop(pick(root, ['orders', 'order', '订单']), MAX.orders)
  const photos = list(pick(root, ['photos', 'album', 'gallery', '相册'])).map(asObj).map((item) => ({
    desc: str(pick(item, ['desc', 'description', 'text', 'caption', '描述']), 160),
    time: opt(pick(item, ['time', 'date', '时间']), 20),
    album: opt(pick(item, ['album', '相簿']), 12),
    ...(truthy(pick(item, ['secret', '秘密'])) ? { secret: true } : {}),
  })).filter((item) => item.desc).slice(0, MAX.photos)
  const chats = list(pick(root, ['chats', 'messages', 'wechat', '聊天'])).map(asObj).map((item) => {
    const lines = list(pick(item, ['lines', 'messages', 'msgs', '内容'])).map((line) => {
      if (typeof line === 'string') {
        const match = line.match(/^\s*(我|TA|对方|[^：:]{1,12})[：:]\s*(.+)$/)
        return match ? { me: match[1] === '我', text: str(match[2], 120) } : { me: false, text: str(line, 120) }
      }
      const obj = asObj(line)
      const from = String(pick(obj, ['from', 'who', 'speaker', '谁']) ?? '')
      return { me: truthy(pick(obj, ['me', 'self'])) || /^(me|我|self|mine)$/i.test(from), text: str(pick(obj, ['text', 'content', 'msg', '内容']), 120) }
    }).filter((line) => line.text).slice(-MAX.lines)
    return { with: str(pick(item, ['with', 'name', 'contact', '对象']), 16), lines, time: opt(pick(item, ['time', 'date', '时间']), 20), ...(truthy(pick(item, ['secret', '秘密'])) ? { secret: true } : {}) }
  }).filter((item) => item.with && item.lines.length).slice(0, MAX.chats)
  const calls = list(pick(root, ['calls', 'callLog', 'recentCalls', '最近通话', '通话'])).map(asObj).map((item) => ({
    with: str(pick(item, ['with', 'name', 'contact', '对象']), 16),
    kind: callKind(pick(item, ['kind', 'type', '类型'])),
    time: opt(pick(item, ['time', 'date', '时间']), 20),
    duration: opt(pick(item, ['duration', '时长']), 12),
  })).filter((item) => item.with).slice(0, MAX.calls)
  const status = opt(pick(root, ['status', 'signature', '签名']), 40)
  const data: PeekData = { memos, searches, cart, orders, photos, chats, calls, ...(status ? { status } : {}) }
  const filled = memos.length + searches.length + cart.length + orders.length + photos.length + chats.length
  return filled ? data : null
}

/** 模型原话 → PeekData；读不出来给 reason（含原话开头，方便排查）。 */
export function parsePhonePeek(raw: string): { data: PeekData } | { error: string } {
  const text = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
  if (!text) return { error: '模型返回了空内容' }
  const json = extractJsonObject(text)
  if (!json) return { error: `回复里没有 JSON（${text.replace(/\s+/g, ' ').slice(0, 80)}）` }
  const parsed = looseJsonParse(json)
  if (parsed === undefined) return { error: `JSON 读不出来（${json.replace(/\s+/g, ' ').slice(0, 80)}）` }
  const data = normalizePeekData(parsed)
  return data ? { data } : { error: `JSON 里没有可用内容（${json.replace(/\s+/g, ' ').slice(0, 80)}）` }
}

// ---------- 缓存 ----------
export function emptyPeekStore(): PeekStore { return { byChar: {}, tell: {}, pending: {} } }

export function normalizePeekStore(value: unknown): PeekStore {
  const root = asObj(value)
  const store = emptyPeekStore()
  for (const [id, entry] of Object.entries(asObj(root.byChar))) {
    const item = asObj(entry)
    const data = normalizePeekData(item.data)
    const at = Number(item.at)
    if (data && Number.isFinite(at) && at > 0) store.byChar[id] = { data, at, ...(typeof item.model === 'string' ? { model: item.model.slice(0, 60) } : {}) }
  }
  for (const [id, on] of Object.entries(asObj(root.tell))) if (on === true) store.tell[id] = true
  for (const [id, entry] of Object.entries(asObj(root.pending))) {
    const item = asObj(entry)
    const apps = list(item.apps).filter((app): app is PeekApp => PEEK_APPS.some((known) => known.key === app))
    const at = Number(item.at)
    if (apps.length && Number.isFinite(at)) store.pending[id] = { apps: [...new Set(apps)], at }
  }
  return store
}

export function readPeekStore(storage?: Pick<Storage, 'getItem'>): PeekStore {
  try { return normalizePeekStore(JSON.parse((storage ?? globalThis.localStorage).getItem(PHONE_PEEK_KEY) || 'null')) } catch { return emptyPeekStore() }
}

/** 存不进去（空间满 / 隐私模式）返回 false。 */
export function writePeekStore(store: PeekStore, storage?: Pick<Storage, 'setItem'>): boolean {
  try { (storage ?? globalThis.localStorage).setItem(PHONE_PEEK_KEY, JSON.stringify(store)) } catch { return false }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PHONE_PEEK_EVENT))
  return true
}

/** 缓存还新鲜（24 小时内生成的）→ 直接看，不请求。 */
export function peekCacheFresh(entry: PeekEntry | undefined, now: number) {
  return Boolean(entry && entry.at <= now + 60_000 && now - entry.at < PHONE_PEEK_FRESH_MS)
}

export function setPeekEntry(store: PeekStore, charId: string, entry: PeekEntry): PeekStore {
  // 重新生成 = 换了一部手机内容，之前没带出去的「她看到了什么」作废。
  const pending = { ...store.pending }
  delete pending[charId]
  return { ...store, byChar: { ...store.byChar, [charId]: entry }, pending }
}

export function setPeekTell(store: PeekStore, charId: string, on: boolean): PeekStore {
  const tell = { ...store.tell }
  const pending = { ...store.pending }
  if (on) tell[charId] = true
  else { delete tell[charId]; delete pending[charId] }
  return { ...store, tell, pending }
}

/** 开着开关时她点开某个 App：记下来（关着不记）。 */
export function notePeekSeen(store: PeekStore, charId: string, app: PeekApp, now: number): PeekStore {
  if (!store.tell[charId] || !store.byChar[charId]) return store
  const old = store.pending[charId]
  const apps = old && now - old.at < PHONE_PEEK_PENDING_MS ? old.apps : []
  if (apps.includes(app) && old) return { ...store, pending: { ...store.pending, [charId]: { apps, at: now } } }
  return { ...store, pending: { ...store.pending, [charId]: { apps: [...apps, app], at: now } } }
}

export function clearPeekPending(store: PeekStore, charId: string): PeekStore {
  if (!store.pending[charId]) return store
  const pending = { ...store.pending }
  delete pending[charId]
  return { ...store, pending }
}

const firstSecret = <T extends { secret?: boolean }>(items: T[]) => items.find((item) => item.secret) || items[0]

/** 一个 App 里她「看到了」什么（挑带 secret 的那条，没有就第一条）。 */
export function peekSeenSample(data: PeekData, app: PeekApp): string {
  if (app === 'memos') { const memo = firstSecret(data.memos); return memo ? `备忘录「${memo.title || str(memo.text, 16)}」${memo.text && memo.text !== memo.title ? `：${str(memo.text, 40)}` : ''}` : '' }
  if (app === 'searches') { const items = [firstSecret(data.searches), ...data.searches.filter((item) => item !== firstSecret(data.searches))].filter(Boolean).slice(0, 2); return items.length ? `搜索记录里搜过「${items.map((item) => item!.q).join('」「')}」` : '' }
  if (app === 'shop') { const item = firstSecret([...data.cart, ...data.orders]); return item ? `购物车 / 订单里的「${item.name}」${item.note ? `（${str(item.note, 20)}）` : ''}` : '' }
  if (app === 'photos') { const photo = firstSecret(data.photos); return photo ? `相册里一张：${str(photo.desc, 40)}` : '' }
  if (app === 'chats') { const chat = firstSecret(data.chats); return chat ? `你和${chat.with}的聊天（${str(chat.lines.slice(-2).map((line) => `${line.me ? '你' : chat.with}：${line.text}`).join(' / '), 60)}）` : '' }
  if (app === 'calls') { const call = data.calls[0]; return call ? `最近通话（${call.with}${call.kind === '未接' ? ' 未接' : ''}）` : '' }
  return ''
}

/**
 * 「让 TA 知道我查过」：TA 下次在私聊里回她时，本轮背景（请求尾巴，不进开头 system、不存）带的那句。
 * 没开开关 / 没看过 / 太久以前 / 缓存没了 → ''。
 */
export function phonePeekAwareNote(store: PeekStore, charId: string, userName: string, now: number): string {
  const pending = store.pending[charId]
  const entry = store.byChar[charId]
  if (!store.tell[charId] || !pending || !entry || now - pending.at > PHONE_PEEK_PENDING_MS) return ''
  const seen = pending.apps.map((app) => peekSeenSample(entry.data, app)).filter(Boolean).slice(0, 4)
  if (!seen.length) return ''
  return `（只有你知道的背景，不是她这条消息里说的：${userName}刚偷看了你的手机，看到了${seen.join('；')}。你发现了，可以按你的性格自然反应——害羞、装傻、嘴硬、反问她、借机说点真心话都行；不用一口气全复述，也别说成是系统告诉你的。）`
}

// ---------- 提示词 ----------
export type PeekPromptInput = {
  name: string
  /** 人设简介（只带简介，不带全份）。 */
  description?: string
  personality?: string
  tagline?: string
  userName: string
  /** 和她的关系 / 记忆摘要（已拼好的几行）。 */
  memories: string[]
  /** 最近私聊：「名字：话」。 */
  dmLines: string[]
  /** 相关群聊：每个群的标题 + 几行。 */
  groups: Array<{ title: string; lines: string[] }>
  /** 联系人：小手机里的群友 / 私聊对象（名字 + 一句简介）。 */
  contacts: Array<{ name: string; brief?: string }>
  /** 现在的时间（给模型定时间用）。 */
  nowLabel: string
}

export const PEEK_BUDGET = { description: 360, personality: 140, memories: 900, memoryLine: 160, dm: 30, dmLine: 90, groupLines: 16, groupLine: 70, groups: 2, contacts: 10, contactBrief: 40 }

const clipLines = (lines: string[], count: number, max: number) => lines.map((line) => str(line.replace(/\s+/g, ' '), max)).filter(Boolean).slice(-count)
const budgetLines = (lines: string[], each: number, total: number) => {
  const out: string[] = []
  let used = 0
  for (const line of lines) {
    const text = str(line.replace(/\s+/g, ' '), each)
    if (!text) continue
    if (used + text.length > total) break
    out.push(text)
    used += text.length
  }
  return out
}

export const PEEK_JSON_SHAPE = `{
  "status": "锁屏签名一句（可空）",
  "memos": [{"title": "标题", "text": "正文，可以几行", "time": "12/28", "secret": false}],
  "searches": [{"q": "搜索词", "time": "昨天 02:13", "secret": false}],
  "cart": [{"name": "商品", "price": "¥129", "note": "为什么加进购物车（可空）", "secret": false}],
  "orders": [{"name": "商品", "price": "¥39", "status": "已签收", "secret": false}],
  "photos": [{"desc": "照片画面的文字描述", "time": "12/26", "album": "最近项目", "secret": false}],
  "chats": [{"with": "联系人名字", "time": "21:40", "lines": [{"from": "me", "text": "…"}, {"from": "them", "text": "…"}]}],
  "calls": [{"with": "名字", "kind": "呼出|呼入|未接", "time": "昨天 23:10", "duration": "3分12秒"}]
}`

/** 一次请求的提示词（system + user）。只带简介和摘要，控制在几千字。 */
export function buildPhonePeekMessages(input: PeekPromptInput) {
  const { name, userName } = input
  const persona = [
    `【${name}${input.tagline ? `｜${str(input.tagline, 30)}` : ''}】`,
    input.description && `简介：${str(input.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), PEEK_BUDGET.description)}`,
    input.personality && `性格：${str(input.personality.replace(/\s+/g, ' '), PEEK_BUDGET.personality)}`,
  ].filter(Boolean).join('\n')
  const memories = budgetLines(input.memories, PEEK_BUDGET.memoryLine, PEEK_BUDGET.memories)
  const dm = clipLines(input.dmLines, PEEK_BUDGET.dm, PEEK_BUDGET.dmLine)
  const groups = input.groups.slice(0, PEEK_BUDGET.groups).map((group) => ({ title: str(group.title, 20), lines: clipLines(group.lines, PEEK_BUDGET.groupLines, PEEK_BUDGET.groupLine) })).filter((group) => group.lines.length)
  const contacts = input.contacts.filter((item) => item.name && item.name !== name).slice(0, PEEK_BUDGET.contacts)
  const system = `你在为惟境「小手机」生成「${name}」手机里的内容：${userName}拿到了${name}的手机，正在偷偷翻看。只输出一个 JSON 对象，不要解释、不要 Markdown 代码块。

【这个人】
${persona}
（${name}是在惟境里演这张角色卡的 AI，戏外在小手机上和${userName}、群友们像真人一样生活、聊天。手机内容是戏外这个人的手机：带着角色的性格和味道，但以戏外日常为主。）

【和${userName}的关系 / 记忆】
${memories.length ? memories.join('\n') : '（没有记录，按最近聊天判断。）'}

${dm.length ? `【最近和${userName}的私聊】\n${dm.join('\n')}\n\n` : ''}${groups.length ? `【最近的群聊】\n${groups.map((group) => `「${group.title}」\n${group.lines.join('\n')}`).join('\n')}\n\n` : ''}【手机里的联系人（聊天、通话优先用这些人）】
${contacts.length ? contacts.map((item) => `${item.name}${item.brief ? `：${str(item.brief, PEEK_BUDGET.contactBrief)}` : ''}`).join('\n') : '（没有群友，可以只写和' + userName + '的聊天，或人设里本来就有的人。）'}

【要求】
1. 活人感：像真人手机——琐碎、有时间感（现在是${input.nowLabel}，内容集中在最近几天）、有口头禅和错别字级的随意，不要每条都在想${userName}。
2. 要有一两个小秘密 / 彩蛋，标 "secret": true：比如关于${userName}的备忘录、偷偷搜过的东西、给她挑的礼物、存着的她的照片或截图、跟群友聊到她。分寸按你们现在的关系来：关系还生疏就含蓄，亲近就可以更明显。
3. 不违背人设，不违背上面已经发生的剧情和聊天；不编重大新事件（分手、表白、受伤之类），不替${userName}做决定。
4. 聊天（chats）对象优先用上面的联系人，内容符合他们和${name}的关系、接得上最近群聊；"from": "me" 是${name}自己。可以有一段和${userName}的私聊截取，但别照抄上面的原话。
5. 相册只写照片的文字描述，不要链接。称呼${userName}就用「${userName}」或${name}平时对她的叫法。
6. 数量：memos 3–5，searches 6–10，cart 2–4，orders 2–4，photos 4–6，chats 2–3（每段 4–8 句），calls 3–6。每条简短。
格式：
${PEEK_JSON_SHAPE}`
  const user = `生成${name}的手机内容。只输出 JSON。`
  return [{ role: 'system' as const, content: system }, { role: 'user' as const, content: user }]
}

// ---------- 并发 ----------
/** 渠道「忙」用的键：同一个地址 + 同一把 key 算同一个渠道（中转站多按 key 限并发）。 */
export function peekChannelKey(api: { baseUrl?: string; apiKey?: string }) {
  return `${String(api.baseUrl || '').trim().replace(/\/+$/, '')}|${String(api.apiKey || '').trim().slice(-10)}`
}

/** 失败时给她看的一行：原因 + 括号里的原文。 */
export function peekFailText(reason: string, raw?: string) {
  const detail = str(String(raw || '').replace(/\s+/g, ' '), 160)
  return detail && !reason.includes(detail) ? `没打开（${reason}｜${detail}）` : `没打开（${reason}）`
}

export function peekAgeLabel(at: number, now: number) {
  const minutes = Math.max(0, Math.round((now - at) / 60_000))
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes} 分钟前`
  const hours = Math.round(minutes / 60)
  return hours < 24 ? `${hours} 小时前` : `${Math.round(hours / 24)} 天前`
}
