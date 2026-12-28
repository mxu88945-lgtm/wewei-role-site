/** v481 小手机群投票：她在「＋」→ 投票 发起（问题 + 2–6 个选项），群友各自用自己的渠道和人设投一票、附一句理由，她点卡片投自己的。只是投票，不会自动执行（比如「解散群」通过了也不会真的解散）。 */
export type PollVote = { option: number; reason?: string }
export type PhonePoll = { id: string; question: string; options: string[]; votes: Record<string, PollVote>; /** 投不了的群友（渠道没配好 / 超时）。 */ missed?: string[]; voters: string[]; /** 投票人名字快照（含 'user' = 她）。 */ names: Record<string, string>; at: number; closed?: boolean }

export const POLL_DEFAULT_OPTIONS = ['同意', '反对']
export const POLL_MAX_OPTIONS = 6

export function createPoll(input: { question: string; options: string[]; voters: string[]; names: Record<string, string>; at: number; id?: string }): PhonePoll | null {
  const question = input.question.trim().slice(0, 60)
  const options = [...new Set(input.options.map((item) => item.trim().slice(0, 16)).filter(Boolean))].slice(0, POLL_MAX_OPTIONS)
  if (!question || options.length < 2) return null
  return { id: input.id || `poll-${input.at.toString(36)}`, question, options, votes: {}, voters: [...new Set(input.voters)], names: input.names, at: input.at }
}

/** 所有人（含她）都投了或投不了就收票。 */
export function castPollVote(poll: PhonePoll, voterId: string, vote: PollVote | null): PhonePoll {
  if (poll.closed || !poll.voters.includes(voterId) || poll.votes[voterId] || poll.missed?.includes(voterId)) return poll
  const next: PhonePoll = vote && vote.option >= 0 && vote.option < poll.options.length
    ? { ...poll, votes: { ...poll.votes, [voterId]: { option: vote.option, ...(vote.reason ? { reason: vote.reason.slice(0, 40) } : {}) } } }
    : { ...poll, missed: [...(poll.missed || []), voterId] }
  const done = next.voters.every((id) => next.votes[id] || next.missed?.includes(id))
  return done ? { ...next, closed: true } : next
}

export const closePoll = (poll: PhonePoll): PhonePoll => poll.closed ? poll : { ...poll, closed: true }

export function pollTally(poll: PhonePoll) {
  const counts = poll.options.map(() => 0)
  Object.values(poll.votes).forEach((vote) => { counts[vote.option] += 1 })
  const top = Math.max(0, ...counts)
  const winners = top > 0 ? poll.options.filter((_, index) => counts[index] === top) : []
  return { counts, winners, total: Object.keys(poll.votes).length }
}

export function buildPollPrompt(poll: PhonePoll, ctx: { name: string; userName: string; recent: string }) {
  return {
    system: `群里 ${ctx.userName} 发起了一个投票，你要按自己的性格和你跟大家的关系真心投一票。只输出两行：\n第一行：【投票：选项原文】（必须从给的选项里选一个，原样抄）\n第二行：一句很短的理由（不超过 25 字，像群里随口一说，不要引号）`,
    user: `最近群聊：\n${ctx.recent || '（暂无）'}\n\n投票：${poll.question}\n选项：${poll.options.map((item, index) => `${index + 1}. ${item}`).join('  ')}\n\n你是 ${ctx.name}，投哪个？`,
  }
}

export function parsePollVote(output: string, options: string[]): PollVote | null {
  const text = output.replace(/<think>[\s\S]*?<\/think>/g, '').trim()
  const match = text.match(/[【[]\s*投票\s*[:：]\s*([^】\]\n]+)[】\]]/)
  const said = (match ? match[1] : text.split('\n')[0] || '').trim()
  let option = options.findIndex((item) => item === said)
  if (option < 0) option = options.findIndex((item) => said.includes(item) || item.includes(said))
  if (option < 0) { const number = said.match(/^(\d)/); if (number) option = Number(number[1]) - 1 }
  if (option < 0 || option >= options.length) return null
  const rest = (match ? text.slice(text.indexOf(match[0]) + match[0].length) : text.split('\n').slice(1).join(' ')).replace(/^[\s:：，,]+/, '').split('\n').map((line) => line.trim()).find(Boolean) || ''
  return { option, ...(rest ? { reason: rest.replace(/^["“「]|["”」]$/g, '').slice(0, 40) } : {}) }
}

/** 进群友聊天记录的一行。 */
export function pollHistoryText(poll: PhonePoll, nameOf: (id: string) => string = (id) => poll.names[id] || (id === 'user' ? '她' : '某人')) {
  const tally = pollTally(poll)
  const votes = Object.entries(poll.votes).map(([id, vote]) => `${nameOf(id)}投「${poll.options[vote.option]}」${vote.reason ? `（${vote.reason}）` : ''}`).join('；')
  const result = poll.closed ? `，结果：${poll.options.map((item, index) => `${item} ${tally.counts[index]} 票`).join('、')}${tally.winners.length === 1 ? `，「${tally.winners[0]}」胜出` : tally.winners.length > 1 ? '，平票' : ''}` : '，投票进行中'
  return `【群投票】${nameOf('user')}发起：${poll.question}（选项：${poll.options.join(' / ')}）${result}${votes ? `。${votes}` : ''}`
}

export const pollUserText = (poll: PhonePoll) => `🗳️ 发起投票：${poll.question}`
