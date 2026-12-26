import { useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import type { PhoneMenuAnchor } from './usePhoneLongPress'
import { REACTION_EMOJIS, type MessageReaction } from './messageReactions'

/**
 * v412 小手机仿微信（照顾祁砚 1.0.116 的小手机）：
 * - 长按气泡 460ms（或 contextmenu）→ 气泡上方一条深灰小菜单（复制 / 引用 / 收藏 / 删除 / 重新生成）；
 *   消息本身不再有任何可见的操作按钮。
 * - 头像右上角小白点 = 这条有「心声」，点头像弹卡片，点任何地方关。
 */
export type PhoneMenuItem = { key: string; label: string; onSelect: () => void }

/** 气泡上方的深灰横条菜单；放不下就放到气泡下面。刚弹出 350ms 内的点击不关（手指刚抬起）。v447：上面可以多一排表情回应。 */
export function PhoneMessageMenu({ anchor, items, onClose, reaction }: { anchor: PhoneMenuAnchor; items: PhoneMenuItem[]; onClose: () => void; reaction?: { selected?: string; onPick: (emoji: string) => void } }) {
  const ref = useRef<HTMLDivElement>(null)
  const shownAt = useRef(Date.now())
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  useLayoutEffect(() => {
    const menu = ref.current
    if (!menu) return
    const w = menu.offsetWidth
    const h = menu.offsetHeight
    const vw = window.innerWidth
    let top = anchor.top - h - 8
    if (top < 70) top = anchor.bottom + 8
    let left = anchor.left + anchor.width / 2 - w / 2
    left = Math.max(8, Math.min(vw - w - 8, left))
    setPos({ top, left })
  }, [anchor])
  const close = () => { if (Date.now() - shownAt.current > 350) onClose() }
  return <div className="pwx-menu-layer" role="presentation" onClick={close} onContextMenu={(event) => event.preventDefault()}>
    <div ref={ref} className="pwx-menu-stack" style={pos ? { top: pos.top, left: pos.left } : { visibility: 'hidden', top: 0, left: 0 }} onClick={(event) => event.stopPropagation()}>
      {reaction && <ReactionPicker selected={reaction.selected} onPick={(emoji) => { onClose(); reaction.onPick(emoji) }} />}
      <div className="pwx-menu" role="menu">
        {items.map((item) => <button key={item.key} type="button" role="menuitem" onClick={() => { onClose(); item.onSelect() }}>{item.label}</button>)}
      </div>
    </div>
  </div>
}

/** v447 表情回应那一排（小手机长按菜单、主聊天消息菜单共用）。已贴的那个高亮，再点取消。 */
export function ReactionPicker({ selected, onPick, className = '' }: { selected?: string; onPick: (emoji: string) => void; className?: string }) {
  return <div className={`msg-reaction-picker${className ? ` ${className}` : ''}`} role="group" aria-label="表情回应">
    {REACTION_EMOJIS.map((emoji) => <button key={emoji} type="button" className={selected === emoji ? 'is-selected' : ''} aria-pressed={selected === emoji} aria-label={selected === emoji ? `取消 ${emoji}` : `回应 ${emoji}`} onClick={() => onPick(emoji)}>{emoji}</button>)}
  </div>
}

/** v447 贴在气泡角上的小圆徽章；群里几个人贴了就并排。side = him 压右上角，me 压左上角。 */
export function ReactionBadges({ reactions, side, userName }: { reactions?: MessageReaction[]; side: 'him' | 'me'; userName: string }) {
  if (!reactions?.length) return null
  const label = reactions.map((item) => `${item.by === 'user' ? userName : item.name || '某人'} ${item.emoji}`).join('，')
  return <div className={`msg-reactions msg-reactions-${side}`} role="img" aria-label={`表情回应：${label}`} title={label}>
    {reactions.map((item) => <span key={item.by} className={`msg-reaction${item.by === 'user' ? ' is-mine' : ''}`}>{item.emoji}</span>)}
  </div>
}

/** 心声卡：他这一轮没说出口的；旧消息里括号/星号写的动作也收在这里，不再夹在气泡中间。v418 群里多一个「禁言 / 解除禁言」。 */
export function PhoneVoiceCard({ name, voice, acts, onClose, onPat, mute, onMute, onUnmute, onKick }: {
  name: string; voice: string; acts: string[]; onClose: () => void; onPat?: () => void
  /** v419 群里才有：移出群聊 */
  onKick?: () => void
  /** v418 群里才有：现在禁言着吗、还剩多久 */
  mute?: { muted: boolean; remaining: string; reason?: string }
  onMute?: () => void
  onUnmute?: () => void
}) {
  const shownAt = useRef(Date.now())
  const close = () => { if (Date.now() - shownAt.current > 300) onClose() }
  const act = (run?: () => void) => (event: ReactMouseEvent) => { event.stopPropagation(); onClose(); run?.() }
  const empty = !voice && !acts.length
  return <div className="pwx-voice-layer" role="dialog" aria-modal="true" aria-label={`${name}的心声`} onClick={close}>
    <div className="pwx-voice-card">
      {empty && <small>{name}</small>}
      {voice && <><small>{name}没说出口的</small><p>{voice}</p></>}
      {acts.length > 0 && <><small>{voice ? '那时候' : `${name}那时候`}</small>{acts.map((act, index) => <p key={index} className="pwx-voice-act">{act}</p>)}</>}
      {mute?.muted && <p className="pwx-mute-status">禁言中 · {mute.remaining}{mute.reason ? `（${mute.reason}）` : ''}</p>}
      {(onPat || onMute || onUnmute || onKick) && <div className="pwx-voice-actions">
        {onPat && <button type="button" className="pwx-voice-pat" onClick={act(onPat)}>拍一拍</button>}
        {mute?.muted ? onUnmute && <button type="button" className="pwx-voice-pat" onClick={act(onUnmute)}>解除禁言</button>
          : onMute && <button type="button" className="pwx-voice-pat pwx-voice-mute" onClick={act(onMute)}>禁言</button>}
        {onKick && <button type="button" className="pwx-voice-pat pwx-voice-kick" onClick={act(onKick)}>移出群聊</button>}
      </div>}
    </div>
  </div>
}

/** v418 禁言选择：时长 + 一行理由（可不填）。已经禁言着 → 显示还剩多久 + 解除禁言。 */
export function PhoneMuteSheet({ name, durations, muted, onMute, onUnmute, onClose, onKick, admin, onToggleAdmin }: {
  name: string
  /** v419 聊天信息里点成员也能从这里移出群聊 */
  onKick?: () => void
  /** v449 聊天信息里直接设/取消管理员 */
  admin?: boolean
  onToggleAdmin?: () => void
  durations: Array<{ key: string; label: string }>
  muted?: { remaining: string; reason?: string } | null
  onMute: (durationKey: string, reason: string) => void
  onUnmute: () => void
  onClose: () => void
}) {
  const [duration, setDuration] = useState(durations[1]?.key || durations[0]?.key || '')
  const [reason, setReason] = useState('')
  const shownAt = useRef(Date.now())
  const close = () => { if (Date.now() - shownAt.current > 300) onClose() }
  return <div className="pwx-voice-layer pwx-mute-layer" role="dialog" aria-modal="true" aria-label={`禁言${name}`} onClick={close}>
    <div className="pwx-voice-card pwx-mute-card" onClick={(event) => event.stopPropagation()}>
      <strong className="pwx-mute-title">{muted ? `${name} 禁言中` : `禁言 ${name}`}</strong>
      {muted ? <>
        <p className="pwx-mute-status">{muted.remaining}{muted.reason ? `（理由：${muted.reason}）` : ''}</p>
        <div className="pwx-mute-actions"><button type="button" onClick={onClose}>取消</button><button type="button" className="primary" onClick={onUnmute}>解除禁言</button></div>
      </> : <>
        <div className="wx-info-chips pwx-mute-chips">{durations.map((item) => <button key={item.key} type="button" className={duration === item.key ? 'active' : ''} onClick={() => setDuration(item.key)}>{item.label}</button>)}</div>
        <input className="pwx-mute-reason" type="text" maxLength={30} value={reason} onChange={(event) => setReason(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); onMute(duration, reason) } }} placeholder="理由（可不填），比如：模板催饭" aria-label="禁言理由" enterKeyHint="done" />
        <small className="pwx-mute-hint">群里会看到一条「你已将{name}禁言…」</small>
        <div className="pwx-mute-actions"><button type="button" onClick={onClose}>取消</button><button type="button" className="primary" onClick={() => onMute(duration, reason)}>禁言</button></div>
      </>}
      {onToggleAdmin && <button type="button" className="pwx-kick-link pwx-admin-link" onClick={onToggleAdmin}>{admin ? '取消管理员' : '设为管理员'}</button>}
      {onKick && <button type="button" className="pwx-kick-link" onClick={onKick}>移出群聊</button>}
    </div>
  </div>
}

/** v419 移出群聊确认：一行理由（可不填）。 */
export function PhoneKickSheet({ name, onKick, onClose }: { name: string; onKick: (reason: string) => void; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const shownAt = useRef(Date.now())
  const close = () => { if (Date.now() - shownAt.current > 300) onClose() }
  return <div className="pwx-voice-layer pwx-mute-layer" role="dialog" aria-modal="true" aria-label={`将${name}移出群聊`} onClick={close}>
    <div className="pwx-voice-card pwx-mute-card" onClick={(event) => event.stopPropagation()}>
      <strong className="pwx-mute-title">将 {name} 移出群聊？</strong>
      <input className="pwx-mute-reason" type="text" maxLength={30} value={reason} onChange={(event) => setReason(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); onKick(reason) } }} placeholder="理由（可不填）" aria-label="移出理由" enterKeyHint="done" />
      <small className="pwx-mute-hint">他说过的话、记忆都留着；会先待在聊天信息里的「已移出（留置区）」，可以随时拉回</small>
      <div className="pwx-mute-actions"><button type="button" onClick={onClose}>取消</button><button type="button" className="primary danger" onClick={() => onKick(reason)}>移出</button></div>
    </div>
  </div>
}

/** v419 群里那张入群申请卡（居中系统样式）。 */
export function PhoneKickApplyRow({ name, text, state, onApprove, onReject }: { name: string; text: string; state: 'pending' | 'approved' | 'rejected' | 'closed'; onApprove: () => void; onReject: () => void }) {
  return <div className="pwx-kick-apply" role="note">
    <p><b>{name}</b>申请重新入群：“{text}”</p>
    {state === 'pending' ? <div className="pwx-kick-apply-actions"><button type="button" onClick={onReject}>拒绝</button><button type="button" className="primary" onClick={onApprove}>同意</button></div>
      : <small>{state === 'approved' ? '已同意' : state === 'rejected' ? '已拒绝' : '已失效'}</small>}
  </div>
}

const EMOJIS = ['😀', '😂', '🤣', '😊', '😍', '🥰', '😘', '😚', '😋', '😜', '🤪', '😎', '🥺', '😢', '😭', '😤', '😡', '🤬', '😳', '🫣', '🤔', '🙄', '😏', '😴', '🤤', '😪', '🤗', '🫶', '👍', '👌', '🙏', '👏', '💪', '✌️', '🤞', '❤️', '💔', '💕', '🌹', '🎉', '🔥', '✨', '🌙', '☀️', '🍵', '🍰', '🐱', '🐶']

/** 😊 面板：系统 emoji，点一下插进输入框（不下载任何图片）。 */
export function PhoneEmojiPanel({ onPick, onBackspace }: { onPick: (emoji: string) => void; onBackspace: () => void }) {
  return <div className="pwx-emoji-panel" role="group" aria-label="表情">
    {EMOJIS.map((emoji) => <button key={emoji} type="button" aria-label={emoji} onPointerDown={(event) => event.preventDefault()} onClick={() => onPick(emoji)}><span>{emoji}</span></button>)}
    <button type="button" className="pwx-emoji-back" aria-label="删除" onPointerDown={(event) => event.preventDefault()} onClick={onBackspace}><span>⌫</span></button>
  </div>
}
