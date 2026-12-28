import { useState } from 'react'
import { POLL_DEFAULT_OPTIONS, POLL_MAX_OPTIONS, pollTally, type PhonePoll } from './phonePoll'

/** v481「＋」→ 投票：问题 + 选项（默认 同意 / 反对）。 */
export function PollSheet({ onSend, onClose }: { onSend: (question: string, options: string[]) => void; onClose: () => void }) {
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState<string[]>(POLL_DEFAULT_OPTIONS)
  const filled = options.map((item) => item.trim()).filter(Boolean)
  const ready = Boolean(question.trim()) && new Set(filled).size >= 2
  const setAt = (index: number, value: string) => setOptions((list) => list.map((item, at) => at === index ? value.slice(0, 16) : item))
  return <div className="red-packet-layer poll-layer" role="dialog" aria-modal="true" aria-label="发起投票">
    <header><button type="button" aria-label="返回" onClick={onClose}>‹</button><strong>发起投票</strong><span /></header>
    <div className="poll-scroll">
      <label className="red-packet-field red-packet-note"><input value={question} maxLength={60} onChange={(event) => setQuestion(event.target.value)} placeholder="投什么？例如：要不要解散群" /></label>
      <div className="poll-options">
        {options.map((item, index) => <div key={index} className="poll-option-row"><input value={item} maxLength={16} onChange={(event) => setAt(index, event.target.value)} placeholder={`选项 ${index + 1}`} />{options.length > 2 && <button type="button" aria-label={`删掉选项 ${index + 1}`} onClick={() => setOptions((list) => list.filter((_, at) => at !== index))}>×</button>}</div>)}
        {options.length < POLL_MAX_OPTIONS && <button type="button" className="poll-add" onClick={() => setOptions((list) => [...list, ''])}>＋ 加一个选项</button>}
      </div>
      <p className="poll-tip">群友会各自按性格投一票、说句理由。只是投票，结果不会自动执行。</p>
    </div>
    <footer className="poll-bar"><button type="button" className="red-packet-submit" disabled={!ready} onClick={() => onSend(question.trim(), filled)}>发起投票</button></footer>
  </div>
}

/** 群里的投票卡：选项、票数条、谁投了什么（带理由）；她没投时点选项投。 */
export function PollCard({ poll, nameOf, onVote }: { poll: PhonePoll; nameOf: (id: string) => string; onVote?: (option: number) => void }) {
  const tally = pollTally(poll)
  const mine = poll.votes.user
  const canVote = Boolean(onVote) && !mine && !poll.closed && poll.voters.includes('user')
  const waiting = poll.voters.filter((id) => !poll.votes[id] && !poll.missed?.includes(id) && id !== 'user')
  return <div className={`poll-card${poll.closed ? ' done' : ''}`} aria-label={`投票：${poll.question}`}>
    <div className="poll-card-head"><span aria-hidden="true">🗳️</span><strong>{poll.question}</strong></div>
    <ul className="poll-card-options">{poll.options.map((item, index) => {
      const count = tally.counts[index]
      const width = tally.total ? Math.round((count / tally.total) * 100) : 0
      const who = Object.entries(poll.votes).filter(([, vote]) => vote.option === index)
      const win = poll.closed && tally.winners.length === 1 && tally.winners[0] === item
      return <li key={index} className={`${mine?.option === index ? 'mine' : ''}${win ? ' win' : ''}`}>
        <button type="button" disabled={!canVote} onClick={() => onVote?.(index)}><span className="poll-bar-fill" style={{ width: `${width}%` }} /><span className="poll-label">{item}{win ? ' 👑' : ''}</span><b>{count}</b></button>
        {who.length > 0 && <div className="poll-who">{who.map(([id, vote]) => <small key={id}>{nameOf(id)}{vote.reason ? `：${vote.reason}` : ''}</small>)}</div>}
      </li>
    })}</ul>
    <div className="poll-card-foot">{poll.closed ? `已结束 · ${tally.total} 人投票` : canVote ? '点选项投你的一票' : waiting.length ? `等 ${waiting.slice(0, 3).map(nameOf).join('、')}${waiting.length > 3 ? ` 等 ${waiting.length} 人` : ''} 投票…` : '等你投票'}</div>
  </div>
}
