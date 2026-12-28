import { describe, expect, it } from 'vitest'
import { applyGameInviteTag, inviteLineup, recentGameInvite, stripGameInviteForStreaming, GAME_INVITE_COOLDOWN_MS } from './phoneGameInvite'

const members = [{ id: 'a', name: '秦放' }, { id: 'b', name: '盛漾' }, { id: 'c', name: '周竟尧' }, { id: 'd', name: '陆星屹' }]
const ctx = (extra = {}) => ({ speakerId: 'a', speakerName: '秦放', members, messages: [], busy: false, now: 1_000_000, ...extra })

describe('v479 群友张罗开局', () => {
  it('拆出标签，记下点名', () => {
    const out = applyGameInviteTag('无聊死了，来打牌\n【开局：锄大地｜盛漾、@周竟尧】', ctx())
    expect(out.text).toBe('无聊死了，来打牌')
    expect(out.invite).toMatchObject({ game: 'bigtwo', fromId: 'a', ids: ['b', 'c'] })
    expect(applyGameInviteTag('【开局：卧底】', ctx()).invite?.game).toBe('undercover')
  })
  it('正在玩 / 冷却中只删标签', () => {
    expect(applyGameInviteTag('来【开局：锄大地】', ctx({ busy: true }))).toEqual({ text: '来', invite: null })
    const messages = [{ gameInvite: { game: 'bigtwo' as const, fromId: 'b', fromName: '盛漾', ids: [], at: 1_000_000 - 1000 } }]
    expect(applyGameInviteTag('来【开局：锄大地】', ctx({ messages })).invite).toBeNull()
    expect(recentGameInvite(messages, 1_000_000 + GAME_INVITE_COOLDOWN_MS)).toBeNull()
  })
  it('阵容：发起人+点名，不够随机补；锄大地 3 人，卧底至少 4 人', () => {
    const invite = { game: 'bigtwo' as const, fromId: 'a', fromName: '秦放', ids: ['c'], at: 0 }
    const lineup = inviteLineup(invite, ['a', 'b', 'c', 'd'], () => 0)
    expect(lineup.slice(0, 2)).toEqual(['a', 'c'])
    expect(lineup).toHaveLength(3)
    expect(inviteLineup({ ...invite, game: 'undercover' }, ['a', 'b', 'c', 'd', 'e'], () => 0.5)).toHaveLength(4)
  })
  it('流式时藏掉半截标签', () => {
    expect(stripGameInviteForStreaming('走起【开局：锄')).toBe('走起')
  })
})
