import { useEffect, useRef, useState } from 'react'
import { useVisibleViewportBox } from './useVisibleViewportBox'
import { TAKEOUT_SHOPS, TAKEOUT_STAGES, takeoutCart, takeoutPinText, type TakeoutPinEntry, takeoutClock, takeoutEtaAt, takeoutProgress, type TakeoutItem, type TakeoutOrder } from './phoneTakeout'

export type TakeoutSendInput = { toId: string; shop: string; items: TakeoutItem[]; total: number; note: string }

/** v474「＋」→ 外卖：选店、选菜（数量）、或自己写；群里选给谁点；显示她的金币。 */
/** v476 进度条下面的短字（五格挤不下四个字） */
const TAKEOUT_STEP_LABELS = ['下单', '出餐', '取餐', '配送', '送达']

export function TakeoutSheet({ members, balance, onSend, onClose }: { members: Array<{ id: string; name: string }>; balance: number; onSend: (input: TakeoutSendInput) => void; onClose: () => void }) {
  const [toId, setToId] = useState(members.length === 1 ? members[0].id : '')
  const [shopId, setShopId] = useState(TAKEOUT_SHOPS[0].id)
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [customShop, setCustomShop] = useState('')
  const [customItems, setCustomItems] = useState('')
  const [customPrice, setCustomPrice] = useState('')
  const [note, setNote] = useState('')
  const custom = shopId === 'custom'
  const shop = TAKEOUT_SHOPS.find((item) => item.id === shopId)
  const cart = shop ? takeoutCart(shop, quantities) : { items: [] as TakeoutItem[], total: 0 }
  const customList = customItems.split(/[、，,]+/).map((item) => item.trim()).filter(Boolean).slice(0, 12)
  const total = custom ? Math.floor(Number(customPrice) || 0) : cart.total
  const items: TakeoutItem[] = custom ? customList.map((name) => ({ name, qty: 1 })) : cart.items
  const shopName = custom ? customShop.trim() : shop?.name || ''
  const problem = total > 9999 ? '一单最多 9999 金币' : ''
  const ready = Boolean(toId) && Boolean(shopName) && items.length > 0 && total > 0 && !problem
  const bump = (name: string, delta: number) => setQuantities((current) => ({ ...current, [name]: Math.max(0, Math.min(20, (current[name] || 0) + delta)) }))
  const pickShop = (id: string) => { setShopId(id); setQuantities({}) }
  const target = members.find((member) => member.id === toId)
  // v475 iOS 键盘弹出时整个面板收到键盘上方，聚焦的输入框滚到中间（备注框不再被压住）
  const box = useVisibleViewportBox()
  const reveal = (event: React.FocusEvent<HTMLElement>) => { const field = event.target; window.setTimeout(() => field.scrollIntoView({ block: 'center', behavior: 'smooth' }), 320) }
  return <div className="red-packet-layer takeout-layer" role="dialog" aria-modal="true" aria-label="点外卖" style={box ? { top: box.top, height: box.height, bottom: 'auto' } : undefined} onFocus={reveal}>
    <header><button type="button" aria-label="返回" onClick={onClose}>‹</button><strong>点外卖</strong><span /></header>
    <div className="takeout-scroll">
      {members.length > 1 && <div className="transfer-people" role="radiogroup" aria-label="给谁点">{members.map((member) => <button key={member.id} type="button" role="radio" aria-checked={toId === member.id} className={toId === member.id ? 'active' : ''} onClick={() => setToId(member.id)}>{member.name}</button>)}</div>}
      <div className="takeout-shops" role="tablist" aria-label="选店">
        {TAKEOUT_SHOPS.map((item) => <button key={item.id} type="button" role="tab" aria-selected={shopId === item.id} className={shopId === item.id ? 'active' : ''} onClick={() => pickShop(item.id)}><span aria-hidden="true">{item.icon}</span><small>{item.tag}</small></button>)}
        <button type="button" role="tab" aria-selected={custom} className={custom ? 'active' : ''} onClick={() => pickShop('custom')}><span aria-hidden="true">✍️</span><small>自己写</small></button>
      </div>
      {shop && <section className="takeout-menu" aria-label={shop.name}>
        <h3>{shop.icon} {shop.name}</h3>
        <ul>{shop.items.map((item) => { const qty = quantities[item.name] || 0; return <li key={item.name}>
          <span className="takeout-dish">{item.name}<small>{item.price} 金币</small></span>
          <span className="takeout-qty">{qty > 0 && <><button type="button" aria-label={`少一份${item.name}`} onClick={() => bump(item.name, -1)}>−</button><b>{qty}</b></>}<button type="button" className="plus" aria-label={`加一份${item.name}`} onClick={() => bump(item.name, 1)}>＋</button></span>
        </li> })}</ul>
      </section>}
      {custom && <section className="takeout-custom" aria-label="自己写">
        <label className="red-packet-field red-packet-note"><input value={customShop} maxLength={20} onChange={(event) => setCustomShop(event.target.value)} placeholder="店名，例如：巷口肠粉" /></label>
        <label className="red-packet-field red-packet-note"><input value={customItems} maxLength={80} onChange={(event) => setCustomItems(event.target.value)} placeholder="菜品，用顿号隔开：鸡蛋肠粉、豆浆" /></label>
        <label className="red-packet-field"><span>价格</span><input inputMode="numeric" value={customPrice} onChange={(event) => setCustomPrice(event.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="0" /><em>金币</em></label>
      </section>}
      <label className="red-packet-field red-packet-note"><input value={note} maxLength={40} onChange={(event) => setNote(event.target.value)} placeholder="备注一句，例如：记得趁热吃" /></label>
      {problem && <p className="red-packet-problem">{problem}</p>}
    </div>
    <footer className="takeout-bar">
      <div><b>{total}</b> 金币<small>我的金币 {balance}</small></div>
      <button type="button" className="red-packet-submit takeout-submit" disabled={!ready} onClick={() => onSend({ toId, shop: shopName, items, total, note: note.trim() })}>{target ? `给${target.name}下单` : '选一个人'}</button>
    </footer>
  </div>
}

/** 聊天里的外卖卡片：店名、菜、合计、备注、进度条、预计送达；她收到的送达后有「收到啦」。 */
export function TakeoutCard({ order, onReceived }: { order: TakeoutOrder; onReceived?: () => void }) {
  const [now, setNow] = useState(() => Date.now())
  const delivered = takeoutProgress(order, now).delivered
  useEffect(() => {
    if (delivered) return
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    const onVisible = () => { if (document.visibilityState === 'visible') setNow(Date.now()) }
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [delivered])
  const progress = takeoutProgress(order, now)
  const fromMe = order.fromId === 'user'
  const who = fromMe ? `你给 ${order.toName} 点的` : order.toId === 'user' ? `${order.fromName} 给你点的` : `${order.fromName} 给 ${order.toName} 点的`
  return <div className={`takeout-card${progress.delivered ? ' done' : ''}`} aria-label={`外卖：${order.shop}`}>
    <div className="takeout-card-head"><span aria-hidden="true">🛵</span><strong>{order.shop}</strong>{order.credit && order.fromId !== 'user' && <em className="takeout-credit">赊账</em>}</div>
    <small className="takeout-card-who">{who}</small>
    <ul className="takeout-card-items">{order.items.map((item, index) => <li key={`${item.name}-${index}`}><span>{item.name}</span><b>×{item.qty}</b></li>)}</ul>
    <div className="takeout-card-total">合计 <b>{order.total}</b> 金币</div>
    {order.note && <p className="takeout-card-note">备注：{order.note}</p>}
    <ol className="takeout-steps" aria-label={`进度：${progress.stage}`}>{TAKEOUT_STAGES.map((stage, index) => <li key={stage} className={index < progress.step ? 'passed' : index === progress.step ? 'now' : ''}><i /><span>{TAKEOUT_STEP_LABELS[index]}</span></li>)}</ol>
    <div className="takeout-card-foot">{progress.delivered ? `已送达 · ${takeoutClock(takeoutEtaAt(order))}` : `${progress.stage} · 预计 ${takeoutClock(takeoutEtaAt(order))} 送达`}</div>
    {progress.delivered && order.toId === 'user' && onReceived && (order.received ? <span className="takeout-received">已签收</span> : <button type="button" className="takeout-receive" onClick={onReceived}>收到啦</button>)}
  </div>
}

/**
 * v505 右上角外卖小窗（照顾祁砚的任务卡小窗 #reminder-pin：右上角、圆角小卡、点一下跳回卡片、小窗里直接「完成」）。
 * 多单显示最前面那单 + 「+N」；送达没签收 → 醒目（强调色描边 + 呼吸），按钮「确认收货」一键完成。
 * 右边的身份小圆点（.pwx-altf）挡在同一高度时，小窗往左让开。
 */
export function TakeoutPin({ entries, stacked, onJump, onReceive }: { entries: TakeoutPinEntry[]; stacked: number; onJump: (messageId: number) => void; onReceive: (messageId: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [dodge, setDodge] = useState(false)
  const first = entries[0]
  useEffect(() => {
    if (!first) return
    const check = () => {
      const pin = box.current?.getBoundingClientRect()
      const dot = document.querySelector('.pwx-altf')?.getBoundingClientRect()
      if (!pin) return
      const hit = Boolean(dot && dot.width > 0 && dot.left > window.innerWidth / 2 && dot.bottom > pin.top - 4 && dot.top < pin.bottom + 4)
      setDodge((current) => current === hit ? current : hit)
    }
    check()
    const dot = document.querySelector('.pwx-altf')
    const observer = typeof MutationObserver === 'undefined' || !dot ? null : new MutationObserver(check)
    observer?.observe(dot!, { attributes: true, attributeFilter: ['style', 'class'] })
    window.addEventListener('resize', check)
    return () => { observer?.disconnect(); window.removeEventListener('resize', check) }
  }, [first, stacked])
  if (!first) return null
  const text = takeoutPinText(first)
  const more = entries.length - 1
  return <div ref={box} className={`pwx-takeout-pin${dodge ? ' dodge' : ''}${stacked ? ` stacked-${Math.min(2, stacked)}` : ''}`} role="status" aria-live="polite">
    <div className={`pwx-pin-card${first.awaiting ? ' due' : ''}`} role="button" tabIndex={0} aria-label={`${text.title}，${text.status}，点一下跳到外卖卡片`} onClick={() => onJump(first.messageId)} onKeyDown={(event) => { if (event.key === 'Enter') onJump(first.messageId) }}>
      <div className="pwx-pin-top"><span className="pwx-pin-text">{text.title}</span>{more > 0 && <em className="pwx-pin-more">+{more}</em>}</div>
      <div className="pwx-pin-row"><span className="pwx-pin-status">{first.awaiting ? '⏰ 已送达' : text.status}</span>
        {first.awaiting && <button type="button" className="pwx-pin-done" onClick={(event) => { event.stopPropagation(); onReceive(first.messageId) }}>确认收货</button>}</div>
      {first.awaiting && <small className="pwx-pin-hint">外卖已送达，还没确认收货</small>}
    </div>
  </div>
}
