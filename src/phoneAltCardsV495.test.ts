import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Message } from './conversationLifecycle'
import { phonePromptHistory } from './phoneGroup'
import { phoneAltOf, phoneAltPromptText, phoneCardSender, type PhoneAlt } from './phoneAlts'
import { applyRedPacketTags, buildRedPacketNote, createRedPacket, findRedPacket, parseRedPacketLine, redPacketText, transferText, TRANSFER_NOTE, withdrawRedPacket } from './phoneFun'
import { addPhoneGift, buildPhoneGiftMemoryNote, normalizePhoneGiftState, PHONE_GIFT_CATALOG, phoneGiftMessage, phoneGiftReactionPrompt } from './phoneGifts'
import { applyPhoneRecall, phoneRecallEditableText } from './phoneRecall'
import { buildTakeoutDeliveredNote, createTakeout, userTakeoutText } from './phoneTakeout'

const USER = '周惟惟'
const AVATAR = 'data:image/jpeg;base64,AAAA'
const liuwen: PhoneAlt = { id: 'alt-lw', name: '刘雯', gender: '女', avatar: AVATAR }
const phoneAsAlt = { alts: [liuwen], speakingAs: 'alt-lw' }
const phoneSelf = { alts: [liuwen] }
const NOW = 1_767_000_000_000

/** 一条用户消息进模型时的样子：先过 phonePromptHistory，再像 App 那样给身份消息加署名。 */
const promptTexts = (messages: Message[], phone: typeof phoneAsAlt | typeof phoneSelf) => phonePromptHistory(messages, 24, NOW).map((message) => (message.role === 'user' && message.asAlt ? phoneAltPromptText(message, phone) : message.text).replace(/^\[发送于[^\]]*\]\s*/, ''))

describe('v495 身份发卡片：谁的名义', () => {
  it('身份生效 = 身份名 + asAlt/altName/altAvatar；本人 / 私聊 = 她本人、不带字段', () => {
    const alt = phoneCardSender(phoneAsAlt, USER)
    expect(alt.name).toBe('刘雯')
    expect(alt.fields).toEqual({ asAlt: 'alt-lw', altName: '刘雯', altAvatar: AVATAR })
    expect(phoneCardSender(phoneSelf, USER)).toEqual({ name: USER, fields: {} })
    expect(phoneCardSender({ ...phoneAsAlt, dm: true }, USER)).toEqual({ name: USER, fields: {} })
    expect(phoneCardSender(undefined, USER)).toEqual({ name: USER, fields: {} })
  })
})

describe('v495 身份发红包', () => {
  const sender = phoneCardSender(phoneAsAlt, USER)
  const packet = createRedPacket({ conversationId: 'g1', fromId: sender.alt!.id, fromName: sender.name, total: 50000, count: 17, note: '见面礼，来自雯姐', at: NOW, random: () => 0.5 })
  const message: Message = { id: NOW, role: 'user', text: redPacketText(packet), ...sender.fields }

  it('显示：卡片认出的是刘雯，气泡头像 / 名字是身份的（删了身份也靠 altAvatar 留住头像）', () => {
    const info = parseRedPacketLine(message.text)!
    expect(info.fromName).toBe('刘雯')
    expect(info.note).toBe('见面礼，来自雯姐')
    expect(findRedPacket([packet], 'g1', info, message.id)?.id).toBe(packet.id)
    expect(phoneAltOf(message, phoneAsAlt)).toMatchObject({ name: '刘雯', avatar: AVATAR })
    expect(phoneAltOf(message, {})).toMatchObject({ name: '刘雯', avatar: AVATAR })
  })
  it('存储：消息带 asAlt/altName/altAvatar，红包记录署身份', () => {
    expect(message).toMatchObject({ asAlt: 'alt-lw', altName: '刘雯', altAvatar: AVATAR })
    expect(packet.fromName).toBe('刘雯')
    expect(JSON.stringify(packet)).not.toContain(USER)
  })
  it('提示词：署名是【刘雯｜群里另一位真人用户…】，红包规则段 / 抢红包结果 / 手气最佳都只有刘雯', () => {
    const texts = promptTexts([message], phoneAsAlt)
    expect(texts[0]).toContain('【刘雯｜群里另一位真人用户的发言】')
    expect(texts.join('\n')).not.toContain(USER)
    const note = buildRedPacketNote([packet], 'g1', 'xie', NOW + 1000)
    expect(note).toContain('刘雯发的红包「见面礼，来自雯姐」')
    expect(note).not.toContain(USER)
    const grabbed = applyRedPacketTags('谢谢雯姐！', { conversationId: 'g1', speakerId: 'xie', speakerName: '谢聿衡', points: { balances: {}, log: [] } as never, packets: [packet], now: NOW + 2000, autoGrab: true })
    expect(grabbed.text).toContain('抢到刘雯的红包')
    expect(grabbed.text).not.toContain(USER)
    const one = createRedPacket({ conversationId: 'g1', fromId: 'alt-lw', fromName: '刘雯', total: 10, count: 1, at: NOW, random: () => 0.5 })
    const two = createRedPacket({ conversationId: 'g1', fromId: 'alt-lw', fromName: '刘雯', total: 10, count: 2, at: NOW, random: () => 0.5 })
    const done = applyRedPacketTags('', { conversationId: 'g1', speakerId: 'a', speakerName: '甲', points: { balances: {}, log: [] } as never, packets: [one, two], now: NOW, autoGrab: true })
    const done2 = applyRedPacketTags('', { conversationId: 'g1', speakerId: 'b', speakerName: '乙', points: done.points, packets: done.packets, now: NOW, autoGrab: true })
    expect(done2.text).toMatch(/🏆 刘雯的(第2个)?红包抢完了/)
    expect(done2.text).not.toContain(USER)
  })
  it('本人模式不变：署她本人、没有身份字段、不加署名行', () => {
    const self = phoneCardSender(phoneSelf, USER)
    const own = createRedPacket({ conversationId: 'g1', fromId: 'user', fromName: self.name, total: 100, count: 2, at: NOW })
    const ownMessage: Message = { id: NOW, role: 'user', text: redPacketText(own), ...self.fields }
    expect(ownMessage.text).toBe('🧧 周惟惟 发了一个金币红包：100 金币 · 2 个')
    expect(ownMessage.asAlt).toBeUndefined()
    expect(promptTexts([ownMessage], phoneSelf)).toEqual(['🧧 周惟惟 发了一个金币红包：100 金币 · 2 个'])
  })
})

describe('v495 身份转账 / 礼物 / 外卖 / 拍一拍', () => {
  const sender = phoneCardSender(phoneAsAlt, USER)
  it('转账：那行和提示词都是刘雯；有身份时规则段不再说「就是她转的」；没身份逐字照旧', () => {
    const message: Message = { id: NOW, role: 'user', text: `@谢聿衡 ${transferText(sender.name, '谢聿衡', 520, '见面礼')}`, ...sender.fields }
    expect(message.text).toContain('💸 刘雯 转账给 谢聿衡：520 金币｜见面礼')
    expect(promptTexts([message], phoneAsAlt).join('\n')).not.toContain(USER)
    expect(TRANSFER_NOTE(USER, true)).not.toContain('就是她单独转')
    expect(TRANSFER_NOTE(USER, true)).toContain('谢的时候谢 A')
    expect(TRANSFER_NOTE(USER)).toBe(TRANSFER_NOTE(USER, false))
    expect(TRANSFER_NOTE(USER)).toContain(`看到「💸 ${USER} 转账给 某人：N 金币」就是她单独转给那一个人的金币`)
  })
  it('礼物：消息 / 反应提示署刘雯，记录标 fromAlt，礼物记忆里不算到周惟惟头上', () => {
    const item = PHONE_GIFT_CATALOG[0]
    expect(phoneGiftMessage(sender.name, '谢聿衡', item, '')).toContain('🎁 礼物｜刘雯送给谢聿衡')
    const prompt = phoneGiftReactionPrompt(USER, item, '收下', true, { name: '刘雯', gender: '女' })
    expect(prompt).toContain('刘雯')
    expect(prompt).not.toContain(USER)
    expect(phoneGiftReactionPrompt(USER, item, '', true)).toContain(`${USER}刚刚主动送给你`)
    const added = addPhoneGift({ records: [] }, 'xie', item, '', NOW, '刘雯')
    const state = normalizePhoneGiftState(JSON.parse(JSON.stringify(added.state)))
    expect(state.records[0].fromAlt).toBe('刘雯')
    const note = buildPhoneGiftMemoryNote(state, 'xie', USER)
    expect(note).toContain('刘雯送你')
    expect(note).not.toContain(USER)
    const mixed = addPhoneGift(state, 'xie', item, '', NOW + 1)
    const both = buildPhoneGiftMemoryNote(mixed.state, 'xie', USER)
    expect(both).toContain(`${USER}送你`)
    expect(both).toContain('刘雯送你')
  })
  it('外卖：卡片 / 进记录那行 / 送到后的私下说明都署刘雯', () => {
    const order = createTakeout({ shop: '阿嬷砂锅粥', items: [{ name: '鲜虾粥', qty: 1 }], total: 30, note: '趁热', fromId: 'user', fromName: sender.name, toId: 'xie', toName: '谢聿衡', at: NOW })
    const message: Message = { id: NOW, role: 'user', text: userTakeoutText(order, false), takeout: order, ...sender.fields }
    expect(promptTexts([message], phoneAsAlt).join('\n')).not.toContain(USER)
    expect(buildTakeoutDeliveredNote([order], USER)).toContain('你收到了刘雯给你点的')
    expect(buildTakeoutDeliveredNote([order], USER)).not.toContain(USER)
    const own = { ...order, fromName: USER }
    expect(buildTakeoutDeliveredNote([own], USER)).toContain(`你收到了${USER}给你点的「阿嬷砂锅粥」鲜虾粥，已经送到你手上了（她的备注：趁热）`)
  })
  it('App 接线：红包 / 转账 / 外卖 / 礼物 / 拍一拍都走 phoneCardSender；游戏和投票不动', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    const body = (name: string) => app.slice(app.indexOf(`const ${name} = `), app.indexOf('\n  }\n', app.indexOf(`const ${name} = `)))
    for (const name of ['sendRedPacket', 'sendTransfer', 'sendTakeout', 'sendPhoneGift', 'patNow']) expect(body(name)).toContain('phoneCardSender(')
    expect(body('sendRedPacket')).toContain('...sender.fields')
    expect(body('sendTransfer')).toContain('...sender.fields')
    expect(body('sendRedPacket')).not.toContain("fromId: 'user', fromName: identityFor(conversation).name")
    expect(body('sendPoll')).not.toContain('phoneCardSender')
    expect(body('playPhoneGame')).not.toContain('phoneCardSender')
  })
})

describe('v495 撤回', () => {
  const sender = phoneCardSender(phoneAsAlt, USER)
  const packet = createRedPacket({ conversationId: 'g1', fromId: 'alt-lw', fromName: '刘雯', total: 50000, count: 17, note: '见面礼，来自雯姐', at: NOW })
  const message: Message = { id: NOW, role: 'user', text: redPacketText(packet), ...sender.fields }

  it('撤回的消息不进请求：只剩一行【刘雯撤回了一条消息】，原文 / 祝福语都不在', () => {
    const recalled = applyPhoneRecall([message, { id: NOW + 1, role: 'user', text: '大家好' }], message.id, '刘雯', NOW + 5)
    const texts = promptTexts(recalled, phoneAsAlt)
    expect(texts[0]).toBe('【刘雯撤回了一条消息】')
    expect(texts.join('\n')).not.toContain('见面礼')
    expect(texts.join('\n')).not.toContain('50000')
    expect(texts.join('\n')).not.toContain(USER)
  })
  it('撤回红包：没人抢的整个收回，规则段不再提它；有人抢过的到此为止', () => {
    expect(withdrawRedPacket([packet], packet.id)).toEqual([])
    const note = buildRedPacketNote(withdrawRedPacket([packet], packet.id), 'g1', 'xie', NOW)
    expect(note).not.toContain('见面礼')
    const grabbed = { ...packet, grabs: [{ id: 'a', name: '甲', amount: 3, at: NOW }] }
    const closed = withdrawRedPacket([grabbed], packet.id)
    expect(closed[0].count).toBe(1)
    expect(buildRedPacketNote(closed, 'g1', 'xie', NOW)).not.toContain('见面礼')
  })
  it('「重新编辑」只回填她自己写的：红包祝福语 / 转账留言 / 礼物附言 / 外卖备注，不带「🧧 某某 发了…」', () => {
    expect(phoneRecallEditableText({ text: '🧧 周惟惟 发了一个金币红包：50000 金币 · 17 个｜见面礼，来自雯姐' })).toBe('见面礼，来自雯姐')
    expect(phoneRecallEditableText({ text: '🧧 周惟惟 发了一个金币红包：100 金币 · 2 个' })).toBe('')
    expect(phoneRecallEditableText({ text: '@谢聿衡 💸 周惟惟 转账给 谢聿衡：520 金币｜拿去买奶茶' })).toBe('拿去买奶茶')
    expect(phoneRecallEditableText({ text: phoneGiftMessage(USER, '谢聿衡', PHONE_GIFT_CATALOG[0], '生日快乐') })).toBe('生日快乐')
    const order = createTakeout({ shop: '粥铺', items: [{ name: '粥', qty: 1 }], total: 20, note: '少放葱', fromId: 'user', fromName: USER, toId: 'xie', toName: '谢聿衡', at: NOW })
    expect(phoneRecallEditableText({ text: userTakeoutText(order, false), takeout: order })).toBe('少放葱')
    expect(phoneRecallEditableText({ text: '今天好累\n想吃火锅' })).toBe('今天好累\n想吃火锅')
    expect(phoneRecallEditableText({ text: '看图', images: [{ id: 'i', dataUrl: AVATAR, width: 1, height: 1 }] as never })).toBe('')
    const app = readFileSync('src/App.tsx', 'utf8')
    const recall = app.slice(app.indexOf('const recallPhoneMessage = '), app.indexOf('const reeditRecalledMessage = '))
    expect(recall).toContain('phoneRecallEditableText(message)')
    expect(recall).toContain('withdrawRedPacket(')
    expect(recall).not.toContain('phoneRecallDraftRef.current.set(`${conv.id}:${message.id}`, message.text)')
  })
})

describe('v495 更新卡', () => {
  it('当前版本 v495，一两句说明；v494 的说明进了 UPDATE_HISTORY 最前面', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    const card = app.slice(app.indexOf('function UpdateCard()'), app.indexOf('</section>', app.indexOf('function UpdateCard()')))
    expect(card).toContain('当前版本：v495 · 2026.12.30')
    expect(card).toContain('用其他身份发红包')
    const history = app.slice(app.indexOf('const UPDATE_HISTORY'), app.indexOf('function UpdateCard()'))
    expect(history.indexOf('["v494", ')).toBeGreaterThan(0)
    expect(history.indexOf('["v494", ')).toBeLessThan(history.indexOf('["v493", '))
  })
})
