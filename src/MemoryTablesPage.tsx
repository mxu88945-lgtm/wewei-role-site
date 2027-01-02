import { memo, useMemo, useState } from 'react'
import './memory-tables.css'
import {
  addMemoryTableRow,
  clearMemoryTable,
  deleteMemoryTableRow,
  normalizeMemoryTables,
  pruneEmptyMemoryRows,
  setMemoryTableCell,
  toggleMemoryTableLock,
  MEMORY_TABLE_MAX_ROWS,
  type MemoryTableId,
  type MemoryTables,
  type MemoryTablesKind,
} from './memoryTables'

type Props = {
  tables: MemoryTables | undefined
  enabled: boolean
  /** v510 只有长剧情单聊支持；v511 起都支持（留着参数，false 时显示说明）。 */
  supported: boolean
  /** v511 哪种对话（说明文字不同）。 */
  kind?: MemoryTablesKind
  /** v511 这个对话用的「自动总结」条数；0 = 禁用 → 表格不会自动更新，页顶显示一行提示。 */
  autoEvery?: number
  summarizing?: boolean
  onSummarize?: () => void
  onToggle: () => void
  onChange: (next: MemoryTables) => void
}

const when = (at: number) => {
  const date = new Date(at)
  return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/**
 * v510 表格记忆页：按表显示，格子失焦才保存（打字不让整个 App 重画 / 写库），加行 / 删行 / 锁行 / 清空。
 * 样式在 memory-tables.css：无 backdrop-filter、无滤镜、无动画。
 */
const KIND_NOTE: Record<MemoryTablesKind, string> = {
  story: '随长记忆总结一起更新，每轮带给模型当「此刻状态」。',
  group: '整群一份，随整群记忆总结一起更新，每位角色每轮都带（导演不带，客串者带但标明是客串）。',
  'phone-group': '这个群一份，随群聊记忆总结一起更新，只记聊天里明确说过的近况；你的其他身份记作「真人群友」。',
  'phone-dm': '这段私聊一份，随私聊记忆总结一起更新，只记聊天里明确说过的近况。',
}

function MemoryTablesPage({ tables: raw, enabled, supported, kind = 'story', autoEvery, summarizing, onSummarize, onToggle, onChange }: Props) {
  const tables = useMemo(() => normalizeMemoryTables(raw), [raw])
  const [tab, setTab] = useState<MemoryTableId>('status')
  const [showArchive, setShowArchive] = useState(false)
  const table = tables.tables.find((item) => item.id === tab) || tables.tables[0]
  const commit = (next: MemoryTables) => onChange(next)
  const rowsTotal = tables.tables.reduce((sum, item) => sum + item.rows.filter((row) => row.cells.some(Boolean)).length, 0)
  const archive = tables.archive.filter((entry) => entry.table === table.id).slice().reverse()

  if (!supported) return <section className="content-stack mt-page"><div className="privacy-note">这个对话暂时不支持表格记忆。</div></section>

  return <section className="content-stack mt-page">
    <div className="mt-head">
      <div><strong>表格记忆</strong><small>{enabled ? `${KIND_NOTE[kind]}共 ${rowsTotal} 行${tables.updatedAt && rowsTotal ? ` · 最近 ${when(tables.updatedAt)}` : ''}` : '已关：不更新、不带给模型，表格还留着。'}</small></div>
      <button className={'switch ' + (enabled ? 'on' : '')} onClick={onToggle} aria-label="表格记忆开关"><span /></button>
    </div>
    {enabled && autoEvery === 0 && <div className="mt-hint" role="note">「自动总结」现在是 0（已禁用），表格不会自动更新；要更新请手动总结当前对话。{onSummarize && <button className="secondary-button" disabled={summarizing} onClick={onSummarize}>{summarizing ? '正在总结…' : '立即总结当前对话'}</button>}</div>}
    <div className="mt-tabs" role="tablist">{tables.tables.map((item) => <button key={item.id} role="tab" aria-selected={item.id === table.id} onClick={() => { setTab(item.id); setShowArchive(false) }}>{item.name}<b>{item.rows.filter((row) => row.cells.some(Boolean)).length}</b></button>)}</div>
    <div className="mt-table" data-table={table.id}>
      {!table.rows.length && <div className="mt-empty">还没有记录。聊到一定条数、长记忆总结时会自动填；也可以点下面「加一行」自己写。</div>}
      {table.rows.map((row, index) => <article className={'mt-row' + (row.locked ? ' locked' : '')} key={row.id}>
        <header><span>#{index + 1}</span><small>{row.locked ? '🔒 已锁定，模型不会改' : `更新于 ${when(row.updatedAt)}`}</small>
          <button onClick={() => commit(toggleMemoryTableLock(tables, table.id, row.id))}>{row.locked ? '解锁' : '锁定'}</button>
          <button className="danger" onClick={() => commit(deleteMemoryTableRow(tables, table.id, row.id))}>删除</button>
        </header>
        {table.columns.map((column, col) => <label key={column + row.updatedAt}><em>{column}</em><input defaultValue={row.cells[col] || ''} placeholder="—" maxLength={120} onBlur={(event) => { const value = event.currentTarget.value.trim(); if (value !== (row.cells[col] || '')) commit(setMemoryTableCell(tables, table.id, row.id, col, value)) }} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }} /></label>)}
      </article>)}
    </div>
    <div className="mt-actions">
      <button className="secondary-button" disabled={table.rows.length >= MEMORY_TABLE_MAX_ROWS} onClick={() => commit(addMemoryTableRow(pruneEmptyMemoryRows(tables), table.id))}>＋ 加一行</button>
      <button className="secondary-button" disabled={!table.rows.some((row) => !row.locked)} onClick={() => { if (window.confirm(`清空「${table.name}」？锁定的行会留着。`)) commit(clearMemoryTable(tables, table.id)) }}>清空这张表</button>
    </div>
    <div className="privacy-note">每张表最多 {MEMORY_TABLE_MAX_ROWS} 行，满了先挤掉已完成的约定、再挤最久没变的（锁定的不挤）。模型删掉 / 完成的约定、变化前的关系会收进「旧账」，开着语义召回时以后聊到还能想起来。你在这里手动删的不进旧账。</div>
    {archive.length > 0 && <div className="mt-archive">
      <button onClick={() => setShowArchive(!showArchive)}>旧账 {archive.length} 条 {showArchive ? '▾' : '▸'}</button>
      {showArchive && <ul>{archive.slice(0, 60).map((entry) => <li key={entry.id}>{entry.text}</li>)}</ul>}
    </div>}
  </section>
}

export default memo(MemoryTablesPage)
