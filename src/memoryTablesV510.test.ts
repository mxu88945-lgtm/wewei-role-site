import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Character } from './characterCard'
import { buildChatPrompt } from './promptBuilder'
import { foldPromptForRelay, stripTurnContext, TURN_CONTEXT_OPEN } from './promptTail'
import { chunkScoringUnits } from './personaPastLifeRecall'
import {
  addMemoryTableRow,
  applyMemoryTableOps,
  clearMemoryTable,
  createEmptyMemoryTables,
  isPromiseDone,
  memoryTableArchiveChunks,
  memoryTablesActive,
  memoryTablesForModel,
  memoryTablesPrompt,
  normalizeMemoryTables,
  parseMemoryTableOps,
  renderMemoryTableRecall,
  setMemoryTableCell,
  splitMemoryTableOps,
  toggleMemoryTableLock,
  MEMORY_TABLE_MAX_ROWS,
  MEMORY_TABLES_PROMPT_HEAD,
  MEMORY_TABLES_PROMPT_MAX,
  MEMORY_TABLES_PROTOCOL,
  type MemoryTables,
} from './memoryTables'

const T0 = Date.parse('2027-01-02T12:00:00+08:00')
let seq = 0
const ids = () => `mt-test-${++seq}`

function seeded(): MemoryTables {
  let tables = createEmptyMemoryTables(T0)
  tables = addMemoryTableRow(tables, 'status', ['顾荒', '排练室', '黑T恤', '烦躁'], T0, 'r-gu')
  tables = addMemoryTableRow(tables, 'status', ['周惟惟', '排练室', '白裙子', '紧张'], T0 + 1, 'r-wei')
  tables = addMemoryTableRow(tables, 'relations', ['顾荒和周惟惟', '暧昧', '刚吵完架'], T0 + 2, 'r-rel')
  tables = addMemoryTableRow(tables, 'promises', ['顾荒答应周末带她去看海', '周六', '未完成'], T0 + 3, 'r-sea')
  tables = addMemoryTableRow(tables, 'items', ['银色钥匙', '顾荒', '鼓手给的'], T0 + 4, 'r-key')
  return tables
}

const rowsOf = (tables: MemoryTables, id: string) => tables.tables.find((table) => table.id === id)!.rows

describe('v510 表格记忆：数据与 normalize', () => {
  it('旧数据 / 坏数据都能读成四张表；对象 cells 按列名读；没 id 的空行丢掉', () => {
    expect(normalizeMemoryTables(undefined, T0).tables.map((table) => table.name)).toEqual(['人物现状', '关系', '约定与伏笔', '物品'])
    expect(normalizeMemoryTables('乱七八糟', T0).tables.every((table) => table.rows.length === 0)).toBe(true)
    const fixed = normalizeMemoryTables({ tables: [{ name: '物品', rows: [{ cells: { 东西: '伞', 在谁那: '她' } }, { cells: [] }, null, { id: 'keep-empty', cells: ['', '', ''] }] }], archive: [{ id: 'a', table: 'nope', text: 'x' }, { id: 'b', table: 'items', text: '旧账' }] }, T0)
    const items = rowsOf(fixed, 'items')
    expect(items.map((row) => row.cells)).toEqual([['伞', '她', ''], ['', '', '']])
    expect(items[0].id).toMatch(/^mt-/)
    expect(fixed.archive.map((entry) => entry.id)).toEqual(['b'])
  })

  it('开关：只有长剧情一对一单聊、没关时才生效', () => {
    expect(memoryTablesActive({ kind: 'single' })).toBe(true)
    expect(memoryTablesActive({})).toBe(true)
    expect(memoryTablesActive({ kind: 'single', memoryTablesOff: true })).toBe(false)
    // v511 起群剧情、小手机也用（改动见 memoryTablesV511.test.ts）
    expect(memoryTablesActive({ kind: 'group' })).toBe(true)
    expect(memoryTablesActive({ phone: { dm: true } })).toBe(true)
  })

  it('给模型的旧表带行号和锁标记；协议要求只输出 ops 区块', () => {
    const view = memoryTablesForModel(toggleMemoryTableLock(seeded(), 'status', 'r-wei', T0))
    expect(view).toContain('〔人物现状〕列：谁｜在哪｜穿着状态｜心情')
    expect(view).toContain('#1 顾荒｜排练室｜黑T恤｜烦躁')
    expect(view).toContain('#2 周惟惟｜排练室｜白裙子｜紧张 🔒')
    expect(MEMORY_TABLES_PROTOCOL).toContain('<memory_table_ops>')
    expect(MEMORY_TABLES_PROTOCOL).toContain('🔒')
  })
})

describe('v510 表格记忆：解析容错', () => {
  it('拆出区块，不混进总结正文；没闭合的也剥掉但不给 payload', () => {
    const raw = '【阶段】他们吵了一架。\n<character_core_memories>{"memories":[]}</character_core_memories>\n<memory_table_ops>\n{"ops":[]}\n</memory_table_ops>'
    const split = splitMemoryTableOps(raw)
    expect(split.found).toBe(true)
    expect(split.payload).toBe('{"ops":[]}')
    expect(split.text).not.toContain('memory_table_ops')
    expect(split.text).toContain('character_core_memories')
    const cut = splitMemoryTableOps('总结。\n<memory_table_ops>\n{"ops":[{"op":"ins')
    expect(cut).toMatchObject({ text: '总结。', found: false, truncated: true, payload: '' })
  })

  it('标准 JSON、think、围栏、前后废话', () => {
    const fence = String.fromCharCode(96).repeat(3)
    const ops = parseMemoryTableOps(`<think>先想想</think>好的，改动如下：\n${fence}json\n{"ops":[{"op":"update","table":"人物现状","row":1,"cells":{"在哪":"天台"}}]}\n${fence}\n以上。`)
    expect(ops).toEqual([{ op: 'update', table: 'status', row: 1, cells: { 1: '天台' } }])
    expect(parseMemoryTableOps('{"ops":[]}')).toEqual([])
  })

  it('中文键名、全角标点、中文引号、尾逗号、行号写法 #2 / 第3行', () => {
    const ops = parseMemoryTableOps('｛“改动”：［｛“操作”：“修改”，“表”：“关系”，“行号”：“#１”，“内容”：｛“关系”：“和好了”｝｝，{"action":"删除","表名":"约定","行":"第1行"},],｝')
    expect(ops).toEqual([
      { op: 'update', table: 'relations', row: 1, cells: { 1: '和好了' } },
      { op: 'delete', table: 'promises', row: 1 },
    ])
  })

  it('数组 cells、竖线字符串、列直接写在 op 上、按表分组的写法、英文别名', () => {
    const ops = parseMemoryTableOps(JSON.stringify({ 物品: [{ op: 'add', cells: ['戒指', '周惟惟', '求婚'] }], changes: undefined })) || []
    expect(ops[0]).toEqual({ op: 'insert', table: 'items', cells: { 0: '戒指', 1: '周惟惟', 2: '求婚' } })
    expect(parseMemoryTableOps('[{"type":"insert","sheet":"promises","data":"她答应不再躲他｜今晚｜未完成"}]')).toEqual([{ op: 'insert', table: 'promises', cells: { 0: '她答应不再躲他', 1: '今晚', 2: '未完成' } }])
    expect(parseMemoryTableOps('{"op":"update","table":"status","row":2,"mood":"开心"}')).toEqual([{ op: 'update', table: 'status', row: 2, cells: { 3: '开心' } }])
  })

  it('文字行兜底；读不出来返回 null（调用方保留旧表）；缺表名/行号的 op 丢掉', () => {
    expect(parseMemoryTableOps('新增 物品：伞｜她｜便利店买的\n修改 人物现状 #2：在哪=天台；心情=开心\n删除 约定与伏笔 #1')).toEqual([
      { op: 'insert', table: 'items', cells: { 0: '伞', 1: '她', 2: '便利店买的' } },
      { op: 'update', table: 'status', row: 2, cells: { 1: '天台', 3: '开心' } },
      { op: 'delete', table: 'promises', row: 1 },
    ])
    expect(parseMemoryTableOps('我不知道要改什么')).toBeNull()
    expect(parseMemoryTableOps('')).toBeNull()
    expect(parseMemoryTableOps('{"ops":[{"op":"update","table":"人物现状","cells":{"在哪":"x"}},{"op":"delete","table":"不存在的表","row":1}]}')).toEqual([])
  })
})

describe('v510 表格记忆：apply', () => {
  it('insert / update / delete，行号按给模型的旧表算；写 sourceMessageId 和 updatedAt', () => {
    const basis = seeded()
    const ops = parseMemoryTableOps('{"ops":[{"op":"delete","table":"人物现状","row":1},{"op":"update","table":"人物现状","row":2,"cells":{"在哪":"天台"}},{"op":"insert","table":"物品","cells":{"东西":"伞","在谁那":"周惟惟","来历":"便利店"}}]}')!
    const result = applyMemoryTableOps(basis, ops, { now: T0 + 100, sourceMessageId: 42, newId: ids })
    expect(result.applied).toBe(3)
    const status = rowsOf(result.tables, 'status')
    expect(status.map((row) => row.cells[0])).toEqual(['周惟惟'])
    expect(status[0]).toMatchObject({ id: 'r-wei', cells: ['周惟惟', '天台', '白裙子', '紧张'], updatedAt: T0 + 100, sourceMessageId: 42 })
    expect(rowsOf(result.tables, 'items').map((row) => row.cells[0])).toEqual(['银色钥匙', '伞'])
    expect(basis.tables[0].rows).toHaveLength(2)   // 不改原对象
  })

  it('请求期间她在最前面手加了一行：行号仍按旧表落到同一行（按 id）', () => {
    const basis = seeded()
    const edited = { ...basis, tables: basis.tables.map((table) => table.id === 'status' ? { ...table, rows: [{ id: 'r-new', cells: ['鼓手', '楼下', '', ''], updatedAt: T0 }, ...table.rows] } : table) }
    const result = applyMemoryTableOps(edited, [{ op: 'update', table: 'status', row: 1, cells: { 3: '平静' } }], { basis, now: T0 + 5 })
    expect(rowsOf(result.tables, 'status').map((row) => `${row.cells[0]}:${row.cells[3]}`)).toEqual(['鼓手:', '顾荒:平静', '周惟惟:紧张'])
  })

  it('同一个人再 insert 当成改那一行，不重复加', () => {
    const result = applyMemoryTableOps(seeded(), [{ op: 'insert', table: 'status', cells: { 0: '顾荒', 1: '天台', 3: '好多了' } }], { now: T0 + 9, newId: ids })
    const status = rowsOf(result.tables, 'status')
    expect(status).toHaveLength(2)
    expect(status[0].cells).toEqual(['顾荒', '天台', '黑T恤', '好多了'])
  })

  it('锁定行：update / delete / 同名 insert 都不动，清空也留着', () => {
    const locked = toggleMemoryTableLock(seeded(), 'status', 'r-gu', T0)
    const result = applyMemoryTableOps(locked, [
      { op: 'update', table: 'status', row: 1, cells: { 1: '医院' } },
      { op: 'delete', table: 'status', row: 1 },
      { op: 'insert', table: 'status', cells: { 0: '顾荒', 1: '医院' } },
    ], { now: T0 + 7 })
    expect(result.applied).toBe(0)
    expect(result.skipped).toBe(3)
    expect(result.changed).toBe(false)
    expect(result.tables).toBe(locked)
    expect(rowsOf(clearMemoryTable(locked, 'status', T0), 'status').map((row) => row.id)).toEqual(['r-gu'])
  })

  it('约定完成 / 删除、关系变化进旧账（带日期）；完成后再被删不重复归档', () => {
    const basis = seeded()
    const done = applyMemoryTableOps(basis, [
      { op: 'update', table: 'promises', row: 1, cells: { 2: '已完成' } },
      { op: 'update', table: 'relations', row: 1, cells: { 1: '恋人', 2: '在天台表白' } },
    ], { now: T0 + 60_000 })
    expect(done.tables.archive.map((entry) => entry.reason)).toEqual(['completed', 'changed'])
    expect(done.tables.archive[0].text).toBe('〔表格记忆·约定与伏笔｜2027年1月2日 已完成〕谁答应了什么：顾荒答应周末带她去看海；期限：周六；完成没：已完成')
    expect(done.tables.archive[1].text).toContain('现在关系：暧昧')
    const gone = applyMemoryTableOps(done.tables, [{ op: 'delete', table: 'promises', row: 1 }], { now: T0 + 120_000 })
    expect(rowsOf(gone.tables, 'promises')).toHaveLength(0)
    expect(gone.tables.archive).toHaveLength(2)
    expect(isPromiseDone('未完成')).toBe(false)
    expect(isPromiseDone('没完成')).toBe(false)
    expect(isPromiseDone('已兑现')).toBe(true)
  })

  it('每表行数上限：先挤已完成的约定，再挤最旧的，锁定的不挤；被挤的进旧账', () => {
    let tables = createEmptyMemoryTables(T0)
    for (let index = 0; index < MEMORY_TABLE_MAX_ROWS; index += 1) tables = addMemoryTableRow(tables, 'promises', [`约定${index}`, '', index === 5 ? '已完成' : '未完成'], T0 + index, `p${index}`)
    tables = toggleMemoryTableLock(tables, 'promises', 'p0', T0)
    const once = applyMemoryTableOps(tables, [{ op: 'insert', table: 'promises', cells: { 0: '新约定', 2: '未完成' } }], { now: T0 + 1000, newId: ids })
    const ids1 = rowsOf(once.tables, 'promises').map((row) => row.id)
    expect(ids1).toHaveLength(MEMORY_TABLE_MAX_ROWS)
    expect(ids1).not.toContain('p5')
    expect(ids1).toContain('p0')
    const twice = applyMemoryTableOps(once.tables, [{ op: 'insert', table: 'promises', cells: { 0: '再一个', 2: '未完成' } }], { now: T0 + 2000, newId: ids })
    const ids2 = rowsOf(twice.tables, 'promises').map((row) => row.id)
    expect(ids2).not.toContain('p1')   // 没有已完成的了 → 挤最旧的未锁行（p0 锁着）
    expect(ids2).toContain('p0')
    expect(twice.tables.archive.map((entry) => entry.reason)).toEqual(['completed', 'trimmed'])
  })
})

describe('v510 表格记忆：注入', () => {
  it('压成紧凑文本，写明以此为准；空表不注入', () => {
    expect(memoryTablesPrompt(createEmptyMemoryTables(T0))).toBe('')
    expect(memoryTablesPrompt(addMemoryTableRow(createEmptyMemoryTables(T0), 'items', [], T0))).toBe('')
    const text = memoryTablesPrompt(seeded())
    expect(text.startsWith(MEMORY_TABLES_PROMPT_HEAD)).toBe(true)
    expect(text).toContain('以这张表为准')
    expect(text).toContain('〔人物现状〕谁｜在哪｜穿着状态｜心情\n- 顾荒｜排练室｜黑T恤｜烦躁\n- 周惟惟｜排练室｜白裙子｜紧张')
    expect(text).toContain('- 银色钥匙｜顾荒｜鼓手给的')
  })

  it('超过 600 字按最近更新优先截断，表内顺序不变，并注明从略行数', () => {
    let tables = createEmptyMemoryTables(T0)
    for (let index = 0; index < 20; index += 1) tables = addMemoryTableRow(tables, 'items', [`第${index}件很长很长的东西名字`, `某某某${index}`, '一段说来话长的来历写得比较长一点点'], T0 + index, `i${index}`)
    for (let index = 0; index < 20; index += 1) tables = addMemoryTableRow(tables, 'status', [`人物${index}`, '某个地方', '某种穿着', '某种心情'], T0 - 100 + index, `s${index}`)
    const text = memoryTablesPrompt(tables)
    const body = text.slice(MEMORY_TABLES_PROMPT_HEAD.length + 1).replace(/\n（另有 \d+ 行较久没变的从略）$/, '')
    expect(body.length).toBeLessThanOrEqual(MEMORY_TABLES_PROMPT_MAX)
    expect(text).toContain('第19件')   // 最新的在
    expect(text).not.toContain('人物0｜')   // 最旧的被截
    expect(text).toMatch(/（另有 \d+ 行较久没变的从略）$/)
    const shown = [...text.matchAll(/第(\d+)件/g)].map((match) => Number(match[1]))
    expect(shown).toEqual(shown.slice().sort((a, b) => a - b))
  })

  it('长剧情：只进最新一条用户消息的【本轮背景】，第一条 system 逐字不变', () => {
    const card = { id: 'gu', name: '顾荒', tagline: '', description: '乐队主唱。', personality: '', scenario: '', greeting: '', alternateGreetings: [], mesExample: '', creatorNotes: '', systemPrompt: '', postHistoryInstructions: '', tags: [], creator: '', characterVersion: '', regexScripts: [] } as unknown as Character
    const build = (messages: Array<{ role: 'user' | 'assistant'; text: string }>, memoryTables?: string) => foldPromptForRelay(buildChatPrompt({ character: card, user: { name: '惟惟', description: '' }, messages, preset: '预设。', globalWorldbook: '', memory: { entries: [], injectPosition: 'after-main-prompt', injectPrompt: '{{memories}}' }, memoryLength: 40, cacheLayout: true, memoryTables }))
    const before = build([{ role: 'user', text: '你好' }])
    const first = build([{ role: 'user', text: '你好' }], memoryTablesPrompt(seeded()))
    const changed = applyMemoryTableOps(seeded(), [{ op: 'update', table: 'status', row: 1, cells: { 1: '天台' } }], { now: T0 + 5 }).tables
    const second = build([{ role: 'user', text: '你好' }, { role: 'assistant', text: '嗯。' }, { role: 'user', text: '去哪？' }], memoryTablesPrompt(changed))
    expect(first[0]).toEqual(before[0])
    expect(second[0]).toEqual(first[0])
    expect(String(first[0].content)).not.toContain('表格记忆')
    const last = String(second[second.length - 1].content)
    expect(last).toContain(TURN_CONTEXT_OPEN)
    expect(last).toContain('- 顾荒｜天台｜黑T恤｜烦躁')
    expect(stripTurnContext(last)).toBe('去哪？')
    // 不带表格时请求和以前完全一样
    expect(build([{ role: 'user', text: '你好' }], '')).toEqual(before)
  })
})

describe('v510 表格记忆：进语义召回池', () => {
  const archived = () => applyMemoryTableOps(seeded(), [
    { op: 'update', table: 'relations', row: 1, cells: { 1: '恋人' } },
    { op: 'delete', table: 'promises', row: 1 },
  ], { now: T0 + 10 }).tables

  it('旧账 → 小段：key = table:<归档 id>，再算一遍不变；新归档只加新 key', () => {
    const tables = archived()
    const chunks = memoryTableArchiveChunks(tables)
    expect(chunks.map((chunk) => chunk.key)).toEqual(tables.archive.map((entry) => `table:${entry.id}`))
    expect(memoryTableArchiveChunks(normalizeMemoryTables(JSON.parse(JSON.stringify(tables))))).toEqual(chunks)
    // 打分单元从第二行起（第一行是标题），带日期的原文在单元里
    for (const chunk of chunks) expect(chunkScoringUnits(chunk).map((unit) => unit.text).join('')).toContain('2027年1月2日')
    const more = applyMemoryTableOps(tables, [{ op: 'delete', table: 'items', row: 1 }], { now: T0 + 20 }).tables
    const nextKeys = memoryTableArchiveChunks(more).map((chunk) => chunk.key)
    expect(nextKeys.slice(0, chunks.length)).toEqual(chunks.map((chunk) => chunk.key))
    expect(nextKeys).toHaveLength(chunks.length + 1)
  })

  it('按分数渲染召回（阈值、上限），行还在表里的完成约定不重复召回', () => {
    const tables = archived()
    const [rel, sea] = tables.archive
    const text = renderMemoryTableRecall(tables, new Map([[`table:${rel.id}`, 0.7], [`table:${sea.id}`, 0.6], ['forum:x', 0.9]]))
    expect(text).toContain('【想起来的表格旧账】')
    expect(text.indexOf('暧昧')).toBeLessThan(text.indexOf('看海'))
    expect(renderMemoryTableRecall(tables, new Map([[`table:${rel.id}`, 0.4]]))).toBe('')
    const stillThere = applyMemoryTableOps(seeded(), [{ op: 'update', table: 'promises', row: 1, cells: { 2: '已完成' } }], { now: T0 + 10 }).tables
    expect(renderMemoryTableRecall(stillThere, new Map([[`table:${stillThere.archive[0].id}`, 0.9]]))).toBe('')
  })
})

describe('v510 表格记忆：接线', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  it('记忆总结同一次请求带协议和旧表；拆区块后再拆核心记忆；两条落库路径都写表', () => {
    expect(app).toContain("(memoryTablesBasis ? '\\n\\n' + MEMORY_TABLES_PROTOCOL + (tablesExtra ? '\\n' + tablesExtra : '') : '')")
    expect(app).toContain('memoryTablesForModel(memoryTablesBasis, {')
    expect(app).toContain('splitCharacterMemorySummary(tableSplit.text)')
    expect(app.match(/recordMemoryTables\(\)/g)).toHaveLength(2)
    expect(app).toContain('applyMemoryTableOps(before, tableOps, { basis: memoryTablesBasis')
  })
  it('长剧情注入（v511 起含群剧情，导演不带）；旧账进 extraChunks；有表格页入口', () => {
    expect(app).toContain('memoryTables: !isPhone && !isDirector && memoryTablesActive(conversation)')
    expect(app).toContain('namespace: memoryTablesNamespace(conversationId), items: memoryTableArchiveChunks(tableRecallTables)')
    expect(app).toContain("navigate('memory-tables')")
    expect(app).toContain('<MemoryTablesPage')
  })
  it('表格页样式不用 backdrop-filter / filter / 动画', () => {
    const css = readFileSync('src/memory-tables.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css).not.toMatch(/backdrop-filter|filter\s*:|animation|@keyframes/)
  })
  it('手改：改格子、加行、锁行', () => {
    const tables = setMemoryTableCell(seeded(), 'items', 'r-key', 1, '周惟惟', T0 + 1)
    expect(rowsOf(tables, 'items')[0].cells[1]).toBe('周惟惟')
    expect(rowsOf(toggleMemoryTableLock(toggleMemoryTableLock(tables, 'items', 'r-key'), 'items', 'r-key'), 'items')[0].locked).toBeUndefined()
  })
})

describe('v510 表格记忆页', () => {
  it('能画出来：四个表签、行、锁定样式、旧账；supported=false 显示不支持', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { createElement } = await import('react')
    const { default: MemoryTablesPage } = await import('./MemoryTablesPage')
    const tables = applyMemoryTableOps(toggleMemoryTableLock(seeded(), 'status', 'r-wei', T0), [{ op: 'delete', table: 'status', row: 1 }, { op: 'insert', table: 'status', cells: { 0: '鼓手', 1: '楼下' } }], { now: T0 + 5, newId: ids }).tables
    const html = renderToStaticMarkup(createElement(MemoryTablesPage, { tables, enabled: true, supported: true, onToggle: () => undefined, onChange: () => undefined }))
    for (const piece of ['人物现状', '关系', '约定与伏笔', '物品', 'mt-row locked', '🔒 已锁定', '旧账 1 条', '＋ 加一行']) expect(html).toContain(piece)
    expect(renderToStaticMarkup(createElement(MemoryTablesPage, { tables: undefined, enabled: true, supported: false, onToggle: () => undefined, onChange: () => undefined }))).toContain('暂时不支持表格记忆')
  })
})
