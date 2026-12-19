import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { appendMention, PHONE_BURST_MAX_MS, PHONE_BURST_MS, PHONE_GROUP_CALLS, isPhoneGroupSkip, phoneBurstWait, phoneTurnNudge, phoneUnanswered, planPhoneGroupTurn, stripPhoneSkipTag } from './phoneGroupTurn'
import { phoneStreamPreview } from './phoneGroup'

const people = [{ id: 'xie', name: '谢聿衡' }, { id: 'fu', name: '傅承砚' }, { id: 'shen', name: '沈衍' }, { id: 'gu', name: '顾荒' }]
const seq = (...values: number[]) => { let i = 0; return () => values[i++ % values.length] }

describe('v414 谁来回（照顾祁砚 xsjGroupPlan）', () => {
  it('@ 了谁就只有谁，按 @ 的顺序，最多 3 个', () => {
    expect(planPhoneGroupTurn({ speakers: people, mentionedIds: ['fu'] })).toEqual({ mode: 'mention', order: ['fu'], banter: false })
    expect(planPhoneGroupTurn({ speakers: people, mentionedIds: ['shen', 'xie'] }).order).toEqual(['shen', 'xie'])
    expect(planPhoneGroupTurn({ speakers: people, mentionedIds: ['shen', 'xie', 'fu', 'gu'] }).order).toHaveLength(PHONE_GROUP_CALLS)
  })
  it('@所有人 = 全员按相关度排，也只到上限', () => {
    const plan = planPhoneGroupTurn({ speakers: people, everyone: true, namedIds: ['gu'], random: () => 0.5 })
    expect(plan.mode).toBe('mention')
    expect(plan.order).toHaveLength(PHONE_GROUP_CALLS)
    expect(plan.order[0]).toBe('gu')
  })
  it('没 @：1–2 个人，叫到名字的先；没有固定轮流', () => {
    const one = planPhoneGroupTurn({ speakers: people, namedIds: ['shen'], random: seq(0.1, 0.2, 0.3, 0.4, 0.9, 0.9) })
    expect(one.mode).toBe('natural')
    expect(one.order[0]).toBe('shen')
    expect(one.order.length).toBeGreaterThanOrEqual(1)
    expect(one.order.length).toBeLessThanOrEqual(PHONE_GROUP_CALLS)
    const two = planPhoneGroupTurn({ speakers: people, namedIds: ['shen', 'xie'], random: () => 0.9 })
    expect(two.order.slice(0, 2).sort()).toEqual(['shen', 'xie'])
    expect(two.banter).toBe(false)
  })
  it('最近说过话的人更可能接着回', () => {
    const plan = planPhoneGroupTurn({ speakers: people, messages: [{ role: 'assistant', characterId: 'fu' }, { role: 'user' }], random: () => 0.5 })
    expect(plan.order[0]).toBe('fu')
  })
  it('有时多一个人接别人的话（banter），排在最后', () => {
    const plan = planPhoneGroupTurn({ speakers: people, namedIds: ['xie'], random: seq(0.1, 0.1, 0.1, 0.1, 0.9, 0.0), banterP: 0.3 })
    expect(plan.banter).toBe(true)
    expect(plan.order).toHaveLength(2)
    expect(plan.order[0]).toBe('xie')
  })
  it('只有一个人 / 没人', () => {
    expect(planPhoneGroupTurn({ speakers: [people[0]] }).order).toEqual(['xie'])
    expect(planPhoneGroupTurn({ speakers: [] }).mode).toBe('none')
  })
})

describe('v414 [不接话]', () => {
  it('只有 [不接话] / [已读]（可带心声）才算不说', () => {
    expect(isPhoneGroupSkip('[不接话]')).toBe(true)
    expect(isPhoneGroupSkip('【不接话】\n[心声:懒得理]')).toBe(true)
    expect(isPhoneGroupSkip('[已读]')).toBe(true)
    expect(isPhoneGroupSkip('')).toBe(true)
    expect(isPhoneGroupSkip('[不接话] 算了还是说一句')).toBe(false)
    expect(isPhoneGroupSkip('哈哈')).toBe(false)
    expect(stripPhoneSkipTag('[不接话]\n好吧')).toBe('好吧')
  })
  it('流式时不闪出 [不接话]', () => {
    expect(phoneStreamPreview('[不接话]\n[心声:')).toBe('')
  })
  it('每人这一次的提示很短，不写调度说明', () => {
    expect(phoneTurnNudge({ userName: '惟惟', allowSkip: false, banter: false })).toBe('')
    const both = phoneTurnNudge({ userName: '惟惟', allowSkip: true, banter: true })
    expect(both).toContain('[不接话]')
    expect(both.length).toBeLessThan(60)
    expect(both).not.toMatch(/判断|决定|调度|是否发言|轮到/)
  })
})

describe('v414 连发（照顾祁砚 1.0.121）', () => {
  it('停手 3 秒；从第一条算起最多 15 秒', () => {
    expect(PHONE_BURST_MS).toBe(3000)
    expect(PHONE_BURST_MAX_MS).toBe(15000)
    expect(phoneBurstWait(1000, 1000)).toBe(3000)
    expect(phoneBurstWait(1000, 1000 + 13000)).toBe(2000)
    expect(phoneBurstWait(1000, 1000 + 20000)).toBe(0)
  })
  it('她没被回的那一串', () => {
    const list = [{ role: 'user', text: 'a' }, { role: 'assistant', text: 'x' }, { role: 'user', text: '[表情:哼]' }, { role: 'user', text: '你们在干嘛' }]
    expect(phoneUnanswered(list).map((m) => m.text)).toEqual(['[表情:哼]', '你们在干嘛'])
    expect(phoneUnanswered([{ role: 'user', text: 'a' }, { role: 'assistant', text: 'x' }])).toEqual([])
  })
})

describe('v414 接线', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  const info = readFileSync('src/PhoneChatInfo.tsx', 'utf8')
  const group = readFileSync('src/phoneGroup.ts', 'utf8')
  it('小手机发送（字 / 表情 / 图）先进连发，不立刻请模型', () => {
    expect(app).toContain("if (!phoneGame && (textOverride === undefined || stickerSend)) { armPhoneBurst(conversation.id, atIds, quotedIds); return }")
    expect(app).toContain('phoneBurstWait(firstAt, now)')
    expect(app).toContain('if (activeConversation?.phone) touchPhoneBurst()')
    expect(app).toMatch(/page !== 'chat' \|\| activeConversationId !== burst\.convId/)
  })
  it('一轮最多 PHONE_GROUP_CALLS 次请求，出错就停，停止键照常', () => {
    expect(app).toContain('for (let index = 0; index < queue.length && calls < cap; index += 1)')
    expect(app).toContain('queueSummons(queue, index, summoned, cap - calls)')
    expect(app).toMatch(/\['request_failed', 'connection_interrupted'\]\.includes\(next\[next\.length - 1\]\?\.finishReason \|\| ''\)\) break/)
    expect(app).toContain('conversationStopRevisions.current.get(conversation.id) || 0) !== stopRevision) break')
  })
  it('旧的「谁来回」设置和调度 / 话筒请求都去掉了', () => {
    expect(info).not.toContain('谁来回')
    expect(group).not.toContain('buildSmartPickPrompt')
    expect(group).not.toContain('buildMicPrompt')
    expect(app).not.toContain('passPhoneMic')
    expect(app).not.toContain('pickSmartSpeakers')
    expect(app).not.toContain("phone?.mode")
  })
})

describe('v414 长按头像 @TA', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  const css = readFileSync('src/phone-wechat.css', 'utf8')
  it('把「@名字 」接到输入框末尾，不重复', () => {
    expect(appendMention('', '谢聿衡')).toBe('@谢聿衡 ')
    expect(appendMention('你看', '谢聿衡')).toBe('你看 @谢聿衡 ')
    expect(appendMention('你看 ', '谢聿衡')).toBe('你看 @谢聿衡 ')
    expect(appendMention('@谢聿衡 ', '谢聿衡')).toBe('@谢聿衡 ')
    expect(appendMention('@谢聿衡', '谢聿衡')).toBe('@谢聿衡 ')
  })
  it('只在群里别人的头像上；长按后松手不开心声卡；没有 iOS 长按菜单', () => {
    expect(app).toContain('const canAt = showName && Boolean(message.characterId && activeConversation.participantIds?.includes(message.characterId))')
    expect(app).toContain('if (press.fired) { press.fired = false; event.preventDefault(); touchPhoneBurst(); composerRef.current?.focus(); return }')
    expect(app).toContain("{...avatarPress(openVoice)}")
    expect(app).toContain('onContextMenu: (event: React.MouseEvent) => event.preventDefault()')
    expect(css).toMatch(/\.pwx-avatar, \.pwx-avatar > img \{ -webkit-touch-callout: none;/)
  })
})
