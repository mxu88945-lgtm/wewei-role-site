import { useMemo, useState } from 'react'
import { loadCopilotPersona, saveCopilotPersona, COPILOT_MEMORY_KINDS, createCopilotMemory, normalizeMemoryText, type CopilotMemoryEntry, type CopilotMemoryKind } from './workshopCopilotMemory'
import { tlAbsDate, tlRelativeDay } from './timeLabels'

type Props = {
  entries: CopilotMemoryEntry[]
  onChange: (next: CopilotMemoryEntry[]) => void
  semanticOn: boolean
  semanticAvailable: boolean
  onToggleSemantic: () => void
  distillBusy: boolean
  distillDisabled: boolean
  onDistill: () => void
  onClose: () => void
}

type Editing = { id: string | null; text: string; kind: CopilotMemoryKind; date: string; cards: string }
const dayInput = (ts?: number) => { if (!ts) return ''; const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const fromDayInput = (value: string) => { const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).getTime() : 0 }
const splitCards = (value: string) => [...new Set(value.split(/[,，、\s]+/).map((item) => item.trim()).filter(Boolean))].slice(0, 6)

const timeLabel = (ms: number) => {
  const date = new Date(ms)
  return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** v386：工坊助手的记忆库（整屏面板）：搜索、新增、编辑（大输入框）、删除、置顶，语义召回开关。 */
export default function WorkshopMemoryPanel({ entries, onChange, semanticOn, semanticAvailable, onToggleSemantic, distillBusy, distillDisabled, onDistill, onClose }: Props) {
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<CopilotMemoryKind | ''>('')
  const [editing, setEditing] = useState<Editing | null>(null)
  const [persona, setPersona] = useState(loadCopilotPersona)
  const [personaOpen, setPersonaOpen] = useState(false)
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return entries.filter((entry) => (!kindFilter || entry.kind === kindFilter) && (!q || `${entry.kind} ${entry.text} ${(entry.cards || []).join(' ')}`.toLowerCase().includes(q)))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.happenedAt || b.updatedAt) - (a.happenedAt || a.updatedAt))
  }, [entries, query, kindFilter])
  const save = () => {
    if (!editing) return
    const text = normalizeMemoryText(editing.text)
    if (!text) { setEditing(null); return }
    const happenedAt = fromDayInput(editing.date)
    const cards = splitCards(editing.cards)
    if (editing.id) onChange(entries.map((entry) => {
      if (entry.id !== editing.id) return entry
      const { happenedAt: _old, cards: _oldCards, ...rest } = entry
      return { ...rest, text, kind: editing.kind, updatedAt: Date.now(), ...(happenedAt ? { happenedAt } : {}), ...(cards.length ? { cards } : {}) }
    }))
    else onChange([createCopilotMemory(text, editing.kind, Date.now(), false, { happenedAt: happenedAt || undefined, cards }), ...entries])
    setEditing(null)
  }
  const remove = (entry: CopilotMemoryEntry) => { if (window.confirm(`删掉这条记忆？\n\n${entry.text.slice(0, 80)}`)) onChange(entries.filter((item) => item.id !== entry.id)) }
  const togglePin = (entry: CopilotMemoryEntry) => onChange(entries.map((item) => item.id === entry.id ? { ...item, pinned: !item.pinned } : item))
  const editor = editing && <div className="wm-editor">
    <div className="wm-kinds" role="radiogroup" aria-label="分类">{COPILOT_MEMORY_KINDS.map((kind) => <button type="button" key={kind} className={editing.kind === kind ? 'active' : ''} aria-pressed={editing.kind === kind} onClick={() => setEditing({ ...editing, kind })}>{kind}</button>)}</div>
    <div className="wm-editor-fields">
      <label><span>哪天的事</span><input type="date" value={editing.date} onChange={(event) => setEditing({ ...editing, date: event.target.value })} /></label>
      <label><span>说的是哪几张卡</span><input value={editing.cards} placeholder="卡名，逗号分开" onChange={(event) => setEditing({ ...editing, cards: event.target.value })} /></label>
    </div>
    <textarea autoFocus rows={7} value={editing.text} placeholder="写清楚就行，比如：状态栏要简洁，最多三栏；或者：12月15日 一起给傅宴寒捏了配套 NPC" onChange={(event) => setEditing({ ...editing, text: event.target.value })} />
    <div className="wm-editor-actions"><button type="button" onClick={() => setEditing(null)}>取消</button><button type="button" className="primary" disabled={!editing.text.trim()} onClick={save}>保存</button></div>
  </div>

  return <div className="workshop-memory-panel" role="dialog" aria-label="助手记忆库">
    <header className="wm-header">
      <button type="button" className="ww-icon" aria-label="返回" onClick={onClose}>‹</button>
      <div><strong>记忆库</strong><small>{entries.length} 条 · 换卡、清空都会保留</small></div>
      <button type="button" className="wm-add" disabled={Boolean(editing && !editing.id)} onClick={() => setEditing({ id: null, text: '', kind: '偏好', date: '', cards: '' })}>＋ 新增</button>
    </header>
    <div className="wm-body">
      <div className="wm-persona">
        <button type="button" className="wm-persona-head" onClick={() => setPersonaOpen((open) => !open)}><strong>助手人设</strong><small>{persona.trim() ? `已写 ${persona.trim().length} 字，每轮都带上` : '给他写性格、说话方式和做卡习惯'}</small><span>{personaOpen ? '收起' : '编辑'}</span></button>
        {personaOpen && <><textarea rows={12} value={persona} placeholder="比如：你叫……，是我长期合作的角色卡搭档……" onChange={(event) => setPersona(event.target.value)} /><div className="wm-persona-actions"><button type="button" onClick={() => { saveCopilotPersona(persona); setPersonaOpen(false) }}>保存</button></div></>}
      </div>
      <div className="wm-toggle">
        <div><strong>语义召回</strong><small>{!semanticAvailable ? '还没配向量模型（设置 › 语义召回），现在按关键词挑' : semanticOn ? '每轮按意思挑最相关的几条，置顶的总会带上' : '关着：按关键词挑最相关的几条'}</small></div>
        <button type="button" role="switch" aria-checked={semanticOn && semanticAvailable} disabled={!semanticAvailable} className={`wm-switch${semanticOn && semanticAvailable ? ' on' : ''}`} onClick={onToggleSemantic}>{semanticOn && semanticAvailable ? '开' : '关'}</button>
      </div>
      <input className="wm-search" type="search" value={query} placeholder="搜记忆" onChange={(event) => setQuery(event.target.value)} />
      <div className="wm-kinds filter">
        <button type="button" className={!kindFilter ? 'active' : ''} onClick={() => setKindFilter('')}>全部</button>
        {COPILOT_MEMORY_KINDS.filter((kind) => entries.some((entry) => entry.kind === kind)).map((kind) => <button type="button" key={kind} className={kindFilter === kind ? 'active' : ''} onClick={() => setKindFilter(kindFilter === kind ? '' : kind)}>{kind}</button>)}
      </div>
      {editing && !editing.id && editor}
      {shown.length === 0 && !editing && <p className="wm-empty">{entries.length ? '没有匹配的记忆。' : '还没有记忆。清空会话、开新卡时助手会自己把聊到的偏好记进来，也可以点右上角新增。'}</p>}
      <ul className="wm-list">
        {shown.map((entry) => <li key={entry.id} className={entry.pinned ? 'pinned' : ''}>
          {editing?.id === entry.id ? editor : <>
            <div className="wm-meta"><span className="wm-kind">{entry.kind}</span>{entry.pinned && <span className="wm-pin-mark">📌 置顶</span>}{entry.happenedAt ? <time className="wm-happened">{tlAbsDate(entry.happenedAt)} · {tlRelativeDay(entry.happenedAt)}</time> : <time>记于 {timeLabel(entry.updatedAt)}</time>}</div>
            {!!entry.cards?.length && <div className="wm-cards">{entry.cards.map((card) => <span key={card}>{card}</span>)}</div>}
            <p>{entry.text}</p>
            <div className="wm-row-actions">
              <button type="button" aria-pressed={entry.pinned} onClick={() => togglePin(entry)}>{entry.pinned ? '取消置顶' : '置顶'}</button>
              <button type="button" onClick={() => setEditing({ id: entry.id, text: entry.text, kind: entry.kind, date: dayInput(entry.happenedAt), cards: (entry.cards || []).join('，') })}>编辑</button>
              <button type="button" className="danger" onClick={() => remove(entry)}>删除</button>
            </div>
          </>}
        </li>)}
      </ul>
      <div className="wm-footer">
        <button type="button" disabled={distillBusy || distillDisabled} onClick={onDistill}>{distillBusy ? '记忆中…' : '把这次聊的记下来'}</button>
        <button type="button" className="danger" disabled={!entries.length} onClick={() => { if (window.confirm(`清空全部 ${entries.length} 条记忆？之后助手就不记得你的偏好了。`)) onChange([]) }}>全部清除</button>
      </div>
    </div>
  </div>
}
