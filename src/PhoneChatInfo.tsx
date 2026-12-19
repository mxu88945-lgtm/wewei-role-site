import { useState } from 'react'
import { NOTICE_DURATIONS, noticeRemaining } from './phoneGroup'
import { readPoints, todayTopPoints } from './phonePoints'

type Member = { id: string; name: string; avatar?: string }
type Held = { id: string; name: string; avatar?: string; at: number; reason?: string; applying?: boolean }
type Notice = { text: string; at: number; until?: number | null } | null | undefined

/** 小手机「聊天信息」页（微信样式）：成员、群公告、积分榜，都收在这里，不再挂在聊天页顶上。 */
export function PhoneChatInfo({ title, dm, members, notice, onSaveNotice, onClose, onSearch, onGroupSettings, onChatSettings, onWallpaper, wallpaperLabel, mutedIds = [], onMember, held = [], onPullBack, onPurge }: {
  title: string
  dm: boolean
  members: Member[]
  notice: Notice
  onSaveNotice: (text: string, hours: number) => void
  onClose: () => void
  onSearch: () => void
  onGroupSettings?: () => void
  onChatSettings: () => void
  /** v415 设置当前聊天背景（只管小手机）。 */
  onWallpaper?: () => void
  wallpaperLabel?: string
  /** v418 禁言中的成员（名字下面一行小字「禁言中」）。 */
  mutedIds?: string[]
  /** v418 群里点成员头像 → 禁言 / 解除禁言。 */
  onMember?: (member: Member) => void
  /** v419 已移出（留置区）的人：移出时间、理由、有没有待处理的申请。 */
  held?: Held[]
  onPullBack?: (id: string) => void
  onPurge?: (id: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(notice?.text || '')
  const [hours, setHours] = useState<number>(24)
  const points = readPoints()
  const today = todayTopPoints(points, members, Date.now(), 99)
  const totals = members.map((member) => ({ ...member, points: points.balances[member.id] || 0 })).sort((a, b) => b.points - a.points)
  const medal = (index: number) => ['🥇', '🥈', '🥉'][index] || `${index + 1}.`
  return <div className="wx-info-layer" role="dialog" aria-modal="true" aria-label="聊天信息">
    <header className="wx-info-header"><button aria-label="返回" onClick={onClose}>‹</button><strong>聊天信息{dm ? '' : `（${members.length}）`}</strong><button aria-label="查找聊天内容" onClick={onSearch}>⌕</button></header>
    <div className="wx-info-scroll">
      <section className="wx-info-members">
        {members.map((member) => {
          const face = <>{member.avatar ? <img src={member.avatar} alt="" /> : <i>{member.name.slice(-1)}</i>}<span>{member.name}</span>{mutedIds.includes(member.id) && <em className="pwx-muted-tag">禁言中</em>}</>
          return onMember && !dm ? <button key={member.id} type="button" className="pwx-member" aria-label={`${member.name}${mutedIds.includes(member.id) ? '（禁言中）' : ''}：禁言、移出群聊`} onClick={() => onMember(member)}>{face}</button> : <div key={member.id}>{face}</div>
        })}
        {onGroupSettings && <button aria-label="管理成员" onClick={onGroupSettings}><i>＋</i><span /></button>}
      </section>
      {!dm && <section className="wx-info-group">
        <button onClick={onGroupSettings}><span>群聊名称</span><em>{title}</em><b>›</b></button>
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
      {!dm && held.length > 0 && <section className="wx-info-group pwx-held">
        <div className="wx-info-title"><span>已移出（留置区）</span><small>每 5 分钟会自己想想要不要申请回来</small></div>
        {held.map((item) => <div key={item.id} className="pwx-held-row">
          {item.avatar ? <img src={item.avatar} alt="" /> : <i>{item.name.slice(-1)}</i>}
          <div><span>{item.name}{item.applying && <em className="pwx-held-apply">申请中</em>}</span><small>{heldTime(item.at)} 移出{item.reason ? ` · ${item.reason}` : ''}</small></div>
          {onPullBack && <button type="button" onClick={() => onPullBack(item.id)}>拉回群</button>}
          {onPurge && <button type="button" className="danger" onClick={() => onPurge(item.id)}>彻底删除</button>}
        </div>)}
      </section>}
      {!dm && <section className="wx-info-group wx-info-points">
        <div className="wx-info-title"><span>积分榜</span><small>群里每个人都看得到排名</small></div>
        <p className="wx-info-sub">今日</p>
        {today.length ? <ol>{today.map((item, index) => <li key={item.id}><b>{medal(index)}</b><span>{item.name}</span><em>+{item.points}</em></li>)}</ol> : <p className="wx-info-empty">今天还没人拿到分</p>}
        <p className="wx-info-sub">总积分</p>
        <ol>{totals.map((item, index) => <li key={item.id}><b>{medal(index)}</b><span>{item.name}</span><em>{item.points}</em></li>)}</ol>
      </section>}
      <section className="wx-info-group">
        <button onClick={onSearch}><span>查找聊天内容</span><b>›</b></button>
        {onWallpaper && <button className="pwx-wall-row" onClick={onWallpaper}><span>设置当前聊天背景</span>{wallpaperLabel && <em>{wallpaperLabel}</em>}<b>›</b></button>}
        {onGroupSettings && <button onClick={onGroupSettings}><span>群设置（成员、头像、规则）</span><b>›</b></button>}
        <button onClick={onChatSettings}><span>聊天设置（模型、记忆）</span><b>›</b></button>
      </section>
    </div>
  </div>
}

function heldTime(at: number) {
  const date = new Date(at)
  const now = new Date()
  const hm = date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  return date.toDateString() === now.toDateString() ? `今天 ${hm}` : `${date.getMonth() + 1}月${date.getDate()}日 ${hm}`
}
