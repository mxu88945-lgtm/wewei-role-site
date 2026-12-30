import { memo, useEffect, useRef, useState } from 'react'
import './phone-peek.css'
import {
  PEEK_APPS, PHONE_PEEK_EVENT, notePeekSeen, peekAgeLabel, peekCacheFresh, readPeekStore, setPeekTell, writePeekStore,
  type PeekApp, type PeekChat, type PeekData, type PeekStore,
} from './phonePeek'

export type PeekPhase = 'waiting' | 'loading'

/** v493 查 TA 的手机：仿手机桌面 + 几个 App。数据在 localStorage（weijing.phonePeek），生成交给 App（用这段私聊的渠道 / 模型）。 */
function PhonePeekImpl({ charId, name, avatar, contactAvatars, onGenerate, onClose }: {
  charId: string
  name: string
  avatar?: string
  /** 名字 → 头像（聊天、通话里认得出的人带头像）。 */
  contactAvatars: Record<string, string | undefined>
  /** 生成一份新的；返回字符串 = 失败原因（显示出来）。 */
  onGenerate: (onPhase: (phase: PeekPhase) => void) => Promise<string | void>
  onClose: () => void
}) {
  const [store, setStore] = useState<PeekStore>(readPeekStore)
  const [phase, setPhase] = useState<PeekPhase | ''>('')
  const [error, setError] = useState('')
  const [app, setApp] = useState<PeekApp | null>(null)
  const [chat, setChat] = useState<PeekChat | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const alive = useRef(true)
  const started = useRef(false)
  const entry = store.byChar[charId]
  const tell = Boolean(store.tell[charId])

  useEffect(() => {
    alive.current = true
    const sync = () => setStore(readPeekStore())
    window.addEventListener(PHONE_PEEK_EVENT, sync)
    return () => { alive.current = false; window.removeEventListener(PHONE_PEEK_EVENT, sync) }
  }, [])

  const generate = async () => {
    if (phase) return
    setError('')
    setPhase('loading')
    const result = await onGenerate((next) => { if (alive.current) setPhase(next) })
    if (!alive.current) return
    setPhase('')
    if (typeof result === 'string' && result) setError(result)
    setStore(readPeekStore())
  }

  // 一天内的缓存直接看；没有 / 过期就打开时生成一份。
  useEffect(() => {
    if (started.current) return
    started.current = true
    if (!peekCacheFresh(readPeekStore().byChar[charId], Date.now())) void generate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [charId])

  const toggleTell = () => { const next = setPeekTell(readPeekStore(), charId, !tell); writePeekStore(next); setStore(next) }
  const openApp = (key: PeekApp) => {
    setApp(key); setChat(null); setOpen(null)
    const live = readPeekStore()
    const next = notePeekSeen(live, charId, key, Date.now())
    if (next !== live) { writePeekStore(next); setStore(next) }
  }
  const back = () => { if (chat) { setChat(null); return } if (app) { setApp(null); setOpen(null); return } onClose() }
  const data = entry?.data
  const appMeta = PEEK_APPS.find((item) => item.key === app)
  const face = (who: string, size = 40) => {
    const src = who === name ? avatar : contactAvatars[who]
    return src ? <img className="ppk-face" style={{ width: size, height: size }} src={src} alt="" /> : <i className="ppk-face" style={{ width: size, height: size }}>{who.slice(-1) || '?'}</i>
  }

  return <div className="ppk-layer" role="dialog" aria-modal="true" aria-label={`${name}的手机`}>
    <header className="ppk-header">
      <button type="button" aria-label="返回" onClick={back}>‹</button>
      <strong>{chat ? chat.with : appMeta ? appMeta.label : `${name}的手机`}</strong>
      {!app ? <button type="button" className="ppk-refresh" aria-label="刷新（重新生成）" disabled={Boolean(phase)} onClick={() => void generate()}>↻</button> : <span />}
    </header>
    <div className="ppk-scroll">
      {!app && <div className="ppk-home">
        <div className="ppk-lock">
          {face(name, 64)}
          <b>{name}</b>
          {data?.status && <small>「{data.status}」</small>}
        </div>
        {phase && <p className="ppk-phase" role="status">{phase === 'waiting' ? `${name}正在回消息，等回完再偷偷解锁…` : '正在偷偷解锁…'}</p>}
        {error && !phase && <div className="ppk-error" role="alert"><span>{error}</span><button type="button" onClick={() => void generate()}>重试</button></div>}
        {data && <div className="ppk-grid">
          {PEEK_APPS.map((item) => {
            const count = countOf(data, item.key)
            return <button key={item.key} type="button" className="ppk-app" disabled={!count} onClick={() => openApp(item.key)} aria-label={`${item.label}${count ? `（${count}）` : '（空）'}`}>
              <i>{item.icon}</i><span>{item.label}</span>{count > 0 && <em>{count}</em>}
            </button>
          })}
        </div>}
        {entry && <p className="ppk-age">内容生成于 {peekAgeLabel(entry.at, Date.now())}{entry.model ? ` · ${entry.model}` : ''} · 一天内再打开还是这份，右上角 ↻ 重新生成</p>}
        <section className="ppk-tell">
          <div><strong>让 {name} 知道我查过</strong><small>{tell ? `开着：你翻过的 App，${name}下次在私聊里回你时会发现。` : `关着：${name}不会知道。`}</small></div>
          <button type="button" className={`switch ${tell ? 'on' : ''}`} role="switch" aria-checked={tell} aria-label={`让${name}知道我查过`} onClick={toggleTell}><span /></button>
        </section>
      </div>}
      {data && app === 'memos' && <div className="ppk-list">
        {data.memos.map((memo, index) => <button key={index} type="button" className={`ppk-memo${open === index ? ' open' : ''}`} onClick={() => setOpen(open === index ? null : index)}>
          <b>{memo.title || '无标题'}</b>
          <p>{memo.text}</p>
          {memo.time && <small>{memo.time}</small>}
        </button>)}
      </div>}
      {data && app === 'searches' && <div className="ppk-list ppk-rows">
        {data.searches.map((item, index) => <div key={index} className="ppk-row"><i>🔍</i><span>{item.q}</span>{item.time && <small>{item.time}</small>}</div>)}
      </div>}
      {data && app === 'shop' && <div className="ppk-list">
        {data.cart.length > 0 && <h4>购物车</h4>}
        {data.cart.map((item, index) => <div key={`c${index}`} className="ppk-goods"><i>🛍️</i><div><b>{item.name}</b>{item.note && <small>{item.note}</small>}</div>{item.price && <em>{item.price}</em>}</div>)}
        {data.orders.length > 0 && <h4>我的订单</h4>}
        {data.orders.map((item, index) => <div key={`o${index}`} className="ppk-goods"><i>📦</i><div><b>{item.name}</b>{(item.status || item.note) && <small>{[item.status, item.note].filter(Boolean).join(' · ')}</small>}</div>{item.price && <em>{item.price}</em>}</div>)}
      </div>}
      {data && app === 'photos' && <div className="ppk-photos">
        {data.photos.map((photo, index) => <button key={index} type="button" className={`ppk-photo${open === index ? ' open' : ''}`} style={{ background: photoTint(index) }} onClick={() => setOpen(open === index ? null : index)}>
          <p>{photo.desc}</p>
          {(photo.time || photo.album) && <small>{[photo.album, photo.time].filter(Boolean).join(' · ')}</small>}
        </button>)}
      </div>}
      {data && app === 'chats' && !chat && <div className="ppk-list ppk-rows">
        {data.chats.map((item, index) => <button key={index} type="button" className="ppk-chatrow" onClick={() => setChat(item)}>
          {face(item.with)}
          <div><b>{item.with}</b><small>{item.lines[item.lines.length - 1]?.text}</small></div>
          {item.time && <em>{item.time}</em>}
        </button>)}
      </div>}
      {chat && <div className="ppk-chat">
        {chat.lines.map((line, index) => <div key={index} className={`ppk-bubble-row${line.me ? ' me' : ''}`}>
          {face(line.me ? name : chat.with, 34)}
          <p className="ppk-bubble">{line.text}</p>
        </div>)}
      </div>}
      {data && app === 'calls' && <div className="ppk-list ppk-rows">
        {data.calls.map((call, index) => <div key={index} className={`ppk-row ppk-call${call.kind === '未接' ? ' missed' : ''}`}>
          <i>{call.kind === '呼出' ? '↗' : call.kind === '呼入' ? '↙' : '✕'}</i>
          <span>{call.with}<small>{call.kind}{call.duration && call.kind !== '未接' ? ` · ${call.duration}` : ''}</small></span>
          {call.time && <small>{call.time}</small>}
        </div>)}
      </div>}
    </div>
  </div>
}

function countOf(data: PeekData, key: PeekApp) {
  if (key === 'shop') return data.cart.length + data.orders.length
  return data[key].length
}

const TINTS = ['linear-gradient(135deg,#f3d9c9,#e7b9a5)', 'linear-gradient(135deg,#cfdde8,#a9c0d3)', 'linear-gradient(135deg,#dfe6cf,#b9c8a0)', 'linear-gradient(135deg,#e6d6ea,#c7aed0)', 'linear-gradient(135deg,#f1e6c8,#dcc796)', 'linear-gradient(135deg,#d6e4e1,#a7c4bf)']
const photoTint = (index: number) => TINTS[index % TINTS.length]

export const PhonePeek = memo(PhonePeekImpl)
