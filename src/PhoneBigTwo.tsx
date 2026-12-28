import { useEffect, useMemo, useState } from 'react'
import { BIG_TWO_SUITS, BIG_TWO_TYPE_NAMES, DIAMOND_THREE, bigTwoPay, bigTwoSettleScores, cardFace, classifyCards, isRedCard, playableCombos, randomBigTwoPenalty, sortHand, suitOf, type BigTwoChoice, type BigTwoState } from './bigTwo'
import { swallowGhostClick } from './ghostClick'
import './phone-bigtwo.css'
import { PhoneGameChat, type GameChatLine } from './PhoneGameChat'

/** 会让牌桌消失的按钮（收起 / 回群聊 / 散局）：触屏 pointerup 直接执行，并吞掉 iOS 随后补的 click（不然落到底下群聊的按钮上）。 */
let closeTapUntil = 0
const closeTap = (action: () => void) => ({
  onPointerUp: (event: React.PointerEvent) => {
    if (event.pointerType !== 'touch') return
    event.preventDefault(); event.stopPropagation(); swallowGhostClick()
    closeTapUntil = Date.now() + 500
    action()
  },
  onClick: (event: React.MouseEvent) => { event.stopPropagation(); if (Date.now() < closeTapUntil) return; action() },
})

type Member = { id: string; name: string; avatar?: string }

/** v468 开局前：从群成员里挑 3 个上桌。 */
export function PhoneBigTwoSetup({ members, onStart, onClose }: { members: Member[]; onStart: (ids: string[]) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<string[]>(() => members.slice(0, 3).map((member) => member.id))
  const toggle = (id: string) => setPicked((list) => list.includes(id) ? list.filter((item) => item !== id) : list.length >= 3 ? [...list.slice(1), id] : [...list, id])
  return <div className="red-packet-layer phone-games-layer bt-setup" role="dialog" aria-modal="true" aria-label="锄大地开局">
    <header><button type="button" aria-label="关闭" onClick={onClose}>‹</button><strong>锄大地</strong><span /></header>
    <div className="phone-games-body">
      <p className="phone-game-intro">四个人一桌，每人 13 张。方块 3 先出，2 最大；花色 方块＜梅花＜红桃＜黑桃。先出完的赢。</p>
      {members.length < 3 ? <p className="bt-setup-warn" role="status">群里要有 3 个群友才能开一桌，现在只有 {members.length} 个。</p> : <>
        <fieldset className="phone-game-people"><legend>挑 3 个人上桌 · 已选 {picked.length}/3</legend><div>{members.map((member) => <label key={member.id}><input type="checkbox" checked={picked.includes(member.id)} onChange={() => toggle(member.id)} />{member.avatar ? <img className="bt-mini-avatar" src={member.avatar} alt="" /> : null}{member.name}</label>)}</div></fieldset>
        <button type="button" className="phone-game-play" disabled={picked.length !== 3} onClick={() => onStart(picked)}>发牌开打</button>
        <small className="phone-game-foot">没上桌的群友在旁边围观，会起哄</small>
      </>}
    </div>
  </div>
}

function CardFace({ card, small = false }: { card: number; small?: boolean }) {
  return <span className={`bt-face${isRedCard(card) ? ' red' : ''}${small ? ' small' : ''}`} aria-label={`${['方块', '梅花', '红桃', '黑桃'][suitOf(card)]}${cardFace(card)}`}>
    <b>{cardFace(card)}</b><i>{BIG_TWO_SUITS[suitOf(card)]}</i>
  </span>
}

function Avatar({ name, avatar }: { name: string; avatar?: string }) {
  return avatar ? <img className="bt-avatar" src={avatar} alt="" /> : <span className="bt-avatar">{name.slice(-1)}</span>
}

/** v468 牌桌：盖在群聊上。上面三家、中间桌面、下面她的手牌。 */
export function PhoneBigTwoTable({ state, userName, userAvatar, onPlay, onPass, onMinimize, onQuit, onAgain, onClose, onPenalty, onChoose, chat = [] }: {
  state: BigTwoState
  userName: string
  userAvatar?: string
  /** 返回不合法的原因；null = 出了 */
  onPlay: (cards: number[]) => string | null
  onPass: () => string | null
  onMinimize: () => void
  onQuit: () => void
  onAgain: () => void
  onClose: () => void
  /** v471 她赢了出惩罚（'' = 不罚直接扣分） */
  onPenalty?: (text: string) => void
  /** v471 她输了二选一 */
  onChoose?: (choice: BigTwoChoice) => void
  /** v478 最近几句群聊 */
  chat?: GameChatLine[]
}) {
  const [penaltyDraft, setPenaltyDraft] = useState('')
  const [selected, setSelected] = useState<number[]>([])
  const [mode, setMode] = useState<'rank' | 'suit'>('rank')
  const [hintAt, setHintAt] = useState(0)
  const [tip, setTip] = useState('')
  const [quitArmed, setQuitArmed] = useState(false)
  const hand = state.hands[0]
  const myTurn = state.turn === 0 && state.winner === undefined
  const shown = useMemo(() => sortHand(hand, mode), [hand, mode])
  // 手牌变了（出掉了）就把已选里没了的去掉；轮次变了重置提示。
  useEffect(() => { setSelected((list) => list.filter((card) => hand.includes(card))) }, [hand])
  useEffect(() => { setHintAt(0) }, [state.plays])
  useEffect(() => { if (!tip) return; const timer = window.setTimeout(() => setTip(''), 2200); return () => window.clearTimeout(timer) }, [tip])
  useEffect(() => { if (!quitArmed) return; const timer = window.setTimeout(() => setQuitArmed(false), 3000); return () => window.clearTimeout(timer) }, [quitArmed])
  const nameAt = (seat: number) => seat === 0 ? userName : state.seats[seat]?.name || '某人'
  const passedSeats = state.table && state.passes ? state.log.slice(-state.passes).filter((action) => !action.cards.length).map((action) => action.seat) : []
  const toggle = (card: number) => setSelected((list) => list.includes(card) ? list.filter((item) => item !== card) : [...list, card])
  const play = () => { const error = onPlay(selected); if (error) setTip(error); else setSelected([]) }
  const pass = () => { const error = onPass(); if (error) setTip(error); else setSelected([]) }
  const hint = () => {
    if (!myTurn) { setTip('还没轮到你'); return }
    const options = playableCombos(state, 0)
    if (!options.length) { setTip('没有压得过的，点「不要」'); return }
    setSelected(options[hintAt % options.length].cards)
    setHintAt((value) => value + 1)
  }
  const tableCombo = state.table ? classifyCards(state.table.cards) : null
  const last = state.log[state.log.length - 1]
  const cols = Math.max(1, shown.length)
  const finished = state.winner !== undefined
  const settleScores = bigTwoSettleScores(state)
  return <div className="bt-layer" role="dialog" aria-modal="true" aria-label="锄大地牌桌">
    <header className="bt-top">
      <button type="button" className="bt-top-btn" aria-label="收起牌桌，回群聊" {...closeTap(onMinimize)}>收起</button>
      <strong>锄大地</strong>
      {!finished && <button type="button" className={`bt-top-btn${quitArmed ? ' warn' : ''}`} {...closeTap(() => { if (quitArmed) onQuit(); else setQuitArmed(true) })}>{quitArmed ? '再点散局' : '散局'}</button>}
      {finished && <span className="bt-top-gap" />}
    </header>
    <PhoneGameChat lines={chat} />
    <section className="bt-opponents" aria-label="对手">
      {[3, 2, 1].map((seat) => {
        const count = state.hands[seat].length
        return <div key={seat} className={`bt-seat${state.turn === seat && !finished ? ' turn' : ''}${state.winner === seat ? ' win' : ''}`}>
          <Avatar name={state.seats[seat].name} avatar={state.seats[seat].avatar} />
          <span className="bt-seat-name">{state.seats[seat].name}</span>
          <span className="bt-seat-pos">{seat === 1 ? '下家' : seat === 2 ? '对家' : '上家'}</span>
          <span className={`bt-seat-count${count === 1 ? ' one' : ''}`}>{count === 1 && !finished ? '报单 1 张' : `剩 ${count} 张`}</span>
          {passedSeats.includes(seat) && <em className="bt-pass">不要</em>}
          {state.turn === seat && !finished && <em className="bt-thinking">出牌中…</em>}
        </div>
      })}
    </section>
    <section className="bt-table" aria-label="桌面">
      {state.table ? <>
        <span className="bt-table-who">{nameAt(state.table.seat)} · {tableCombo ? BIG_TWO_TYPE_NAMES[tableCombo.type] : ''}</span>
        <div className="bt-table-cards">{state.table.cards.map((card) => <CardFace key={card} card={card} small />)}</div>
      </> : <span className="bt-table-empty">{finished ? '' : !state.opened ? `${nameAt(state.turn)} 拿着方块 3，先出` : `${nameAt(state.turn)} 自由出`}</span>}
      {last && !finished && <span className="bt-last">{nameAt(last.seat)}{last.cards.length ? ` 出了 ${last.cards.length} 张` : ' 不要'}</span>}
      {passedSeats.includes(0) && <em className="bt-pass me">你：不要</em>}
    </section>
    {finished ? <section className="bt-result" aria-label="结算">
      <strong>{state.winner === 0 ? '🎉 你赢了！' : `${nameAt(state.winner!)} 先出完，赢了`}</strong>
      <ul>{state.seats.map((_, seat) => <li key={seat} className={seat === state.winner ? 'win' : ''}><span>{nameAt(seat)}</span><b>{seat === state.winner ? `出完${state.settled ? ` +${settleScores[seat]}` : ''}` : `剩 ${state.hands[seat].length} 张${state.settled ? (state.choices?.[seat] === 'dare' ? ' · 认罚' : ` · ${settleScores[seat]}`) : state.choices?.[seat] === 'dare' ? ' · 认罚' : state.choices?.[seat] === 'pay' ? ` · 扣 ${bigTwoPay(state, seat)}` : ''}`}</b></li>)}</ul>
      {state.penalty === undefined && state.winner === 0 && <div className="bt-penalty">
        <span>给输家出个惩罚，他们可以二选一：照做，或者按剩牌扣分</span>
        <textarea rows={2} maxLength={120} value={penaltyDraft} placeholder="比如：发语音叫我一声姐姐" onChange={(event) => setPenaltyDraft(event.target.value)} />
        <div className="bt-actions"><button type="button" className="bt-btn ghost" onClick={() => setPenaltyDraft(randomBigTwoPenalty())}>🎲 随机</button><button type="button" className="bt-btn ghost" onClick={() => onPenalty?.('')}>不罚，扣分</button><button type="button" className="bt-btn primary" disabled={!penaltyDraft.trim()} onClick={() => onPenalty?.(penaltyDraft)}>出惩罚</button></div>
      </div>}
      {state.penalty === undefined && state.winner !== 0 && <p className="bt-penalty-wait" role="status">{nameAt(state.winner!)} 正在想惩罚…</p>}
      {Boolean(state.penalty) && <p className="bt-penalty-text">🎯 {nameAt(state.winner!)} 的惩罚：「{state.penalty}」</p>}
      {state.penalty !== undefined && state.winner !== 0 && state.choices && !state.choices[0] && <div className="bt-penalty">
        <span>二选一：</span>
        <div className="bt-actions"><button type="button" className="bt-btn ghost" onClick={() => onChoose?.('pay')}>扣 {bigTwoPay(state, 0)} 分</button><button type="button" className="bt-btn primary" onClick={() => onChoose?.('dare')}>认罚照做</button></div>
      </div>}
      {state.settled && state.winner !== 0 && state.choices?.[0] === 'dare' && <p className="bt-penalty-wait">回群里兑现吧🌚</p>}
      <div className="bt-actions">{state.settled ? <><button type="button" className="bt-btn ghost" {...closeTap(onClose)}>回群聊</button><button type="button" className="bt-btn primary" onClick={onAgain}>再来一局</button></> : <button type="button" className="bt-btn ghost" {...closeTap(onMinimize)}>先收起</button>}</div>
    </section> : <section className="bt-me" aria-label="你的手牌">
      <div className="bt-me-head"><Avatar name={userName} avatar={userAvatar} /><span>{myTurn ? (state.opened ? (state.table ? '轮到你了，压还是不要？' : '轮到你，自由出') : '你先出，要带方块 3') : `等 ${nameAt(state.turn)} 出牌…`}</span><b>{hand.length} 张</b></div>
      {tip && <p className="bt-tip" role="status">{tip}</p>}
      <div className="bt-hand" style={{ gridTemplateColumns: cols > 1 ? `repeat(${cols - 1}, minmax(0, 36px)) 52px` : '52px' }}>
        {shown.map((card) => <button key={card} type="button" className={`bt-card${selected.includes(card) ? ' up' : ''}${card === DIAMOND_THREE && !state.opened ? ' must' : ''}`} aria-pressed={selected.includes(card)} onClick={() => toggle(card)}><CardFace card={card} /></button>)}
      </div>
      <div className="bt-actions">
        <button type="button" className="bt-btn ghost" onClick={() => { setMode((value) => value === 'rank' ? 'suit' : 'rank'); setTip(mode === 'rank' ? '按花色排' : '按点数排') }}>理牌</button>
        <button type="button" className="bt-btn ghost" onClick={hint} disabled={!myTurn}>提示</button>
        <button type="button" className="bt-btn ghost" onClick={pass} disabled={!myTurn || !state.table}>不要</button>
        <button type="button" className="bt-btn primary" onClick={play} disabled={!myTurn || !selected.length}>出牌</button>
      </div>
    </section>}
  </div>
}

/** 收起后群聊顶上那条横幅，点一下回牌桌。 */
export function PhoneBigTwoBanner({ state, userName, stacked, onOpen }: { state: BigTwoState; userName: string; stacked?: boolean; onOpen: () => void }) {
  const finished = state.winner !== undefined
  const who = state.turn === 0 ? '轮到你了' : `轮到 ${state.seats[state.turn]?.name || '某人'}`
  return <button type="button" className={`pwx-bigtwo-banner${stacked ? ' stacked' : ''}${state.turn === 0 && !finished ? ' mine' : ''}`} aria-label="锄大地进行中，点开回到牌桌" {...closeTap(onOpen)}>
    <span className="pwx-bigtwo-badge">🃏 锄大地</span>
    <span className="pwx-bigtwo-line">{finished ? (!state.settled && state.winner === 0 && state.penalty === undefined ? '你赢了 · 点开出惩罚' : !state.settled && state.penalty !== undefined && state.winner !== 0 && !state.choices?.[0] ? `${state.seats[state.winner!]?.name} 罚你 · 点开二选一` : `${state.winner === 0 ? userName : state.seats[state.winner!]?.name} 赢了 · 点开看结算`) : `${who} · 你剩 ${state.hands[0].length} 张`}</span>
    <b aria-hidden="true">›</b>
  </button>
}
