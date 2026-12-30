import { memo, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import './phone-altfloat.css'
import { ALT_FLOAT_DEFAULT, ALT_FLOAT_KEY, altFloatClamp, altFloatIsDrag, altFloatMenuPlacement, altFloatPlace, ALT_FLOAT_SIZE, altFloatSnap, readAltFloatPos, type AltFloatBounds, type AltFloatPos, compressPhoneAltAvatar, newPhoneAltId, phoneAltNameError, PHONE_ALT_BIO_MAX, PHONE_ALT_MAX, PHONE_ALT_NAME_MAX, type PhoneAlt, type PhoneAltGender } from './phoneAlts'

/* ---------- v490 浮动小圆点：贴屏幕左/右边，可拖，点一下弹菜单切换身份（替代 v489 输入框左边的头像） ---------- */

const altFace = (name: string, avatar?: string) => avatar ? <img src={avatar} alt="" /> : <i>{name.slice(-1)}</i>

/** 菜单本体（无状态，方便测）：本人 + 各身份，当前那个打勾。 */
export function PhoneAltFloatMenu({ alts, currentId, selfName, selfAvatar, onPick }: { alts: PhoneAlt[]; currentId?: string; selfName: string; selfAvatar?: string; onPick: (id: string | undefined) => void }) {
  const current = currentId && alts.some((alt) => alt.id === currentId) ? currentId : undefined
  return <div className="pwx-altf-menu" role="menu" aria-label="用哪个身份说话">
    <small>用哪个身份说话</small>
    <button type="button" role="menuitemradio" aria-checked={!current} className={!current ? 'active' : ''} onClick={() => onPick(undefined)}>{altFace(selfName, selfAvatar)}<span>{selfName}<em>本人</em></span>{!current && <b aria-hidden="true">✓</b>}</button>
    {alts.map((alt) => <button key={alt.id} type="button" role="menuitemradio" aria-checked={current === alt.id} className={current === alt.id ? 'active' : ''} onClick={() => onPick(alt.id)}>{altFace(alt.name, alt.avatar)}<span>{alt.name}{alt.gender && <em>{alt.gender}</em>}</span>{current === alt.id && <b aria-hidden="true">✓</b>}</button>)}
  </div>
}

/** 测试（renderToStaticMarkup）里没有 window，不用 useLayoutEffect 以免警告。 */
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

function readStoredPos() {
  try { return readAltFloatPos(typeof localStorage === 'undefined' ? null : localStorage.getItem(ALT_FLOAT_KEY)) } catch { return ALT_FLOAT_DEFAULT }
}

/** 量可用区域：聊天页左右边、顶栏下沿、输入框上沿 / 可视区域（键盘）底边，取最紧的。 */
function measureAltFloatBounds(anchor: HTMLElement | null): AltFloatBounds {
  const page = anchor?.closest('.chat-page') as HTMLElement | null
  const vv = typeof window !== 'undefined' ? window.visualViewport : null
  const viewTop = vv ? vv.offsetTop : 0
  const viewBottom = vv ? vv.offsetTop + vv.height : (typeof window !== 'undefined' ? window.innerHeight : 800)
  const pageRect = page?.getBoundingClientRect()
  const left = pageRect ? Math.max(0, pageRect.left) : 0
  const right = pageRect ? Math.min(typeof window !== 'undefined' ? window.innerWidth : pageRect.right, pageRect.right) : (typeof window !== 'undefined' ? window.innerWidth : 390)
  const header = page?.querySelector(':scope > .chat-header') as HTMLElement | null
  const composer = page?.querySelector(':scope > .composer') as HTMLElement | null
  const headerBottom = header ? header.getBoundingClientRect().bottom : viewTop + 70
  const composerTop = composer ? composer.getBoundingClientRect().top : viewBottom - 70
  const top = Math.max(viewTop, headerBottom) + 12
  const bottom = Math.min(viewBottom, composerTop) - 12
  return { left, right, top, bottom: Math.max(top + ALT_FLOAT_SIZE, bottom) }
}

/**
 * v490 小手机群里有「其他身份」时出现的浮动小圆点。状态全在组件里（不进 App，不让消息列表重画）。
 * 拖动跟手、松手吸边、位置存 localStorage（全局一个）；单击弹菜单；用马甲说话时一圈蓝边。
 */
export const PhoneAltFloat = memo(function PhoneAltFloat({ alts, currentId, selfName, selfAvatar, onPick }: {
  alts: PhoneAlt[]
  currentId?: string
  selfName: string
  selfAvatar?: string
  onPick: (id: string | undefined) => void
}) {
  const [pos, setPos] = useState<AltFloatPos>(readStoredPos)
  const [bounds, setBounds] = useState<AltFloatBounds | null>(null)
  const [dragAt, setDragAt] = useState<{ x: number; y: number } | null>(null)
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; startX: number; startY: number; originX: number; originY: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)

  useBrowserLayoutEffect(() => {
    const remeasure = () => setBounds((old) => {
      const next = measureAltFloatBounds(box.current)
      return old && old.left === next.left && old.right === next.right && old.top === next.top && old.bottom === next.bottom ? old : next
    })
    remeasure()
    const vv = window.visualViewport
    window.addEventListener('resize', remeasure)
    vv?.addEventListener('resize', remeasure)
    vv?.addEventListener('scroll', remeasure)
    const page = box.current?.closest('.chat-page')
    const composer = page?.querySelector(':scope > .composer')
    const observer = typeof ResizeObserver !== 'undefined' && composer ? new ResizeObserver(remeasure) : null
    if (observer && composer) observer.observe(composer)
    // iOS 键盘动画结束后布局才稳，补量一次。
    const late = window.setInterval(remeasure, 1200)
    return () => {
      window.removeEventListener('resize', remeasure)
      vv?.removeEventListener('resize', remeasure)
      vv?.removeEventListener('scroll', remeasure)
      observer?.disconnect()
      window.clearInterval(late)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => { if (box.current && !box.current.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  if (!alts.length) return null
  const current = currentId ? alts.find((alt) => alt.id === currentId) : undefined
  const place = bounds ? dragAt || altFloatPlace(pos, bounds) : { x: 0, y: 0 }
  const menu = altFloatMenuPlacement(pos)

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!bounds || (event.pointerType === 'mouse' && event.button !== 0)) return
    const start = altFloatPlace(pos, bounds)
    drag.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, originX: start.x, originY: start.y, moved: false }
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* 老 Safari */ }
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = drag.current
    if (!state || state.id !== event.pointerId || !bounds) return
    const dx = event.clientX - state.startX
    const dy = event.clientY - state.startY
    if (!state.moved && !altFloatIsDrag(dx, dy)) return
    if (!state.moved) { state.moved = true; setOpen(false) }
    event.preventDefault()
    setDragAt(altFloatClamp({ x: state.originX + dx, y: state.originY + dy }, bounds))
  }
  const endDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = drag.current
    if (!state || state.id !== event.pointerId) return
    drag.current = null
    if (!state.moved || !bounds) return
    suppressClick.current = true
    window.setTimeout(() => { suppressClick.current = false }, 350)
    const dropped = altFloatClamp({ x: state.originX + event.clientX - state.startX, y: state.originY + event.clientY - state.startY }, bounds)
    const next = altFloatSnap(dropped, bounds)
    setDragAt(null)
    setPos(next)
    try { localStorage.setItem(ALT_FLOAT_KEY, JSON.stringify(next)) } catch { /* 存不下就算了 */ }
  }
  const onClick = () => {
    if (suppressClick.current) { suppressClick.current = false; return }
    setOpen((value) => !value)
  }
  const pick = (id: string | undefined) => { setOpen(false); onPick(id) }

  return <div ref={box} className={`pwx-altf${current ? ' is-alt' : ''}${dragAt ? ' is-dragging' : ''} side-${pos.side}`} style={{ left: place.x, top: place.y, visibility: bounds ? undefined : 'hidden' }}>
    <button type="button" className="pwx-altf-dot" aria-haspopup="menu" aria-expanded={open} aria-label={`现在以「${current ? current.name : `${selfName}（本人）`}」的身份说话，点一下切换，按住可拖动`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onClick={onClick}>
      {current ? altFace(current.name, current.avatar) : selfAvatar ? <img src={selfAvatar} alt="" /> : <i>我</i>}
    </button>
    {open && <div className={`pwx-altf-pop to-${menu.toward}${menu.up ? ' up' : ' down'}`}><PhoneAltFloatMenu alts={alts} currentId={currentId} selfName={selfName} selfAvatar={selfAvatar} onPick={pick} /></div>}
  </div>
})

type Draft = { id?: string; name: string; avatar?: string; bio: string; gender?: PhoneAltGender }

/** v489 聊天信息里的「我的其他身份」：新建 / 编辑 / 删除。删了不删历史消息。 */
export function PhoneAltSection({ alts, selfName, takenNames, speakingAs, onSave, onRemove, onSpeakAs }: {
  alts: PhoneAlt[]
  selfName: string
  /** 她本人 + 群友的名字（不能重名）。 */
  takenNames: string[]
  speakingAs?: string
  onSave: (alt: PhoneAlt) => void
  onRemove: (id: string) => void
  onSpeakAs: (id: string | undefined) => void
}) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const startNew = () => { setError(''); setDraft({ name: '', bio: '' }) }
  const startEdit = (alt: PhoneAlt) => { setError(''); setDraft({ id: alt.id, name: alt.name, avatar: alt.avatar, bio: alt.bio || '', gender: alt.gender }) }
  const save = () => {
    if (!draft) return
    const taken = [...takenNames, ...alts.filter((alt) => alt.id !== draft.id).map((alt) => alt.name)]
    const problem = phoneAltNameError(draft.name, taken)
    if (problem) { setError(problem); return }
    onSave({ id: draft.id || newPhoneAltId(), name: draft.name.trim(), ...(draft.avatar ? { avatar: draft.avatar } : {}), ...(draft.bio.trim() ? { bio: draft.bio.trim() } : {}), ...(draft.gender ? { gender: draft.gender } : {}) })
    setDraft(null)
  }
  const pickFile = async (picked: File | undefined) => {
    if (!picked || !draft) return
    setBusy(true)
    try { const avatar = await compressPhoneAltAvatar(picked); setDraft((current) => current ? { ...current, avatar } : current) }
    catch (reason) { setError(reason instanceof Error ? reason.message : '这张图用不了') }
    finally { setBusy(false); if (file.current) file.current.value = '' }
  }
  return <section className="wx-info-group pwx-alt-group">
    <div className="wx-info-title"><span>我的其他身份</span><small>以真人群友身份入群，大家不知道是你</small></div>
    {alts.length === 0 && <p className="pwx-held-empty">还没有。新建一个后，群聊页屏幕边上会出现一个小圆点，点它切换用谁说话（按住能拖到另一边）。</p>}
    {alts.map((alt) => <div key={alt.id} className="pwx-held-row pwx-alt-row">
      {alt.avatar ? <img src={alt.avatar} alt="" /> : <i>{alt.name.slice(-1)}</i>}
      <div><span>{alt.name}{alt.gender && <em className="pwx-alt-tag">{alt.gender}</em>}{speakingAs === alt.id && <em className="pwx-alt-tag on">正在用</em>}</span><small>{alt.bio || '没写简介'}</small></div>
      <button type="button" onClick={() => onSpeakAs(speakingAs === alt.id ? undefined : alt.id)}>{speakingAs === alt.id ? '换回本人' : '用它说话'}</button>
      <button type="button" onClick={() => startEdit(alt)}>编辑</button>
      <button type="button" className="danger" onClick={() => { if (window.confirm(`删掉「${alt.name}」？他以前发过的消息会留着。`)) onRemove(alt.id) }}>删除</button>
    </div>)}
    {alts.length < PHONE_ALT_MAX && <button type="button" className="pwx-alt-add" onClick={startNew}><span>＋ 新建一个身份</span><b>›</b></button>}
    {draft && <div className="pwx-voice-layer pwx-mute-layer" role="dialog" aria-modal="true" aria-label={draft.id ? '编辑身份' : '新建身份'} onClick={() => setDraft(null)}>
      <div className="pwx-voice-card pwx-mute-card pwx-alt-card" onClick={(event) => event.stopPropagation()}>
        <strong className="pwx-mute-title">{draft.id ? '编辑身份' : '新建身份'}</strong>
        <div className="pwx-alt-avatar-row">
          <button type="button" className="pwx-alt-avatar" aria-label="选头像" disabled={busy} onClick={() => file.current?.click()}>{draft.avatar ? <img src={draft.avatar} alt="" /> : <i>{busy ? '…' : draft.name.trim().slice(-1) || '＋'}</i>}</button>
          <div><small>头像（可不选）</small>{draft.avatar && <button type="button" className="pwx-alt-link" onClick={() => setDraft({ ...draft, avatar: undefined })}>去掉头像</button>}</div>
          <input ref={file} type="file" accept="image/*" hidden onChange={(event) => void pickFile(event.target.files?.[0])} />
        </div>
        <label className="pwx-alt-field"><span>名字（必填）</span><input value={draft.name} maxLength={PHONE_ALT_NAME_MAX} placeholder="例如：林子" onChange={(event) => { setError(''); setDraft({ ...draft, name: event.target.value }) }} /></label>
        <div className="pwx-alt-field"><span>性别</span><div className="wx-info-chips pwx-mute-chips">
          {([undefined, '男', '女'] as const).map((value) => <button key={value || 'none'} type="button" className={draft.gender === value ? 'active' : ''} onClick={() => setDraft({ ...draft, gender: value })}>{value || '不填'}</button>)}
        </div></div>
        <label className="pwx-alt-field"><span>简介（可不填）</span><textarea rows={2} maxLength={PHONE_ALT_BIO_MAX} value={draft.bio} placeholder={`TA 是谁、和你什么关系，例如：${selfName || '我'}的大学室友`} onChange={(event) => setDraft({ ...draft, bio: event.target.value })} /></label>
        {error && <small className="pwx-alt-error" role="alert">{error}</small>}
        <small className="pwx-mute-hint">群里大家会把 TA 当成另一个真人，不知道是你。简介会告诉大家 TA 是谁。</small>
        <div className="pwx-mute-actions"><button type="button" onClick={() => setDraft(null)}>取消</button><button type="button" className="primary" disabled={busy} onClick={save}>保存</button></div>
      </div>
    </div>}
  </section>
}
