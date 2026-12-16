/**
 * v386：工坊助手自己的记忆库 + 召回。
 * - 以前「助手记得的你」是一整段文字（weijing.workshop.copilotProfile），现在拆成一条条记忆：
 *   {id, text, kind, createdAt, updatedAt, pinned}，存在 weijing.workshop.copilotMemories。
 * - 第一次读取时把旧的整段按行/条目拆进来；旧键只读不删（迁移失败也不丢）。
 * - 每轮只挑相关的几条注入：置顶的永远带；其余按语义相似度（向量）→ 关键词 → 最近更新 排，
 *   截到 top K 和字数预算。
 * 纯函数为主，便于测试；向量缓存在独立 IndexedDB（weijing_workshop_memory_vectors）。
 */
import { cosine, normalize } from './semanticVectorDb'
import { tlAbsolutizeRelative, tlMemoryPromptTag, tlParseExtractedDate } from './timeLabels'

export const COPILOT_MEMORIES_KEY = 'weijing.workshop.copilotMemories'
export const LEGACY_COPILOT_PROFILE_KEY = 'weijing.workshop.copilotProfile'
export const COPILOT_SEMANTIC_KEY = 'weijing.workshop.copilotSemantic'
/** 卡片档案 = 每张一起做过的卡的工作底稿（故事/分组、定下的世界观、状态栏与美化、她否掉的、已配的 NPC 与关系、没做完的）；经过 = 哪天一起做了什么（带 happenedAt） */
export const COPILOT_MEMORY_KINDS = ['卡片档案', '经过', '偏好', '做卡习惯', '卡片关系', '世界观', '禁区', '其他'] as const
export type CopilotMemoryKind = typeof COPILOT_MEMORY_KINDS[number]
export type CopilotMemoryEntry = {
  id: string; text: string; kind: CopilotMemoryKind; createdAt: number; updatedAt: number; pinned: boolean
  /** 这件事发生在哪天（当天中午的时间戳，本机时区）；偏好类可以没有 */
  happenedAt?: number
  /** 这条记忆说的是哪几张卡（卡名），召回按卡名加权、提醒助手 readCards */
  cards?: string[]
}

export const RECALL_TOP_K = 8
export const RECALL_CHAR_BUDGET = 3000
/** 记忆条目短，和请求的余弦一般比聊天片段低一点 */
export const MEMORY_SEMANTIC_THRESHOLD = 0.45
export const MAX_COPILOT_MEMORIES = 300
const ENTRY_MAX = 900

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`)

export function normalizeKind(value: unknown): CopilotMemoryKind {
  const text = String(value || '').trim()
  const hit = COPILOT_MEMORY_KINDS.find((kind) => kind === text)
  if (hit) return hit
  if (/卡名|做过|已做|作品|档案|底稿/.test(text)) return '卡片档案'
  if (/经过|时间线|那天|日志/.test(text)) return '经过'
  if (/关系|副卡|NPC|主卡/i.test(text)) return '卡片关系'
  if (/世界|设定|背景/.test(text)) return '世界观'
  if (/禁|雷|不要|讨厌/.test(text)) return '禁区'
  if (/习惯|流程|要求/.test(text)) return '做卡习惯'
  if (/偏好|审美|喜欢|口味|风格/.test(text)) return '偏好'
  return '其他'
}

/** 根据一句话的内容猜分类（迁移旧整段、模型没给分类时用） */
export function guessKind(text: string): CopilotMemoryKind {
  if (/^\d{1,2}月\d{1,2}日|^\d{4}[-年]/.test(text)) return '经过'
  if (/^[^：:]{1,16}[：:].*(卡|设定|风格|定下)/.test(text) && /卡/.test(text)) return '卡片档案'
  if (/副卡|NPC|主卡|同一世界|同世界/i.test(text)) return '卡片关系'
  if (/不要|别|讨厌|雷点|禁止|不喜欢|避免/.test(text)) return '禁区'
  if (/世界观|世界书|时代|朝代|民国|架空/.test(text)) return '世界观'
  if (/先问|直接做|习惯|流程|长度|格式/.test(text)) return '做卡习惯'
  if (/喜欢|偏好|配色|颜色|风格|气泡|状态栏|字体|文风/.test(text)) return '偏好'
  return '其他'
}

export const normalizeMemoryText = (text: string) => text.replace(/\s+/g, ' ').trim()
const compareKey = (text: string) => normalizeMemoryText(text).replace(/[，,。.；;：:！!？?、\s"'“”‘’（）()【】[\]·…-]/g, '').toLowerCase()

const cleanCards = (value: unknown) => Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean))].slice(0, 6) : []

export function createCopilotMemory(text: string, kind?: CopilotMemoryKind | string, now = Date.now(), pinned = false, extra: { happenedAt?: number; cards?: string[] } = {}): CopilotMemoryEntry {
  const clean = normalizeMemoryText(text).slice(0, ENTRY_MAX)
  const cards = cleanCards(extra.cards)
  return { id: newId(), text: clean, kind: kind ? normalizeKind(kind) : guessKind(clean), createdAt: now, updatedAt: now, pinned, ...(extra.happenedAt ? { happenedAt: extra.happenedAt } : {}), ...(cards.length ? { cards } : {}) }
}

/** 旧的整段「助手记得的你」→ 一条条记忆。按行拆，去掉条目符号；分组标题行（以：结尾）当成后面几行的前缀分类。 */
export function migrateProfileText(text: string, now = Date.now()): CopilotMemoryEntry[] {
  const out: CopilotMemoryEntry[] = []
  const seen = new Set<string>()
  let heading = ''
  for (const rawLine of String(text || '').split(/\r?\n/)) {
    if (!rawLine.trim()) { heading = ''; continue }
    const line = rawLine.replace(/^\s*(?:[-*•·●▪◦]|\d+[.、)）]|[（(]\d+[)）])\s*/, '').trim()
    if (!line) continue
    if (/^[#【]?[^：:，,。]{1,14}[：:】]$/.test(line) || /^#+\s/.test(rawLine.trim())) { heading = line.replace(/^#+\s*/, '').replace(/[：:】【]/g, ''); continue }
    const key = compareKey(line)
    if (!key || seen.has(key)) continue
    seen.add(key)
    const kind = heading ? normalizeKind(heading) : guessKind(line)
    out.push(createCopilotMemory(line, kind === '其他' ? guessKind(line) : kind, now))
  }
  return out
}

function sanitizeEntries(value: unknown): CopilotMemoryEntry[] | null {
  if (!Array.isArray(value)) return null
  const now = Date.now()
  return value.filter((item) => item && typeof item === 'object' && typeof (item as CopilotMemoryEntry).text === 'string' && (item as CopilotMemoryEntry).text.trim())
    .map((item) => {
      const entry = item as Partial<CopilotMemoryEntry>
      return {
        id: typeof entry.id === 'string' && entry.id ? entry.id : newId(),
        text: normalizeMemoryText(entry.text || '').slice(0, ENTRY_MAX),
        kind: normalizeKind(entry.kind),
        createdAt: Number(entry.createdAt) || now,
        updatedAt: Number(entry.updatedAt) || Number(entry.createdAt) || now,
        pinned: entry.pinned === true,
        ...(Number(entry.happenedAt) > 0 ? { happenedAt: Number(entry.happenedAt) } : {}),
        ...(cleanCards(entry.cards).length ? { cards: cleanCards(entry.cards) } : {}),
      }
    })
}

/**
 * 读记忆库。新键有就用新键；没有就从旧整段迁移，并且**先写新键成功**才算迁移完成。
 * 旧键永远不删（她要回退版本时还在）。
 */
export function loadCopilotMemories(storage: Pick<Storage, 'getItem' | 'setItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): { entries: CopilotMemoryEntry[]; migrated: boolean } {
  if (!storage) return { entries: [], migrated: false }
  try {
    const raw = storage.getItem(COPILOT_MEMORIES_KEY)
    if (raw !== null) {
      const parsed = sanitizeEntries(JSON.parse(raw))
      if (parsed) return { entries: parsed, migrated: false }
    }
  } catch { /* 新键坏了：往下走迁移，旧数据还在 */ }
  let legacy = ''
  try { legacy = storage.getItem(LEGACY_COPILOT_PROFILE_KEY) || '' } catch { legacy = '' }
  const entries = migrateProfileText(legacy)
  if (!entries.length) return { entries: [], migrated: false }
  try { storage.setItem(COPILOT_MEMORIES_KEY, JSON.stringify(entries)) } catch { return { entries, migrated: false } }
  return { entries, migrated: true }
}

export function saveCopilotMemories(entries: CopilotMemoryEntry[], storage: Pick<Storage, 'setItem'> | null = typeof localStorage === 'undefined' ? null : localStorage) {
  if (!storage) return false
  try { storage.setItem(COPILOT_MEMORIES_KEY, JSON.stringify(entries)); return true } catch { return false }
}

/* ---------------- 提炼：模型输出 add / update / remove ---------------- */

type DistilledFields = { happenedAt?: number; cards?: string[] }
export type DistilledOps = { add: Array<{ text: string; kind: CopilotMemoryKind } & DistilledFields>; update: Array<{ id: string; text: string; kind?: CopilotMemoryKind } & DistilledFields>; remove: string[] }
/** 这批对话的时间范围：提炼器给的日期不在范围（±1 天）里就不收；相对说法按 anchor 换成绝对日期 */
export type DistillWindow = { minTs?: number; maxTs?: number; anchor?: number }

function extractJson(raw: string): unknown {
  const text = raw.trim().replace(/^```\w*\s*/i, '').replace(/\s*```$/i, '')
  try { return JSON.parse(text) } catch { /* 往下找 */ }
  const start = text.indexOf('{'); const end = text.lastIndexOf('}')
  if (start >= 0 && end > start) { try { return JSON.parse(text.slice(start, end + 1)) } catch { /* 不是 JSON */ } }
  return null
}

/** 解析模型的提炼结果。不是 JSON 时把每行当成一条新增（兜底，不丢信息）。 */
export function parseDistilledMemory(raw: string, window: DistillWindow = {}): DistilledOps {
  const anchor = window.anchor || window.maxTs || Date.now()
  const fix = (text: string) => normalizeMemoryText(tlAbsolutizeRelative(text, anchor))
  const fields = (item: unknown, kind?: CopilotMemoryKind): DistilledFields => {
    const source = (item && typeof item === 'object' ? item : {}) as { date?: unknown; happenedAt?: unknown; cards?: unknown }
    let happenedAt = tlParseExtractedDate(source.date ?? source.happenedAt, window.minTs, window.maxTs)
    // 经过类一定要有日期：模型没给/给错就按这批对话最后一句的那天
    if (!happenedAt && kind === '经过') { const d = new Date(anchor); happenedAt = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime() }
    const cards = cleanCards(source.cards)
    return { ...(happenedAt ? { happenedAt } : {}), ...(cards.length ? { cards } : {}) }
  }
  const data = extractJson(raw) as Record<string, unknown> | unknown[] | null
  const ops: DistilledOps = { add: [], update: [], remove: [] }
  const list = (value: unknown) => Array.isArray(value) ? value : []
  if (data && typeof data === 'object') {
    const obj = Array.isArray(data) ? { add: data } : data
    for (const item of list(obj.add)) {
      const text = typeof item === 'string' ? item : (item as { text?: unknown })?.text
      if (typeof text !== 'string' || !text.trim()) continue
      const given = normalizeKind((item as { kind?: unknown })?.kind)
      const kind = given === '其他' ? guessKind(text) : given
      ops.add.push({ text: fix(text), kind, ...fields(item, kind) })
    }
    for (const item of list(obj.update)) {
      const entry = item as { id?: unknown; text?: unknown; kind?: unknown }
      if (typeof entry?.id === 'string' && typeof entry.text === 'string' && entry.text.trim()) { const kind = entry.kind ? normalizeKind(entry.kind) : undefined; ops.update.push({ id: entry.id, text: fix(entry.text), ...(kind ? { kind } : {}), ...fields(entry, kind) }) }
    }
    for (const id of list(obj.remove)) if (typeof id === 'string' && id) ops.remove.push(id)
    return ops
  }
  const migrated = migrateProfileText(raw)
  return { add: migrated.map((entry) => ({ text: fix(entry.text), kind: entry.kind })), update: [], remove: [] }
}

const similar = (a: string, b: string) => {
  const x = compareKey(a); const y = compareKey(b)
  if (!x || !y) return false
  if (x === y) return true
  const shorter = x.length <= y.length ? x : y
  return shorter.length >= 8 && (x.includes(y) || y.includes(x))
}

/** 把提炼结果合进记忆库：更新按 id；新增和已有的近似重复就更新那条（取较长的）；置顶条目不会被模型删。 */
export function applyDistilledMemory(entries: CopilotMemoryEntry[], ops: DistilledOps, now = Date.now()): CopilotMemoryEntry[] {
  const removable = new Set(ops.remove)
  let next = entries.filter((entry) => entry.pinned || !removable.has(entry.id))
  // 先合新增（按原文去重），再按 id 更新
  for (const add of ops.add) {
    // 经过类按「同一天 + 近似」去重；同一张卡的卡片档案只留一条（模型忘了用 update 时合并进去）
    const dup = next.find((entry) => similar(entry.text, add.text) && (add.kind !== '经过' || !entry.happenedAt || !add.happenedAt || Math.abs(entry.happenedAt - add.happenedAt) < 36e5 * 30))
      || (add.kind === '卡片档案' && add.cards?.length === 1 ? next.find((entry) => entry.kind === '卡片档案' && entry.cards?.length === 1 && entry.cards[0] === add.cards![0]) : undefined)
    if (dup) {
      const longer = add.text.length > dup.text.length || (dup.kind === '卡片档案' && add.kind === '卡片档案')
      next = next.map((entry) => entry.id === dup.id ? { ...entry, ...(longer ? { text: add.text.slice(0, ENTRY_MAX), updatedAt: now } : {}), ...(add.cards?.length ? { cards: [...new Set([...(entry.cards || []), ...add.cards])].slice(0, 6) } : {}) } : entry)
      continue
    }
    next = [...next, createCopilotMemory(add.text, add.kind, now, false, { happenedAt: add.happenedAt, cards: add.cards })]
  }
  for (const update of ops.update) {
    next = next.map((entry) => entry.id === update.id && (entry.text !== update.text || (update.cards && update.cards.join() !== (entry.cards || []).join())) ? { ...entry, text: update.text.slice(0, ENTRY_MAX), kind: update.kind || entry.kind, updatedAt: now, ...(update.happenedAt ? { happenedAt: update.happenedAt } : {}), ...(update.cards?.length ? { cards: [...new Set([...(entry.cards || []), ...update.cards])].slice(0, 6) } : {}) } : entry)
  }
  // 超上限时丢最旧的非置顶
  if (next.length > MAX_COPILOT_MEMORIES) {
    const keep = new Set([...next].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt).slice(0, MAX_COPILOT_MEMORIES).map((entry) => entry.id))
    next = next.filter((entry) => keep.has(entry.id))
  }
  return next
}

/** 给提炼用：把现有记忆按「id｜分类｜内容」列出（置顶标📌），控制总长。 */
export function listMemoriesForDistill(entries: CopilotMemoryEntry[], budget = 9000): string {
  const lines: string[] = []
  let used = 0
  for (const entry of [...entries].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)) {
    const date = entry.happenedAt ? new Date(entry.happenedAt) : null
    const day = date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : ''
    const line = `${entry.id}｜${entry.kind}｜${day ? `${day}｜` : ''}${entry.cards?.length ? `卡:${entry.cards.join('、')}｜` : ''}${entry.pinned ? '📌' : ''}${entry.text}`
    if (used + line.length > budget) break
    lines.push(line); used += line.length + 1
  }
  return lines.join('\n')
}

/* ---------------- 召回 ---------------- */

const grams = (text: string) => {
  const clean = compareKey(text)
  const set = new Set<string>()
  for (const word of clean.match(/[a-z0-9]{2,}/g) || []) set.add(word)
  const han = clean.replace(/[a-z0-9]/g, '')
  for (let i = 0; i < han.length - 1; i += 1) set.add(han.slice(i, i + 2))
  return set
}

/** 关键词分：查询的二字词/英文词在条目里出现的比例（0–1）。 */
export function keywordScore(entryText: string, queries: string[]): number {
  const target = grams(entryText)
  if (!target.size) return 0
  let best = 0
  for (const query of queries) {
    const q = grams(query)
    if (!q.size) continue
    let hit = 0
    for (const gram of q) if (target.has(gram)) hit += 1
    // 同时看命中占查询和占条目的比例，短条目命中一两个词也有分
    const score = hit / Math.min(q.size, Math.max(4, target.size))
    best = Math.max(best, Math.min(1, score))
  }
  return best
}

export type RecallInput = {
  entries: CopilotMemoryEntry[]
  queries: string[]
  /** 语义分：entry id → 余弦。没开语义或失败时为空。 */
  semanticScores?: Map<string, number>
  topK?: number
  budget?: number
  threshold?: number
  /** 角色库卡名 + 当前草稿名 + 参考卡名：查询里提到哪张（或正在做哪张），讲那张卡的记忆优先 */
  cardNames?: string[]
  /** 正在做/正在参考的卡名（不用她提也算“这轮在说它”） */
  activeCards?: string[]
}
export type RecallPick = { entry: CopilotMemoryEntry; reason: 'pinned' | 'card' | 'semantic' | 'keyword' | 'recent'; score: number }

/** 查询里提到了哪些卡名（长名优先，「傅宴寒」不会被「傅宴」吃掉）。 */
export function mentionedCards(queries: string[], cardNames: string[]): string[] {
  const text = queries.join('\n')
  const out: string[] = []
  for (const name of [...new Set(cardNames.map((item) => item.trim()).filter((item) => item.length >= 2))].sort((a, b) => b.length - a.length)) {
    if (text.includes(name) && !out.some((hit) => hit.includes(name))) out.push(name)
  }
  return out
}
const entryMentions = (entry: CopilotMemoryEntry, names: string[]) => names.filter((name) => entry.cards?.includes(name) || entry.text.includes(name))

/**
 * 挑这一轮要带的记忆：
 * 1) 置顶的全部带（超预算时截断文字，也照样带）；
 * 2) 语义分 ≥ 阈值的，按分排；
 * 3) 关键词命中的，按分排；
 * 4) 还不到 top K 就用最近更新的补；
 * 非置顶部分受 top K 和字数预算约束。
 */
export function selectCopilotRecall({ entries, queries, semanticScores, topK = RECALL_TOP_K, budget = RECALL_CHAR_BUDGET, threshold = MEMORY_SEMANTIC_THRESHOLD, cardNames = [], activeCards = [] }: RecallInput): RecallPick[] {
  const picks: RecallPick[] = []
  let used = 0
  const cost = (entry: CopilotMemoryEntry) => entry.text.length + entry.kind.length + 4
  for (const entry of entries.filter((item) => item.pinned)) { picks.push({ entry, reason: 'pinned', score: 1 }); used += cost(entry) }
  const rest = entries.filter((item) => !item.pinned)
  const chosen = new Set<string>()
  const ordered: RecallPick[] = []
  // 卡名加权：她提到的卡 > 正在做/参考的卡；同一张卡里卡片档案在前，经过按日期新的在前
  const named = mentionedCards(queries, cardNames)
  const focus = [...named, ...activeCards.filter((name) => name && !named.includes(name))]
  const cardHits: RecallPick[] = []
  for (const entry of rest) {
    const hits = entryMentions(entry, focus)
    if (!hits.length) continue
    const rank = Math.min(...hits.map((name) => focus.indexOf(name)))
    const score = 3 - rank * .1 + (entry.kind === '卡片档案' ? .05 : 0) + ((entry.happenedAt || entry.updatedAt) / 1e15)
    cardHits.push({ entry, reason: 'card', score })
  }
  cardHits.sort((a, b) => b.score - a.score)
  ordered.push(...cardHits)
  if (semanticScores?.size) {
    const semantic: RecallPick[] = []
    for (const entry of rest) {
      const score = semanticScores.get(entry.id)
      if (score !== undefined && score >= threshold) semantic.push({ entry, reason: 'semantic', score })
    }
    ordered.push(...semantic.sort((a, b) => b.score - a.score))
  }
  const kw = rest.map((entry) => ({ entry, reason: 'keyword' as const, score: keywordScore(entry.text, queries) })).filter((pick) => pick.score >= .2).sort((a, b) => b.score - a.score)
  const recent = [...rest].sort((a, b) => b.updatedAt - a.updatedAt).map((entry) => ({ entry, reason: 'recent' as const, score: 0 }))
  let extra = 0
  for (const pick of [...ordered, ...kw, ...recent]) {
    if (extra >= topK) break
    if (chosen.has(pick.entry.id)) continue
    const c = cost(pick.entry)
    if (used + c > budget) continue
    chosen.add(pick.entry.id); picks.push(pick); used += c; extra += 1
  }
  return picks
}

/** 每条记忆的日期标签：经过类用发生那天，其余用最后更新那天；都带今天/昨天/N天前（召回块每轮会变）。 */
export function memoryDateTag(entry: CopilotMemoryEntry, now = Date.now()) {
  if (entry.happenedAt) return tlMemoryPromptTag({ start: entry.happenedAt, source: 'given' }, now)
  const tag = tlMemoryPromptTag({ start: entry.updatedAt, source: 'recorded' }, now)
  return tag === '[日期未知]' ? '' : tag.replace(/^\[/, '[记于')
}

export function renderCopilotRecall(picks: RecallPick[], budget = RECALL_CHAR_BUDGET, now = Date.now()): string {
  const lines: string[] = []
  let used = 0
  for (const pick of picks) {
    const cards = pick.entry.cards?.length ? `〈${pick.entry.cards.join('、')}〉` : ''
    let line = `- ${pick.entry.pinned ? '📌' : ''}${memoryDateTag(pick.entry, now)}【${pick.entry.kind}】${cards}${pick.entry.text}`
    if (used + line.length > budget) {
      if (pick.reason !== 'pinned') continue
      line = line.slice(0, Math.max(40, budget - used))
    }
    lines.push(line); used += line.length + 1
  }
  return lines.join('\n')
}

/** 召回用的查询：这次的请求 + 最近两句她说的话。 */
export function recallQueries(request: string, recentUserTexts: string[]): string[] {
  const clip = (text: string) => normalizeMemoryText(text).slice(-500)
  const list = [clip(request), ...recentUserTexts.slice(-2).map(clip)].filter(Boolean)
  return [...new Set(list)]
}

/* ---------------- 向量缓存（IndexedDB，按 id + 内容哈希 + 模型） ---------------- */

export function memoryHash(text: string, model: string): string {
  let h = 0x811c9dc5
  const input = `${model}\u0000${text}`
  for (let i = 0; i < input.length; i += 1) { h ^= input.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return h.toString(36)
}
export type MemoryVector = { id: string; hash: string; vec: Float32Array }
export interface MemoryVectorStore { all(): Promise<MemoryVector[]>; put(rows: MemoryVector[]): Promise<void>; remove(ids: string[]): Promise<void> }

const DB_NAME = 'weijing_workshop_memory_vectors'
let dbPromise: Promise<IDBDatabase> | undefined
const req = <T,>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
function openDb() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1)
    open.onupgradeneeded = () => { if (!open.result.objectStoreNames.contains('vectors')) open.result.createObjectStore('vectors', { keyPath: 'id' }) }
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => { dbPromise = undefined; reject(open.error) }
  })
  return dbPromise
}
export const idbMemoryVectorStore: MemoryVectorStore = {
  async all() { const db = await openDb(); return req(db.transaction('vectors').objectStore('vectors').getAll()) as Promise<MemoryVector[]> },
  async put(rows) { if (!rows.length) return; const db = await openDb(); const tx = db.transaction('vectors', 'readwrite'); for (const row of rows) tx.objectStore('vectors').put(row); await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error) }) },
  async remove(ids) { if (!ids.length) return; const db = await openDb(); const tx = db.transaction('vectors', 'readwrite'); for (const id of ids) tx.objectStore('vectors').delete(id); await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error) }) },
}

/** 只嵌入变了的条目（id 新出现或内容/模型哈希变了），删掉已不存在条目的向量。返回最新的 id → 向量。 */
export async function syncMemoryVectors(entries: CopilotMemoryEntry[], model: string, embed: (texts: string[], signal?: AbortSignal) => Promise<number[][]>, store: MemoryVectorStore = idbMemoryVectorStore, signal?: AbortSignal): Promise<Map<string, Float32Array>> {
  const existing = await store.all()
  const byId = new Map(existing.map((row) => [row.id, row]))
  const live = new Set(entries.map((entry) => entry.id))
  await store.remove(existing.filter((row) => !live.has(row.id)).map((row) => row.id))
  const stale = entries.filter((entry) => byId.get(entry.id)?.hash !== memoryHash(`【${entry.kind}】${entry.text}`, model))
  const out = new Map<string, Float32Array>()
  for (const entry of entries) { const row = byId.get(entry.id); if (row && !stale.includes(entry)) out.set(entry.id, row.vec) }
  for (let i = 0; i < stale.length; i += 32) {
    if (signal?.aborted) break
    const batch = stale.slice(i, i + 32)
    const vectors = await embed(batch.map((entry) => `【${entry.kind}】${entry.text}`), signal)
    const rows = batch.map((entry, index) => ({ id: entry.id, hash: memoryHash(`【${entry.kind}】${entry.text}`, model), vec: normalize(vectors[index]) }))
    await store.put(rows)
    for (const row of rows) out.set(row.id, row.vec)
  }
  return out
}

/** 每条记忆对多路查询向量取最高余弦。 */
export function semanticMemoryScores(queryVecs: ArrayLike<number>[], vectors: Map<string, Float32Array>): Map<string, number> {
  const scores = new Map<string, number>()
  for (const raw of queryVecs) {
    const q = normalize(raw)
    for (const [id, vec] of vectors) {
      if (vec.length !== q.length) continue
      const score = cosine(q, vec)
      if (score > (scores.get(id) ?? -1)) scores.set(id, score)
    }
  }
  return scores
}

/**
 * 召回到的记忆里提到、角色库里确实有、但还不在参考卡/草稿里的卡：提醒助手先 readCards 翻出来，
 * 她只说「给傅宴寒再配一个 NPC」「那张卡开场白再改改」时不用重讲一遍。
 */
export function recallReadCardsHint(picks: RecallPick[], libraryNames: string[], loaded: string[]): string {
  const library = new Set(libraryNames.map((name) => name.trim()).filter(Boolean))
  const have = new Set(loaded.map((name) => name.trim()))
  const names: string[] = []
  for (const pick of picks) {
    const candidates = pick.entry.cards?.length ? pick.entry.cards : [...library].filter((name) => name.length >= 2 && pick.entry.text.includes(name))
    for (const name of candidates) if (library.has(name) && !have.has(name) && !names.includes(name)) names.push(name)
  }
  if (!names.length) return ''
  return `（上面的记忆提到角色库里的：${names.slice(0, 6).join('、')}。她这轮要改/要配 NPC/要对照的如果是其中某张而它还不在参考卡里，先用 readCards 把它翻出来再做，别让她重讲设定；记忆里定下的世界观、状态栏/美化、她否掉的东西和已配的 NPC 照着延续。）`
}

/**
 * v394：从已经压缩掉的旧聊天里按关键词捞回几句，助手能“翻”以前说过的话。
 * 只看比最近窗口更早的消息；返回最多 limit 条，每条截 260 字。
 */
export function recallOldTranscript(request: string, older: Array<{ role: string; content: string; createdAt?: number }>, limit = 3): string {
  const query = request.trim()
  if (!query || !older.length) return ''
  const scored = older
    .map((message, index) => ({ message, index, score: keywordScore(message.content.slice(0, 1500), [query]) }))
    .filter((item) => item.score >= 0.34 && item.message.content.trim().length >= 6)
    .sort((a, b) => b.score - a.score || b.index - a.index)
    .slice(0, limit)
    .sort((a, b) => a.index - b.index)
  if (!scored.length) return ''
  const lines = scored.map(({ message }) => {
    const date = message.createdAt ? new Date(message.createdAt).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }) : ''
    return `- ${date ? `${date} ` : ''}${message.role === 'user' ? '她' : '你'}：${message.content.replace(/\s+/g, ' ').slice(0, 260)}`
  })
  return `【翻到的旧聊天（较早的原话，供参考）】\n${lines.join('\n')}`
}

/** v394：她给工坊助手写的人设/系统提示词，长期生效 */
export const COPILOT_PERSONA_KEY = 'weijing.workshop.copilotPersona'
export const loadCopilotPersona = () => { try { return localStorage.getItem(COPILOT_PERSONA_KEY) || '' } catch { return '' } }
export const saveCopilotPersona = (text: string) => { try { localStorage.setItem(COPILOT_PERSONA_KEY, text) } catch { /* best effort */ } }
export function withCopilotPersona(baseSystem: string, persona: string) {
  const text = persona.trim()
  if (!text) return baseSystem
  return `${baseSystem}\n\n【她给你定的人设与工作方式（长期保持，优先于默认语气）】\n${text.slice(0, 6000)}\n\n（人设只管性格、语气和做事方式；输出格式仍严格按用户提示的 JSON 要求。）`
}
