import { useEffect, useRef, useState } from 'react'
import { THEATER_BACKGROUND_MAX, THEATER_MAX_CAST, THEATER_TITLE_MAX, type PhoneTheater } from './phoneTheater'

type Member = { id: string; name: string; avatar?: string }

/** iPhone 偶尔吞第一下：触屏 pointerup 直接执行，忽略随后的 click。 */
function useOneTap() {
  const suppressUntil = useRef(0)
  return (action: () => void) => ({
    onPointerUp: (event: React.PointerEvent) => {
      if (event.pointerType !== 'touch') return
      event.preventDefault()
      suppressUntil.current = Date.now() + 500
      action()
    },
    onClick: () => {
      if (Date.now() < suppressUntil.current) return
      action()
    },
  })
}

/** v453「小剧场」开演面板：挑 1–3 个人、写番外背景（必填）、标题可不填。 */
export function PhoneTheaterSheet({ members, initial, fromWish, onStart, onClose }: {
  members: Member[]
  initial?: { castIds?: string[]; background?: string; title?: string }
  /** 从愿望板「演这个」来的：提示一句会连着那条愿望。 */
  fromWish?: boolean
  onStart: (draft: { castIds: string[]; background: string; title: string }) => string | void
  onClose: () => void
}) {
  const tap = useOneTap()
  const [cast, setCast] = useState<string[]>(() => (initial?.castIds || []).filter((id) => members.some((item) => item.id === id)).slice(0, THEATER_MAX_CAST))
  const [background, setBackground] = useState(initial?.background || '')
  const [title, setTitle] = useState(initial?.title || '')
  const [error, setError] = useState('')
  useEffect(() => { (window as Window & { __weijingApplyAppHeight?: () => void }).__weijingApplyAppHeight?.() }, [])
  const toggle = (id: string) => {
    setError('')
    setCast((current) => current.includes(id) ? current.filter((item) => item !== id) : current.length >= THEATER_MAX_CAST ? current : [...current, id])
  }
  const reveal = (event: React.FocusEvent<HTMLElement>) => { const target = event.currentTarget; window.setTimeout(() => target.scrollIntoView({ block: 'center' }), 320) }
  const start = () => {
    const message = onStart({ castIds: cast, background, title })
    if (message) setError(message)
  }
  const ready = cast.length > 0 && background.trim().length > 0
  return <div className="pwx-theater-layer" role="dialog" aria-modal="true" aria-label="小剧场">
    <button type="button" className="pwx-theater-backdrop" aria-label="关闭小剧场" onClick={onClose} />
    <div className="pwx-theater-sheet">
      <div className="pwx-theater-head"><button type="button" aria-label="取消" {...tap(onClose)}>取消</button><strong>🎭 小剧场</strong><button type="button" className="pwx-theater-go" disabled={!ready} {...tap(start)}>开演</button></div>
      <div className="pwx-theater-body">
        <div className="pwx-theater-label">谁上场 <small>{cast.length}/{THEATER_MAX_CAST} · 其他人在台下看</small></div>
        <div className="pwx-theater-cast">
          {members.map((member) => {
            const on = cast.includes(member.id)
            return <button key={member.id} type="button" className={on ? 'active' : ''} aria-pressed={on} disabled={!on && cast.length >= THEATER_MAX_CAST} {...tap(() => toggle(member.id))}>{member.avatar ? <img src={member.avatar} alt="" /> : <i>{member.name.slice(-1)}</i>}<span>{member.name}</span></button>
          })}
        </div>
        <div className="pwx-theater-label">番外背景 <small>必填 · {Array.from(background).length}/{THEATER_BACKGROUND_MAX}</small></div>
        <textarea rows={4} value={background} maxLength={THEATER_BACKGROUND_MAX} placeholder="比如：雪夜，客栈只剩一间房……" onFocus={reveal} onChange={(event) => { setError(''); setBackground(event.target.value) }} />
        <div className="pwx-theater-label">标题 <small>可不填</small></div>
        <input type="text" value={title} maxLength={THEATER_TITLE_MAX} placeholder="比如：雪夜客栈" onFocus={reveal} onChange={(event) => setTitle(event.target.value)} />
        {error && <p className="pwx-theater-error" role="alert">{error}</p>}
        <p className="pwx-theater-foot">{fromWish ? '这场连着愿望板上那条愿望，落幕时会标成「完成」。' : ''}开演后只有上场的人说话，你发的就是你在戏里的台词；台下的人偶尔飘弹幕。点顶上的小剧场条可以看背景、落幕。</p>
      </div>
    </div>
  </div>
}

/** 聊天顶栏下面那条细横幅；点开看全文、开关弹幕、落幕。 */
export function PhoneTheaterBanner({ theater, castNames, danmakuOn, onToggleDanmaku, onEnd }: {
  theater: PhoneTheater
  castNames: string[]
  danmakuOn: boolean
  onToggleDanmaku: () => void
  onEnd: () => void
}) {
  const tap = useOneTap()
  const [open, setOpen] = useState(false)
  const shownAt = useRef(0)
  const cast = castNames.join('、')
  return <>
    <button type="button" className="pwx-theater-banner" aria-label={`小剧场进行中：${cast}。点开看番外背景或落幕`} {...tap(() => { shownAt.current = Date.now(); setOpen(true) })}>
      <span className="pwx-theater-badge">🎭 小剧场</span>
      <span className="pwx-theater-line">{theater.title ? `${theater.title} · ` : ''}{cast} · 番外：{theater.background.replace(/\s+/g, ' ')}</span>
      <b aria-hidden="true">›</b>
    </button>
    {open && <div className="pwx-voice-layer pwx-mute-layer pwx-theater-info" role="dialog" aria-modal="true" aria-label="小剧场" onClick={() => { if (Date.now() - shownAt.current > 300) setOpen(false) }}>
      <div className="pwx-voice-card pwx-mute-card" onClick={(event) => event.stopPropagation()}>
        <strong className="pwx-mute-title">🎭 {theater.title || '小剧场'}</strong>
        <small className="pwx-mute-hint">上场：{cast}</small>
        <p className="pwx-theater-full">{theater.background}</p>
        <button type="button" className={`pwx-theater-switch${danmakuOn ? ' on' : ''}`} aria-pressed={danmakuOn} {...tap(onToggleDanmaku)}><span>台下弹幕</span><i aria-hidden="true" /></button>
        <div className="pwx-mute-actions"><button type="button" className="danger" {...tap(() => { setOpen(false); onEnd() })}>落幕</button><button type="button" {...tap(() => setOpen(false))}>继续演</button></div>
      </div>
    </div>}
  </>
}

export type DanmakuItem = { id: string; name: string; text: string; lane: number; delay: number }

/** 飘在聊天区上面的弹幕（不拦点按）。一条飘完自己拿掉。 */
export function PhoneDanmakuLayer({ items, onDone }: { items: DanmakuItem[]; onDone: (id: string) => void }) {
  if (!items.length) return null
  return <div className="pwx-danmaku-layer" aria-hidden="true">
    {items.map((item) => <div key={item.id} className="pwx-danmaku" style={{ top: `${14 + item.lane * 34}px`, animationDelay: `${item.delay}ms` }} onAnimationEnd={() => onDone(item.id)}><b>{item.name}</b>{item.text}</div>)}
  </div>
}
