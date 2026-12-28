import { useEffect, useState } from 'react'
import { PhoneGameChat, type GameChatLine } from './PhoneGameChat'
import { UNDERCOVER_MAX, UNDERCOVER_MIN, aliveSeats, describingSeat, hasVoted, isSpy, stageClues, stageVotes, undercoverScores, undercoverSpyCount, undercoverVoters, userSeatOf, voteCandidates, type UndercoverState } from './undercover'
import { swallowGhostClick } from './ghostClick'
import './phone-undercover.css'

/** 会让面板消失的按钮：触屏 pointerup 直接执行，并吞掉 iOS 随后补的 click（同锄大地）。 */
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

/** v473 开局：从群友里挑 3–7 个，她默认也上桌（可以勾掉只当主持）。总人数 4–8。 */
export function PhoneUndercoverSetup({ members, onStart, onClose }: { members: Member[]; onStart: (ids: string[], withMe: boolean) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<string[]>(() => members.slice(0, Math.min(4, members.length)).map((member) => member.id))
  const [withMe, setWithMe] = useState(true)
  const total = picked.length + (withMe ? 1 : 0)
  const maxBots = withMe ? UNDERCOVER_MAX - 1 : UNDERCOVER_MAX
  const toggle = (id: string) => setPicked((list) => list.includes(id) ? list.filter((item) => item !== id) : list.length >= maxBots ? [...list.slice(1), id] : [...list, id])
  const ok = picked.length >= 3 && picked.length <= 7 && total >= UNDERCOVER_MIN && total <= UNDERCOVER_MAX
  return <div className="red-packet-layer phone-games-layer uc-setup" role="dialog" aria-modal="true" aria-label="谁是卧底开局">
    <header><button type="button" aria-label="关闭" onClick={onClose}>‹</button><strong>谁是卧底</strong><span /></header>
    <div className="phone-games-body">
      <p className="phone-game-intro">每人私下拿到一个词，平民的词一样，卧底的词相近但不同。每轮按顺序一人一句描述，然后投票，把卧底投出去。7 人以上 2 个卧底。</p>
      {members.length < 3 ? <p className="uc-setup-warn" role="status">群里要有 3 个群友才能开一局，现在只有 {members.length} 个。</p> : <>
        <label className="uc-me"><input type="checkbox" checked={withMe} onChange={() => { setWithMe((value) => !value); if (withMe === false && picked.length > UNDERCOVER_MAX - 1) setPicked((list) => list.slice(0, UNDERCOVER_MAX - 1)) }} />我也上桌（勾掉就只当主持围观）</label>
        <fieldset className="phone-game-people"><legend>挑 3–7 个群友 · 已选 {picked.length} · 共 {total} 人{total >= 7 ? ' · 2 个卧底' : ''}</legend><div>{members.map((member) => <label key={member.id}><input type="checkbox" checked={picked.includes(member.id)} onChange={() => toggle(member.id)} />{member.avatar ? <img className="uc-mini-avatar" src={member.avatar} alt="" /> : null}{member.name}</label>)}</div></fieldset>
        <button type="button" className="phone-game-play" disabled={!ok} onClick={() => onStart(picked, withMe)}>发词开局</button>
        <small className="phone-game-foot">{ok ? `${undercoverSpyCount(total)} 个卧底；没上桌的群友在旁边围观，看不到任何人的词` : '总人数要 4–8 人'}</small>
      </>}
    </div>
  </div>
}

function Avatar({ name, avatar }: { name: string; avatar?: string }) {
  return avatar ? <img className="uc-avatar" src={avatar} alt="" /> : <span className="uc-avatar">{name.slice(-1)}</span>
}

/** v473 面板：盖在群聊上，可收起成横幅。 */
export function PhoneUndercoverTable({ state, userName, userAvatar, onVote, onDescribe, onMinimize, onQuit, onAgain, onClose, chat = [] }: {
  state: UndercoverState
  userName: string
  userAvatar?: string
  onVote: (seat: number) => void
  /** 轮到她描述：收起面板、聚焦输入框 */
  onDescribe: () => void
  onMinimize: () => void
  onQuit: () => void
  onAgain: () => void
  onClose: () => void
  /** v478 最近几句群聊 */
  chat?: GameChatLine[]
}) {
  const [showWord, setShowWord] = useState(false)
  const [quitArmed, setQuitArmed] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  useEffect(() => { if (!quitArmed) return; const timer = window.setTimeout(() => setQuitArmed(false), 3000); return () => window.clearTimeout(timer) }, [quitArmed])
  const me = userSeatOf(state)
  const host = me < 0
  const finished = state.phase === 'over'
  const nameAt = (seat: number) => seat === me ? userName : state.seats[seat]?.name || '某人'
  const speaking = describingSeat(state)
  const voters = undercoverVoters(state)
  const votes = stageVotes(state)
  const myVoteOpen = !finished && state.phase === 'vote' && me >= 0 && voters.includes(me) && !hasVoted(state, me)
  const candidates = myVoteOpen ? voteCandidates(state, me) : []
  const clues = stageClues(state)
  const clueOf = (seat: number) => {
    const list = clues.filter((clue) => clue.seat === seat)
    return list.length ? list.map((clue) => clue.text).join(' / ') : ''
  }
  const scores = undercoverScores(state)
  const status = finished ? (state.winner === 'civilian' ? '平民赢了' : '卧底赢了')
    : state.phase === 'describe' ? (speaking === me ? '轮到你描述' : `轮到 ${nameAt(speaking)} 描述…`)
      : myVoteOpen ? '投票：点一个你觉得是卧底的人' : `投票中 · 已投 ${votes.length}/${voters.length}`
  const pastRounds = [...new Set(state.clues.map((clue) => clue.round))].filter((round) => round < state.round || finished).sort((a, b) => a - b)
  return <div className="uc-layer" role="dialog" aria-modal="true" aria-label="谁是卧底">
    <header className="uc-top">
      <button type="button" className="uc-top-btn" aria-label="收起，回群聊" {...closeTap(onMinimize)}>收起</button>
      <strong>谁是卧底</strong>
      {!finished ? <button type="button" className={`uc-top-btn${quitArmed ? ' warn' : ''}`} {...closeTap(() => { if (quitArmed) onQuit(); else setQuitArmed(true) })}>{quitArmed ? '再点散局' : '散局'}</button> : <span />}
    </header>
    <PhoneGameChat lines={chat} />
    <section className="uc-word" aria-label="我的词">
      {host ? <button type="button" className={`uc-word-card${showWord ? ' open' : ''}`} onClick={() => setShowWord((value) => !value)}>
        {showWord ? <><small>主持视角</small><b>平民「{state.civilianWord}」 · 卧底「{state.spyWord}」</b><small>卧底：{state.spies.map(nameAt).join('、')}</small></> : <><small>你是主持，围观中</small><b>点一下看底牌</b></>}
      </button> : <button type="button" className={`uc-word-card${showWord ? ' open' : ''}`} onClick={() => setShowWord((value) => !value)} aria-label={showWord ? '点一下藏起我的词' : '点一下看我的词'}>
        {showWord || finished ? <><small>你的词</small><b>{state.words[me]}</b>{finished ? <small>你是{isSpy(state, me) ? '卧底' : '平民'}</small> : <small>点一下藏起来</small>}</> : <><small>防偷看</small><b>点一下看我的词</b></>}
      </button>}
    </section>
    <p className={`uc-status${speaking === me && !finished ? ' mine' : ''}`} role="status">{finished ? '' : `第 ${state.round} 轮${state.retry ? ' · 平票加赛' : ''} · `}{status}</p>
    {speaking === me && !finished && <button type="button" className="uc-btn primary" {...closeTap(onDescribe)}>去群里说一句描述</button>}
    <ul className="uc-players" aria-label="玩家">
      {state.seats.map((seat, index) => {
        const out = state.out.includes(index)
        const turn = !finished && state.phase === 'describe' && speaking === index
        const clue = clueOf(index)
        const canPick = candidates.includes(index)
        return <li key={seat.id} className={`uc-player${out ? ' out' : ''}${turn ? ' turn' : ''}${finished && isSpy(state, index) ? ' spy' : ''}`}>
          <Avatar name={nameAt(index)} avatar={index === me ? userAvatar : seat.avatar} />
          <div className="uc-player-main">
            <span className="uc-player-name">{nameAt(index)}{index === me ? '（你）' : ''}{out && <em className="uc-tag">{isSpy(state, index) ? '出局·卧底' : '出局·平民'}</em>}{finished && !out && <em className="uc-tag">{isSpy(state, index) ? '卧底' : '平民'}</em>}</span>
            <span className="uc-player-clue">{finished ? `词「${state.words[index]}」 ${scores[index] > 0 ? '+' : ''}${scores[index]}` : clue ? `「${clue}」` : turn ? '描述中…' : out ? '' : '还没说'}</span>
          </div>
          {!finished && state.phase === 'vote' && !out && hasVoted(state, index) && <i className="uc-voted">已投</i>}
          {canPick && <button type="button" className="uc-btn vote" onClick={() => onVote(index)}>投他</button>}
        </li>
      })}
    </ul>
    {state.phase === 'vote' && !finished && (host || (me >= 0 && state.out.includes(me))) && <p className="uc-note">{host ? '你是主持，不投票' : '你已出局，不投票'}，等大家投完</p>}
    {pastRounds.length > 0 && <section className="uc-history">
      <button type="button" className="uc-history-toggle" onClick={() => setHistoryOpen((value) => !value)}>{historyOpen ? '收起之前的描述' : `看之前的描述（${pastRounds.length} 轮）`}</button>
      {historyOpen && <ol>{pastRounds.map((round) => <li key={round}><b>第 {round} 轮</b>{state.clues.filter((clue) => clue.round === round).map((clue, i) => <span key={i}>{nameAt(clue.seat)}{clue.retry ? '（加赛）' : ''}：{clue.text}</span>)}</li>)}</ol>}
    </section>}
    {finished ? <section className="uc-result" aria-label="结算">
      <strong>{state.winner === 'civilian' ? '🎉 平民赢了' : '🕵️ 卧底赢了'}{me >= 0 ? ((state.winner === 'spy') === isSpy(state, me) ? ' · 你赢了' : ' · 你输了') : ''}</strong>
      <span>平民词「{state.civilianWord}」 · 卧底词「{state.spyWord}」</span>
      <div className="uc-actions"><button type="button" className="uc-btn ghost" {...closeTap(onClose)}>回群聊</button><button type="button" className="uc-btn primary" onClick={onAgain}>再来一局</button></div>
    </section> : <div className="uc-actions"><button type="button" className="uc-btn ghost" {...closeTap(onMinimize)}>先收起</button></div>}
    <small className="uc-foot">存活 {aliveSeats(state).length} 人 · {state.spies.length} 个卧底</small>
  </div>
}

/** 收起后群聊顶上那条横幅。 */
export function PhoneUndercoverBanner({ state, userName, stacked, onOpen }: { state: UndercoverState; userName: string; stacked?: boolean; onOpen: () => void }) {
  const me = userSeatOf(state)
  const finished = state.phase === 'over'
  const speaking = describingSeat(state)
  const mine = !finished && ((state.phase === 'describe' && speaking === me && me >= 0) || (state.phase === 'vote' && me >= 0 && undercoverVoters(state).includes(me) && !hasVoted(state, me)))
  const nameAt = (seat: number) => seat === me ? userName : state.seats[seat]?.name || '某人'
  const line = finished ? `${state.winner === 'civilian' ? '平民' : '卧底'}赢了 · 点开看结算`
    : state.phase === 'describe' ? (speaking === me ? `第 ${state.round} 轮 · 轮到你描述，直接在群里发一句` : `第 ${state.round} 轮 · 轮到 ${nameAt(speaking)} 描述`)
      : mine ? `第 ${state.round} 轮 · 投票了，点开投` : `第 ${state.round} 轮 · 投票中`
  return <button type="button" className={`pwx-uc-banner${stacked ? ' stacked' : ''}${mine ? ' mine' : ''}`} aria-label="谁是卧底进行中，点开面板" {...closeTap(onOpen)}>
    <span className="pwx-uc-badge">🕵️ 谁是卧底</span>
    <span className="pwx-uc-line">{line}</span>
    <b aria-hidden="true">›</b>
  </button>
}
