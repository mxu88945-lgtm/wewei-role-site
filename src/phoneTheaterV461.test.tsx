import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { THEATER_LIVE_MAX_CAST, THEATER_MAX_CAST, addTheaterCast, buildPhoneTheaterBlock, createPhoneTheater, insertStageMention, phoneTheaterCastMessage, phoneTheaterNudge, removeTheaterCast, theaterAddCandidates, theaterAllows, theaterJustJoined, theaterMentionTargets, type PhoneTheater } from './phoneTheater'
import { phoneMuteHistoryText } from './phoneMute'
import { PhoneTheaterStage } from './PhoneTheater'

const app = readFileSync('src/App.tsx', 'utf8')
const css = readFileSync('src/phone-wechat.css', 'utf8')
const base: PhoneTheater = { id: 't', castIds: ['a'], background: '雪夜客栈', startedAt: 1, startMsgId: 10 }
const members = ['a', 'b', 'c', 'd', 'e', 'f']
const ok = (value: PhoneTheater | { error: string }) => { if ('error' in value) throw new Error(value.error); return value }
const render = (props: Partial<Parameters<typeof PhoneTheaterStage>[0]> = {}) => renderToStaticMarkup(<PhoneTheaterStage theater={base} ended={false} passages={[]} castNames={['傅承砚']} userName="周惟惟" multiCast={false} danmakuOn={false} danmaku={[]} onDanmakuDone={() => {}} onToggleDanmaku={() => {}} onEnd={() => {}} onClose={() => {}} onSend={() => {}} {...props} />)

describe('v461 小剧场中途加人 / 请下台', () => {
  it('加人：进 castIds、记下上场那行 id；不在群里 / 已在台上 / 满了都不行', () => {
    const next = ok(addTheaterCast(base, 'b', members, 20))
    expect(next.castIds).toEqual(['a', 'b'])
    expect(next.entered).toEqual({ b: 20 })
    expect(theaterAllows(next, 'b')).toBe(true)
    expect(addTheaterCast(next, 'b', members, 21)).toEqual({ error: '已经在台上了' })
    expect(addTheaterCast(next, 'z', members, 21)).toHaveProperty('error')
    const full = { ...base, castIds: members.slice(0, THEATER_LIVE_MAX_CAST) }
    expect(addTheaterCast(full, 'f', members, 30)).toHaveProperty('error')
    expect(THEATER_LIVE_MAX_CAST).toBe(5)
    expect(THEATER_MAX_CAST).toBe(3)   // 开演面板还是 1–3
    expect(createPhoneTheater({ castIds: ['a', 'b', 'c', 'd'], background: 'x', memberIds: members, startMsgId: 1 })).toHaveProperty('error')
  })
  it('请下台：拿掉、清 entered；只剩一个不让下', () => {
    const two = ok(addTheaterCast(base, 'b', members, 20))
    const back = ok(removeTheaterCast(two, 'b'))
    expect(back.castIds).toEqual(['a'])
    expect(back.entered).toBeUndefined()
    expect(theaterAllows(back, 'b')).toBe(false)
    expect(removeTheaterCast(back, 'a')).toHaveProperty('error')
  })
  it('灰字：「X 上场了」/「X 下台了」，history 进记录', () => {
    const join = phoneTheaterCastMessage(30, 'join', { targetId: 'b', name: '秦放', userName: '周惟惟' })
    expect(join.text).toBe('秦放 上场了')
    expect(join.phoneNotice).toBe(true)
    expect(join.phoneMute.kind).toBe('theater-join')
    expect(phoneMuteHistoryText(join.phoneMute)).toContain('中途加入')
    expect(phoneTheaterCastMessage(31, 'leave', { targetId: 'b', name: '秦放', userName: '周惟惟' }).text).toBe('秦放 下台了')
  })
  it('刚上场还没开过口 = justJoined；开过口就不算', () => {
    const t = ok(addTheaterCast(base, 'b', members, 20))
    expect(theaterJustJoined(t, 'b', [{ id: 20, role: 'assistant', phoneNotice: true }])).toBe(true)
    expect(theaterJustJoined(t, 'b', [{ id: 21, role: 'assistant', characterId: 'b' }])).toBe(false)
    expect(theaterJustJoined(t, 'a', [])).toBe(false)
  })
  it('提示词：刚上场的先入场；别人知道谁是中途上场的', () => {
    const t = ok(addTheaterCast(base, 'b', members, 20))
    const mine = buildPhoneTheaterBlock({ theater: t, speakerName: '秦放', castNames: ['傅承砚', '秦放'], audienceNames: ['顾荒'], userName: '周惟惟', joinedNames: ['秦放'], justJoined: true })
    expect(mine).toContain('中途拉上场')
    const other = buildPhoneTheaterBlock({ theater: t, speakerName: '傅承砚', castNames: ['傅承砚', '秦放'], audienceNames: ['顾荒'], userName: '周惟惟', joinedNames: ['秦放'] })
    expect(other).toContain('秦放是中途上场的')
    expect(other).toContain('顾荒在台下看')
    expect(phoneTheaterNudge({ userName: '周惟惟', joined: true })).toContain('中途拉上小剧场')
  })
  it('候选 = 台下的人', () => {
    expect(theaterAddCandidates([{ id: 'a' }, { id: 'b' }], base).map((m) => m.id)).toEqual(['b'])
    expect(theaterAddCandidates([{ id: 'a' }], null)).toEqual([])
  })
  it('接线：App 加人 / 下台都写灰字、读最新 castIds；加的人马上入场；窗口拿 cast / audience', () => {
    expect(app).toContain('const addStageCast = (conversationId: string, id: string)')
    expect(app).toContain("phoneTheaterCastMessage(lineId, 'join'")
    expect(app).toContain("phoneTheaterCastMessage(nextMessageId(live.messages), 'leave'")
    expect(app).toContain('{ continueWithoutUser: true, order: [id] }')
    expect(app).toContain('onAddCast={ended ? undefined : (id) => addStageCast(conversationId, id)}')
    expect(app).toContain('justJoined: theaterJustJoined(theater, speaker.id, nextMessages)')
    // offStage 每次读 conversationsRef 最新的
    expect(app).toContain('const offStage = (id: string) => !dm && !theaterAllows(liveTheater(conversation.id), id)')
  })
  it('窗口：有 onAddCast 就有「＋ 加人」；落幕的没有', () => {
    expect(render({ onAddCast: () => {} })).toContain('＋ 加人')
    expect(render({ ended: true, onAddCast: () => {} })).not.toContain('＋ 加人')
    expect(css).toContain('.pwx-stage-castbar {')
    expect(css).toContain('.pwx-stage-castsheet')
  })
})

describe('v461 小剧场 @ 人回答', () => {
  it('台上只有一个人不出 @ 那排', () => {
    expect(theaterMentionTargets([{ id: 'a' }])).toEqual([])
    expect(theaterMentionTargets([{ id: 'a' }, { id: 'b' }]).length).toBe(2)
    const one = render({ cast: [{ id: 'a', name: '傅承砚' }] })
    expect(one).not.toContain('pwx-stage-at')
    const two = render({ cast: [{ id: 'a', name: '傅承砚' }, { id: 'b', name: '秦放' }] })
    expect(two).toContain('@傅承砚')
    expect(two).toContain('@秦放')
  })
  it('插 @名字：放最前面、不重复', () => {
    expect(insertStageMention('你过来', '秦放')).toBe('@秦放 你过来')
    expect(insertStageMention('', '秦放')).toBe('@秦放 ')
    expect(insertStageMention('@秦放 你过来', '秦放')).toBe('@秦放 你过来')
  })
  it('被 @ 的演员拿小剧场写法的 nudge（不是「接着聊天回她」）', () => {
    const text = phoneTheaterNudge({ userName: '周惟惟', called: true })
    expect(text).toContain('@ 了你')
    expect(text).toContain('小说番外写法')
    expect(app).toContain('const calledInTheater = inTheater && !free && !caller && atIds.includes(speakerId)')
    expect(app).toMatch(/inTheater \? phoneTheaterNudge\(\{[^}]*called: calledInTheater/)
    // @ 台下的人仍然等于没 @
    expect(app).toContain('const atIds = (options.mentionedIds || []).filter((id) => !offStage(id))')
  })
})
