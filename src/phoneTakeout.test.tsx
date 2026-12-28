import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { EMPTY_POINTS, addPoints } from './phonePoints'
import { applyTakeoutTag, buildTakeoutDeliveredNote, buildTakeoutNote, chargeTakeout, createTakeout, parseTakeoutItems, pendingDeliveredToMe, randomEta, stripTakeoutForStreaming, TAKEOUT_SHOPS, takeoutCart, takeoutClock, takeoutEtaAt, takeoutHistoryText, takeoutProgress, userTakeoutText, type TakeoutOrder } from './phoneTakeout'
import { TakeoutCard, TakeoutSheet } from './PhoneTakeout'
import { cleanPhoneOutput, phonePromptHistory, phoneStreamPreview } from './phoneGroup'
import type { Message } from './conversationLifecycle'

const NOW = new Date(2026, 11, 28, 18, 0, 0).getTime()
const rich = addPoints(EMPTY_POINTS, 'gu', 200, 'test', NOW - 1000)
const ctx = (over: Partial<Parameters<typeof applyTakeoutTag>[1]> = {}) => ({ speakerId: 'gu', speakerName: '顾琛', userName: '周惟惟', points: rich, messages: [], now: NOW, random: () => 0.5, ...over })
const order = (over: Partial<TakeoutOrder> = {}): TakeoutOrder => ({ ...createTakeout({ shop: '阿嬷砂锅粥', items: [{ name: '鲜虾砂锅粥', qty: 1 }, { name: '玉米烙', qty: 2 }], total: 70, note: '趁热喝', fromId: 'gu', fromName: '顾琛', toId: 'user', toName: '周惟惟', at: NOW, etaMin: 20, ...over }), ...over })

describe('v474 外卖标签解析', () => {
  it('单独一行的标签变成卡片，正文去掉这行，从他积分扣', () => {
    const out = applyTakeoutTag('又不吃饭？\n【外卖：阿嬷砂锅粥｜鲜虾砂锅粥、玉米烙×2｜58｜趁热喝，别又熬夜】\n乖乖等着', ctx())
    expect(out.text).toBe('又不吃饭？\n乖乖等着')
    expect(out.order?.shop).toBe('阿嬷砂锅粥')
    expect(out.order?.items).toEqual([{ name: '鲜虾砂锅粥', qty: 1 }, { name: '玉米烙', qty: 2 }])
    expect(out.order?.total).toBe(58)
    expect(out.order?.note).toBe('趁热喝，别又熬夜')
    expect(out.order?.toId).toBe('user')
    expect(out.order?.credit).toBeUndefined()
    expect(out.order!.etaMin).toBeGreaterThanOrEqual(15)
    expect(out.order!.etaMin).toBeLessThanOrEqual(35)
    expect(out.points.balances.gu).toBe(142)
  })
  it('备注可空、半角括号和竖线也认', () => {
    const out = applyTakeoutTag('[外卖:咔滋炸鸡|招牌炸鸡|39]', ctx())
    expect(out.text).toBe('')
    expect(out.order?.note).toBe('')
    expect(out.order?.total).toBe(39)
  })
  it('积分不够照常下单，标赊账、扣成负数', () => {
    const poor = addPoints(EMPTY_POINTS, 'gu', 10, 'x', NOW - 1)
    const out = applyTakeoutTag('【外卖：小樽寿司｜鳗鱼饭｜48｜】', ctx({ points: poor }))
    expect(out.order?.credit).toBe(true)
    expect(out.points.balances.gu).toBe(-38)
  })
  it('坏格式忽略：不下单、不扣分，标签也不留在正文', () => {
    for (const bad of ['【外卖：随便点点】', '【外卖：店｜菜】', '【外卖：店｜菜｜很多钱】', '【外卖：店｜｜30】']) {
      const out = applyTakeoutTag(`吃点东西\n${bad}`, ctx())
      expect(out.order).toBeNull()
      expect(out.text).toBe('吃点东西')
      expect(out.points).toBe(rich)
    }
    expect(applyTakeoutTag('今天没点外卖', ctx()).text).toBe('今天没点外卖')
  })
  it('模型照抄记录里的「【外卖】…」那行也去掉', () => {
    expect(applyTakeoutTag('嗯\n【外卖】顾琛 给 周惟惟 点了 粥', ctx()).text).toBe('嗯')
  })
  it('同一会话 2 小时内最多一次：超过就忽略标签只留文字', () => {
    const earlier = [{ takeout: order({ at: NOW - 60 * 60_000 }) }]
    const out = applyTakeoutTag('再给你加一份\n【外卖：甜度百分百｜芒果千层｜32｜】', ctx({ messages: earlier }))
    expect(out.order).toBeNull()
    expect(out.limited).toBe(true)
    expect(out.text).toBe('再给你加一份')
    expect(out.points).toBe(rich)
    const old = [{ takeout: order({ at: NOW - 3 * 3600_000 }) }]
    expect(applyTakeoutTag('【外卖：甜度百分百｜芒果千层｜32｜】', ctx({ messages: old })).order).not.toBeNull()
    // 她点给他的不算他的次数
    const mine = [{ takeout: order({ fromId: 'user', toId: 'gu', at: NOW - 10 * 60_000 }) }]
    expect(applyTakeoutTag('【外卖：甜度百分百｜芒果千层｜32｜】', ctx({ messages: mine })).order).not.toBeNull()
  })
  it('小手机清理不会先把标签吃掉（解析在清理之后）', () => {
    const raw = '嗯\n【外卖：阿嬷砂锅粥｜鲜虾砂锅粥、玉米烙｜46｜趁热喝，别又熬夜】'
    expect(applyTakeoutTag(cleanPhoneOutput(raw), ctx()).order?.total).toBe(46)
  })
  it('菜品数量解析', () => {
    expect(parseTakeoutItems('羊肉串x10、可乐*2，烤韭菜')).toEqual([{ name: '羊肉串', qty: 10 }, { name: '可乐', qty: 2 }, { name: '烤韭菜', qty: 1 }])
  })
  it('流式预览先把标签藏起来', () => {
    expect(stripTakeoutForStreaming('等着。\n【外卖：阿嬷')).toBe('等着。\n')
    expect(phoneStreamPreview('等着。\n【外卖：阿嬷砂锅粥｜粥｜30｜】\n')).toBe('等着。')
  })
  it('给模型的说明带余额和限流', () => {
    const note = buildTakeoutNote({ speakerId: 'gu', userName: '周惟惟', points: rich, messages: [], now: NOW })
    expect(note).toContain('【外卖：店名｜菜品1、菜品2｜金额｜一句备注】')
    expect(note).toContain('你现在有 200 积分')
    expect(note).toContain('20–150 积分')
    expect(note).not.toContain('2 小时内已经点过')
    expect(buildTakeoutNote({ speakerId: 'gu', userName: '周惟惟', points: rich, messages: [{ takeout: order() }], now: NOW + 60_000 })).toContain('2 小时内已经点过')
  })
})

describe('v474 ETA 和进度', () => {
  it('随机 ETA 在 15–35 分钟', () => {
    expect(randomEta(() => 0)).toBe(15)
    expect(randomEta(() => 0.9999)).toBe(35)
  })
  it('按下单时间和 ETA 算阶段', () => {
    const o = order()
    expect(takeoutProgress(o, NOW).stage).toBe('已下单')
    expect(takeoutProgress(o, NOW + 3 * 60_000).stage).toBe('商家出餐')
    expect(takeoutProgress(o, NOW + 10 * 60_000).stage).toBe('骑手取餐')
    expect(takeoutProgress(o, NOW + 15 * 60_000).stage).toBe('配送中')
    const done = takeoutProgress(o, NOW + 20 * 60_000)
    expect(done.stage).toBe('已送达')
    expect(done.delivered).toBe(true)
    expect(takeoutClock(takeoutEtaAt(o))).toBe('18:20')
  })
})

describe('v474 积分扣减', () => {
  it('她的积分记在 user 名下，不够也扣（赊账）', () => {
    const start = addPoints(EMPTY_POINTS, 'user', 50, 'x', NOW)
    const ok = chargeTakeout(start, 'user', 30, '给顾琛点外卖', NOW)
    expect(ok.credit).toBe(false)
    expect(ok.points.balances.user).toBe(20)
    const owe = chargeTakeout(ok.points, 'user', 30, '给顾琛点外卖', NOW)
    expect(owe.credit).toBe(true)
    expect(owe.points.balances.user).toBe(-10)
    expect(owe.points.log[owe.points.log.length - 1]).toMatchObject({ id: 'user', delta: -30 })
  })
  it('面板购物车合计', () => {
    const shop = TAKEOUT_SHOPS.find((item) => item.id === 'tea')!
    const cart = takeoutCart(shop, { 杨枝甘露: 2, 鸭屎香柠檬茶: 1, 多肉葡萄: 0 })
    expect(cart.items.map((item) => item.name)).toEqual(['杨枝甘露', '鸭屎香柠檬茶'])
    expect(cart.total).toBe(22 * 2 + 16)
  })
  it('内置 8 家店，每家 4–6 个菜，带潮汕牛肉火锅', () => {
    expect(TAKEOUT_SHOPS).toHaveLength(8)
    for (const shop of TAKEOUT_SHOPS) { expect(shop.items.length).toBeGreaterThanOrEqual(4); expect(shop.items.length).toBeLessThanOrEqual(6) }
    expect(TAKEOUT_SHOPS.some((shop) => shop.tag.includes('潮汕牛肉'))).toBe(true)
  })
})

describe('v474 模型记录', () => {
  it('中性一行带当前状态', () => {
    const line = takeoutHistoryText(order(), NOW + 15 * 60_000)
    expect(line).toBe('【外卖】顾琛 给 周惟惟 点了 阿嬷砂锅粥：鲜虾砂锅粥、玉米烙×2，共 70 积分，备注：趁热喝，预计 18:20 送达（当前状态：配送中）')
    expect(takeoutHistoryText(order({ credit: true, note: '' }), NOW)).toContain('共 70 积分（赊账），预计')
  })
  it('phonePromptHistory 把卡片转成一行（他的正文 + 卡片；她那条只剩卡片）', () => {
    const mine = order({ fromId: 'user', fromName: '周惟惟', toId: 'gu', toName: '顾琛', at: NOW })
    const messages: Message[] = [
      { id: NOW, role: 'assistant', characterId: 'gu', text: '又不吃饭', takeout: order() },
      { id: NOW + 1000, role: 'user', text: userTakeoutText(mine, false), takeout: mine },
    ]
    const history = phonePromptHistory(messages, 10, NOW + 2000)
    expect(history[0].text).toContain('又不吃饭\n【外卖】顾琛 给 周惟惟 点了 阿嬷砂锅粥')
    expect(history[1].text).toMatch(/^【外卖】周惟惟 给 顾琛 点了 阿嬷砂锅粥/)
    expect(history[1].text).not.toContain('🛵')
  })
  it('送到他手上后带一次私下说明，反应过就不带', () => {
    const mine = order({ fromId: 'user', fromName: '周惟惟', toId: 'gu', toName: '顾琛', at: NOW })
    const messages = [{ id: 1, takeout: mine }]
    expect(pendingDeliveredToMe(messages, 'gu', NOW + 5 * 60_000)).toHaveLength(0)
    expect(pendingDeliveredToMe(messages, 'other', NOW + 30 * 60_000)).toHaveLength(0)
    const due = pendingDeliveredToMe(messages, 'gu', NOW + 30 * 60_000)
    expect(due).toHaveLength(1)
    expect(buildTakeoutDeliveredNote(due.map((item) => item.takeout!), '周惟惟')).toContain('你收到了周惟惟给你点的「阿嬷砂锅粥」鲜虾砂锅粥、玉米烙×2，已经送到你手上了')
    expect(pendingDeliveredToMe([{ id: 1, takeout: { ...mine, acked: true } }], 'gu', NOW + 30 * 60_000)).toHaveLength(0)
  })
})

describe('v474 外卖界面', () => {
  it('面板：8 家店 + 自己写、余额、群里选人', () => {
    const html = renderToStaticMarkup(<TakeoutSheet members={[{ id: 'a', name: '顾琛' }, { id: 'b', name: '秦放' }]} balance={88} onSend={() => {}} onClose={() => {}} />)
    for (const label of ['点外卖', '奶茶', '咖啡', '炸鸡', '烧烤', '粥铺', '日料', '甜品', '潮汕牛肉火锅', '自己写', '我的积分 88', '顾琛', '秦放', '选一个人', '杨枝甘露']) expect(html).toContain(label)
  })
  it('私聊默认就是他', () => {
    const html = renderToStaticMarkup(<TakeoutSheet members={[{ id: 'a', name: '顾琛' }]} balance={0} onSend={() => {}} onClose={() => {}} />)
    expect(html).toContain('给顾琛下单')
    expect(html).not.toContain('aria-label="给谁点"')
  })
  it('卡片：店名、菜、合计、备注、进度、预计送达；送达后她收的有「收到啦」', () => {
    const fresh = renderToStaticMarkup(<TakeoutCard order={order({ at: Date.now(), credit: true })} onReceived={() => {}} />)
    for (const label of ['阿嬷砂锅粥', '鲜虾砂锅粥', '×2', '合计', '70', '备注：趁热喝', '已下单', '商家出餐', '骑手取餐', '配送中', '已送达', '预计', '赊账', '顾琛 给你点的']) expect(fresh).toContain(label)
    expect(fresh).not.toContain('收到啦')
    const arrived = renderToStaticMarkup(<TakeoutCard order={order({ at: Date.now() - 40 * 60_000 })} onReceived={() => {}} />)
    expect(arrived).toContain('收到啦')
    expect(renderToStaticMarkup(<TakeoutCard order={order({ at: Date.now() - 40 * 60_000, received: true })} onReceived={() => {}} />)).toContain('已签收')
    const toHim = renderToStaticMarkup(<TakeoutCard order={order({ fromId: 'user', fromName: '周惟惟', toId: 'gu', toName: '顾琛', at: Date.now() - 40 * 60_000 })} />)
    expect(toHim).toContain('你给 顾琛 点的')
    expect(toHim).not.toContain('收到啦')
  })
  it('App 接上了：＋ 外卖入口、发单、收到啦、提示词', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('aria-label="点外卖"')
    expect(app).toContain('<TakeoutSheet members=')
    expect(app).toContain('applyTakeoutTag(visibleOutput')
    expect(app).toContain('buildTakeoutNote({ speakerId: speaker.id')
    expect(app).toContain('buildTakeoutDeliveredNote(')
    expect(app).toContain('const receiveTakeout = (messageId: number)')
  })
})
