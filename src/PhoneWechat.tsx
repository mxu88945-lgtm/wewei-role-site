import { useLayoutEffect, useRef, useState } from 'react'
import type { PhoneMenuAnchor } from './usePhoneLongPress'

/**
 * v412 小手机仿微信（照顾祁砚 1.0.116 的小手机）：
 * - 长按气泡 460ms（或 contextmenu）→ 气泡上方一条深灰小菜单（复制 / 引用 / 收藏 / 删除 / 重新生成）；
 *   消息本身不再有任何可见的操作按钮。
 * - 头像右上角小白点 = 这条有「心声」，点头像弹卡片，点任何地方关。
 */
export type PhoneMenuItem = { key: string; label: string; onSelect: () => void }

/** 气泡上方的深灰横条菜单；放不下就放到气泡下面。刚弹出 350ms 内的点击不关（手指刚抬起）。 */
export function PhoneMessageMenu({ anchor, items, onClose }: { anchor: PhoneMenuAnchor; items: PhoneMenuItem[]; onClose: () => void }) {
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
    <div ref={ref} className="pwx-menu" role="menu" style={pos ? { top: pos.top, left: pos.left } : { visibility: 'hidden', top: 0, left: 0 }} onClick={(event) => event.stopPropagation()}>
      {items.map((item) => <button key={item.key} type="button" role="menuitem" onClick={() => { onClose(); item.onSelect() }}>{item.label}</button>)}
    </div>
  </div>
}

/** 心声卡：他这一轮没说出口的；旧消息里括号/星号写的动作也收在这里，不再夹在气泡中间。 */
export function PhoneVoiceCard({ name, voice, acts, onClose, onPat }: { name: string; voice: string; acts: string[]; onClose: () => void; onPat?: () => void }) {
  const shownAt = useRef(Date.now())
  const close = () => { if (Date.now() - shownAt.current > 300) onClose() }
  return <div className="pwx-voice-layer" role="dialog" aria-modal="true" aria-label={`${name}的心声`} onClick={close}>
    <div className="pwx-voice-card">
      {voice && <><small>{name}没说出口的</small><p>{voice}</p></>}
      {acts.length > 0 && <><small>{voice ? '那时候' : `${name}那时候`}</small>{acts.map((act, index) => <p key={index} className="pwx-voice-act">{act}</p>)}</>}
      {onPat && <button type="button" className="pwx-voice-pat" onClick={(event) => { event.stopPropagation(); onClose(); onPat() }}>拍一拍</button>}
    </div>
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
