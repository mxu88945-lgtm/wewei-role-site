import { useRef, useState, type ReactNode } from 'react'
import type { ApiChannel } from './apiChannels'
import { MemberApiBinding } from './MemberApiBinding'
import type { PhoneModelRow, PhoneUniformModel } from './phoneChatModel'
import { NOTICE_DURATIONS, noticeRemaining } from './phoneGroup'
import { PhoneWishBoard } from './PhoneWishBoard'
import { hasNewPhoneWishes, readPhoneWishes, type PhoneWish, type PhoneWishStatus } from './phoneWish'

type Member = { id: string; name: string; avatar?: string }
type Held = { id: string; name: string; avatar?: string; at: number; reason?: string; applying?: boolean }
type Notice = { text: string; at: number; until?: number | null } | null | undefined

/** 小手机「聊天信息」页（微信样式）：成员、已移出（留置区）、群公告，都收在这里，不再挂在聊天页顶上。v420 金币榜拿掉了（论坛那边有）。 */
export function PhoneChatInfo({ title, dm, members, notice, onSaveNotice, onClose, onSearch, onGroupSettings, onChatSettings, onRequestPreview, onWallpaper, wallpaperLabel, mutedIds = [], adminIds = [], onMember, held = [], onPullBack, onPurge, models, wishes, wishesSeenAt, onWishesSeen, onWishStatus, onWishRemove, onWishRecheck, onWishAct, altSection, onPeek, memoryTables }: {
  title: string
  dm: boolean
  members: Member[]
  notice: Notice
  onSaveNotice: (text: string, hours: number) => void
  onClose: () => void
  onSearch: () => void
  onGroupSettings?: () => void
  onChatSettings: () => void
  onRequestPreview?: () => void
  /** v415 设置当前聊天背景（只管小手机）。 */
  onWallpaper?: () => void
  wallpaperLabel?: string
  /** v418 禁言中的成员（名字下面一行小字「禁言中」）。 */
  mutedIds?: string[]
  /** v448 她设的 AI 管理员（名字下面一行小字「管理员」）。 */
  adminIds?: string[]
  /** v418 群里点成员头像 → 禁言 / 解除禁言。 */
  onMember?: (member: Member) => void
  /** v419 已移出（留置区）的人：移出时间、理由、有没有待处理的申请。 */
  held?: Held[]
  onPullBack?: (id: string) => void
  onPurge?: (id: string) => void
  /** v435 直接在这页看 / 改模型（群：群聊模型 + 每个成员一行；私聊：一行「模型」）。改的就是会话里每人那份渠道 + 模型。 */
  models?: PhoneInfoModels
  /** v450 愿望板：管理员记下的群友愿望（群才有）。打开就算看过。 */
  wishes?: PhoneWish[]
  wishesSeenAt?: number
  onWishesSeen?: () => void
  onWishStatus?: (id: string, status: PhoneWishStatus) => void
  /** v453 愿望板「演这个」。 */
  onWishAct?: (wish: PhoneWish) => void
  onWishRemove?: (id: string) => void
  onWishRecheck?: () => Promise<string>
  /** v489 「我的其他身份」（群才有）。 */
  altSection?: ReactNode
  /** v493 查 TA 的手机（私聊才有）。 */
  onPeek?: () => void
  /** v511 表格记忆：本对话开关 + 进表格页（群聊、私聊都有）。 */
  memoryTables?: { on: boolean; rows: number; onToggle: () => void; onOpen: () => void }
}) {
  const [wishBoard, setWishBoard] = useState<{ seenAt?: number } | null>(null)
  const wishList = readPhoneWishes(wishes)
  const wishNew = hasNewPhoneWishes(wishList, wishesSeenAt)
  const wishTodo = wishList.filter((item) => item.status === 'todo').length
  const [modelEdit, setModelEdit] = useState<{ kind: 'group' } | { kind: 'member'; id: string } | null>(null)
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(notice?.text || '')
  const [hours, setHours] = useState<number>(24)
  return <div className="wx-info-layer" role="dialog" aria-modal="true" aria-label="聊天信息">
    <header className="wx-info-header"><button aria-label="返回" onClick={onClose}>‹</button><strong>聊天信息{dm ? '' : `（${members.length}）`}</strong><button aria-label="查找聊天内容" onClick={onSearch}>⌕</button></header>
    <div className="wx-info-scroll">
      <section className="wx-info-members">
        {members.map((member) => {
          const face = <>{member.avatar ? <img src={member.avatar} alt="" /> : <i>{member.name.slice(-1)}</i>}<span>{member.name}</span>{adminIds.includes(member.id) && <em className="pwx-admin-tag">管理员</em>}{mutedIds.includes(member.id) && <em className="pwx-muted-tag">禁言中</em>}</>
          return onMember && !dm ? <button key={member.id} type="button" className="pwx-member" aria-label={`${member.name}${mutedIds.includes(member.id) ? '（禁言中）' : ''}：禁言、移出群聊`} onClick={() => onMember(member)}>{face}</button> : <div key={member.id}>{face}</div>
        })}
        {onGroupSettings && <button aria-label="管理成员" onClick={onGroupSettings}><i>＋</i><span /></button>}
      </section>
      {/* v420 留置区一直显示（空的也显示），紧跟成员格子 */}
      {!dm && <section className="wx-info-group pwx-held">
        <div className="wx-info-title"><span>已移出（留置区）</span>{held.length > 0 && <small>每 5 分钟会自己想想要不要申请回来</small>}</div>
        {held.length === 0 && <p className="pwx-held-empty">暂无。点成员头像 → 移出群聊</p>}
        {held.map((item) => <div key={item.id} className="pwx-held-row">
          {item.avatar ? <img src={item.avatar} alt="" /> : <i>{item.name.slice(-1)}</i>}
          <div><span>{item.name}{item.applying && <em className="pwx-held-apply">申请中</em>}</span><small>{heldTime(item.at)} 移出{item.reason ? ` · ${item.reason}` : ''}</small></div>
          {onPullBack && <button type="button" onClick={() => onPullBack(item.id)}>拉回群</button>}
          {onPurge && <button type="button" className="danger" onClick={() => onPurge(item.id)}>彻底删除</button>}
        </div>)}
      </section>}
      {!dm && altSection}
      {!dm && <section className="wx-info-group">
        <button onClick={onGroupSettings}><span>群聊名称</span><em>{title}</em><b>›</b></button>
        {onWishStatus && <button className="pwx-wish-entry" aria-label={`愿望板${wishNew ? '（有新愿望）' : ''}`} onClick={() => { setWishBoard({ seenAt: wishesSeenAt }); onWishesSeen?.() }}><span>愿望板</span>{wishNew && <i className="pwx-wish-dot" />}<em>{wishTodo ? `${wishTodo} 条待办` : ''}</em><b>›</b></button>}
        {!editing ? <button className="wx-info-notice" onClick={() => { setText(notice?.text || ''); setEditing(true) }}>
          <span>群公告</span><b>›</b>
          <p>{notice?.text || '未设置（写了之后群里每个人都会看到并照着来）'}</p>
          {notice?.text && <small>{noticeRemaining(notice.until)}</small>}
        </button> : <div className="wx-info-notice-edit">
          <span>群公告</span>
          <textarea rows={4} maxLength={200} value={text} autoFocus onFocus={(event) => { const el = event.currentTarget; window.setTimeout(() => el.scrollIntoView({ block: 'center' }), 300) }} onChange={(event) => setText(event.target.value)} placeholder="例如：今晚谁先提吃饭谁扣 5 分。" />
          <div className="wx-info-chips">{NOTICE_DURATIONS.map((item) => <button key={item.hours} className={hours === item.hours ? 'active' : ''} onClick={() => setHours(item.hours)}>{item.label}</button>)}</div>
          <div className="wx-info-notice-actions"><button onClick={() => setEditing(false)}>取消</button>{notice?.text && <button onClick={() => { onSaveNotice('', 0); setText(''); setEditing(false) }}>撤下</button>}<button className="primary" onClick={() => { onSaveNotice(text.trim(), hours); setEditing(false) }}>发布</button></div>
        </div>}
      </section>}
      {dm && onPeek && <section className="wx-info-group pwx-peek-group">
        <button type="button" className="pwx-peek-entry" onClick={onPeek}><span>📱 查 {members[0]?.name || 'TA'} 的手机</span><em>备忘录、搜索、相册…</em><b>›</b></button>
      </section>}
      {models && models.rows.length > 0 && (dm ? <section className="wx-info-group pwx-model-group">
        <ModelRow label="模型" row={models.rows[0]} onClick={() => setModelEdit({ kind: 'member', id: models.rows[0].id })} />
      </section> : <>
        <section className="wx-info-group pwx-model-group">
          <button className="pwx-model-row" onClick={() => setModelEdit({ kind: 'group' })}><span>群聊模型</span><em>{models.uniform ? modelLabel(models.uniform.modelName, channelName(models.channels, models.uniform.apiId)) : '跟各成员'}</em><b>›</b></button>
        </section>
        <section className="wx-info-group pwx-model-group">
          {models.rows.map((row) => <ModelRow key={row.id} label={row.name} row={row} onClick={() => setModelEdit({ kind: 'member', id: row.id })} />)}
        </section>
        <div className="pwx-model-foot">群里每个人按自己这一行的渠道和模型回；「群聊模型」选全员统一，就把每个人一次改成同一个，之后拉进群的人也跟它。没单独设过、或那个渠道删了 / 没填全时，用主聊天现在的渠道。</div>
      </>)}
      {memoryTables && <section className="wx-info-group pwx-mt-group">
        <button type="button" className="pwx-mt-entry" onClick={memoryTables.onOpen}><span>🧾 表格记忆</span><em>{memoryTables.on ? `${memoryTables.rows} 行 · 近况 / 关系 / 约定 / 物品` : '已关'}</em><b>›</b></button>
        <div className="pwx-mt-toggle"><span>表格记忆（本对话）<small>{memoryTables.on ? '随记忆总结更新，只记聊天里明确说过的' : '已关：不更新、不带给模型'}</small></span><button type="button" className={'switch ' + (memoryTables.on ? 'on' : '')} aria-label="表格记忆开关" aria-pressed={memoryTables.on} onClick={memoryTables.onToggle}><span /></button></div>
      </section>}
      <section className="wx-info-group">
        <button onClick={onSearch}><span>查找聊天内容</span><b>›</b></button>
        {onWallpaper && <button className="pwx-wall-row" onClick={onWallpaper}><span>设置当前聊天背景</span>{wallpaperLabel && <em>{wallpaperLabel}</em>}<b>›</b></button>}
        {onGroupSettings && <button onClick={onGroupSettings}><span>群设置（成员、头像、规则）</span><b>›</b></button>}
        <button onClick={onChatSettings}><span>聊天设置（模型、记忆）</span><b>›</b></button>{onRequestPreview && <button onClick={onRequestPreview}><span>模型发送内容（一条吃多少）</span><b>›</b></button>}
      </section>
    </div>
    {wishBoard && onWishStatus && <PhoneWishBoard wishes={wishList} seenAt={wishBoard.seenAt} members={members} onClose={() => { setWishBoard(null); onWishesSeen?.() }} onStatus={onWishStatus} onRemove={(id) => onWishRemove?.(id)} onRecheck={onWishRecheck} onAct={onWishAct ? (wish) => { setWishBoard(null); onWishesSeen?.(); onWishAct(wish) } : undefined} />}
    {models && modelEdit && (() => {
      const row = modelEdit.kind === 'member' ? models.rows.find((item) => item.id === modelEdit.id) : undefined
      if (modelEdit.kind === 'member' && !row) return null
      return <PhoneModelSheet key={modelEdit.kind === 'member' ? modelEdit.id : 'group'} models={models} row={row} dm={dm}
        onClose={() => setModelEdit(null)}
        onSave={(choice) => {
          setModelEdit(null)
          if (choice.kind === 'member') models.onMember(choice.id, choice.apiId, choice.modelName)
          else if (choice.kind === 'uniform') models.onUniform?.(choice.apiId, choice.modelName)
          else models.onFollowMembers?.()
        }} />
    })()}
  </div>
}

export type PhoneInfoModels = {
  channels: ApiChannel[]
  rows: PhoneModelRow[]
  /** 现在是全员统一（每个人都还是那一份）时给出；否则 null = 跟各成员。 */
  uniform?: PhoneUniformModel | null
  /** 主聊天当前的渠道 + 模型：全员统一第一次打开时的默认。 */
  main: { apiId: string; modelName: string }
  onMember: (id: string, apiId: string, modelName: string) => void
  onUniform?: (apiId: string, modelName: string) => void
  onFollowMembers?: () => void
}

type ModelChoice = { kind: 'member'; id: string; apiId: string; modelName: string } | { kind: 'uniform'; apiId: string; modelName: string } | { kind: 'follow' }

function channelName(channels: ApiChannel[], id: string) {
  return channels.find((item) => item.id === id)?.name || ''
}

function modelLabel(modelName: string, channel: string) {
  return [modelName || '未填模型', channel].filter(Boolean).join(' · ')
}

function ModelRow({ label, row, onClick }: { label: string; row: PhoneModelRow; onClick: () => void }) {
  return <button className="pwx-model-row" aria-label={`${label}：${modelLabel(row.modelName, row.channelName)}（${row.source}），点开改`} onClick={onClick}>
    <span>{label}</span><em>{modelLabel(row.modelName, row.channelName)}</em><i className="pwx-model-tag">{row.source}</i><b>›</b>
  </button>
}

/** 改模型的弹层：先选渠道，再手填 / 获取该渠道的模型列表来挑（就是成员管理里那个 MemberApiBinding）。 */
function PhoneModelSheet({ models, row, dm, onSave, onClose }: { models: PhoneInfoModels; row?: PhoneModelRow; dm: boolean; onSave: (choice: ModelChoice) => void; onClose: () => void }) {
  const start = row ? { apiId: row.channelId, modelName: row.modelName } : models.uniform || models.rows[0] && { apiId: models.rows[0].channelId, modelName: models.rows[0].modelName } || models.main
  const [mode, setMode] = useState<'follow' | 'uniform'>(models.uniform ? 'uniform' : 'follow')
  const [apiId, setApiId] = useState(start.apiId)
  const [modelName, setModelName] = useState(start.modelName)
  const shownAt = useRef(Date.now())
  const close = () => { if (Date.now() - shownAt.current > 300) onClose() }
  const picker = <MemberApiBinding channels={models.channels} channelId={apiId} modelName={modelName}
    onChannelChange={(id) => { setApiId(id); setModelName(models.channels.find((item) => item.id === id)?.modelName || '') }}
    onModelChange={setModelName} />
  const save = () => {
    if (row) onSave({ kind: 'member', id: row.id, apiId, modelName: modelName.trim() })
    else if (mode === 'uniform') onSave({ kind: 'uniform', apiId, modelName: modelName.trim() })
    else onSave({ kind: 'follow' })
  }
  const title = row ? (dm ? `${row.name} 的模型` : `${row.name} 在群里的模型`) : '群聊模型'
  return <div className="pwx-voice-layer pwx-mute-layer pwx-model-layer" role="dialog" aria-modal="true" aria-label={title} onClick={close}>
    <div className="pwx-voice-card pwx-mute-card pwx-model-card" onClick={(event) => event.stopPropagation()}>
      <strong className="pwx-mute-title">{title}</strong>
      {!row && <div className="wx-info-chips pwx-mute-chips">
        <button type="button" className={mode === 'follow' ? 'active' : ''} onClick={() => setMode('follow')}>跟各成员</button>
        <button type="button" className={mode === 'uniform' ? 'active' : ''} onClick={() => setMode('uniform')}>全员统一</button>
      </div>}
      {(row || mode === 'uniform') && picker}
      <small className="pwx-mute-hint">{row
        ? models.uniform && !dm ? '现在是全员统一；单独改了他，群聊模型就变回「跟各成员」。' : dm ? '只改这个私聊里他用的渠道和模型。' : '只改他在这个群里的渠道和模型。'
        : mode === 'uniform' ? `群里 ${models.rows.length} 个人都改成这一个渠道和模型。` : '每个人用自己那一行的渠道和模型（现在各是什么就是什么，下面一行行点开改）。'}</small>
      <div className="pwx-mute-actions"><button type="button" onClick={onClose}>取消</button><button type="button" className="primary" disabled={(Boolean(row) || mode === 'uniform') && !apiId} onClick={save}>确定</button></div>
    </div>
  </div>
}

function heldTime(at: number) {
  const date = new Date(at)
  const now = new Date()
  const hm = date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  return date.toDateString() === now.toDateString() ? `今天 ${hm}` : `${date.getMonth() + 1}月${date.getDate()}日 ${hm}`
}
