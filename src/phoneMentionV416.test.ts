import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { appendMention, isPhoneMentionOnly, normalizeMentionText, parsePhoneUserMentions, phoneMentionRetryNudge, phoneSummonNudge, planPhoneGroupTurn } from './phoneGroupTurn'
import { insertMention } from './personaGroup'

const people = [{ id: 'xie', name: '谢聿衡' }, { id: 'qin', name: '秦放' }, { id: 'fu', name: '傅承砚' }, { id: 'yu', name: '虞山行' }]
const app = readFileSync('src/App.tsx', 'utf8')

describe('v416 只发 @（她 12-19 录屏：选人框 @谢聿衡 → 发送 → 没人回）', () => {
  it('选人框、长按头像、手打的「@谢聿衡」都认成只有 @', () => {
    const fromPicker = '@谢聿衡 '               // App insertGroupMention 的格式
    const fromLongPress = appendMention('', '谢聿衡')
    const typed = '@谢聿衡'
    for (const text of [fromPicker, fromLongPress, typed, insertMention('', '谢聿衡')]) {
      expect(parsePhoneUserMentions(text, people).ids).toEqual(['xie'])
      expect(isPhoneMentionOnly(text, people)).toBe(true)
    }
  })
  it('零宽字符、不换行空格、iOS 的 U+2005、全角＠、只写后两字也认', () => {
    for (const text of ['@\u200b谢聿衡', '@谢\u200d聿衡\u2005', '＠谢聿衡\u00a0', '@\u2005谢聿衡', '@聿衡', '\ufeff@谢聿衡\u3000']) {
      expect(parsePhoneUserMentions(text, people).ids, JSON.stringify(text)).toEqual(['xie'])
      expect(isPhoneMentionOnly(text, people)).toBe(true)
    }
  })
  it('@ 几个人 / @所有人 / 只带标点也算只有 @', () => {
    expect(parsePhoneUserMentions('@秦放 @谢聿衡', people).ids).toEqual(['qin', 'xie'])
    expect(isPhoneMentionOnly('@秦放 @谢聿衡 ', people)).toBe(true)
    expect(isPhoneMentionOnly('@谢聿衡？', people)).toBe(true)
    const all = parsePhoneUserMentions('@所有人 ', people)
    expect(all.everyone).toBe(true)
    expect(isPhoneMentionOnly('@所有人', people)).toBe(true)
  })
  it('不是群友的 @、空输入不算', () => {
    expect(isPhoneMentionOnly('@路人甲', people)).toBe(false)
    expect(isPhoneMentionOnly('', people)).toBe(false)
  })
  it('发送：只有 @ 时不建气泡，也不在 3 秒连发里等「还没人回的那串」（v414 在这里把 @ 丢了）', () => {
    expect(app).toContain('const mentionOnly = Boolean(phoneAt && !phoneGame && !images.length && !stickerSend && !speakingAlt && !extraFields?.asAlt && isPhoneMentionOnly(text, participants))')   // v489 用其他身份只发 @ 时留气泡
    expect(app).toContain("const visibleText = mentionOnly ? '' :")
    expect(app).toContain('armPhoneBurst(conversation.id, atIds, quotedIds, Boolean(phoneAt?.everyone), true)')
    expect(app).toContain('const summonOnly = !unanswered && Boolean(summon) && (mentioned.length > 0 || Boolean(everyone))')
    expect(app).not.toContain('if (!phoneUnanswered(conversation.messages).length) return')
  })
  it('被叫出来的人接着最近的聊天回她，提示只有一句话、不带规则', () => {
    expect(phoneSummonNudge('周惟惟')).toBe('周惟惟在群里 @ 了你，接着最近的聊天回她。')
    expect(phoneSummonNudge('周惟惟')).not.toMatch(/不接话|规则|系统|指令|必须/)
    expect(app).toContain('summoned ? phoneSummonNudge(identity.name)')
    expect(app).toContain('...(options.continueWithoutUser || summoned ? { continueWithoutUser: true } : {})')
  })
})

describe('v416 @ 加别的话', () => {
  it('认出 @ 的人，但不算只有 @', () => {
    const text = '@谢聿衡 你来说说，你要做哪个？'
    expect(parsePhoneUserMentions(text, people).ids).toEqual(['xie'])
    expect(isPhoneMentionOnly(text, people)).toBe(false)
    expect(parsePhoneUserMentions('秦放你别闹，@谢聿衡你呢', people).ids).toEqual(['xie'])   // 只叫名字不算 @
    expect(parsePhoneUserMentions('你呢@傅承砚', people).ids).toEqual(['fu'])
  })
  it('小手机里 @名字 留在她的气泡里（像微信），只去掉零宽字符；普通群聊照旧去掉', () => {
    expect(normalizeMentionText('@\u200b谢聿衡 你呢')).toBe('@谢聿衡 你呢')
    expect(app).toContain('conversation.phone ? normalizeMentionText(text) : stripParticipantMentions(text, participants)')
  })
  it('@ 了人：只有被 @ 的人回，插队券不能把他挤掉', () => {
    expect(planPhoneGroupTurn({ speakers: people, mentionedIds: ['xie'], messages: [{ role: 'assistant', characterId: 'qin' }] })).toEqual({ mode: 'mention', order: ['xie'], banter: false })
    expect(app).toContain("if (!options.order && !dm && plan.mode !== 'mention') {")
  })
})

describe('v416 被 @ 的人不许 [不接话]', () => {
  it('被 @ 时不挂可以不接话的那句；回了 [不接话] 就再请一次，还不说就报错，不悄悄跳过', () => {
    expect(app).toContain('const allowSkip = freeFlow && !caller && free')   // v417：只有「接着聊」挑出来的人可以不接
    expect(app).toContain('if ((requestOptions.explicitlyMentioned || requestOptions.mustReply) && phoneGroupSkipped()) {')   // v503 她刚说话、第一个开口的也不许
    expect(app).toContain('(requestOptions.explicitlyMentioned ? phoneMentionRetryNudge : phoneMustReplyNudge)(conversation.phone && !conversation.phone.dm ? lastUserAuthor(nextMessages.slice(-12), identity.name, conversation.phone) : identity.name)')   // v489 被马甲 @ 时回马甲
    expect(phoneMentionRetryNudge('周惟惟')).not.toMatch(/不接话/)
  })
})
