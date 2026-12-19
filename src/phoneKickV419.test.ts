import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PHONE_KICK_WAKE_MS, buildKickWakeMessages, createPhoneHeld, dueKickWakes, heldIds, isPhoneHeld, kickCardState, parseKickWakeReply, phoneKickApplyMessage, phoneKickMessage, phoneKickTexts, removeMember, restoreMember, unpostedApplies, type PhoneHoldMap } from './phoneKick'
import { mergeMuteLines } from './phoneMute'
import { phonePromptHistory, phoneGroupDisplayTitle, findAtMentionIds } from './phoneGroup'
import { phoneUnanswered, planPhoneGroupTurn } from './phoneGroupTurn'
import { memoriesForConversationCharacter } from './conversationCharacterMemory'
import { PhoneKickApplyRow, PhoneKickSheet, PhoneMuteSheet, PhoneVoiceCard } from './PhoneWechat'
import { PhoneChatInfo } from './PhoneChatInfo'
import type { Conversation, Message } from './conversationLifecycle'
import type { Character } from './characterCard'

const app = readFileSync('src/App.tsx', 'utf8')
const T = 1_766_000_000_000
const ids = ['xie', 'fu', 'shen', 'gu', 'qin', 'lu', 'he', 'song', 'wen']
const people = ids.map((id) => ({ id, name: { xie: '谢聿衡', fu: '傅承砚', shen: '沈衍', gu: '顾荒', qin: '秦放', lu: '陆', he: '何', song: '宋', wen: '温' }[id]! }))
const noop = () => undefined

describe('v419 移出群聊：成员里拿掉，谁来回都不算他', () => {
  it('人数 9 → 8，顺序不变；拉回放回原位', () => {
    const after = removeMember(ids, 'qin')
    expect(after).toHaveLength(8)
    expect(after).not.toContain('qin')
    expect(phoneGroupDisplayTitle('小群', ids.length)).toBe('小群（9）')
    expect(phoneGroupDisplayTitle('小群', after.length)).toBe('小群（8）')
    expect(restoreMember(after, 'qin', 4)).toEqual(ids)
    expect(restoreMember(after, 'qin')).toEqual([...after, 'qin'])
    expect(restoreMember(ids, 'qin', 0)).toEqual(ids)   // 已经在就不动
  })
  it('挑人、@、@所有人都只从剩下的人里挑', () => {
    const speakers = people.filter((item) => item.id !== 'qin')
    for (let i = 0; i < 50; i += 1) {
      const plan = planPhoneGroupTurn({ speakers, everyone: true })
      expect(plan.order).toHaveLength(8)
      expect(plan.order).not.toContain('qin')
    }
    expect(findAtMentionIds('@秦放 你出来', speakers, '')).toEqual([])
  })
  it('接线：轮到一半被移出也当不在；他正在回那条丢掉；投票里没他', () => {
    expect(app).toContain('isPhoneMuted(liveMutes(), id, Date.now()) || isPhoneHeld(conversationsRef.current.find((item) => item.id === conversation.id)?.phone?.holding, id)')
    expect(app).toContain('!isPhoneMuted(liveMutes, speaker.id) && !liveHeld) return false')
    expect(app).toContain('!isPhoneMuted(voteMutes, id) && !isPhoneHeld(voteHeld, id)')
    expect(app).toMatch(/const kickPhoneMember = [\s\S]*?phoneMuteDropRef\.current\.add\(`\$\{conversationId\}:\$\{targetId\}`\)[\s\S]*?participantIds: removeMember\(item\.participantIds, targetId\)/)
  })
  it('灰字：她看到「你已将…移出群聊（理由：…）」，记录里是中性的群消息', () => {
    expect(phoneKickTexts('kick', { userName: '周惟惟', targetName: '秦放', reason: '刷屏' })).toEqual({ text: '你已将秦放移出群聊（理由：刷屏）', history: '群主周惟惟将秦放移出群聊（理由：刷屏）' })
    expect(phoneKickTexts('kick', { userName: '周惟惟', targetName: '秦放' }).text).toBe('你已将秦放移出群聊')
    const line = phoneKickMessage(10, 'kick', { userName: '周惟惟', targetId: 'qin', targetName: '秦放', reason: '刷屏' }) as Message
    const history = phonePromptHistory([{ id: 1, role: 'assistant', characterId: 'qin', text: '吃饭没' }, line], 20, T)
    expect(history.map((item) => item.text)).toEqual(['吃饭没', '〔群消息〕群主周惟惟将秦放移出群聊（理由：刷屏）'])
    expect(history[1].role).toBe('user')
    // 夹在她那串中间不算断开；一轮进行中加的也会被接上
    const mine: Message = { id: 11, role: 'user', text: '大家安静点' }
    expect(phoneUnanswered([mine, line]).map((item) => item.id)).toEqual([11])
    expect(mergeMuteLines([mine], [mine, line]).map((item) => item.id)).toEqual([11, 10])
  })
  it('他说过的话留着：移出只动成员和留置，不删消息', () => {
    const block = app.slice(app.indexOf('const kickPhoneMember = '), app.indexOf('const rejoinPhoneMember = '))
    expect(block).toContain('messages: [...item.messages, line]')
    expect(block).not.toMatch(/messages\.filter|characterMemories|bindings|deleteCharacter/)
  })
})

describe('v419 留置区：每 5 分钟叫醒一次，打开时每人补一次', () => {
  const held = (extra: Partial<PhoneHoldMap[string]> = {}) => ({ ...createPhoneHeld(T, 10, 4, '刷屏'), ...extra })
  it('满 5 分钟才叫；叫过从 wokeAt 重新算', () => {
    const holding: PhoneHoldMap = { qin: held() }
    expect(PHONE_KICK_WAKE_MS).toBe(300_000)
    expect(dueKickWakes(holding, T + 299_999)).toEqual([])
    expect(dueKickWakes(holding, T + 300_000)).toEqual(['qin'])
    holding.qin = { ...holding.qin, wokeAt: T + 300_000 }
    expect(dueKickWakes(holding, T + 500_000)).toEqual([])
    expect(dueKickWakes(holding, T + 600_000)).toEqual(['qin'])
  })
  it('App 关了 3 小时再打开：每人只补叫一次，叫完重新计时', () => {
    const holding: PhoneHoldMap = { qin: held(), gu: held({ at: T + 60_000, kickId: 20 }) }
    const reopen = T + 3 * 3_600_000
    const due = dueKickWakes(holding, reopen)
    expect(due).toEqual(['qin', 'gu'])   // 等得最久的先
    for (const id of due) holding[id] = { ...holding[id], wokeAt: reopen }
    expect(dueKickWakes(holding, reopen + 1000)).toEqual([])
    expect(dueKickWakes(holding, reopen + PHONE_KICK_WAKE_MS)).toEqual(['qin', 'gu'])
  })
  it('有待处理的申请就不叫（一次只一份申请）', () => {
    const holding: PhoneHoldMap = { qin: held({ apply: { text: '我错了', at: T + 1 } }) }
    expect(dueKickWakes(holding, T + 10 * PHONE_KICK_WAKE_MS)).toEqual([])
    expect(unpostedApplies(holding)).toEqual(['qin'])
    holding.qin = { ...holding.qin, apply: { text: '我错了', at: T + 1, msgId: 99 } }
    expect(unpostedApplies(holding)).toEqual([])
  })
  it('接线：每 30 秒看一眼、全局一个一个叫、群里正在回就跳过、App 在后台不叫', () => {
    expect(app).toContain('window.setInterval(tick, 30_000)')
    expect(app).toContain("document.visibilityState === 'hidden'")
    expect(app).toContain('if (kickWakeRunningRef.current ||')
    expect(app).toContain('phoneConversationBusy(item.id) ? [] : dueKickWakes(item.phone!.holding, now, PHONE_KICK_WAKE_MS)')
    expect(app).toContain('const phoneConversationBusy = (conversationId: string) => generationControllers.current.has(conversationId) || phoneTurnRunningRef.current.has(conversationId)')
    // 先记 wokeAt 再请求：失败了也等下一个 5 分钟，不会每 30 秒重试
    const wake = app.slice(app.indexOf('const wakeHeldMember = '), app.indexOf('const postPhoneApplies = '))
    expect(wake.indexOf('wokeAt: now')).toBeLessThan(wake.indexOf('await completeChat'))
    expect(wake).toContain('message.id <= held.kickId')
  })
  it('叫醒那次请求：人设 + 记忆 + 被移出前的群聊 + 理由，一句自然的话，不加规则', () => {
    const messages = buildKickWakeMessages({ name: '秦放', userName: '周惟惟', groupTitle: '小群', card: { description: '嘴硬心软', personality: '' }, memories: ['她怕黑'], history: ['周惟惟：别催饭了', '〔群消息〕群主周惟惟将秦放移出群聊（理由：刷屏）'], reason: '刷屏' })
    expect(messages[0].content).toContain('你是秦放。')
    expect(messages[0].content).toContain('她怕黑')
    expect(messages[1].content).toContain('别催饭了')
    expect(messages[1].content).toContain('你被周惟惟移出了群（理由：刷屏）。想回去的话写一句入群申请给她；不想就回[不申请]。')
    expect(JSON.stringify(messages)).not.toMatch(/规则|必须|不要提及|禁止/)
    expect(buildKickWakeMessages({ name: '秦放', userName: '周惟惟', groupTitle: '小群', card: {}, memories: [], history: [], rejected: 1 })[1].content).toContain('她上次拒绝了你的入群申请。')
  })
  it('他回 [不申请] / 空 = 不申请；写了就留原话', () => {
    expect(parseKickWakeReply('[不申请]')).toBeNull()
    expect(parseKickWakeReply('算了。\n【不申请】')).toBeNull()
    expect(parseKickWakeReply('   ')).toBeNull()
    expect(parseKickWakeReply('秦放：“姐，我错了，让我回去吧”', '秦放')).toBe('姐，我错了，让我回去吧')
    expect(parseKickWakeReply('入群申请：不催饭了')).toBe('不催饭了')
    expect(Array.from(parseKickWakeReply('啊'.repeat(300)) || '')).toHaveLength(120)
  })
})

describe('v419 入群申请：同意 / 拒绝', () => {
  it('申请卡：不进角色们的记录，不算她没回的话', () => {
    const card = phoneKickApplyMessage(30, { targetId: 'qin', targetName: '秦放', text: '让我回去' }) as Message
    expect(card.text).toBe('秦放申请重新入群：“让我回去”')
    expect(phonePromptHistory([card], 10, T)).toEqual([])
    expect(phoneUnanswered([{ id: 1, role: 'user', text: '嗯' }, card]).map((item) => item.id)).toEqual([])
    expect(mergeMuteLines([], [card]).map((item) => item.id)).toEqual([30])
  })
  it('卡的状态看 holding：等处理 → 同意 / 拒绝 / 失效', () => {
    const card = { targetId: 'qin', targetName: '秦放', text: '让我回去' }
    const holding: PhoneHoldMap = { qin: { ...createPhoneHeld(T, 10, 4), apply: { text: '让我回去', at: T, msgId: 30 } } }
    expect(kickCardState(30, card, holding, {})).toBe('pending')
    expect(kickCardState(30, card, {}, { 30: 'approved' })).toBe('approved')
    expect(kickCardState(30, card, { qin: createPhoneHeld(T, 10, 4) }, { 30: 'rejected' })).toBe('rejected')
    expect(kickCardState(30, card, {}, {})).toBe('closed')
  })
  it('同意 = 「秦放已重新加入群聊」，拒绝 = 「你拒绝了秦放的入群申请」，都进记录', () => {
    expect(phoneKickTexts('rejoin', { userName: '周惟惟', targetName: '秦放' })).toEqual({ text: '秦放已重新加入群聊', history: '秦放已重新加入群聊' })
    expect(phoneKickTexts('reject', { userName: '周惟惟', targetName: '秦放' })).toEqual({ text: '你拒绝了秦放的入群申请', history: '群主周惟惟拒绝了秦放的入群申请' })
    const lines = [phoneKickMessage(40, 'reject', { userName: '周惟惟', targetId: 'qin', targetName: '秦放' }), phoneKickMessage(41, 'rejoin', { userName: '周惟惟', targetId: 'qin', targetName: '秦放' })] as Message[]
    expect(phonePromptHistory(lines, 10, T).map((item) => item.text)).toEqual(['〔群消息〕群主周惟惟拒绝了秦放的入群申请', '〔群消息〕秦放已重新加入群聊'])
  })
  it('接线：同意放回原位并删留置；拒绝去掉申请、wokeAt = now（5 分钟后再叫）', () => {
    const rejoin = app.slice(app.indexOf('const rejoinPhoneMember = '), app.indexOf('const rejectPhoneApply = '))
    expect(rejoin).toContain('restoreMember(item.participantIds, targetId, held.index)')
    expect(rejoin).toContain("'approved' as const")
    const reject = app.slice(app.indexOf('const rejectPhoneApply = '), app.indexOf('const purgePhoneHeld = '))
    expect(reject).toContain('wokeAt: now, rejected: (current.rejected || 0) + 1')
    expect(reject).toContain("'rejected' as const")
    expect(reject).not.toContain('participantIds')
    expect(app).toContain('onApprove={() => rejoinPhoneMember(conv.id, card.targetId)} onReject={() => rejectPhoneApply(conv.id, card.targetId)}')
  })
})

describe('v419 记忆不丢', () => {
  const character = { id: 'qin', name: '秦放' } as Character
  const conversation = (participantIds: string[]) => ({ id: 'g1', kind: 'group', participantIds, characterId: 'xie', messages: [], characterMemories: { qin: [{ id: 'm1', title: '', content: '她怕黑', enabled: true }] } }) as unknown as Conversation
  it('移出期间记忆原样留在对话里，回群后马上又读得到', () => {
    const kicked = conversation(removeMember(ids, 'qin'))
    expect(kicked.characterMemories?.qin).toHaveLength(1)
    expect(memoriesForConversationCharacter(kicked, character)).toEqual([])   // 不在群里时群聊请求不会带他
    const back = { ...kicked, participantIds: restoreMember(kicked.participantIds, 'qin', 4) }
    expect(memoriesForConversationCharacter(back, character).map((item) => item.content)).toEqual(['她怕黑'])
  })
  it('叫醒时也带着他的记忆；改群设置不会丢他的绑定 / 渠道；彻底删除不删角色、不删记忆', () => {
    expect(app).toContain('const asMember = { ...live, participantIds: [...(live.participantIds || []), targetId] }')
    expect(app).toContain('memoriesForConversationCharacter(asMember, speaker)')
    expect(app).toContain('const keepHeld = heldIds(item.phone?.holding).filter((id) => !phoneDraft.memberIds.includes(id))')
    expect(app).toContain('phoneDraft.memberIds.includes(id) || keepHeld.includes(id)')
    const purge = app.slice(app.indexOf('const purgePhoneHeld = '), app.indexOf('const wakeHeldMember = '))
    expect(purge).toContain('window.confirm(')
    expect(purge).not.toMatch(/setCharacters|characterMemories|messages/)
  })
  it('存在对话里（phone.holding），跟着完整备份走', () => {
    const lifecycle = readFileSync('src/conversationLifecycle.ts', 'utf8')
    expect(lifecycle).toContain('holding?: PhoneHoldMap')
    expect(lifecycle).toContain('kickOutcomes?: Record<string, PhoneKickOutcome>')
    expect(app).toContain("'weijing.conversations': conversations")
    expect(heldIds({ qin: createPhoneHeld(T, 1, 0) })).toEqual(['qin'])
    expect(isPhoneHeld(undefined, 'qin')).toBe(false)
  })
})

describe('v419 入口', () => {
  it('心声卡、禁言框上有「移出群聊」；确认框有一行理由；没有 header / accept', () => {
    const card = renderToStaticMarkup(createElement(PhoneVoiceCard, { name: '秦放', voice: '', acts: [], onClose: noop, onPat: noop, mute: { muted: false, remaining: '' }, onMute: noop, onUnmute: noop, onKick: noop }))
    expect(card).toContain('>禁言<')
    expect(card).toContain('>移出群聊<')
    const sheet = renderToStaticMarkup(createElement(PhoneMuteSheet, { name: '秦放', durations: [{ key: '1h', label: '1小时' }], muted: null, onMute: noop, onUnmute: noop, onClose: noop, onKick: noop }))
    expect(sheet).toContain('移出群聊')
    const kick = renderToStaticMarkup(createElement(PhoneKickSheet, { name: '秦放', onKick: noop, onClose: noop }))
    expect(kick).toContain('将 秦放 移出群聊？')
    expect(kick).toContain('理由（可不填）')
    for (const html of [card, sheet, kick]) { expect(html).not.toContain('<header'); expect(html).not.toContain('accept=') }
  })
  it('申请卡：等处理有同意 / 拒绝；处理过只显示结果', () => {
    const pending = renderToStaticMarkup(createElement(PhoneKickApplyRow, { name: '秦放', text: '让我回去', state: 'pending', onApprove: noop, onReject: noop }))
    expect(pending).toContain('申请重新入群：“让我回去”')
    expect(pending).toContain('>同意<')
    expect(pending).toContain('>拒绝<')
    const done = renderToStaticMarkup(createElement(PhoneKickApplyRow, { name: '秦放', text: '让我回去', state: 'rejected', onApprove: noop, onReject: noop }))
    expect(done).toContain('已拒绝')
    expect(done).not.toContain('>同意<')
  })
  it('聊天信息：人数只算在群里的；「已移出（留置区）」列出移出时间、拉回群、彻底删除', () => {
    const html = renderToStaticMarkup(createElement(PhoneChatInfo, { title: '小群（8）', dm: false, members: people.filter((item) => item.id !== 'qin'), notice: null, onSaveNotice: noop, onClose: noop, onSearch: noop, onChatSettings: noop, held: [{ id: 'qin', name: '秦放', at: T, reason: '刷屏', applying: true }], onPullBack: noop, onPurge: noop }))
    expect(html).toContain('聊天信息（8）')
    expect(html).toContain('已移出（留置区）')
    expect(html).toContain('移出 · 刷屏')
    expect(html).toContain('拉回群')
    expect(html).toContain('彻底删除')
    expect(html).toContain('申请中')
    expect(html).not.toContain('<header>')
    const none = renderToStaticMarkup(createElement(PhoneChatInfo, { title: '小群', dm: false, members: people, notice: null, onSaveNotice: noop, onClose: noop, onSearch: noop, onChatSettings: noop }))
    expect(none).toContain('已移出（留置区）')   // v420 起空的也显示
    expect(none).toContain('暂无。点成员头像 → 移出群聊')
  })
  it('样式没有毛玻璃', () => {
    const css = readFileSync('src/phone-wechat.css', 'utf8')
    expect(css.slice(css.indexOf('/* v419'))).not.toContain('backdrop-filter')
  })
})
