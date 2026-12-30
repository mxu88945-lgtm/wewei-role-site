import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Message } from './conversationLifecycle'
import { buildRedPacketNote, createRedPacket, redPacketText, type RedPacket } from './phoneFun'
import { applyPhoneRecall, sweepRecalledRedPackets } from './phoneRecall'

const USER = '周惟惟'
const NOW = 1_767_000_000_000
const make = (over: Partial<Parameters<typeof createRedPacket>[0]> = {}) => createRedPacket({ conversationId: 'g1', fromId: 'user', fromName: USER, total: 100, count: 3, note: '新年快乐', at: NOW, random: () => 0.5, ...over })
const sent = (packet: RedPacket, id: number): Message => ({ id, role: 'user', text: redPacketText(packet) })

describe('v496 迁移清理：v495 之前撤回的红包', () => {
  it('没人抢、消息已撤回（旧版只撤了消息）→ 红包整个删掉，规则段不再有发送人和祝福语', () => {
    const packet = make()
    const messages = applyPhoneRecall([sent(packet, 1), { id: 2, role: 'user', text: '大家好' }], 1, USER, NOW + 60_000)
    expect(buildRedPacketNote([packet], 'g1', 'xie', NOW + 70_000)).toContain(USER)
    const swept = sweepRecalledRedPackets([packet], [{ id: 'g1', messages }])
    expect(swept.changed).toBe(true)
    expect(swept.list).toEqual([])
    const note = buildRedPacketNote(swept.list, 'g1', 'xie', NOW + 70_000)
    expect(note).not.toContain(USER)
    expect(note).not.toContain('新年快乐')
  })
  it('有人抢过 → 标记结束（份数收成已抢人数），不再算没抢完', () => {
    const packet = { ...make(), grabs: [{ id: 'xie', name: '谢聿衡', amount: 30, at: NOW + 1000 }] }
    const messages = applyPhoneRecall([sent(packet, 1)], 1, USER, NOW + 60_000)
    const swept = sweepRecalledRedPackets([packet], [{ id: 'g1', messages }])
    expect(swept.changed).toBe(true)
    expect(swept.list[0]).toMatchObject({ count: 1, shares: [packet.shares[0]] })
    const note = buildRedPacketNote(swept.list, 'g1', 'lin', NOW + 70_000)
    expect(note).not.toContain(USER)
    expect(note).not.toContain('新年快乐')
    // 再扫一次不再改动
    expect(sweepRecalledRedPackets(swept.list, [{ id: 'g1', messages }]).changed).toBe(false)
  })
  it('身份（alt-）发的红包也清；消息还在的红包、角色发的红包、没撤回过的群都不动', () => {
    const altPacket = make({ fromId: 'alt-lw', fromName: '刘雯', note: '见面礼' })
    const kept = make({ note: '还在', at: NOW + 5 })
    const charPacket = make({ fromId: 'xie', fromName: '谢聿衡', note: '我发的', at: NOW + 6 })
    const messages = applyPhoneRecall([sent(altPacket, 1), sent(kept, 2), { id: 3, role: 'assistant', characterId: 'xie', text: redPacketText(charPacket) }], 1, '刘雯', NOW + 60_000)
    const other = make({ conversationId: 'g2', note: '别的群' })
    const swept = sweepRecalledRedPackets([altPacket, kept, charPacket, other], [{ id: 'g1', messages }, { id: 'g2', messages: [{ id: 9, role: 'user', text: '没有红包消息但也没撤回' }] }])
    expect(swept.list.map((packet) => packet.note)).toEqual(['还在', '我发的', '别的群'])
  })
  it('同样内容发了两次、撤回了先发的那条：只收一个（早的）', () => {
    const first = make({ at: NOW })
    const second = make({ at: NOW + 120_000 })
    const messages = applyPhoneRecall([sent(first, 1), sent(second, 2)], 1, USER, NOW + 60_000)
    const swept = sweepRecalledRedPackets([first, second], [{ id: 'g1', messages }])
    expect(swept.list.map((packet) => packet.id)).toEqual([second.id])
  })
  it('撤回早于发红包时间（不是这条红包的撤回）→ 不动', () => {
    const packet = make({ at: NOW + 120_000 })
    const messages = applyPhoneRecall([{ id: 1, role: 'user', text: '打错了' }], 1, USER, NOW + 60_000)
    expect(sweepRecalledRedPackets([packet], [{ id: 'g1', messages }])).toEqual({ list: [packet], changed: false })
  })
  it('App：启动扫全部小手机聊天、进小手机聊天再扫这一个，有改动才写回', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    const block = app.slice(app.indexOf('// v496 迁移清理'), app.indexOf('// v418 打开群聊就看禁言到没到期'))
    expect(block).toContain('sweepRecalledRedPackets(readRedPackets(), scope)')
    expect(block).toContain('if (swept.changed) writeRedPackets(swept.list)')
    expect(block).toContain('[recallSweepConversationId]')
    expect(block).toContain('recallSweepAllDone')
  })
})
