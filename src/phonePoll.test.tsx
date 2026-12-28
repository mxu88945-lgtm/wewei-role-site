import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { castPollVote, createPoll, parsePollVote, pollHistoryText, pollTally } from './phonePoll'
import { PollCard } from './PhonePoll'
import { phonePromptHistory } from './phoneGroup'

const names = { user: '周惟惟', a: '秦放', b: '盛漾' }
const make = () => createPoll({ question: '要不要解散群', options: ['同意', '反对', ''], voters: ['user', 'a', 'b'], names, at: 1000 })!

describe('v481 群投票', () => {
  it('建投票：去空选项，至少两个', () => {
    expect(make().options).toEqual(['同意', '反对'])
    expect(createPoll({ question: '吃啥', options: ['火锅'], voters: ['user'], names, at: 1 })).toBeNull()
  })
  it('解析群友的票和理由', () => {
    expect(parsePollVote('【投票：反对】\n想得美，散了我去哪', ['同意', '反对'])).toEqual({ option: 1, reason: '想得美，散了我去哪' })
    expect(parsePollVote('2', ['同意', '反对'])?.option).toBe(1)
    expect(parsePollVote('随便', ['同意', '反对'])).toBeNull()
  })
  it('都投完就结束，算票', () => {
    let poll = castPollVote(make(), 'a', { option: 1, reason: '不行' })
    poll = castPollVote(poll, 'b', null)
    expect(poll.closed).toBeFalsy()
    poll = castPollVote(poll, 'user', { option: 0 })
    expect(poll.closed).toBe(true)
    expect(pollTally(poll).counts).toEqual([1, 1])
    expect(castPollVote(poll, 'a', { option: 0 })).toBe(poll)
    const line = pollHistoryText(poll)
    expect(line).toContain('周惟惟发起：要不要解散群')
    expect(line).toContain('秦放投「反对」（不行）')
    expect(line).toContain('平票')
  })
  it('卡片和聊天记录', () => {
    const poll = castPollVote(make(), 'a', { option: 1, reason: '不行' })
    const html = renderToStaticMarkup(<PollCard poll={poll} nameOf={(id) => poll.names[id]} onVote={() => {}} />)
    expect(html).toContain('要不要解散群')
    expect(html).toContain('秦放：不行')
    expect(html).toContain('点选项投你的一票')
    const history = phonePromptHistory([{ id: 1, role: 'user', text: '🗳️ 发起投票：要不要解散群', poll }], 10, 2000)
    expect(history[0].text).toContain('【群投票】')
  })
})
