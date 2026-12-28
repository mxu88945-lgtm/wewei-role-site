import { useEffect, useState } from 'react'
import type { Character } from './characterCard'
import { PHONE_POINTS_EVENT, addPoints, readPoints, writePoints, type PointsState } from './phonePoints'

export default function PhonePointsCard({ members }: { members: Character[] }) {
  const [state, setState] = useState<PointsState>(readPoints)
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState('')
  const [mine, setMine] = useState('')
  useEffect(() => {
    const sync = () => setState(readPoints())
    window.addEventListener(PHONE_POINTS_EVENT, sync)
    return () => window.removeEventListener(PHONE_POINTS_EVENT, sync)
  }, [])
  if (!members.length) return null
  const nameOf = (id: string) => id === 'user' ? '我' : members.find((item) => item.id === id)?.name || '已离开的角色'
  // v470 她自己的积分（锄大地输赢用），可以直接改成任意数
  const setMyPoints = () => { const value = Math.round(Number(mine)); if (!Number.isFinite(value)) return; const next = addPoints(state, 'user', value - (state.balances.user || 0), '自己设定', Date.now()); setState(next); writePoints(next); setMine('') }
  const ranking = [...members].sort((a, b) => (state.balances[b.id] || 0) - (state.balances[a.id] || 0))
  const top = ranking[0]
  const judge = (id: string, delta: number) => { const next = addPoints(state, id, delta, '造物主裁决', Date.now()); setState(next); writePoints(next) }
  return <section className="phone-web-settings">
    <button type="button" className="phone-web-row" onClick={() => setOpen(!open)}><span>⚖️ 服刑积分</span><small>{top ? `榜首 ${top.name} ${state.balances[top.id] || 0} 分 · 点开裁决` : ''}</small></button>
    {open && <div className="phone-web-form phone-points">
      <div className="phone-points-mine"><span>我的积分 <em>{state.balances.user || 0}</em></span><input inputMode="numeric" placeholder="改成…" value={mine} onChange={(event) => setMine(event.target.value.replace(/[^\d-]/g, '').slice(0, 9))} /><button type="button" disabled={!mine || mine === '-'} onClick={setMyPoints}>设定</button></div>
      {ranking.map((member, index) => <div key={member.id} className="phone-points-row">
        <button type="button" className="phone-points-name" onClick={() => setPicked(picked === member.id ? '' : member.id)}><b>{index + 1}</b>{member.name}<em>{state.balances[member.id] || 0}</em></button>
        {picked === member.id && <div className="phone-points-judge">{[-20, -5, 5, 10].map((delta) => <button key={delta} type="button" className={delta < 0 ? 'minus' : ''} onClick={() => judge(member.id, delta)}>{delta > 0 ? '+' : ''}{delta}</button>)}</div>}
      </div>)}
      <p>每天第一次发言自动签到 +10；完成剧本要求、认错守规矩可以自报加分（催你吃饭不算），被抓包扣分。积分拿去「商店」花。点名字可以亲自加减分。</p>
      {state.log.length > 0 && <div className="phone-points-log">{state.log.slice(-8).reverse().map((entry, index) => <span key={`${entry.at}-${index}`}>{nameOf(entry.id)} {entry.delta > 0 ? '+' : ''}{entry.delta}｜{entry.reason}</span>)}</div>}
    </div>}
  </section>
}
