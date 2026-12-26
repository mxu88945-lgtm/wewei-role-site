import { useRef, useState } from 'react'
import { groupPhoneWishesByDay, isNewPhoneWish, type PhoneWish, type PhoneWishStatus } from './phoneWish'

type Member = { id: string; name: string; avatar?: string }

const STATUS_LABEL: Record<PhoneWishStatus, string> = { todo: '待办', later: '延后', done: '完成' }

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

/** v450 愿望板：管理员替她记下的群友愿望。她自己选状态：待办 / 延后 / 完成，也能划掉。 */
export function PhoneWishBoard({ wishes, seenAt, members, onClose, onStatus, onRemove, onRecheck, onAct }: {
  wishes: PhoneWish[]
  /** 打开前的「看过」时间：这次打开时比它新的待办标小红点。 */
  seenAt?: number
  members: Member[]
  onClose: () => void
  onStatus: (id: string, status: PhoneWishStatus) => void
  onRemove: (id: string) => void
  /** 「重新整理」：一次请求重读最近群聊，补漏记的；返回要提示的一句话。 */
  onRecheck?: () => Promise<string>
  /** v453「演这个」：拿这条愿望开一场小剧场（演员 = 许愿的人）。 */
  onAct?: (wish: PhoneWish) => void
}) {
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')
  const toastTimer = useRef(0)
  const recheck = () => {
    if (!onRecheck || busy) return
    setBusy(true)
    void onRecheck().catch((error) => `没整理成：${error instanceof Error ? error.message : '出错了'}`).then((message) => {
      setBusy(false)
      setToast(message)
      window.clearTimeout(toastTimer.current)
      toastTimer.current = window.setTimeout(() => setToast(''), 2800)
    })
  }
  const tap = useOneTap()
  const [picked, setPicked] = useState<string | null>(null)
  const [showDone, setShowDone] = useState(false)
  const shownAt = useRef(Date.now())
  const todo = wishes.filter((item) => item.status === 'todo')
  const later = wishes.filter((item) => item.status === 'later')
  const done = wishes.filter((item) => item.status === 'done').sort((a, b) => (b.doneAt || b.at) - (a.doneAt || a.at))
  const memberOf = (id: string) => members.find((item) => item.id === id)
  const adminName = (item: PhoneWish) => memberOf(item.byAdminId)?.name || item.byAdminName || '管理员'
  const current = picked ? wishes.find((item) => item.id === picked) : undefined
  const row = (item: PhoneWish) => {
    const who = memberOf(item.memberId)
    const name = who?.name || item.memberName
    return <button key={item.id} type="button" className={`pwx-wish-row is-${item.status}`} aria-label={`${name}：${item.text}（${STATUS_LABEL[item.status]}），点开选状态`} {...tap(() => { shownAt.current = Date.now(); setPicked(item.id) })}>
      {who?.avatar ? <img src={who.avatar} alt="" /> : <i>{name.slice(-1)}</i>}
      <div><span>{name}{isNewPhoneWish(item, seenAt) && <em className="pwx-wish-new" aria-label="新" />}</span><p>{item.text}</p><small>记下：{adminName(item)}</small></div>
    </button>
  }
  const section = (title: string, items: PhoneWish[]) => items.length > 0 && <section className="wx-info-group pwx-wish-group">
    <div className="wx-info-title"><span>{title}</span><small>{items.length}</small></div>
    {groupPhoneWishesByDay(items).map((group) => <div key={group.label}><div className="pwx-wish-day">{group.label}</div>{group.items.map(row)}</div>)}
  </section>
  return <div className="wx-info-layer pwx-wish-layer" role="dialog" aria-modal="true" aria-label="愿望板">
    <header className="wx-info-header"><button aria-label="返回" {...tap(onClose)}>‹</button><strong>愿望板</strong>{onRecheck ? <button type="button" className="pwx-wish-recheck" disabled={busy} aria-label="重新整理：重读最近三天群聊，补上漏记的" {...tap(recheck)}>{busy ? '整理中…' : '重新整理'}</button> : <span />}</header>
    <div className="wx-info-scroll">
      {wishes.length === 0 && <p className="pwx-wish-empty">管理员还没记下愿望</p>}
      {wishes.length > 0 && todo.length === 0 && <p className="pwx-wish-empty">没有待办的愿望了</p>}
      {section('待办', todo)}
      {section('延后', later)}
      {done.length > 0 && <section className="wx-info-group pwx-wish-group">
        <button type="button" className="pwx-wish-fold" aria-expanded={showDone} {...tap(() => setShowDone((open) => !open))}><span>已完成</span><em>{done.length}</em><b>{showDone ? '⌃' : '›'}</b></button>
        {showDone && done.map(row)}
      </section>}
      <div className="pwx-model-foot">群友说想要什么、希望你做什么时，管理员会顺手记在这里，只记一次，不会私聊打扰你。点一条选：待办 / 延后 / 完成。</div>
    </div>
    {toast && <div className="pwx-wish-toast" role="status">{toast}</div>}
    {current && <div className="pwx-voice-layer pwx-mute-layer pwx-wish-sheet" role="dialog" aria-modal="true" aria-label="选状态" onClick={() => { if (Date.now() - shownAt.current > 300) setPicked(null) }}>
      <div className="pwx-voice-card pwx-mute-card" onClick={(event) => event.stopPropagation()}>
        <strong className="pwx-mute-title">{memberOf(current.memberId)?.name || current.memberName}</strong>
        <small className="pwx-mute-hint">{current.text}</small>
        <div className="wx-info-chips pwx-mute-chips">
          {(['todo', 'later', 'done'] as PhoneWishStatus[]).map((status) => <button key={status} type="button" className={current.status === status ? 'active' : ''} {...tap(() => { onStatus(current.id, status); setPicked(null) })}>{STATUS_LABEL[status]}</button>)}
        </div>
        {onAct && current.status !== 'done' && <button type="button" className="pwx-wish-act" disabled={!members.some((item) => item.id === current.memberId)} {...tap(() => { const wish = current; setPicked(null); onAct(wish) })}>🎭 演这个{members.some((item) => item.id === current.memberId) ? '' : '（TA 不在群里）'}</button>}
        <div className="pwx-mute-actions"><button type="button" className="danger" {...tap(() => { onRemove(current.id); setPicked(null) })}>划掉</button><button type="button" {...tap(() => setPicked(null))}>取消</button></div>
      </div>
    </div>}
  </div>
}
