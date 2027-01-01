import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PHONE_MUTE_DURATIONS, cleanMuteReason, createPhoneMute, isPhoneMuted, mergeMuteLines, mutedIds, nextMuteExpiry, phoneMuteHistoryText, phoneMuteMessage, phoneMuteRemaining, phoneMuteTexts, sweepPhoneMutes, withoutMuted, type PhoneMuteMap } from './phoneMute'
import { phoneModeRules, phonePromptHistory, phoneFinalGuard } from './phoneGroup'
import { phoneUnanswered, pickNextPhoneSpeaker, planPhoneGroupTurn } from './phoneGroupTurn'
import { PhoneMuteSheet, PhoneVoiceCard } from './PhoneWechat'
import type { Message } from './conversationLifecycle'

const app = readFileSync('src/App.tsx', 'utf8')
const T = 1_766_000_000_000
const people = [{ id: 'xie', name: '谢聿衡' }, { id: 'fu', name: '傅承砚' }, { id: 'shen', name: '沈衍' }, { id: 'gu', name: '顾荒' }, { id: 'qin', name: '秦放' }]

describe('v418 禁言：时长、到期', () => {
  it('五档时长；直到解除 = until null；理由一行、可不填', () => {
    expect(PHONE_MUTE_DURATIONS.map((item) => item.label)).toEqual(['10分钟', '1小时', '12小时', '1天', '直到解除'])
    expect(createPhoneMute('10m', T).until).toBe(T + 600_000)
    expect(createPhoneMute('1h', T).until).toBe(T + 3_600_000)
    expect(createPhoneMute('12h', T).until).toBe(T + 12 * 3_600_000)
    expect(createPhoneMute('1d', T).until).toBe(T + 24 * 3_600_000)
    const forever = createPhoneMute('forever', T)
    expect(forever.until).toBeNull()
    expect(forever.reason).toBeUndefined()
    expect(createPhoneMute('1h', T, '  模板\n催饭 ').reason).toBe('模板 催饭')
    expect(cleanMuteReason('x'.repeat(80))).toHaveLength(30)
  })
  it('按时间戳判断；到期的收掉，直到解除的一直在', () => {
    const mutes: PhoneMuteMap = { qin: createPhoneMute('10m', T), gu: createPhoneMute('forever', T), fu: createPhoneMute('1h', T) }
    expect(isPhoneMuted(mutes, 'qin', T + 599_000)).toBe(true)
    expect(isPhoneMuted(mutes, 'qin', T + 600_000)).toBe(false)
    expect(isPhoneMuted(mutes, 'gu', T + 1e12)).toBe(true)
    expect(isPhoneMuted(mutes, 'xie', T)).toBe(false)
    expect(mutedIds(mutes, T + 700_000).sort()).toEqual(['fu', 'gu'])
    expect(nextMuteExpiry(mutes)).toBe(T + 600_000)
    const swept = sweepPhoneMutes(mutes, T + 4_000_000)
    expect(swept.expired).toEqual(['qin', 'fu'])
    expect(Object.keys(swept.mutes)).toEqual(['gu'])
    expect(nextMuteExpiry(swept.mutes)).toBeNull()
  })
  it('卡片上的还剩多久', () => {
    expect(phoneMuteRemaining(createPhoneMute('10m', T), T)).toBe('还剩 10 分钟')
    expect(phoneMuteRemaining(createPhoneMute('1h', T), T + 1000)).toBe('还剩 1 小时')
    expect(phoneMuteRemaining(createPhoneMute('12h', T), T + 30 * 60_000)).toBe('还剩 11 小时 30 分钟')
    expect(phoneMuteRemaining(createPhoneMute('1d', T), T)).toBe('还剩 1 天')
    expect(phoneMuteRemaining(createPhoneMute('forever', T), T)).toBe('直到解除')
  })
})

describe('v418 群里那行灰字', () => {
  it('她看到「你已将…」，记录里是中性的「群主…」；理由两边都带', () => {
    expect(phoneMuteTexts('mute', { userName: '周惟惟', targetName: '秦放', label: '1小时' })).toEqual({ text: '你已将秦放禁言1小时', history: '群主周惟惟将秦放禁言1小时' })
    expect(phoneMuteTexts('mute', { userName: '周惟惟', targetName: '秦放', label: '1小时', reason: '模板催饭' })).toEqual({ text: '你已将秦放禁言1小时（理由：模板催饭）', history: '群主周惟惟将秦放禁言1小时（理由：模板催饭）' })
    expect(phoneMuteTexts('mute', { userName: '周惟惟', targetName: '秦放', label: '直到解除' }).text).toBe('你已将秦放禁言（直到解除）')
    expect(phoneMuteTexts('unmute', { userName: '周惟惟', targetName: '秦放' })).toEqual({ text: '你已解除秦放的禁言', history: '群主周惟惟解除了秦放的禁言' })
    expect(phoneMuteTexts('expire', { userName: '周惟惟', targetName: '秦放' })).toEqual({ text: '秦放的禁言已到期', history: '秦放的禁言已到期' })
  })
  it('是系统小字（phoneNotice），但会以中性的一行进角色们的聊天记录；别的系统小字照旧不进', () => {
    const line = phoneMuteMessage(T + 2, 'mute', { userName: '周惟惟', targetId: 'qin', targetName: '秦放', label: '1小时', reason: '模板催饭' })
    expect(line.phoneNotice).toBe(true)
    expect(line.text).toBe('你已将秦放禁言1小时（理由：模板催饭）')
    const messages: Message[] = [
      { id: T, role: 'user', text: '秦放你又来了' },
      { id: T + 1, role: 'assistant', characterId: 'qin', text: '吃饭了没' },
      { id: T + 2, role: 'assistant', text: '⚠️ 谢聿衡这次没连上', phoneNotice: true },
      line as Message,
    ]
    const history = phonePromptHistory(messages, 24, T + 10)
    expect(history).toHaveLength(3)
    const last = history[history.length - 1]
    expect(last.role).toBe('user')
    expect(last.phoneNotice).toBeFalsy()
    expect(last.text).toBe(phoneMuteHistoryText(line.phoneMute))
    expect(last.text).toContain('群主周惟惟将秦放禁言1小时（理由：模板催饭）')
    expect(last.text).not.toContain('你已将')
    expect(history.some((message) => message.text.includes('没连上'))).toBe(false)
  })
  it('没往提示词里加规则：群规、最后检查里都没有「禁言」', () => {
    expect(phoneModeRules('秦放', ['秦放', '谢聿衡'], '周惟惟')).not.toContain('禁言')
    expect(phoneFinalGuard('秦放', '周惟惟')).not.toContain('禁言')
    expect(app).not.toMatch(/你(?:被|已被)禁言/)
    expect(readFileSync('src/phoneMute.ts', 'utf8')).not.toMatch(/不能说话|不许说话|规则：/)
  })
  it('灰字夹在她这串中间不算断开；一轮中间插进来的灰字接到这一轮手里的记录末尾', () => {
    const line = phoneMuteMessage(T + 1, 'mute', { userName: '周惟惟', targetId: 'qin', targetName: '秦放', label: '10分钟' })
    const msgs = [{ id: T - 5, role: 'assistant', characterId: 'qin', text: '吃了吗' }, { id: T, role: 'user', text: '又催饭' }, line, { id: T + 2, role: 'user', text: '安静点' }]
    expect(phoneUnanswered(msgs).map((item) => item.text)).toEqual(['又催饭', '安静点'])
    const local = msgs.slice(0, 2)
    expect(mergeMuteLines(local, msgs).map((item) => item.id)).toEqual([T - 5, T, T + 1])
    expect(mergeMuteLines(msgs, msgs)).toBe(msgs)
  })
})

describe('v418 禁言中的人不进任何挑人', () => {
  const mutes: PhoneMuteMap = { qin: createPhoneMute('1h', T) }
  const present = withoutMuted(people, mutes, T)
  it('自己插话 / 被叫到 / @所有人 都没有他', () => {
    expect(present.map((item) => item.id)).not.toContain('qin')
    expect(withoutMuted(['qin', 'xie'], mutes, T)).toEqual(['xie'])
    expect(withoutMuted(['qin', 'xie'], mutes, T + 3_600_001)).toEqual(['qin', 'xie'])
    for (let k = 0; k < 40; k += 1) {
      const plan = planPhoneGroupTurn({ speakers: present, namedIds: ['qin'], quotedIds: ['qin'], messages: [{ role: 'assistant', characterId: 'qin' }] })
      expect(plan.order).not.toContain('qin')
      const pick = pickNextPhoneSpeaker({ speakers: present, messages: [{ role: 'assistant', characterId: 'xie' }], lastSpeakerId: 'xie', replies: 1, lastNamedIds: ['qin'], userNamedIds: ['qin'] })
      expect(pick?.id).not.toBe('qin')
    }
    expect(planPhoneGroupTurn({ speakers: present, everyone: true }).order.sort()).toEqual(['fu', 'gu', 'shen', 'xie'])
  })
  it('接线：每轮开头收到期的；present / @ / 引用 / 群友 @ / 插队券 / 投票都先去掉禁言中的人；只 @ 禁言的人 → 谁也不回 + 小提示', () => {
    expect(app).toContain('if (!dm) baseMessages = sweepPhoneMuteExpiry(conversation.id, baseMessages)')
    expect(app).toContain("!phoneQuitRef.current.has(`${conversation.id}:${item.id}`) && !mutedNow(item.id))")
    expect(app).toContain('const mentionedIds = atIds.filter((id) => !mutedNow(id))')
    expect(app).toContain('const quotedIds = (options.quotedIds || []).filter((id) => !mutedNow(id))')
    expect(app).toContain('if (!dm && !options.order && !everyone && atIds.length && !mentionedIds.length) {')
    expect(app).toContain('flashPhoneToast(`${names || \'TA\'}禁言中`)')
    expect(app).toContain("findAtMentionIds(next[next.length - 1]?.text || '', participants, speakerId).filter((id) => !mutedNow(id))")
    expect(app).toContain('takePriority(readShop(), participantIds.filter((id) => !mutedNow(id)), speakerIds)')
    expect(app).toContain('if (mutedNow(speakerId)) { if (!declined.includes(speakerId)) declined.push(speakerId); continue }')
    expect(app).toContain('!isPhoneMuted(voteMutes, id) && !isPhoneHeld(voteHeld, id))')   // v419 被移出的也不投票
  })
  it('接线：他正在回时被禁言 → 只停他这一条、丢掉，别人照常；灰字不会被这一轮盖掉', () => {
    expect(app).toContain('phoneMuteDropRef.current.add(`${conversationId}:${targetId}`)')
    expect(app).toContain('if (controller.signal.aborted) {\n        if (mutedAway()) return nextMessages')
    expect(app).toContain('if (phoneMuteDroppedRef.current === conversation.id) {')
    expect(app).toContain('groupMessages = mergeMuteLines(groupMessages, conversationsRef.current.find((item) => item.id === conversation.id)?.messages)\n      const speakerChannel = conversationApiFor(')   // v502 先看渠道收不收图，再 let next = await generateAssistant(
  })
  it('接线：打开群聊就检查到期，开着时到点自动收', () => {
    expect(app).toContain('sweepPhoneMuteExpiry(muteConversationId)')
    expect(app).toContain('}, [muteConversationId, muteNextExpiry])')
  })
  it('存在对话里（phone.mutes），跟着完整备份走', () => {
    expect(readFileSync('src/conversationLifecycle.ts', 'utf8')).toContain('mutes?: PhoneMuteMap')
    expect(readFileSync('src/backupStore.ts', 'utf8')).toContain("'weijing.conversations'")
    expect(app).toContain("'weijing.conversations': conversations")
  })
})

describe('v418 入口：心声卡 + 聊天信息成员', () => {
  it('心声卡：拍一拍旁边是「禁言」；禁言中显示还剩多久和「解除禁言」', () => {
    const noop = () => undefined
    const free = renderToStaticMarkup(createElement(PhoneVoiceCard, { name: '秦放', voice: '', acts: [], onClose: noop, onPat: noop, mute: { muted: false, remaining: '' }, onMute: noop, onUnmute: noop }))
    expect(free).toContain('拍一拍')
    expect(free).toContain('>禁言<')
    expect(free).not.toContain('解除禁言')
    const muted = renderToStaticMarkup(createElement(PhoneVoiceCard, { name: '秦放', voice: '饿不饿', acts: [], onClose: noop, onPat: noop, mute: { muted: true, remaining: '还剩 40 分钟', reason: '模板催饭' }, onMute: noop, onUnmute: noop }))
    expect(muted).toContain('解除禁言')
    expect(muted).toContain('禁言中 · 还剩 40 分钟（模板催饭）')
    expect(muted).not.toContain('<header')
  })
  it('禁言选择：五档 + 一行理由（可不填），没有 header、没有 accept', () => {
    const noop = () => undefined
    const html = renderToStaticMarkup(createElement(PhoneMuteSheet, { name: '秦放', durations: PHONE_MUTE_DURATIONS, muted: null, onMute: noop, onUnmute: noop, onClose: noop }))
    for (const item of PHONE_MUTE_DURATIONS) expect(html).toContain(item.label)
    expect(html).toContain('理由（可不填）')
    expect(html).toContain('maxLength="30"')
    expect(html).not.toContain('<header')
    expect(html).not.toContain('accept=')
    const on = renderToStaticMarkup(createElement(PhoneMuteSheet, { name: '秦放', durations: PHONE_MUTE_DURATIONS, muted: { remaining: '直到解除' }, onMute: noop, onUnmute: noop, onClose: noop }))
    expect(on).toContain('解除禁言')
    expect(on).toContain('直到解除')
  })
  it('群里第一个头像点一下就开卡（没心声也开）；聊天信息成员可点；卡上的拍一拍点一下就拍', () => {
    expect(app).toContain('first && (hasVoice || canAt)')
    expect(app).toContain('onPat={phoneVoice.pat ? () => patNow(phoneVoice.pat!.name) : undefined}')
    expect(app).toContain('onMember={activeConversation.phone.dm ? undefined : (member) => setPhoneMuteFor(')
    const info = readFileSync('src/PhoneChatInfo.tsx', 'utf8')
    expect(info).toContain('onClick={() => onMember(member)}')
    expect(info).toContain('禁言中')
    const css = readFileSync('src/phone-wechat.css', 'utf8')
    const v418 = css.slice(css.indexOf('/* v418'))
    expect(v418).not.toContain('backdrop-filter')
  })
})
