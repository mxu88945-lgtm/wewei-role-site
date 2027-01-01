import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TakeoutPin } from './PhoneTakeout'
import { createTakeout, nextTakeoutChangeAt, readTakeoutNotified, takeoutDeliveryAlerts, takeoutHistoryText, takeoutNoticeAnchors, takeoutPinEntries, takeoutPinText, takeoutStageNotices, type TakeoutOrder } from './phoneTakeout'

// v505 外卖右上角小窗 + 阶段灰字 + 送达提醒
const AT = new Date(2027, 0, 1, 19, 58).getTime()
const order = (extra: Partial<TakeoutOrder> = {}) => ({ ...createTakeout({ shop: '潮味砂锅粥', items: [{ name: '鲜虾干贝砂锅粥', qty: 1 }], total: 58, fromId: 'gh', fromName: '顾荒', toId: 'user', toName: '周惟惟', at: AT, etaMin: 20, random: () => 0.5 }), ...extra })
const min = (n: number) => AT + n * 60_000
const msgs = (o: TakeoutOrder, more: Array<{ id: number }> = []) => [{ id: AT - 60_000 }, { id: AT, takeout: o }, ...more]

describe('v505 外卖小窗', () => {
  it('在路上：显示谁点的、阶段、预计时间；送达没签收排最前且醒目', () => {
    const [entry] = takeoutPinEntries(msgs(order()), min(13))
    expect(takeoutPinText(entry)).toEqual({ title: '🛵 顾荒给你点的潮味砂锅粥', status: '配送中 · 预计 20:18' })
    const late = order({ id: 'b', at: AT - 30 * 60_000 })
    const list = takeoutPinEntries([{ id: AT - 30 * 60_000, takeout: late }, { id: AT, takeout: order() }], min(5))
    expect(list.map((item) => [item.order.id === 'b', item.awaiting])).toEqual([[true, true], [false, false]])
    expect(takeoutPinText(list[0]).status).toBe('外卖已送达，还没确认收货')
  })
  it('签收后消失；她点给别人的送达就消失；24 小时前的老单不出；撤回的不出', () => {
    expect(takeoutPinEntries(msgs(order({ received: true })), min(25))).toEqual([])
    expect(takeoutPinEntries(msgs(order({ fromId: 'user', fromName: '周惟惟', toId: 'gh', toName: '顾荒' })), min(25))).toEqual([])
    expect(takeoutPinEntries(msgs(order({ fromId: 'user', fromName: '周惟惟', toId: 'gh', toName: '顾荒' })), min(5))).toHaveLength(1)
    expect(takeoutPinEntries(msgs(order()), AT + 25 * 3600_000)).toEqual([])
    expect(takeoutPinEntries([{ id: AT, takeout: order(), phoneRecall: {} }], min(5))).toEqual([])
  })
  it('小窗组件：多单 +1，送达没签收有「确认收货」按钮（小窗里一键完成）', () => {
    const entries = takeoutPinEntries([{ id: AT - 30 * 60_000, takeout: order({ id: 'b', at: AT - 30 * 60_000 }) }, { id: AT, takeout: order() }], min(5))
    const html = renderToStaticMarkup(<TakeoutPin entries={entries} stacked={0} onJump={() => {}} onReceive={() => {}} />)
    expect(html).toContain('+1')
    expect(html).toContain('确认收货')
    expect(html).toContain('pwx-pin-card due')
    const going = renderToStaticMarkup(<TakeoutPin entries={takeoutPinEntries(msgs(order()), min(3))} stacked={1} onJump={() => {}} onReceive={() => {}} />)
    expect(going).not.toContain('确认收货')
    expect(going).toContain('商家出餐 · 预计 20:18')
    expect(going).toContain('stacked-1')
  })
})

describe('v505 阶段灰字', () => {
  it('出餐 / 配送 / 送达三行，按时间出；送达没签收带确认收货', () => {
    expect(takeoutStageNotices(msgs(order()), min(1))).toEqual([])
    const all = takeoutStageNotices(msgs(order()), min(21))
    expect(all.map((item) => item.step)).toEqual([1, 3, 4])
    expect(all[1].text).toBe('🛵 顾荒给你点的潮味砂锅粥 · 骑手开始配送，预计 20:18 送达')
    expect(all[2].receive).toBe(true)
    const done = takeoutStageNotices(msgs(order({ received: true })), min(21))
    expect(done[2]).toMatchObject({ receive: false, text: '🛵 顾荒给你点的潮味砂锅粥 · 已送达，你已确认收货' })
  })
  it('挂在那个时刻之前的最后一条消息后面，不早于卡片', () => {
    const list = msgs(order(), [{ id: min(1) }, { id: min(5) }, { id: min(30) }])
    const anchors = takeoutNoticeAnchors(list, takeoutStageNotices(list, min(31)), (item) => item.id)
    expect(anchors.get(min(1))?.map((item) => item.step)).toEqual([1])
    expect(anchors.get(min(5))?.map((item) => item.step)).toEqual([3, 4])
    expect(anchors.get(AT - 60_000)).toBeUndefined()
  })
  it('下一次变化时间：出餐那刻；全送达后没有', () => {
    expect(nextTakeoutChangeAt(msgs(order()), min(0.5))).toBe(min(2))
    expect(nextTakeoutChangeAt(msgs(order()), min(21))).toBeUndefined()
  })
  it('灰字不进消息（不进模型上下文）：App 只在渲染时算，receiveTakeout 共用卡片的完成', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('takeoutNoticeAnchors(messages, takeoutStageNotices(messages, Date.now())')
    expect(app).toContain('onClick={() => receiveTakeout(note.messageId)}>外卖到了 · 点这里确认收货</button>')
    expect(app).toContain('onReceive={receiveTakeout}')
    expect(app).not.toMatch(/phoneNotice: true[^\n]{0,80}takeout/)
  })
})

describe('v505 送达提醒 + 角色上下文', () => {
  it('送达没签收、没提醒过的才提醒一次', () => {
    expect(takeoutDeliveryAlerts(msgs(order()), [], min(10))).toEqual([])
    expect(takeoutDeliveryAlerts(msgs(order()), [], min(21))).toHaveLength(1)
    expect(takeoutDeliveryAlerts(msgs(order()), [order().id], min(21))).toEqual([])
    expect(readTakeoutNotified('oops')).toEqual([])
  })
  it('模型记录里：送达没签收 / 已签收', () => {
    expect(takeoutHistoryText(order(), min(21))).toContain('当前状态：已送达，她还没点签收')
    expect(takeoutHistoryText(order({ received: true }), min(21))).toContain('当前状态：已送达，她已签收')
    expect(takeoutHistoryText(order({ fromId: 'user', toId: 'gh' }), min(21))).not.toContain('签收')
  })
})
