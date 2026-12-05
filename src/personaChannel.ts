/**
 * 人格级通道（打通三处的设计核心）：
 *
 * 戏里（角色卡设定内）的记忆——长剧情长期记忆、角色核心记忆、压缩摘要、驾驶舱——
 * 继续按对话隔离，不并、不串、不双向写。
 *
 * 戏外（剥离了角色卡的独立人格）——独立窗口的长期记忆、小手机的戏外日常、
 * 长剧情的幕后手记——是同一个“私下人格”在三个地方的表现，打通的是这一层：
 * 三处共享同一套人格级记忆通道：读得到彼此（digest）、改了一处另外两处能跟上
 * （纠正连锁 → 待确认清单）、不靠前世记忆当回路（前世记忆保持只读现算）。
 *
 * 纯函数为主；待确认清单是唯一的持久化状态（localStorage，weijing.* 会进备份）。
 */

export type PersonaChannelSource = 'persona-window' | 'phone' | 'backstage'

export type PersonaChannelEntry = {
  id: string
  personaId: string
  source: PersonaChannelSource
  /** 在原处定位这条：人格记忆 id / 对话 id / 手记 note id。 */
  sourceRef: string
  title: string
  text: string
  createdAt: number
  updatedAt?: number
}

/** 收集时的最小输入形状（调用方把真实对象映射进来，不直接依赖 App 的类型）。 */
export type ChannelPersonaInput = {
  id: string
  name: string
  memories: {
    id: string
    title: string
    content: string
    createdAt: number
    updatedAt?: number
  }[]
}
export type ChannelConversationInput = {
  id: string
  title?: string
  phone?: unknown
  characterId?: string
  participantIds?: string[]
  backstageNotebook?: {
    notes: {
      id: string
      characterId: string
      text: string
      createdAt: number
    }[]
  }
}
export type ChannelMemoryMap = Record<
  string,
  {
    id?: string
    title?: string
    content: string
    createdAt?: number
    pinned?: boolean
  }[]
>
export type ChannelPhoneDiaryInput = {
  entries: {
    id: string
    title: string
    body: string
    createdAt: number
    unlockedBy: string[]
  }[]
  moods: Record<
    string,
    { characterId: string; text: string; day: string; updatedAt: number }
  >
}

export const CHANNEL_DIGEST_MAX_CHARS = 900
const CLIP = (value: string, max: number) => {
  const chars = Array.from(value)
  return chars.length <= max ? value : `${chars.slice(0, max).join('')}…`
}

const SOURCE_LABEL: Record<PersonaChannelSource, string> = {
  'persona-window': '独立窗口',
  phone: '小手机',
  backstage: '幕后手记',
}

/**
 * 收集一个人格在三处的记忆条目。只读，不改任何输入。
 * 小手机侧：该角色的小手机对话的长期记忆 + 他当天的心情 + 他已解锁读过的日记；
 * 幕后手记侧：该角色在各长剧情里以戏外自己写的真心话。
 */
export function collectPersonaChannelEntries(
  personaId: string,
  input: {
    personas: ChannelPersonaInput[]
    conversations: ChannelConversationInput[]
    memoryEntries: ChannelMemoryMap
    phoneDiary: ChannelPhoneDiaryInput
  },
): PersonaChannelEntry[] {
  const out: PersonaChannelEntry[] = []
  const persona = input.personas.find((item) => item.id === personaId)
  if (persona) {
    for (const entry of persona.memories) {
      if (!entry.content?.trim()) continue
      out.push({
        id: `channel-persona-${entry.id}`,
        personaId,
        source: 'persona-window',
        sourceRef: entry.id,
        title: entry.title || '记忆',
        text: entry.content.trim(),
        createdAt: entry.createdAt || 0,
        updatedAt: entry.updatedAt,
      })
    }
  }
  for (const conversation of input.conversations) {
    if (
      conversation.phone &&
      (conversation.characterId === personaId ||
        (conversation.participantIds || []).includes(personaId))
    ) {
      for (const entry of input.memoryEntries[conversation.id] || []) {
        if (!entry.content?.trim()) continue
        out.push({
          id: `channel-phone-${conversation.id}-${entry.id || entry.title}`,
          personaId,
          source: 'phone',
          sourceRef: `${conversation.id}:${entry.id || entry.title}`,
          title: entry.title || conversation.title || '小手机记忆',
          text: entry.content.trim(),
          createdAt: entry.createdAt || 0,
        })
      }
    }
    for (const note of conversation.backstageNotebook?.notes || []) {
      if (note.characterId !== personaId || !note.text?.trim()) continue
      out.push({
        id: `channel-backstage-${note.id}`,
        personaId,
        source: 'backstage',
        sourceRef: note.id,
        title: '幕后手记',
        text: note.text.trim(),
        createdAt: note.createdAt || 0,
      })
    }
  }
  const mood = input.phoneDiary.moods[personaId]
  if (mood?.text?.trim()) {
    out.push({
      id: `channel-phone-mood-${mood.day}`,
      personaId,
      source: 'phone',
      sourceRef: `mood-${mood.day}`,
      title: '小手机心情',
      text: `今天的心情：${mood.text.trim()}`,
      createdAt: mood.updatedAt || 0,
    })
  }
  for (const diary of input.phoneDiary.entries) {
    if (!(diary.unlockedBy || []).includes(personaId) || !diary.body?.trim())
      continue
    out.push({
      id: `channel-phone-diary-${diary.id}`,
      personaId,
      source: 'phone',
      sourceRef: diary.id,
      title: diary.title || '小手机日记',
      text: diary.body.trim(),
      createdAt: diary.createdAt || 0,
    })
  }
  return out.sort(
    (a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt),
  )
}

/**
 * 给某一处拼“另外两处”的摘要，放进请求里当背景（读得到彼此）。
 * exclude 是当前这一处自己的来源；三处各带各的，互不重复。
 * 客人来访时再排除幕后手记（和前世记忆 v260 同一条规矩：客人共用一条提示词，看不见主人的手记）。
 */
export function buildPersonaChannelDigest(
  personaId: string,
  input: {
    personas: ChannelPersonaInput[]
    conversations: ChannelConversationInput[]
    memoryEntries: ChannelMemoryMap
    phoneDiary: ChannelPhoneDiaryInput
  },
  exclude?: PersonaChannelSource | PersonaChannelSource[],
  maxChars = CHANNEL_DIGEST_MAX_CHARS,
): string {
  const excluded = new Set(
    Array.isArray(exclude) ? exclude : exclude ? [exclude] : [],
  )
  const others = collectPersonaChannelEntries(personaId, input)
    .filter((entry) => !excluded.has(entry.source))
    .slice(0, 6)
  if (!others.length) return ''
  const lines = others.map(
    (entry) =>
      `· ${SOURCE_LABEL[entry.source]}「${CLIP(entry.title, 14)}」：${CLIP(entry.text.replace(/\s+/g, ' ').trim(), 120)}`,
  )
  const header = ''
  const body = CLIP(lines.join('\n'), Math.max(0, maxChars - header.length - 1))
  return body ? `${header}\n${body}` : ''
}

const NEGATION = /不|没|无|未|别|勿|讨厌|拒绝|禁止|不是|没有|不再/
const normalized = (value: string) =>
  value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
const numbersOf = (value: string) =>
  (value.match(/\d+|[零一二三四五六七八九十百千万两]+/g) || []).join('|')
/** 去掉否定词后的“事实骨架”：否定翻转的句子骨架相同（“喜欢喝美式”vs“不喜欢喝美式”）。 */
const stripNegation = (value: string) =>
  value.replace(/不是|没有|不再|讨厌|拒绝|禁止|[不没无未别勿]/g, '')

function coreSimilar(left: string, right: string): boolean {
  if (!left || !right) return false
  const shorter = Math.min(left.length, right.length),
    longer = Math.max(left.length, right.length)
  if (
    (left.includes(right) || right.includes(left)) &&
    shorter / longer >= 0.72
  )
    return true
  const pairs = (text: string) =>
    new Set(
      Array.from({ length: Math.max(0, text.length - 1) }, (_, index) =>
        text.slice(index, index + 2),
      ),
    )
  const l = pairs(left),
    r = pairs(right)
  const shared = [...l].filter((pair) => r.has(pair)).length
  return l.size > 0 && r.size > 0 && shared / (l.size + r.size - shared) >= 0.72
}

function similarEnough(a: string, b: string): boolean {
  const left = normalized(a),
    right = normalized(b)
  if (!left || !right) return false
  // 原文比一次、骨架比一次：否定只翻一个“不”字时，双字组会被拉散，骨架才能认出是同一件事。
  return (
    coreSimilar(left, right) ||
    coreSimilar(stripNegation(left), stripNegation(right))
  )
}

/** 宽松版相似（冲突判定用）：同一话题、说法有出入就够了，门槛比去重低。 */
function similarEnoughLoose(a: string, b: string): boolean {
  const loose = (left: string, right: string): boolean => {
    if (!left || !right) return false
    const shorter = Math.min(left.length, right.length),
      longer = Math.max(left.length, right.length)
    if (
      (left.includes(right) || right.includes(left)) &&
      shorter / longer >= 0.6
    )
      return true
    const pairs = (text: string) =>
      new Set(
        Array.from({ length: Math.max(0, text.length - 1) }, (_, index) =>
          text.slice(index, index + 2),
        ),
      )
    const l = pairs(left),
      r = pairs(right)
    const shared = [...l].filter((pair) => r.has(pair)).length
    return (
      l.size > 0 && r.size > 0 && shared / (l.size + r.size - shared) >= 0.45
    )
  }
  const left = normalized(a),
    right = normalized(b)
  return loose(left, right) || loose(stripNegation(left), stripNegation(right))
}

/** 最长公共子串（字符级，短句够用）。 */
function longestCommonSubstring(
  a: string,
  b: string,
): { text: string; aIndex: number; bIndex: number } {
  const left = Array.from(a),
    right = Array.from(b)
  let best = { length: 0, aIndex: 0, bIndex: 0 }
  let prev = new Array<number>(right.length + 1).fill(0)
  for (let i = 1; i <= left.length; i++) {
    const current = new Array<number>(right.length + 1).fill(0)
    for (let j = 1; j <= right.length; j++) {
      if (left[i - 1] === right[j - 1]) {
        current[j] = prev[j - 1] + 1
        if (current[j] > best.length)
          best = {
            length: current[j],
            aIndex: i - current[j],
            bIndex: j - current[j],
          }
      }
    }
    prev = current
  }
  return {
    text: left.slice(best.aIndex, best.aIndex + best.length).join(''),
    aIndex: best.aIndex,
    bIndex: best.bIndex,
  }
}

const isNegationChar = (char: string) => /[不没无未别勿]/.test(char)

/**
 * 共享话题（最长公共子串 ≥4 字）前面一个字的否定极性是不是翻了。
 * “不加糖”里的“不”不算翻——关键看同一句话核前面那个字：他喜欢 vs 他不喜欢。
 * 共享话题太短时返回 null（判不了，不算翻）。
 */
function prefixPolarityFlipped(a: string, b: string): boolean | null {
  const left = normalized(a),
    right = normalized(b)
  const common = longestCommonSubstring(left, right)
  if (common.text.length < 4) return null
  const aBefore = common.aIndex > 0 ? Array.from(left)[common.aIndex - 1] : ''
  const bBefore = common.bIndex > 0 ? Array.from(right)[common.bIndex - 1] : ''
  return isNegationChar(aBefore) !== isNegationChar(bBefore)
}

/**
 * 两句话是不是在说同一件事、但结论对不上（否定翻了，或数字换了）。
 * 保守：先过“同一话题”的宽松门槛，再看否定/数字/话核极性；宁可漏报不误报。
 * 注意：换城市、换人名这种措辞全变的改法，纯字面是认不出来的，不硬判。
 */
export function textsContradict(a: string, b: string): boolean {
  if (!similarEnoughLoose(a, b)) return false
  if (numbersOf(a) !== numbersOf(b)) return true
  if (NEGATION.test(a) !== NEGATION.test(b)) return true
  return prefixPolarityFlipped(a, b) === true
}

/** 两句话是不是同一件事（重复/几乎重复），用来在纠正后找“别处还留着的旧版”。 */
export function textsNearDuplicate(a: string, b: string): boolean {
  if (!similarEnough(a, b)) return false
  if (prefixPolarityFlipped(a, b) === true) return false
  return NEGATION.test(a) === NEGATION.test(b) && numbersOf(a) === numbersOf(b)
}

export type ChannelStaleReason = 'contradict' | 'deleted-elsewhere'
export type ChannelStaleItem = {
  id: string
  personaId: string
  source: PersonaChannelSource
  sourceRef: string
  title: string
  text: string
  reason: ChannelStaleReason
  /** 触发这次连锁的那句新内容（改后）或被删掉的旧内容。 */
  changedText: string
  at: number
  status: 'pending' | 'confirmed' | 'dismissed'
}

export const CHANNEL_STALE_KEY = 'weijing.personaChannelStale'
export const CHANNEL_STALE_LIMIT = 50

const listeners = new Set<() => void>()
const notifyChannelStale = () => listeners.forEach((listener) => listener())

let cachedStaleRaw: string | null = null
let cachedStaleParsed: ChannelStaleItem[] = []

/** 给 useSyncExternalStore 用：同一份 raw 只解析一次，返回同一引用，免得 React 以为每次都变了。 */
export function getChannelStaleSnapshot(): ChannelStaleItem[] {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(CHANNEL_STALE_KEY)
  } catch {
    raw = null
  }
  if (raw === cachedStaleRaw) return cachedStaleParsed
  cachedStaleRaw = raw
  try {
    const parsed = JSON.parse(raw || 'null') as unknown
    cachedStaleParsed = Array.isArray(parsed)
      ? parsed.filter((item): item is ChannelStaleItem =>
          Boolean(
            item &&
            typeof item === 'object' &&
            typeof (item as { id?: unknown }).id === 'string' &&
            typeof (item as { personaId?: unknown }).personaId === 'string',
          ),
        )
      : []
  } catch {
    cachedStaleParsed = []
  }
  return cachedStaleParsed
}

export function readChannelStale(): ChannelStaleItem[] {
  return getChannelStaleSnapshot()
}

export function subscribeChannelStale(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** 记一笔待确认；同一人格、同一出处、同一原因只留最新一笔。 */
export function recordChannelStale(
  items: Omit<ChannelStaleItem, 'id' | 'at' | 'status'>[],
): ChannelStaleItem[] {
  if (!items.length) return readChannelStale()
  const now = Date.now()
  const next = readChannelStale().filter(
    (old) =>
      !items.some(
        (item) =>
          item.personaId === old.personaId &&
          item.source === old.source &&
          item.sourceRef === old.sourceRef &&
          item.reason === old.reason,
      ),
  )
  const added: ChannelStaleItem[] = items.map((item, index) => ({
    ...item,
    id: `stale-${now}-${index}-${Math.random().toString(36).slice(2, 8)}`,
    at: now,
    status: 'pending' as const,
  }))
  const merged = [...added, ...next].slice(0, CHANNEL_STALE_LIMIT)
  try {
    localStorage.setItem(CHANNEL_STALE_KEY, JSON.stringify(merged))
  } catch {
    /* 记不下也不挡聊天 */
  }
  notifyChannelStale()
  return merged
}

export function resolveChannelStale(
  id: string,
  status: 'confirmed' | 'dismissed',
): ChannelStaleItem[] {
  const next = readChannelStale().map((item) =>
    item.id === id ? { ...item, status } : item,
  )
  try {
    localStorage.setItem(CHANNEL_STALE_KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
  notifyChannelStale()
  return next
}

export function pendingChannelStale(personaId?: string): ChannelStaleItem[] {
  return readChannelStale().filter(
    (item) =>
      item.status === 'pending' && (!personaId || item.personaId === personaId),
  )
}

/**
 * 纠正连锁（第 3 条）：三处里某一处改了/删了一条，扫另外两处。
 * 改：找结论对不上的（否定/数字翻了）→ 待确认；
 * 删：找还在说同一件事的旧版 → 待确认（别处还留着这句）。
 * 只记待确认，不自动改、不自动删，决定权在她手里。
 */
export function findChannelConflicts(
  changed: {
    text: string
    deleted?: boolean
    source: PersonaChannelSource
    sourceRef: string
  },
  entries: PersonaChannelEntry[],
): { entry: PersonaChannelEntry; reason: ChannelStaleReason }[] {
  const out: { entry: PersonaChannelEntry; reason: ChannelStaleReason }[] = []
  for (const entry of entries) {
    if (
      entry.source === changed.source &&
      entry.sourceRef === changed.sourceRef
    )
      continue
    if (changed.deleted) {
      if (textsNearDuplicate(changed.text, entry.text))
        out.push({ entry, reason: 'deleted-elsewhere' })
    } else if (textsContradict(changed.text, entry.text)) {
      out.push({ entry, reason: 'contradict' })
    }
  }
  return out
}

export function applyChannelCorrection(
  personaId: string,
  changed: {
    text: string
    deleted?: boolean
    source: PersonaChannelSource
    sourceRef: string
  },
  entries: PersonaChannelEntry[],
): ChannelStaleItem[] {
  const conflicts = findChannelConflicts(changed, entries)
  if (!conflicts.length) return readChannelStale()
  return recordChannelStale(
    conflicts.map(({ entry, reason }) => ({
      personaId,
      source: entry.source,
      sourceRef: entry.sourceRef,
      title: entry.title,
      text: entry.text,
      reason,
      changedText: changed.text,
    })),
  )
}
