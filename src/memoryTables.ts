/**
 * v510 表格记忆：每段长剧情一对一单聊一份 conversation.memoryTables。
 * 四张表记「此刻状态」（人物现状 / 关系 / 约定与伏笔 / 物品），补现有摘要与核心记忆记不住的细碎现状。
 * - 更新：搭在记忆总结的同一次后台请求里（MEMORY_TABLES_PROTOCOL），模型只输出改动 ops，
 *   splitMemoryTableOps → parseMemoryTableOps → applyMemoryTableOps，全是纯函数；解析失败保留旧表，锁定行不改。
 * - 注入：memoryTablesPrompt 压成 ≤600 字纯文本，只进【本轮背景】（尾巴），不碰稳定前缀。
 * - 归档：删掉 / 完成的约定、变更前的关系、被上限挤掉的行写进 archive（带日期），
 *   memoryTableArchiveChunks 交给现有语义召回（extraChunks，key 稳定 = table:<归档 id>，只补嵌新行）。
 */

export type MemoryTableId = 'status' | 'relations' | 'promises' | 'items'

export type MemoryTableRow = {
  id: string
  /** 和表的 columns 一一对应。 */
  cells: string[]
  updatedAt: number
  createdAt?: number
  /** 锁定：模型的 ops 不会改 / 删它，上限清理也不挤它。 */
  locked?: boolean
  /** 最后一次由哪次总结（那批新增对话最后一条消息 id）写的；手改的没有。 */
  sourceMessageId?: number
}

export type MemoryTable = { id: MemoryTableId; name: string; columns: string[]; rows: MemoryTableRow[] }

export type MemoryTableArchiveReason = 'deleted' | 'completed' | 'changed' | 'trimmed'
export type MemoryTableArchiveEntry = { id: string; table: MemoryTableId; text: string; at: number; reason: MemoryTableArchiveReason }

/** v511 每次模型改表前的那份（撤回到这里 / 分叉回到那一刻用）：sourceMessageId = 那次总结扫到的最后一条消息 id。 */
export type MemoryTableSnapshot = { sourceMessageId: number; at: number; before: MemoryTable[] }
export type MemoryTables = { version: 1; tables: MemoryTable[]; archive: MemoryTableArchiveEntry[]; updatedAt: number; snapshots?: MemoryTableSnapshot[] }

export const MEMORY_TABLE_DEFS: ReadonlyArray<{ id: MemoryTableId; name: string; columns: readonly string[]; aliases: readonly string[]; columnAliases: ReadonlyArray<readonly string[]> }> = [
  { id: 'status', name: '人物现状', columns: ['谁', '在哪', '穿着状态', '心情'], aliases: ['人物现状', '人物状态', '角色状态', '现状', '人物', 'status', 'characters', 'character'],
    columnAliases: [['谁', '人物', '角色', '名字', 'name', 'who'], ['在哪', '位置', '地点', '所在', 'where', 'location'], ['穿着状态', '穿着', '衣着', '着装', '身体状态', '状态', 'outfit', 'state'], ['心情', '情绪', 'mood', 'emotion']] },
  { id: 'relations', name: '关系', columns: ['谁和谁', '现在关系', '最近变化'], aliases: ['关系', '人物关系', 'relations', 'relation', 'relationship'],
    columnAliases: [['谁和谁', '双方', '人物', '谁', 'who', 'pair'], ['现在关系', '当前关系', '关系', 'relation', 'relationship', 'now'], ['最近变化', '变化', '近况', 'change', 'recent']] },
  { id: 'promises', name: '约定与伏笔', columns: ['谁答应了什么', '期限', '完成没'], aliases: ['约定与伏笔', '约定', '伏笔', '承诺', 'promises', 'promise', 'foreshadowing'],
    columnAliases: [['谁答应了什么', '约定', '内容', '承诺', '伏笔', '事项', 'what', 'content'], ['期限', '时限', '截止', '时间', 'deadline', 'due'], ['完成没', '完成', '状态', '进度', 'done', 'status']] },
  { id: 'items', name: '物品', columns: ['东西', '在谁那', '来历'], aliases: ['物品', '道具', '东西', 'items', 'item'],
    columnAliases: [['东西', '物品', '名称', '道具', 'item', 'name'], ['在谁那', '在谁手里', '持有人', '持有', '位置', 'owner', 'holder'], ['来历', '来源', '出处', 'origin', 'source']] },
]

/** 每张表最多这么多行；超出先挤已完成的约定，再挤最久没更新的（锁定的不挤）。 */
export const MEMORY_TABLE_MAX_ROWS = 20
/** 归档最多留这么多条（最旧的先丢）。 */
export const MEMORY_TABLE_ARCHIVE_MAX = 200
/** v511 最多留几份「改表前」快照（撤回 / 分叉回滚用）。 */
export const MEMORY_TABLE_SNAPSHOT_MAX = 6
/** v511 小手机群聊 / 私聊注入上限（比长剧情 600 小）。 */
export const MEMORY_TABLES_PHONE_PROMPT_MAX = 480
/** 注入【本轮背景】的表格正文上限（字）。 */
export const MEMORY_TABLES_PROMPT_MAX = 600
const CELL_MAX = 120
const PROMPT_CELL_MAX = 40

export const MEMORY_TABLES_PROMPT_HEAD = '【表格记忆｜此刻状态，以此为准】下面是截至最近的当前状态（谁在哪、穿什么、心情、关系、没兑现的约定、东西在谁那）。旧记忆、摘要或核心记忆里与它冲突的过时说法，一律以这张表为准；最近原文里有更新的事以原文为准。不要复述表格。'
export const MEMORY_TABLES_RECALL_HEAD = '【想起来的表格旧账】以前记下、现在表里已划掉的细节（带日期，是过去的事；用得上再提，别硬塞）：'
export const MEMORY_TABLES_RECALL_THRESHOLD = 0.55
export const memoryTablesNamespace = (conversationId: string) => `tables:${conversationId}`

const defOf = (id: MemoryTableId) => MEMORY_TABLE_DEFS.find((def) => def.id === id)!

let idCounter = 0
export function newMemoryTableRowId(now = Date.now()) {
  idCounter = (idCounter + 1) % 1296
  return `mt-${now.toString(36)}-${idCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function createEmptyMemoryTables(now = Date.now()): MemoryTables {
  return { version: 1, tables: MEMORY_TABLE_DEFS.map((def) => ({ id: def.id, name: def.name, columns: [...def.columns], rows: [] })), archive: [], updatedAt: now }
}

const cleanCell = (value: unknown) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, CELL_MAX) : typeof value === 'number' || typeof value === 'boolean' ? String(value) : ''

/** 旧数据 / 坏数据 / 缺表都能读：永远返回四张表齐全的一份。 */
export function normalizeMemoryTables(raw: unknown, now = Date.now()): MemoryTables {
  const base = createEmptyMemoryTables(now)
  if (!raw || typeof raw !== 'object') return base
  const source = raw as Partial<MemoryTables> & { tables?: unknown; archive?: unknown }
  const tables = Array.isArray(source.tables) ? source.tables : []
  const seen = new Set<string>()
  base.tables = base.tables.map((empty) => {
    const found = tables.find((table) => table && typeof table === 'object' && ((table as MemoryTable).id === empty.id || (table as MemoryTable).name === empty.name)) as MemoryTable | undefined
    const rows = Array.isArray(found?.rows) ? found!.rows : []
    const def = defOf(empty.id)
    return {
      ...empty,
      rows: rows.flatMap((row): MemoryTableRow[] => {
        if (!row || typeof row !== 'object') return []
        const cellsRaw = (row as MemoryTableRow).cells as unknown
        const cells = Array.isArray(cellsRaw)
          ? def.columns.map((_, index) => cleanCell(cellsRaw[index]))
          : cellsRaw && typeof cellsRaw === 'object'
            ? def.columns.map((column) => cleanCell((cellsRaw as Record<string, unknown>)[column]))
            : def.columns.map(() => '')
        const hasId = typeof row.id === 'string' && row.id.trim()
        // 没 id 的空行是坏数据；有 id 的空行是她刚点「加行」还没填的，留着。
        if (!cells.some(Boolean) && !hasId) return []
        let id = hasId ? row.id.trim() : newMemoryTableRowId(now)
        while (seen.has(id)) id = newMemoryTableRowId(now)
        seen.add(id)
        const updatedAt = Number.isFinite(row.updatedAt) ? Number(row.updatedAt) : now
        return [{
          id, cells, updatedAt,
          ...(Number.isFinite(row.createdAt) ? { createdAt: Number(row.createdAt) } : {}),
          ...(row.locked ? { locked: true } : {}),
          ...(Number.isFinite(row.sourceMessageId) ? { sourceMessageId: Number(row.sourceMessageId) } : {}),
        }]
      }).slice(-MEMORY_TABLE_MAX_ROWS * 2),
    }
  })
  const archiveIds = new Set<string>()
  base.archive = (Array.isArray(source.archive) ? source.archive : []).flatMap((entry): MemoryTableArchiveEntry[] => {
    if (!entry || typeof entry !== 'object') return []
    const item = entry as MemoryTableArchiveEntry
    const text = typeof item.text === 'string' ? item.text.trim() : ''
    const table = MEMORY_TABLE_DEFS.some((def) => def.id === item.table) ? item.table : null
    if (!text || !table || typeof item.id !== 'string' || archiveIds.has(item.id)) return []
    archiveIds.add(item.id)
    const reason: MemoryTableArchiveReason = ['deleted', 'completed', 'changed', 'trimmed'].includes(item.reason) ? item.reason : 'deleted'
    return [{ id: item.id, table, text: text.slice(0, 600), at: Number.isFinite(item.at) ? Number(item.at) : now, reason }]
  }).slice(-MEMORY_TABLE_ARCHIVE_MAX)
  base.updatedAt = Number.isFinite(source.updatedAt) ? Number(source.updatedAt) : now
  // v511 快照：坏的丢掉，表本身也走一遍 normalize（只留 tables）。
  const snaps = (Array.isArray(source.snapshots) ? source.snapshots : []).flatMap((snap): MemoryTableSnapshot[] => {
    if (!snap || typeof snap !== 'object' || !Number.isFinite(snap.sourceMessageId) || !Array.isArray(snap.before)) return []
    return [{ sourceMessageId: Number(snap.sourceMessageId), at: Number.isFinite(snap.at) ? Number(snap.at) : now, before: normalizeMemoryTables({ tables: snap.before }, now).tables }]
  }).slice(-MEMORY_TABLE_SNAPSHOT_MAX)
  if (snaps.length) base.snapshots = snaps
  return base
}

export function memoryTableRowCount(tables: MemoryTables | undefined) {
  return tables ? tables.tables.reduce((sum, table) => sum + table.rows.length, 0) : 0
}

/** 对话级开关：undefined = 开。v511 起长剧情单聊、群剧情、小手机群聊 / 私聊都用（每个对话一份表）。 */
export function memoryTablesActive(conversation: { phone?: unknown; kind?: string; memoryTablesOff?: boolean } | undefined) {
  return Boolean(conversation && conversation.memoryTablesOff !== true)
}

export type MemoryTablesKind = 'story' | 'group' | 'phone-group' | 'phone-dm'
export function memoryTablesKind(conversation: { phone?: { dm?: boolean } | null; kind?: string }): MemoryTablesKind {
  if (conversation.phone) return conversation.phone.dm ? 'phone-dm' : 'phone-group'
  return conversation.kind === 'group' ? 'group' : 'story'
}

/* ---------------- 约定是否完成 ---------------- */

export function isPromiseDone(value: string) {
  const text = (value || '').trim()
  if (!text) return false
  if (/(未|没|尚|待|进行|还差|no\b|否|pending|ongoing)/i.test(text)) return false
  return /(完成|兑现|履行|作废|取消|失效|结束|已办|^是$|✓|✔|done|yes|finished|cancel)/i.test(text)
}

/* ---------------- 给模型看的旧表（带行号） ---------------- */

export function memoryTablesForModel(tables: MemoryTables, options: { altNames?: readonly string[]; userName?: string } = {}) {
  const tag = (cell: string) => tagAltNames(cell, options.altNames, options.userName)
  return tables.tables.map((table) => {
    const head = `〔${table.name}〕列：${table.columns.join('｜')}`
    const rows = table.rows.map((row, index) => `#${index + 1} ${row.cells.map((cell) => tag(cell) || '—').join('｜')}${row.locked ? ' 🔒' : ''}`)
    return [head, ...(rows.length ? rows : ['（空）'])].join('\n')
  }).join('\n')
}

export const MEMORY_TABLES_PROTOCOL = `【表格记忆同次更新协议】
除了上面要求的输出，再根据“本次新增对话”更新用户消息里给出的「当前表格记忆」。表格只记此刻状态（不是经过），四张表：
- 人物现状：谁｜在哪｜穿着状态｜心情（每人一行，写最新的，不要给同一个人再加一行）
- 关系：谁和谁｜现在关系｜最近变化
- 约定与伏笔：谁答应了什么｜期限｜完成没（未完成 / 已完成 / 作废）
- 物品：东西｜在谁那｜来历（值得记住的物件）
只输出改动：新增一行用 insert；改某一行用 update（cells 只写要改的列）；过时、无意义的行用 delete。行号就是旧表里 # 后面的数字（按给你的旧表算，不要自己重排）。标 🔒 的行绝对不要改或删。约定兑现了就把「完成没」改成「已完成」，不要直接删。
只记本次新增对话里明确出现的事实，不猜测、不补写；每格尽量短（30 字以内）。没有任何变化就输出 {"ops":[]}。
区块放在全部输出的最后（在其他机器读取区块之后），只包含一个 JSON 对象，不要 Markdown 围栏、解释或其他文字：
<memory_table_ops>
{"ops":[{"op":"update","table":"人物现状","row":1,"cells":{"在哪":"天台","心情":"松了口气"}},{"op":"insert","table":"物品","cells":{"东西":"银色钥匙","在谁那":"周惟惟","来历":"他塞给她的"}},{"op":"delete","table":"约定与伏笔","row":2}]}
</memory_table_ops>
客户端会自动移除这个区块，不会显示在普通总结里。`

/* ---------------- 拆出 ops 区块 ---------------- */

/** 从总结原文里拆出 <memory_table_ops> 区块。没闭合（被截断）的也剥掉，但 payload 记为空（= 保留旧表）。 */
export function splitMemoryTableOps(raw: string) {
  const payloads: string[] = []
  let truncated = false
  let text = (raw || '').replace(/<memory_table_ops\b[^>]*>([\s\S]*?)<\/memory_table_ops>/gi, (_match, payload: string) => {
    payloads.push(payload.trim())
    return ''
  })
  text = text.replace(/<memory_table_ops\b[^>]*>[\s\S]*$/i, () => { truncated = true; return '' })
  return { text: text.trim(), payload: payloads.join('\n'), found: payloads.length > 0, truncated }
}

/* ---------------- 解析 ---------------- */

export type MemoryTableOp = {
  op: 'insert' | 'update' | 'delete'
  table: MemoryTableId
  /** 1 起的行号（按给模型看的旧表）。 */
  row?: number
  rowId?: string
  /** 列下标 → 新值（insert 缺的列为空）。 */
  cells?: Record<number, string>
  reason?: string
}

const FULL_WIDTH_DIGITS = /[０-９]/g
const halfDigits = (value: string) => value.replace(FULL_WIDTH_DIGITS, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0))
const normKey = (value: string) => halfDigits(String(value)).toLowerCase().replace(/[\s_\-·:：'"“”‘’「」【】[\]()（）]/g, '')

function matchTable(value: unknown): MemoryTableId | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const key = normKey(String(value))
  if (!key) return null
  for (const def of MEMORY_TABLE_DEFS) if (def.id === key || normKey(def.name) === key) return def.id
  for (const def of MEMORY_TABLE_DEFS) if (def.aliases.some((alias) => normKey(alias) === key)) return def.id
  for (const def of MEMORY_TABLE_DEFS) if (def.aliases.some((alias) => alias.length >= 2 && (key.includes(normKey(alias)) || normKey(alias).includes(key)))) return def.id
  return null
}

function matchColumn(table: MemoryTableId, key: string): number {
  const def = defOf(table)
  const wanted = normKey(key)
  if (!wanted) return -1
  let index = def.columns.findIndex((column) => normKey(column) === wanted)
  if (index >= 0) return index
  index = def.columnAliases.findIndex((aliases) => aliases.some((alias) => normKey(alias) === wanted))
  if (index >= 0) return index
  index = def.columns.findIndex((column) => normKey(column).includes(wanted) || wanted.includes(normKey(column)))
  if (index >= 0) return index
  return def.columnAliases.findIndex((aliases) => aliases.some((alias) => alias.length >= 2 && (wanted.includes(normKey(alias)) || normKey(alias).includes(wanted))))
}

function matchOp(value: unknown): MemoryTableOp['op'] | null {
  const key = normKey(String(value ?? ''))
  if (!key) return null
  if (/^(insert|add|new|append|create|新增|插入|增加|添加|加|新建)/.test(key)) return 'insert'
  if (/^(update|edit|modify|change|set|patch|修改|更新|改|编辑|变更)/.test(key)) return 'update'
  if (/^(delete|remove|del|drop|删除|删|移除|去掉)/.test(key)) return 'delete'
  return null
}

function parseRowRef(value: unknown): { row?: number; rowId?: string } {
  if (typeof value === 'number' && Number.isFinite(value)) return { row: Math.round(value) }
  if (typeof value !== 'string') return {}
  const text = halfDigits(value.trim())
  if (/^mt-/.test(text)) return { rowId: text }
  const match = text.match(/^(?:#|＃|第|row|行)?\s*(\d{1,3})\s*(?:行)?$/i)
  return match ? { row: Number(match[1]) } : text ? { rowId: text } : {}
}

const pick = (object: Record<string, unknown>, keys: string[]) => {
  for (const key of Object.keys(object)) if (keys.includes(normKey(key))) return object[key]
  return undefined
}

function parseCells(table: MemoryTableId, value: unknown): Record<number, string> | undefined {
  const columns = defOf(table).columns
  if (value === undefined || value === null) return undefined
  const out: Record<number, string> = {}
  if (Array.isArray(value)) value.slice(0, columns.length).forEach((cell, index) => { out[index] = cleanCell(cell) })
  else if (typeof value === 'string') value.split(/[｜|]/).slice(0, columns.length).forEach((cell, index) => { out[index] = cleanCell(cell) })
  else if (typeof value === 'object') {
    for (const [key, cell] of Object.entries(value as Record<string, unknown>)) {
      const index = /^\d+$/.test(halfDigits(key)) ? Number(halfDigits(key)) : matchColumn(table, key)
      if (index >= 0 && index < columns.length) out[index] = cleanCell(cell)
    }
  }
  return Object.keys(out).length ? out : undefined
}

const OP_KEYS = ['op', 'action', 'type', 'operation', 'cmd', '操作', '动作', '类型']
const TABLE_KEYS = ['table', 'tablename', 'sheet', 'name', '表', '表名', '表格']
const ROW_KEYS = ['row', 'rowid', 'id', 'index', 'line', 'rownumber', '行', '行号', '序号', '编号']
const CELL_KEYS = ['cells', 'cell', 'data', 'values', 'value', 'fields', 'set', 'content', '内容', '字段', '单元格', '数据']
const REASON_KEYS = ['reason', 'why', 'note', '原因', '理由', '备注']

function opFromObject(object: Record<string, unknown>, inheritedTable?: MemoryTableId | null): MemoryTableOp | null {
  const op = matchOp(pick(object, OP_KEYS))
  const table = matchTable(pick(object, TABLE_KEYS)) || inheritedTable || null
  if (!op || !table) return null
  const ref = parseRowRef(pick(object, ROW_KEYS))
  let cells = parseCells(table, pick(object, CELL_KEYS))
  if (!cells && op !== 'delete') {
    // 列直接写在 op 对象上：{"op":"update","table":"人物现状","row":1,"在哪":"天台"}
    const loose: Record<string, unknown> = {}
    const reserved = new Set([...OP_KEYS, ...TABLE_KEYS, ...ROW_KEYS, ...CELL_KEYS, ...REASON_KEYS])
    for (const [key, value] of Object.entries(object)) if (!reserved.has(normKey(key))) loose[key] = value
    cells = parseCells(table, loose)
  }
  const reason = pick(object, REASON_KEYS)
  const result: MemoryTableOp = { op, table, ...ref, ...(cells ? { cells } : {}), ...(typeof reason === 'string' && reason.trim() ? { reason: reason.trim().slice(0, 60) } : {}) }
  if (op === 'insert' && !cells) return null
  if (op === 'update' && (!cells || (result.row === undefined && !result.rowId))) return null
  if (op === 'delete' && result.row === undefined && !result.rowId) return null
  return result
}

function opsFromValue(value: unknown): MemoryTableOp[] | null {
  if (Array.isArray(value)) return value.flatMap((item) => item && typeof item === 'object' ? [opFromObject(item as Record<string, unknown>)].filter(Boolean) as MemoryTableOp[] : [])
  if (!value || typeof value !== 'object') return null
  const object = value as Record<string, unknown>
  const list = pick(object, ['ops', 'operations', 'changes', 'actions', 'edits', 'updates', '操作', '改动', '变更'])
  if (Array.isArray(list)) return opsFromValue(list)
  // {"人物现状":[{"op":"update",...}], ...}
  const byTable = Object.entries(object).filter(([key, item]) => matchTable(key) && Array.isArray(item))
  if (byTable.length) return byTable.flatMap(([key, items]) => (items as unknown[]).flatMap((item) => item && typeof item === 'object' ? [opFromObject(item as Record<string, unknown>, matchTable(key))].filter(Boolean) as MemoryTableOp[] : []))
  const single = opFromObject(object)
  return single ? [single] : null
}

/** 修补常见坏 JSON：字符串外的全角标点、中文引号当引号、单引号字符串、注释、尾逗号。 */
export function repairLooseJson(raw: string) {
  let out = ''
  let quote = ''
  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index]
    if (quote) {
      if (char === '\\') { out += char + (raw[index + 1] ?? ''); index += 1; continue }
      const closes = quote === '"' ? char === '"' : quote === "'" ? char === "'" : char === '”' || char === '"' || char === '＂'
      if (closes) { out += '"'; quote = ''; continue }
      out += char === '"' ? '\\"' : char === '\n' ? '\\n' : char
      continue
    }
    if (char === '/' && raw[index + 1] === '/') { while (index < raw.length && raw[index] !== '\n') index += 1; continue }
    if (char === '/' && raw[index + 1] === '*') { const end = raw.indexOf('*/', index + 2); index = end < 0 ? raw.length : end + 1; continue }
    if (char === '"' || char === "'") { quote = char; out += '"'; continue }
    if (char === '“' || char === '＂') { quote = '“'; out += '"'; continue }
    out += ({ '｛': '{', '｝': '}', '［': '[', '］': ']', '：': ':', '，': ',' } as Record<string, string>)[char] ?? char
  }
  return halfDigits(out).replace(/,\s*([}\]])/g, '$1')
}

function balancedFragments(raw: string) {
  const fragments: string[] = []
  for (let start = 0; start < raw.length && fragments.length < 12; start += 1) {
    if (raw[start] !== '{' && raw[start] !== '[') continue
    let depth = 0
    let quoted = false
    let escaped = false
    for (let index = start; index < raw.length; index += 1) {
      const char = raw[index]
      if (quoted) {
        if (escaped) escaped = false
        else if (char === '\\') escaped = true
        else if (char === '"') quoted = false
        continue
      }
      if (char === '"') { quoted = true; continue }
      if (char === '{' || char === '[') depth += 1
      if (char === '}' || char === ']') depth -= 1
      if (depth === 0) { fragments.push(raw.slice(start, index + 1)); start = index; break }
    }
  }
  return fragments
}

/** 每行一条的文字格式兜底：「新增 物品：钥匙｜周惟惟｜他给的」「修改 人物现状 #2：在哪=天台」「删除 约定与伏笔 #3」。 */
function opsFromLines(raw: string): MemoryTableOp[] {
  const ops: MemoryTableOp[] = []
  for (const line of raw.split(/\n+/)) {
    const match = halfDigits(line.trim()).match(/^[-*·•]?\s*(新增|插入|添加|修改|更新|删除|insert|add|update|delete)\s*[「【]?([^#＃:：\s」】]+)[」】]?\s*(?:[#＃第]\s*(\d+)\s*行?)?\s*[:：]?\s*(.*)$/i)
    if (!match) continue
    const op = matchOp(match[1])
    const table = matchTable(match[2])
    if (!op || !table) continue
    const row = match[3] ? Number(match[3]) : undefined
    const rest = match[4].trim()
    let cells: Record<number, string> | undefined
    if (rest && /[=＝]/.test(rest)) {
      const pairs: Record<string, string> = {}
      for (const part of rest.split(/[；;，,、]\s*/)) { const [key, ...value] = part.split(/[=＝]/); if (key && value.length) pairs[key.trim()] = value.join('=').trim() }
      cells = parseCells(table, pairs)
    } else if (rest) cells = parseCells(table, rest)
    const parsed: MemoryTableOp = { op, table, ...(row !== undefined ? { row } : {}), ...(cells ? { cells } : {}) }
    if (op === 'insert' && !cells) continue
    if (op === 'update' && (!cells || row === undefined)) continue
    if (op === 'delete' && row === undefined) continue
    ops.push(parsed)
  }
  return ops
}

/**
 * 解析模型输出的 ops。容错：去 <think>、代码围栏、前后多余句子、全角标点、中英键名、行号写法（#2 / 第2行 / "2"）。
 * 返回 null = 读不出（调用方保留旧表）；[] = 明确没改动。
 */
export function parseMemoryTableOps(raw: string): MemoryTableOp[] | null {
  const fence = String.fromCharCode(96).repeat(3)
  const cleaned = (raw || '')
    .replace(/<think(?:ing)?\b[^>]*>[\s\S]*?<\/think(?:ing)?>/gi, '')
    .replace(/^[\s\S]*?<\/think(?:ing)?>/i, '')
    .replace(new RegExp(fence + '[a-zA-Z]*', 'g'), '')
    .trim()
  if (!cleaned) return null
  const candidates = [cleaned, ...balancedFragments(cleaned)]
  for (const candidate of candidates) {
    for (const text of [candidate, repairLooseJson(candidate)]) {
      try {
        const ops = opsFromValue(JSON.parse(text))
        if (ops) return ops
      } catch { /* 下一个候选 */ }
    }
  }
  const repaired = repairLooseJson(cleaned)
  for (const candidate of balancedFragments(repaired)) {
    try {
      const ops = opsFromValue(JSON.parse(candidate))
      if (ops) return ops
    } catch { /* 下一个候选 */ }
  }
  const lines = opsFromLines(cleaned)
  return lines.length ? lines : null
}

/* ---------------- 应用 ---------------- */

const shDate = (at: number) => { const date = new Date(at + 8 * 3600_000); return `${date.getUTCFullYear()}年${date.getUTCMonth() + 1}月${date.getUTCDate()}日` }
const REASON_LABEL: Record<MemoryTableArchiveReason, string> = { deleted: '已从表里删掉', completed: '已完成', changed: '后来变了', trimmed: '表满挤出' }

export function archiveTextFor(table: MemoryTableId, cells: readonly string[], reason: MemoryTableArchiveReason, at: number) {
  const def = defOf(table)
  const body = def.columns.map((column, index) => cells[index] ? `${column}：${cells[index]}` : '').filter(Boolean).join('；')
  return `〔表格记忆·${def.name}｜${shDate(at)} ${REASON_LABEL[reason]}〕${body}`
}

function pushArchive(archive: MemoryTableArchiveEntry[], table: MemoryTableId, row: MemoryTableRow, reason: MemoryTableArchiveReason, at: number) {
  if (!row.cells.some(Boolean)) return
  const text = archiveTextFor(table, row.cells, reason, at)
  const body = text.slice(text.indexOf('〕') + 1)
  // 同一行同样内容已经归档过（比如完成时归档了一次，后来又被删 / 被挤）：不再重复。
  if (archive.some((entry) => entry.id.startsWith(`${row.id}@`) && entry.text.slice(entry.text.indexOf('〕') + 1) === body)) return
  let id = `${row.id}@${at.toString(36)}`
  let bump = 0
  while (archive.some((entry) => entry.id === id)) id = `${row.id}@${at.toString(36)}-${++bump}`
  archive.push({ id, table, text, at, reason })
}

// v511 「刘雯（真人群友）」和「刘雯」是同一行（马甲名带不带标注都认）。
const rowKey = (value: string) => normKey(value).replace(/真人群友$/, '')
const sameKey = (left: string, right: string) => Boolean(left) && rowKey(left) === rowKey(right)

/** 每表行数上限：先挤已完成的约定（最旧先），再挤最久没更新的；锁定的不挤。被挤的进归档。 */
function trimTable(table: MemoryTable, archive: MemoryTableArchiveEntry[], now: number, max = MEMORY_TABLE_MAX_ROWS) {
  let rows = table.rows
  while (rows.length > max) {
    const unlocked = rows.filter((row) => !row.locked)
    if (!unlocked.length) break
    const done = table.id === 'promises' ? unlocked.filter((row) => isPromiseDone(row.cells[2] || '')) : []
    const pool = done.length ? done : unlocked
    const victim = pool.slice().sort((a, b) => a.updatedAt - b.updatedAt)[0]
    pushArchive(archive, table.id, victim, done.length ? 'completed' : 'trimmed', now)
    rows = rows.filter((row) => row !== victim)
  }
  return rows
}

export type ApplyMemoryTableOptions = {
  now?: number
  sourceMessageId?: number
  /** 给模型看的那份旧表（行号按它算）。不传 = 就用 tables 本身。请求期间她手改过表时，按 id 落到最新表上。 */
  basis?: MemoryTables
  newId?: () => string
  maxRows?: number
}

export type ApplyMemoryTableResult = { tables: MemoryTables; applied: number; skipped: number; changed: boolean }

export function applyMemoryTableOps(input: MemoryTables, ops: readonly MemoryTableOp[], options: ApplyMemoryTableOptions = {}): ApplyMemoryTableResult {
  const now = options.now ?? Date.now()
  const newId = options.newId || (() => newMemoryTableRowId(now))
  const basis = options.basis || input
  const tables: MemoryTable[] = input.tables.map((table) => ({ ...table, rows: table.rows.map((row) => ({ ...row, cells: [...row.cells] })) }))
  const archive = [...input.archive]
  let applied = 0
  let skipped = 0
  const resolve = (op: MemoryTableOp) => {
    if (op.rowId) return op.rowId
    if (op.row === undefined) return undefined
    return basis.tables.find((table) => table.id === op.table)?.rows[op.row - 1]?.id
  }
  for (const op of ops) {
    const table = tables.find((item) => item.id === op.table)
    if (!table) { skipped += 1; continue }
    const width = table.columns.length
    if (op.op === 'insert') {
      const cells = Array.from({ length: width }, (_, index) => op.cells?.[index] ?? '')
      if (!cells.some(Boolean)) { skipped += 1; continue }
      // 同一个人 / 同一件东西 / 同一对关系 / 同一条约定再 insert：当作改那一行（锁定的就跳过）。
      const existing = table.rows.find((row) => sameKey(row.cells[0], cells[0]))
      if (existing) {
        if (existing.locked) { skipped += 1; continue }
        const merged = existing.cells.map((cell, index) => op.cells?.[index] !== undefined && op.cells[index] !== '' ? op.cells[index] : cell)
        if (merged.join('\u0001') === existing.cells.join('\u0001')) { skipped += 1; continue }
        archiveOnUpdate(table.id, existing, merged, archive, now)
        Object.assign(existing, { cells: merged, updatedAt: now, ...(options.sourceMessageId !== undefined ? { sourceMessageId: options.sourceMessageId } : {}) })
        applied += 1
        continue
      }
      table.rows.push({ id: newId(), cells, createdAt: now, updatedAt: now, ...(options.sourceMessageId !== undefined ? { sourceMessageId: options.sourceMessageId } : {}) })
      applied += 1
      continue
    }
    const id = resolve(op)
    const row = id ? table.rows.find((item) => item.id === id) : undefined
    if (!row || row.locked) { skipped += 1; continue }
    if (op.op === 'delete') {
      pushArchive(archive, table.id, row, table.id === 'promises' && isPromiseDone(row.cells[2] || '') ? 'completed' : 'deleted', now)
      table.rows = table.rows.filter((item) => item !== row)
      applied += 1
      continue
    }
    const next = row.cells.map((cell, index) => op.cells?.[index] !== undefined ? op.cells[index] : cell)
    if (next.join('\u0001') === row.cells.join('\u0001')) { skipped += 1; continue }
    if (!next.some(Boolean)) {
      pushArchive(archive, table.id, row, 'deleted', now)
      table.rows = table.rows.filter((item) => item !== row)
      applied += 1
      continue
    }
    archiveOnUpdate(table.id, row, next, archive, now)
    Object.assign(row, { cells: next, updatedAt: now, ...(options.sourceMessageId !== undefined ? { sourceMessageId: options.sourceMessageId } : {}) })
    applied += 1
  }
  for (const table of tables) table.rows = trimTable(table, archive, now, options.maxRows)
  const changed = applied > 0 || archive.length !== input.archive.length
  return { tables: changed ? { version: 1, tables, archive: archive.slice(-MEMORY_TABLE_ARCHIVE_MAX), updatedAt: now } : input, applied, skipped, changed }
}

/** 约定刚变成已完成 → 归档一份；关系的「现在关系」变了 → 旧的那份归档（以后聊到还能想起以前是什么关系）。 */
function archiveOnUpdate(table: MemoryTableId, row: MemoryTableRow, next: string[], archive: MemoryTableArchiveEntry[], now: number) {
  if (table === 'promises' && !isPromiseDone(row.cells[2] || '') && isPromiseDone(next[2] || '')) pushArchive(archive, table, { ...row, cells: next }, 'completed', now)
  if (table === 'relations' && row.cells[1] && next[1] !== row.cells[1]) pushArchive(archive, table, row, 'changed', now)
}

/* ---------------- 注入【本轮背景】 ---------------- */

const clip = (value: string, max: number) => { const chars = Array.from(value); return chars.length <= max ? value : `${chars.slice(0, max - 1).join('')}…` }

/**
 * 压成紧凑纯文本：最近更新的行优先装，正文（不含开头说明）最多 maxChars 字；装好后按表、按表内原顺序排。
 * 没有任何行 → ''（请求里什么都不加）。
 */
export function memoryTablesPrompt(tables: MemoryTables | undefined, maxChars = MEMORY_TABLES_PROMPT_MAX, options: { head?: string; altNames?: readonly string[]; userName?: string } = {}) {
  if (!tables) return ''
  const altNames = options.altNames
  const all = tables.tables.flatMap((table) => table.rows.filter((row) => row.cells.some(Boolean)).map((row, index) => ({ table, row, index })))
  if (!all.length) return ''
  const headOf = (table: MemoryTable) => `〔${table.name}〕${table.columns.join('｜')}`
  const lineOf = (row: MemoryTableRow) => `- ${row.cells.map((cell) => tagAltNames(clip(cell, PROMPT_CELL_MAX), altNames, options.userName) || '—').join('｜')}`
  const chosen = new Set<MemoryTableRow>()
  const tablesUsed = new Set<MemoryTableId>()
  let used = 0
  for (const item of all.slice().sort((a, b) => b.row.updatedAt - a.row.updatedAt)) {
    const cost = lineOf(item.row).length + 1 + (tablesUsed.has(item.table.id) ? 0 : headOf(item.table).length + 1)
    if (used + cost > maxChars) continue
    used += cost
    chosen.add(item.row)
    tablesUsed.add(item.table.id)
  }
  if (!chosen.size) return ''
  const body = tables.tables.filter((table) => tablesUsed.has(table.id)).map((table) => [headOf(table), ...table.rows.filter((row) => chosen.has(row)).map(lineOf)].join('\n')).join('\n')
  const dropped = all.length - chosen.size
  return `${options.head || MEMORY_TABLES_PROMPT_HEAD}\n${body}${dropped ? `\n（另有 ${dropped} 行较久没变的从略）` : ''}`
}

/* ---------------- 进语义召回池 ---------------- */

/**
 * 归档条目 → 语义召回小段（一条一段，key 稳定：table:<归档 id>；内容不变 key 不变，向量按单元缓存，只补嵌新条目）。
 * 第一行是标题（打分单元从第二行起算，同前世/论坛小段），第二行是整条带日期的原文。
 */
export function memoryTableArchiveChunks(tables: MemoryTables | undefined): Array<{ key: string; text: string }> {
  if (!tables) return []
  return tables.archive.map((entry) => ({ key: `table:${entry.id}`, text: `〔表格旧账·${defOf(entry.table).name}〕\n${entry.text.replace(/\s*\n\s*/g, ' ')}` }))
}

export function renderMemoryTableRecall(tables: MemoryTables | undefined, scores: ReadonlyMap<string, number>, input: { threshold?: number; max?: number; maxChars?: number } = {}) {
  if (!tables?.archive.length) return ''
  const threshold = input.threshold ?? MEMORY_TABLES_RECALL_THRESHOLD
  const byKey = new Map(tables.archive.map((entry) => [`table:${entry.id}`, entry]))
  const liveIds = new Set(tables.tables.flatMap((table) => table.rows.map((row) => row.id)))
  const hits = [...scores.entries()]
    .filter(([key, score]) => key.startsWith('table:') && score >= threshold && byKey.has(key))
    // 行还在表里（比如已完成但还没挤掉的约定）就不用召回，本轮背景里已经有了；关系变更前的旧版除外。
    .filter(([key]) => { const entry = byKey.get(key)!; return entry.reason === 'changed' || !liveIds.has(entry.id.split('@')[0]) })
    .sort((a, b) => b[1] - a[1])
    .slice(0, input.max ?? 3)
    .map(([key]) => byKey.get(key)!)
  if (!hits.length) return ''
  const maxChars = input.maxChars ?? 360
  const lines = hits.map((entry) => `· ${clip(entry.text, 140)}`)
  let text = [MEMORY_TABLES_RECALL_HEAD, ...lines].join('\n')
  while (text.length > maxChars && lines.length > 1) { lines.pop(); text = [MEMORY_TABLES_RECALL_HEAD, ...lines].join('\n') }
  return text
}

/* ---------------- 她在界面里手改 ---------------- */

const touch = (tables: MemoryTables, tableId: MemoryTableId, change: (table: MemoryTable) => MemoryTable, now: number): MemoryTables => ({
  ...tables,
  tables: tables.tables.map((table) => table.id === tableId ? change(table) : table),
  updatedAt: now,
})

export function setMemoryTableCell(tables: MemoryTables, tableId: MemoryTableId, rowId: string, column: number, value: string, now = Date.now()) {
  return touch(tables, tableId, (table) => ({ ...table, rows: table.rows.map((row) => row.id === rowId ? { ...row, cells: row.cells.map((cell, index) => index === column ? cleanCell(value) : cell), updatedAt: now } : row) }), now)
}

export function addMemoryTableRow(tables: MemoryTables, tableId: MemoryTableId, cells: string[] = [], now = Date.now(), id = newMemoryTableRowId(now)) {
  return touch(tables, tableId, (table) => ({ ...table, rows: [...table.rows, { id, cells: table.columns.map((_, index) => cleanCell(cells[index] ?? '')), createdAt: now, updatedAt: now }] }), now)
}

export function deleteMemoryTableRow(tables: MemoryTables, tableId: MemoryTableId, rowId: string, now = Date.now()) {
  return touch(tables, tableId, (table) => ({ ...table, rows: table.rows.filter((row) => row.id !== rowId) }), now)
}

export function toggleMemoryTableLock(tables: MemoryTables, tableId: MemoryTableId, rowId: string, now = Date.now()) {
  return touch(tables, tableId, (table) => ({ ...table, rows: table.rows.map((row) => row.id === rowId ? (row.locked ? (({ locked: _locked, ...rest }) => rest)(row) : { ...row, locked: true }) : row) }), now)
}

/** 清空一张表：锁定的行留着。 */
export function clearMemoryTable(tables: MemoryTables, tableId: MemoryTableId, now = Date.now()) {
  return touch(tables, tableId, (table) => ({ ...table, rows: table.rows.filter((row) => row.locked) }), now)
}

/** 手动加的空行（一格没填）不存：保存前去掉。 */
export function pruneEmptyMemoryRows(tables: MemoryTables) {
  return tables.tables.some((table) => table.rows.some((row) => !row.cells.some(Boolean)))
    ? { ...tables, tables: tables.tables.map((table) => ({ ...table, rows: table.rows.filter((row) => row.cells.some(Boolean)) })) }
    : tables
}

/* ---------------- v511 群剧情 / 小手机 ---------------- */

const escapeRe = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export const ALT_TAG = '（真人群友）'

/** 她的「其他身份」（真人马甲）名字在表里一律带「（真人群友）」，模型不会把马甲当成她本人。已经带了的不重复加。 */
export function tagAltNames(text: string, altNames?: readonly string[], userName?: string) {
  if (!text || !altNames?.length) return text
  const names = [...new Set(altNames.map((name) => (name || '').trim()).filter((name) => name && name !== userName))].sort((a, b) => b.length - a.length)
  if (!names.length) return text
  // 她本人的名字先藏起来（马甲叫「惟惟」时不能把「周惟惟」标成真人群友）。
  const hidden = userName ? text.split(userName).join('\u0000') : text
  const re = new RegExp(`(${names.map(escapeRe).join('|')})(?![（(]?真人群友)`, 'g')
  const tagged = hidden.replace(re, (name) => `${name}${ALT_TAG}`)
  return userName ? tagged.split('\u0000').join(userName) : tagged
}

/** 群剧情：多角色同场，每个在场角色一行人物现状；客串者也可以记，但标明客串。 */
export function memoryTablesGroupProtocol(input: { memberNames: readonly string[]; cameoNames?: readonly string[]; userName: string }) {
  const cameo = input.cameoNames?.filter(Boolean) || []
  return `【表格记忆｜群剧情补充】这是多角色群剧情（成员：${input.memberNames.filter(Boolean).join('、') || '—'}；用户：${input.userName}）。人物现状里每个出场的人各一行（包括${input.userName}），不要把两个人写进一行；关系表写清「谁和谁」。${cameo.length ? `客串者（${cameo.join('、')}）来自别的故事，记他们时在「谁」后面标（客串），只记他们在本群里明确发生的事。` : ''}`
}

/** 小手机群聊 / 私聊：聊天场景。只记明确说过的；马甲是别的真人；留置区的人不在群里。 */
export function memoryTablesPhoneProtocol(input: { userName: string; dm?: boolean; altNames?: readonly string[]; heldNames?: readonly string[] }) {
  const alts = [...new Set((input.altNames || []).filter(Boolean))]
  const held = [...new Set((input.heldNames || []).filter(Boolean))]
  return [
    `【表格记忆｜小手机${input.dm ? '私聊' : '群聊'}补充】这是线上聊天（像微信），不是同处一地的剧情：`,
    `- 人物现状的「在哪 / 穿着状态 / 心情」只写聊天里本人或别人明确说过的（例如「我在公司加班」「刚洗完澡」），写成近况；没说过就留「—」或不改，绝不臆测、不脑补、不从语气推断。大家在聊天不等于在一起。`,
    `- 约定只记明确答应的（「周末请你吃饭」「明天陪你去」），玩笑话、假设不算；物品只记真的送出 / 收到 / 提到在谁手里的（外卖、礼物、红包可以记）。`,
    alts.length ? `- 真人群友：${alts.map((name) => name + ALT_TAG).join('、')} 是群里另外的真人用户，不是${input.userName}。记他们时名字后面带「${ALT_TAG}」，单独一行；他们说的话、处境、约定绝不能写到${input.userName}名下，也不要把${input.userName}的事写给他们。` : '',
    held.length ? `- 已被移出群（留置区）：${held.join('、')}。他们现在不在群里，不会说话；不要凭空给他们写新近况。` : '',
  ].filter(Boolean).join('\n')
}

export const MEMORY_TABLES_PHONE_HEAD = '【表格记忆｜聊天里说过的近况，以此为准】下面是大家在聊天里明确说过的近况、关系、约定和东西在谁那（不代表你们在一起；带「（真人群友）」的是群里另外的真人，不是她本人）。旧记忆里与它冲突的以这张表为准，最近聊天原文里有更新的以原文为准。不要复述表格。'
export const MEMORY_TABLES_CAMEO_NOTE = '（你是客串：这是本剧原本角色们的此刻状态，只在和你有关、或你亲眼看到时用；别把他们的经历当成你自己的。）'

/**
 * 长剧情 / 群剧情给【本轮背景】的那段：导演不带；客串者带但标明；没有行 = ''。
 */
export function memoryTablesStoryBlock(tables: MemoryTables | undefined, input: { director?: boolean; cameo?: boolean; maxChars?: number } = {}) {
  if (input.director) return ''
  const text = memoryTablesPrompt(tables, input.maxChars ?? MEMORY_TABLES_PROMPT_MAX)
  if (!text || !input.cameo) return text
  const [head, ...rest] = text.split('\n')
  return [head, MEMORY_TABLES_CAMEO_NOTE, ...rest].join('\n')
}

/** 小手机：≤480 字，聊天版开头，马甲名带标注。 */
export function memoryTablesPhoneBlock(tables: MemoryTables | undefined, input: { altNames?: readonly string[]; userName?: string; maxChars?: number } = {}) {
  return memoryTablesPrompt(tables, input.maxChars ?? MEMORY_TABLES_PHONE_PROMPT_MAX, { head: MEMORY_TABLES_PHONE_HEAD, altNames: input.altNames, userName: input.userName })
}

/** 小手机的注入位置：请求尾巴单独一条 system（和 phoneNudge / 表情说明同一区），不动前面的任何一条。 */
export function withTailSystem<T extends { role: string; content: unknown }>(messages: T[], block: string): T[] {
  if (!block.trim()) return messages
  return [...messages, { role: 'system', content: block.trim() } as T]
}

/* ---------------- v511 回滚（撤回到这里 / 分叉） ---------------- */

/** 模型改完表：把改之前那份记成快照（只在真改了、有来源消息 id 时）。 */
export function withMemoryTableSnapshot(before: MemoryTables, after: MemoryTables, sourceMessageId: number | undefined, now = Date.now()): MemoryTables {
  const kept = before.snapshots || []
  if (sourceMessageId === undefined || !Number.isFinite(sourceMessageId) || after === before) return { ...after, ...(kept.length ? { snapshots: kept } : {}) }
  const snapshots = [...kept, { sourceMessageId, at: now, before: before.tables }].slice(-MEMORY_TABLE_SNAPSHOT_MAX)
  return { ...after, snapshots }
}

/**
 * 剧情被截断到 keptMessages：哪次改表扫到的消息已经不在了（id 比留下的最大 id 还大），就回到那次改之前。
 * 只删中间一句（最大 id 还在）不回滚。快照用完就丢；旧账不动。
 * 最早的快照之前的改动没有记录（v510 的表），回不去 → rolledBack 里照实返回 0 / partial。
 */
export function rollbackMemoryTables(tables: MemoryTables | undefined, keptMessages: ReadonlyArray<{ id: number }>): { tables: MemoryTables | undefined; rolledBack: number; partial: boolean } {
  if (!tables) return { tables, rolledBack: 0, partial: false }
  const maxId = keptMessages.reduce((max, message) => Math.max(max, Number(message.id) || 0), -Infinity)
  const snapshots = [...(tables.snapshots || [])]
  let current = tables.tables
  let rolledBack = 0
  while (snapshots.length && snapshots[snapshots.length - 1].sourceMessageId > maxId) {
    current = snapshots.pop()!.before
    rolledBack += 1
  }
  // 表里还有比留下的消息更新的行，但快照不够回 → 部分（只能回到最早那份）。
  const partial = current.some((table) => table.rows.some((row) => row.sourceMessageId !== undefined && row.sourceMessageId > maxId))
  if (!rolledBack) return { tables, rolledBack: 0, partial }
  const next: MemoryTables = { ...tables, tables: current, updatedAt: Date.now() }
  if (snapshots.length) next.snapshots = snapshots
  else delete next.snapshots
  return { tables: next, rolledBack, partial }
}
