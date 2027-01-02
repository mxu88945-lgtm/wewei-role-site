import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Character } from './characterCard'
import { buildChatPrompt } from './promptBuilder'
import { foldPromptForRelay, stripTurnContext, TURN_CONTEXT_OPEN } from './promptTail'
import { phoneAltNamesOf } from './phoneAlts'
import {
  addMemoryTableRow,
  applyMemoryTableOps,
  createEmptyMemoryTables,
  memoryTablesActive,
  memoryTablesForModel,
  memoryTablesGroupProtocol,
  memoryTablesKind,
  memoryTablesNamespace,
  memoryTablesPhoneBlock,
  memoryTablesPhoneProtocol,
  memoryTablesStoryBlock,
  normalizeMemoryTables,
  parseMemoryTableOps,
  rollbackMemoryTables,
  splitMemoryTableOps,
  tagAltNames,
  withMemoryTableSnapshot,
  withTailSystem,
  MEMORY_TABLES_CAMEO_NOTE,
  MEMORY_TABLES_PHONE_HEAD,
  MEMORY_TABLES_PHONE_PROMPT_MAX,
  MEMORY_TABLES_PROMPT_HEAD,
  MEMORY_TABLES_PROTOCOL,
  type MemoryTables,
} from './memoryTables'

const T0 = Date.parse('2027-01-02T12:00:00+08:00')
let seq = 0
const ids = () => `mt511-${++seq}`
const rowsOf = (tables: MemoryTables, id: string) => tables.tables.find((table) => table.id === id)!.rows
const card = (id: string, name: string) => ({ id, name, tagline: '', description: `${name}的人设。`, personality: '', scenario: '', greeting: '', alternateGreetings: [], mesExample: '', creatorNotes: '', systemPrompt: '', postHistoryInstructions: '', tags: [], creator: '', characterVersion: '', regexScripts: [] }) as unknown as Character
const memory = { entries: [], injectPosition: 'after-main-prompt' as const, injectPrompt: '{{memories}}' }

function groupTables(): MemoryTables {
  let tables = createEmptyMemoryTables(T0)
  tables = addMemoryTableRow(tables, 'status', ['谢聿衡', '书房', '衬衫', '沉着'], T0, 'g-xie')
  tables = addMemoryTableRow(tables, 'status', ['苏苒', '走廊', '风衣', '警惕'], T0 + 1, 'g-su')
  tables = addMemoryTableRow(tables, 'items', ['旧怀表', '谢聿衡', '父亲遗物'], T0 + 2, 'g-watch')
  return tables
}

function phoneTables(): MemoryTables {
  let tables = createEmptyMemoryTables(T0)
  tables = addMemoryTableRow(tables, 'status', ['顾荒', '公司', '—', '加班烦躁'], T0, 'p-gu')
  tables = addMemoryTableRow(tables, 'status', ['刘雯', '机场', '—', '赶飞机'], T0 + 1, 'p-alt')
  tables = addMemoryTableRow(tables, 'status', ['周惟惟', '家', '刚洗完澡', '困'], T0 + 2, 'p-wei')
  tables = addMemoryTableRow(tables, 'promises', ['顾荒答应周末请周惟惟吃饭', '周六', '未完成'], T0 + 3, 'p-meal')
  return tables
}

describe('v511 表格记忆：哪些对话用', () => {
  it('长剧情单聊 / 群剧情 / 小手机群聊 / 私聊都开（对话级开关关了才不用），kind 分得清', () => {
    expect(memoryTablesActive({ kind: 'group' })).toBe(true)
    expect(memoryTablesActive({ phone: {} })).toBe(true)
    expect(memoryTablesActive({ phone: { dm: true }, memoryTablesOff: true })).toBe(false)
    expect(memoryTablesKind({ kind: 'single' })).toBe('story')
    expect(memoryTablesKind({ kind: 'group' })).toBe('group')
    expect(memoryTablesKind({ kind: 'group', phone: {} })).toBe('phone-group')
    expect(memoryTablesKind({ phone: { dm: true } })).toBe('phone-dm')
  })
  it('每个对话一份：旧账 namespace 按对话 id 分开', () => {
    expect(memoryTablesNamespace('grp-1')).toBe('tables:grp-1')
    expect(memoryTablesNamespace('phone-dm-2')).not.toBe(memoryTablesNamespace('phone-grp-3'))
  })
})

describe('v511 群剧情：注入【本轮背景】', () => {
  const build = (speaker: Character, messages: Array<{ role: 'user' | 'assistant'; text: string }>, memoryTables?: string) => foldPromptForRelay(buildChatPrompt({ character: speaker, user: { name: '惟惟', description: '' }, messages, preset: '【群聊发言边界｜最高优先级】本轮你只能扮演。', globalWorldbook: '', memory, memoryLength: 40, cacheLayout: true, memoryTables }))

  it('每位角色都带：第一条 system 逐字不变，表格在最新一条用户消息的【本轮背景】里', () => {
    for (const speaker of [card('xie', '谢聿衡'), card('su', '苏苒')]) {
      const msgs = [{ role: 'user' as const, text: '大家都在？' }]
      const before = build(speaker, msgs)
      const withTables = build(speaker, msgs, memoryTablesStoryBlock(groupTables()))
      expect(withTables[0]).toEqual(before[0])
      expect(String(withTables[0].content)).not.toContain('表格记忆')
      const last = String(withTables[withTables.length - 1].content)
      expect(last).toContain(TURN_CONTEXT_OPEN)
      expect(last).toContain('- 苏苒｜走廊｜风衣｜警惕')
      expect(stripTurnContext(last)).toBe('大家都在？')
    }
  })
  it('导演不带；客串者带但标明客串；没有行 = 空', () => {
    expect(memoryTablesStoryBlock(groupTables(), { director: true })).toBe('')
    const cameo = memoryTablesStoryBlock(groupTables(), { cameo: true })
    expect(cameo.split('\n')[0]).toBe(MEMORY_TABLES_PROMPT_HEAD)
    expect(cameo.split('\n')[1]).toBe(MEMORY_TABLES_CAMEO_NOTE)
    expect(cameo).toContain('谢聿衡｜书房')
    expect(memoryTablesStoryBlock(createEmptyMemoryTables(T0), { cameo: true })).toBe('')
  })
  it('群剧情总结补充：每人一行、客串标（客串）', () => {
    const text = memoryTablesGroupProtocol({ memberNames: ['谢聿衡', '苏苒'], cameoNames: ['虞山行'], userName: '周惟惟' })
    expect(text).toContain('谢聿衡、苏苒')
    expect(text).toContain('虞山行')
    expect(text).toContain('（客串）')
    expect(memoryTablesGroupProtocol({ memberNames: ['谢聿衡'], userName: '周惟惟' })).not.toContain('客串者')
  })
})

describe('v511 小手机：请求尾巴注入', () => {
  const buildPhone = (memoryTablesBlock?: string) => {
    const base = buildChatPrompt({ mode: 'phone', character: card('gu', '顾荒'), user: { name: '周惟惟', description: '' }, messages: [{ role: 'user', text: '下班没' }, { role: 'assistant', text: '还在公司' }, { role: 'user', text: '辛苦啦' }], preset: '小手机预设。', globalWorldbook: '', memory, memoryLength: 40, cacheLayout: false })
    return memoryTablesBlock === undefined ? base : withTailSystem(base, memoryTablesBlock)
  }
  it('第一条 system 逐字不变；表格是最后一条 system，在聊天历史之后', () => {
    const before = buildPhone()
    const block = memoryTablesPhoneBlock(phoneTables(), { altNames: ['刘雯'], userName: '周惟惟' })
    const after = buildPhone(block)
    expect(after[0]).toEqual(before[0])
    expect(after.slice(0, before.length)).toEqual(before)
    expect(after[after.length - 1]).toEqual({ role: 'system', content: block })
    const lastHistory = after.map((message) => message.content).lastIndexOf('辛苦啦')
    expect(lastHistory).toBeGreaterThanOrEqual(0)
    expect(lastHistory).toBeLessThan(after.length - 1)
    expect(block.startsWith(MEMORY_TABLES_PHONE_HEAD)).toBe(true)
  })
  it('没有行 / 空块 → 请求完全不变', () => {
    const before = buildPhone()
    expect(buildPhone(memoryTablesPhoneBlock(createEmptyMemoryTables(T0)))).toEqual(before)
    expect(withTailSystem(before, '   ')).toBe(before)
  })
  it('上限 480：最近更新的行优先，装不下的注明从略', () => {
    let tables = createEmptyMemoryTables(T0)
    for (let index = 0; index < 20; index += 1) tables = addMemoryTableRow(tables, 'status', [`群友${index}`, `第${index}个很远很远的地方`, '穿着一件很长很长的外套', '心情有点复杂说不清'], T0 + index, `many-${index}`)
    for (let index = 0; index < 12; index += 1) tables = addMemoryTableRow(tables, 'items', [`东西${index}`, `群友${index}`, '某次聊天里提到的来历比较长'], T0 + 100 + index, `it-${index}`)
    const block = memoryTablesPhoneBlock(tables)
    const body = block.slice(MEMORY_TABLES_PHONE_HEAD.length + 1).replace(/\n（另有 \d+ 行较久没变的从略）$/, '')
    expect(body.length).toBeLessThanOrEqual(MEMORY_TABLES_PHONE_PROMPT_MAX)
    expect(MEMORY_TABLES_PHONE_PROMPT_MAX).toBe(480)
    expect(block).toMatch(/另有 \d+ 行较久没变的从略/)
    expect(block).toContain('东西11')
    expect(block).not.toContain('- 群友0｜')
  })
})

describe('v511 小手机：同一次总结请求更新表格', () => {
  it('总结原文里的 ops 区块被拆掉、解析、落表；长期记忆正文不带区块', () => {
    const raw = `顾荒在群里说自己还在公司加班，刘雯（真人群友）说要去机场。\n<memory_table_ops>\n{"ops":[{"op":"update","table":"人物现状","row":1,"cells":{"在哪":"回家路上","心情":"松了口气"}},{"op":"insert","table":"人物现状","cells":{"谁":"刘雯（真人群友）","在哪":"候机厅"}},{"op":"update","table":"约定与伏笔","row":1,"cells":{"完成没":"已完成"}}]}\n</memory_table_ops>`
    const split = splitMemoryTableOps(raw)
    expect(split.text).not.toContain('memory_table_ops')
    expect(split.text).toContain('顾荒在群里说自己还在公司加班')
    const ops = parseMemoryTableOps(split.payload)
    expect(ops).not.toBeNull()
    const basis = phoneTables()
    const applied = applyMemoryTableOps(basis, ops!, { basis, now: T0 + 10, sourceMessageId: 42, newId: ids })
    const status = rowsOf(applied.tables, 'status')
    expect(status.find((row) => row.id === 'p-gu')!.cells).toEqual(['顾荒', '回家路上', '—', '松了口气'])
    // 马甲带不带「（真人群友）」都是同一行，不会多出一行，也不会落到周惟惟那行
    expect(status).toHaveLength(3)
    expect(status.find((row) => row.id === 'p-alt')!.cells[1]).toBe('候机厅')
    expect(status.find((row) => row.id === 'p-wei')!.cells).toEqual(['周惟惟', '家', '刚洗完澡', '困'])
    expect(rowsOf(applied.tables, 'promises')[0].cells[2]).toBe('已完成')
  })
  it('小手机补充协议：只记明确说过的、不臆测；马甲是别的真人；留置区的人不在群里', () => {
    const text = memoryTablesPhoneProtocol({ userName: '周惟惟', altNames: ['刘雯'], heldNames: ['秦放'] })
    expect(text).toContain('明确说过')
    expect(text).toContain('绝不臆测')
    expect(text).toContain('刘雯（真人群友）')
    expect(text).toContain('不是周惟惟')
    expect(text).toContain('秦放')
    expect(text).toContain('不在群里')
    const dm = memoryTablesPhoneProtocol({ userName: '周惟惟', dm: true })
    expect(dm).toContain('私聊')
    expect(dm).not.toContain('真人群友')
    expect(dm).not.toContain('留置区')
    expect(MEMORY_TABLES_PROTOCOL).toContain('<memory_table_ops>')
  })
})

describe('v511 马甲不混淆', () => {
  it('表里的马甲名一律带（真人群友）；她本人的名字不被标；已带的不重复', () => {
    expect(tagAltNames('刘雯和周惟惟', ['刘雯'], '周惟惟')).toBe('刘雯（真人群友）和周惟惟')
    expect(tagAltNames('刘雯（真人群友）', ['刘雯'])).toBe('刘雯（真人群友）')
    // 马甲叫「惟惟」：「周惟惟」不能被标成真人群友
    expect(tagAltNames('周惟惟和惟惟', ['惟惟'], '周惟惟')).toBe('周惟惟和惟惟（真人群友）')
    expect(tagAltNames('周惟惟', ['周惟惟'], '周惟惟')).toBe('周惟惟')
  })
  it('给模型看的旧表和注入块都带标注；周惟惟那行不带', () => {
    const model = memoryTablesForModel(phoneTables(), { altNames: ['刘雯'], userName: '周惟惟' })
    expect(model).toContain('#2 刘雯（真人群友）｜机场')
    expect(model).toContain('#3 周惟惟｜家')
    const block = memoryTablesPhoneBlock(phoneTables(), { altNames: ['刘雯'], userName: '周惟惟' })
    expect(block).toContain('- 刘雯（真人群友）｜机场')
    expect(block).toContain('- 周惟惟｜家')
    expect(block).not.toContain('周惟惟（真人群友）')
  })
  it('马甲名单 = 现有的 + 删掉的', () => {
    expect(phoneAltNamesOf({ alts: [{ id: 'alt-1', name: '刘雯' }], altsGone: { 'alt-0': { name: '阿泽' } } })).toEqual(['刘雯', '阿泽'])
    expect(phoneAltNamesOf(undefined)).toEqual([])
  })
})

describe('v511 撤回 / 分叉回滚', () => {
  const step = (before: MemoryTables, cells: Record<number, string>, source: number, now: number) => {
    const result = applyMemoryTableOps(before, [{ op: 'update', table: 'status', row: 1, cells }], { now, sourceMessageId: source })
    return withMemoryTableSnapshot(before, result.tables, source, now)
  }
  it('撤回到早于某次改表的位置 → 回到那次之前；只删中间一句不回滚', () => {
    const t0 = phoneTables()
    const t1 = step(t0, { 1: '地铁' }, 50, T0 + 10)
    const t2 = step(t1, { 1: '到家' }, 100, T0 + 20)
    expect(t2.snapshots).toHaveLength(2)
    const keep = (max: number) => Array.from({ length: max }, (_, index) => ({ id: index + 1 }))
    // 保留到 80 条：第二次（扫到 100）作废 → 回到「地铁」
    const back = rollbackMemoryTables(normalizeMemoryTables(JSON.parse(JSON.stringify(t2))), keep(80))
    expect(back.rolledBack).toBe(1)
    expect(rowsOf(back.tables!, 'status')[0].cells[1]).toBe('地铁')
    expect(back.tables!.snapshots).toHaveLength(1)
    // 保留到 30 条：两次都作废 → 回到最初
    const back2 = rollbackMemoryTables(t2, keep(30))
    expect(rowsOf(back2.tables!, 'status')[0].cells[1]).toBe('公司')
    expect(back2.tables!.snapshots).toBeUndefined()
    // 最大 id 还在（只删了中间一句）→ 不动
    expect(rollbackMemoryTables(t2, [...keep(60), { id: 100 }]).tables).toBe(t2)
  })
  it('快照最多 6 份；手改保留快照', () => {
    let tables = phoneTables()
    for (let index = 0; index < 9; index += 1) tables = step(tables, { 3: `心情${index}` }, 10 + index, T0 + index)
    expect(tables.snapshots).toHaveLength(6)
    expect(tables.snapshots![0].sourceMessageId).toBe(13)
  })
  it('v510 没快照的表撤回不动，但报 partial', () => {
    const old = applyMemoryTableOps(phoneTables(), [{ op: 'update', table: 'status', row: 1, cells: { 1: '天台' } }], { now: T0 + 5, sourceMessageId: 90 }).tables
    const result = rollbackMemoryTables(old, [{ id: 10 }])
    expect(result.rolledBack).toBe(0)
    expect(result.partial).toBe(true)
  })
})

describe('v511 接线', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  it('总结：同一次请求挂补充协议（群剧情 / 小手机），旧表里马甲带标注，改表记快照', () => {
    expect(app).toContain('memoryTablesGroupProtocol({ memberNames: memoryTargetCharacters.map')
    expect(app).toContain('memoryTablesPhoneProtocol({ userName: identity.name')
    expect(app).toContain('memoryTablesForModel(memoryTablesBasis, { altNames: tablesAltNames, userName: identity.name })')
    expect(app).toContain('withMemoryTableSnapshot(before, result.tables, lastScannedId)')
    // 没有为表格另开请求：completeChat 调用数没变（总结 + 旧兜底提炼）
    const summarize = app.slice(app.indexOf('const summarizeMemory = async'), app.indexOf('const rebuildMemoryFromConversation'))
    expect(summarize.match(/completeChat\(/g)).toHaveLength(2)
  })
  it('注入：长剧情 / 群剧情走【本轮背景】（导演不带、客串标明）；小手机在请求尾巴（isPhone 区第一条）', () => {
    expect(app).toContain('memoryTables: !isPhone && !isDirector && memoryTablesActive(conversation) ? memoryTablesStoryBlock(normalizeMemoryTables(conversation.memoryTables), { cameo: Boolean(selfCameo) })')
    const phoneTail = app.indexOf('promptMessages = withTailSystem(promptMessages, memoryTablesPhoneBlock(')
    expect(phoneTail).toBeGreaterThan(app.indexOf('let promptMessages = buildChatPrompt({'))
    expect(phoneTail).toBeLessThan(app.indexOf("promptMessages.push({ role: 'system', content: phoneStickerNote("))
    expect(app.slice(phoneTail - 400, phoneTail)).toContain('if (isPhone) {')
  })
  it('撤回到这里 / 分叉都回滚；旧账召回不分对话类型', () => {
    expect(app).toContain('memoryTables: rollbackMemoryTables(normalizeMemoryTables(conversation.memoryTables), nextMessages).tables')
    expect(app).toContain('rollbackMemoryTables(normalizeMemoryTables(branch.conversation.memoryTables), branch.conversation.messages)')
    expect(app).toContain('namespace: memoryTablesNamespace(conversationId), items: memoryTableArchiveChunks(tableRecallTables)')
  })
  it('入口：小手机聊天信息、群剧情设置、长记忆页都有；表格页拿 autoEvery', () => {
    expect(app).toContain('<PhoneChatInfo key={`chat-info-${activeConversation.id}`} memoryTables={{')
    expect(app).toContain("activeConversation.kind === 'group' && <section className=\"drawer-compact-group backstage-groups\"><div className=\"drawer-section-title\"><strong>表格记忆</strong>")
    expect(app).toContain('autoEvery={memoryConfigFor(')
  })
})

describe('v511 界面', () => {
  it('聊天信息里有「🧾 表格记忆」入口和开关', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { createElement } = await import('react')
    const { PhoneChatInfo } = await import('./PhoneChatInfo')
    const base = { title: '小群', dm: false, members: [{ id: 'gu', name: '顾荒' }], notice: null, onSaveNotice: () => undefined, onClose: () => undefined, onSearch: () => undefined, onChatSettings: () => undefined }
    const html = renderToStaticMarkup(createElement(PhoneChatInfo, { ...base, memoryTables: { on: true, rows: 4, onToggle: () => undefined, onOpen: () => undefined } }))
    expect(html).toContain('🧾 表格记忆')
    expect(html).toContain('4 行')
    expect(html).toContain('switch on')
    expect(renderToStaticMarkup(createElement(PhoneChatInfo, { ...base, memoryTables: { on: false, rows: 0, onToggle: () => undefined, onOpen: () => undefined } }))).toContain('已关')
    expect(renderToStaticMarkup(createElement(PhoneChatInfo, base))).not.toContain('表格记忆')
  })
  it('表格页：自动总结 = 0 时显示提示 + 手动总结按钮；小手机说明', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { createElement } = await import('react')
    const { default: MemoryTablesPage } = await import('./MemoryTablesPage')
    const props = { tables: phoneTables(), enabled: true, supported: true, kind: 'phone-group' as const, onToggle: () => undefined, onChange: () => undefined }
    const zero = renderToStaticMarkup(createElement(MemoryTablesPage, { ...props, autoEvery: 0, onSummarize: () => undefined }))
    expect(zero).toContain('「自动总结」现在是 0')
    expect(zero).toContain('立即总结当前对话')
    expect(zero).toContain('真人群友')
    expect(renderToStaticMarkup(createElement(MemoryTablesPage, { ...props, autoEvery: 50 }))).not.toContain('「自动总结」现在是 0')
  })
})
