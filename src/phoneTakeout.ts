/**
 * v474 小手机「点外卖」：全是虚拟的，用金币付，不接任何真实外卖平台。
 *
 * - 他给她点：回复里单独一行写【外卖：店名｜菜品1、菜品2｜金额｜备注】→ 这行从正文去掉，变成这条消息上的外卖卡片
 *   （message.takeout），从他的金币扣；余额不够照常下单，卡片标「赊账」，金币扣成负数。同一会话 2 小时内最多一单，
 *   超了就忽略标签只留文字。
 * - 她给他点：「＋」→ 外卖面板，从她（'user'）的金币扣，作为她的一条消息发出，然后照常让他回复。
 * - 进度不存状态：按下单时间 at + 随机 ETA（15–35 分钟，存在卡片里）用当前时间算。
 * - 卡片跟着消息存，所以完整备份 / 恢复自动带上；给模型的记录是一行中性文字（takeoutHistoryText）。
 */
import { addPoints, type PointsState } from './phonePoints'

export type TakeoutItem = { name: string; qty: number; price?: number }
export type TakeoutOrder = {
  id: string
  shop: string
  items: TakeoutItem[]
  total: number
  note: string
  /** 'user' = 她点的；否则是点单角色的 id。 */
  fromId: string
  fromName: string
  /** 'user' = 点给她；否则是收外卖的角色 id。 */
  toId: string
  toName: string
  at: number
  /** 预计多少分钟送到（15–35）。 */
  etaMin: number
  /** 下单时金币不够：照常下单，金币扣成负数。 */
  credit?: boolean
  /** 她点了「收到啦」。 */
  received?: boolean
  /** 他已经在送达后的回复里反应过（之后不再带私下说明）。 */
  acked?: boolean
}

export const TAKEOUT_GAP_MS = 2 * 3600_000
export const TAKEOUT_ETA_MIN = 15
export const TAKEOUT_ETA_MAX = 35
export const TAKEOUT_MAX_TOTAL = 999
export const TAKEOUT_STAGES = ['已下单', '商家出餐', '骑手取餐', '配送中', '已送达'] as const
export type TakeoutStage = typeof TAKEOUT_STAGES[number]
/** 各阶段开始于 ETA 的几成（最后一格是送达）。 */
const STAGE_AT = [0, 0.1, 0.45, 0.6, 1]

export function randomEta(random = Math.random) {
  return TAKEOUT_ETA_MIN + Math.min(TAKEOUT_ETA_MAX - TAKEOUT_ETA_MIN, Math.floor(random() * (TAKEOUT_ETA_MAX - TAKEOUT_ETA_MIN + 1)))
}

export const takeoutEtaAt = (order: Pick<TakeoutOrder, 'at' | 'etaMin'>) => order.at + order.etaMin * 60_000

/** 当前进度：第几步（0–4）、阶段名、0–1 的进度、是否已送达。 */
export function takeoutProgress(order: Pick<TakeoutOrder, 'at' | 'etaMin'>, now = Date.now()) {
  const span = Math.max(1, order.etaMin * 60_000)
  const ratio = Math.max(0, Math.min(1, (now - order.at) / span))
  let step = 0
  for (let index = 0; index < STAGE_AT.length; index += 1) if (ratio >= STAGE_AT[index]) step = index
  return { step, stage: TAKEOUT_STAGES[step] as TakeoutStage, ratio, delivered: step === TAKEOUT_STAGES.length - 1 }
}

export const takeoutClock = (at: number) => { const date = new Date(at); return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}` }

export const takeoutItemsText = (items: TakeoutItem[]) => items.map((item) => `${item.name}${item.qty > 1 ? `×${item.qty}` : ''}`).join('、')

const cleanField = (value: string, max: number) => String(value || '').replace(/[\r\n\t]+/g, ' ').replace(/[【】[\]｜|]/g, '').replace(/\s{2,}/g, ' ').trim().slice(0, max)

/** 「菜品1、菜品2×2」→ 菜品列表（认 ×2 / x2 / *2 数量）。 */
export function parseTakeoutItems(raw: string): TakeoutItem[] {
  return String(raw || '').split(/[、，,;；/]+/).map((part) => part.trim()).filter(Boolean).slice(0, 12).flatMap((part) => {
    const match = part.match(/^(.*?)\s*[×xX*＊]\s*(\d{1,2})\s*(?:份|杯|个|串)?$/)
    const name = cleanField(match ? match[1] : part, 24)
    const qty = match ? Math.max(1, Math.min(20, Number(match[2]) || 1)) : 1
    return name ? [{ name, qty }] : []
  })
}

export function createTakeout(input: { shop: string; items: TakeoutItem[]; total: number; note?: string; fromId: string; fromName: string; toId: string; toName: string; at: number; etaMin?: number; credit?: boolean; random?: () => number }): TakeoutOrder {
  const random = input.random || Math.random
  return {
    id: `to-${input.at}-${Math.floor(random() * 1e6).toString(36)}`,
    shop: cleanField(input.shop, 20) || '外卖',
    items: input.items.map((item) => ({ ...item, name: cleanField(item.name, 24), qty: Math.max(1, Math.floor(item.qty) || 1) })).filter((item) => item.name),
    total: Math.max(0, Math.min(TAKEOUT_MAX_TOTAL * 10, Math.floor(input.total) || 0)),
    note: cleanField(input.note || '', 40),
    fromId: input.fromId, fromName: input.fromName, toId: input.toId, toName: input.toName,
    at: input.at,
    etaMin: Math.max(TAKEOUT_ETA_MIN, Math.min(TAKEOUT_ETA_MAX, Math.floor(input.etaMin ?? randomEta(random)))),
    ...(input.credit ? { credit: true } : {}),
  }
}

/** 从金币里扣：余额不够也照扣（扣成负数），返回是否赊账。 */
export function chargeTakeout(points: PointsState, payerId: string, total: number, reason: string, at: number) {
  const balance = points.balances[payerId] || 0
  return { points: addPoints(points, payerId, -total, reason, at), credit: balance < total, balance }
}

// ───── 他给她点：【外卖：店名｜菜品1、菜品2｜金额｜备注】 ─────
const TAG_GLOBAL = /[【[]\s*外卖\s*[：:][^】\]\n]*[】\]]/g
const TAG_PARTS = /^[【[]\s*外卖\s*[：:]\s*([^｜|】\]]{1,20}?)\s*[｜|]\s*([^｜|】\]]{1,120}?)\s*[｜|]\s*(\d{1,4})\s*(?:金币|积分|分)?\s*(?:[｜|]\s*([^】\]]{0,60}?))?\s*[】\]]$/

/** 同一会话 2 小时内，角色已经点过外卖了吗。 */
export function recentCharacterTakeout(messages: Array<{ takeout?: TakeoutOrder }>, now: number) {
  return messages.some((message) => message.takeout && message.takeout.fromId !== 'user' && now - message.takeout.at < TAKEOUT_GAP_MS && message.takeout.at <= now + 60_000)
}

/**
 * 处理角色回复里的外卖标签：只认第一个格式对的；所有外卖标签（含坏格式、被限流的）都从正文去掉。
 * 返回去掉标签后的正文，和（下单成功时）外卖卡片 + 扣过的金币。
 */
export function applyTakeoutTag(text: string, ctx: { speakerId: string; speakerName: string; userName: string; points: PointsState; messages: Array<{ takeout?: TakeoutOrder }>; now: number; random?: () => number }) {
  const tags = text.match(TAG_GLOBAL) || []
  // 标签所在的那一行整行去掉（行里还有别的话就只去标签）。
  const cleaned = text.split('\n').flatMap((line) => {
    if (/^\s*[【[]外卖[】\]]/.test(line)) return []
    const rest = line.replace(TAG_GLOBAL, '')
    return rest !== line && !rest.trim() ? [] : [rest.replace(/\s+$/, '')]
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim()
  const none = { text: cleaned, order: null as TakeoutOrder | null, points: ctx.points, limited: false }
  if (!tags.length) return none
  const parsed = tags.map((tag) => tag.match(TAG_PARTS)).find(Boolean)
  if (!parsed) return none
  if (recentCharacterTakeout(ctx.messages, ctx.now)) return { ...none, limited: true }
  const items = parseTakeoutItems(parsed[2])
  const total = Math.min(TAKEOUT_MAX_TOTAL, Number(parsed[3]) || 0)
  if (!items.length || total <= 0) return none
  const charged = chargeTakeout(ctx.points, ctx.speakerId, total, `给${ctx.userName}点外卖：${cleanField(parsed[1], 20)}`, ctx.now)
  const order = createTakeout({ shop: parsed[1], items, total, note: parsed[4] || '', fromId: ctx.speakerId, fromName: ctx.speakerName, toId: 'user', toName: ctx.userName, at: ctx.now, credit: charged.credit, random: ctx.random })
  return { text: cleaned, order, points: charged.points, limited: false }
}

/** 流式预览：外卖标签一开头就先藏起来。 */
export const stripTakeoutForStreaming = (text: string) => text.replace(TAG_GLOBAL, '').replace(/[【[]\s*外卖\s*[：:][^】\]\n]*$/, '')

/** 给他看的外卖规则（每次都带：余额、能不能点）。 */
export function buildTakeoutNote(ctx: { speakerId: string; userName: string; points: PointsState; messages: Array<{ takeout?: TakeoutOrder }>; now: number }) {
  const balance = ctx.points.balances[ctx.speakerId] || 0
  const limited = recentCharacterTakeout(ctx.messages, ctx.now)
  return `【点外卖】你可以用自己的金币给${ctx.userName}点一份虚拟外卖：在回复最后单独一行写【外卖：店名｜菜品1、菜品2｜金额｜一句备注】，金额是金币整数，备注可以空（例：【外卖：阿嬷砂锅粥｜鲜虾砂锅粥、玉米烙｜46｜趁热喝，别又熬夜】）。系统会把这行变成一张外卖卡片，从你的金币扣，进度自己走到送达。
什么时候适合：她说饿了、还没吃饭、在熬夜、天冷下雨、心情不好、纪念日。别频繁，平常聊天不要点。店和菜要像真实的外卖店铺，价格合理（20–150 金币），可以带一句体贴的备注；正文照常说话，别写“已下单”之类的系统字样。
聊天记录里「【外卖】某某 给 某某 点了…」是系统记的外卖卡片，不要照抄这种写法；要点只能用【外卖：…】这一种。
你现在有 ${balance} 金币${balance < 50 ? '（不够也能点，会记成赊账、金币变负）' : ''}。${limited ? '这个会话 2 小时内已经点过一次外卖了，这次不要再点。' : ''}`
}

/** 她点给他的外卖已经送到、他还没反应过：只给收件人本人一句私下说明。v495 用「其他身份」点的署那个身份名（fromName）。 */
export function pendingDeliveredToMe(messages: Array<{ id: number; takeout?: TakeoutOrder }>, speakerId: string, now: number) {
  return messages.filter((message) => message.takeout && message.takeout.fromId === 'user' && message.takeout.toId === speakerId && !message.takeout.acked && takeoutProgress(message.takeout, now).delivered)
}
export function buildTakeoutDeliveredNote(orders: TakeoutOrder[], userName: string) {
  if (!orders.length) return ''
  return `【外卖送到了·私下】${orders.map((order) => (order.fromName && order.fromName !== userName ? `你收到了${order.fromName}给你点的「${order.shop}」${takeoutItemsText(order.items)}，已经送到你手上了${order.note ? `（${order.fromName}的备注：${order.note}）` : ''}` : `你收到了${userName}给你点的「${order.shop}」${takeoutItemsText(order.items)}，已经送到你手上了${order.note ? `（她的备注：${order.note}）` : ''}`)).join('；')}。这条回复里自然地道谢或反应一下（吃没吃、好不好吃、嘴硬都行），不用写系统字样。`
}

/** 进模型记录的中性一行（群友都看得到群里的外卖）。 */
export function takeoutHistoryText(order: TakeoutOrder, now = Date.now()) {
  const progress = takeoutProgress(order, now)
  return `【外卖】${order.fromName} 给 ${order.toName} 点了 ${order.shop}：${takeoutItemsText(order.items)}，共 ${order.total} 金币${order.credit && order.fromId !== 'user' ? '（赊账）' : ''}${order.note ? `，备注：${order.note}` : ''}，预计 ${takeoutClock(takeoutEtaAt(order))} 送达（当前状态：${progress.stage}${progress.delivered && order.received ? '，她已签收' : ''}）`
}

/** 她发的外卖消息正文（真正显示的是卡片；正文给 @ 叫人和旧版本兜底用）。 */
export const userTakeoutText = (order: TakeoutOrder, dm: boolean) => `${dm ? '' : `@${order.toName} `}🛵 ${order.fromName} 给 ${order.toName} 点了外卖：${order.shop}`
export const TAKEOUT_USER_LINE = /🛵 .{1,20} 给 .{1,20} 点了外卖：[^\n]{0,24}/u
export const TAKEOUT_THANKS = '外卖到啦，谢谢～'

// ───── 她的面板：内置 8 家店 ─────
export type TakeoutMenuItem = { name: string; price: number }
export type TakeoutShop = { id: string; name: string; icon: string; tag: string; items: TakeoutMenuItem[] }
export const TAKEOUT_SHOPS: TakeoutShop[] = [
  { id: 'tea', name: '一杯茶语', icon: '🧋', tag: '奶茶', items: [{ name: '杨枝甘露', price: 22 }, { name: '芋泥波波奶茶', price: 19 }, { name: '多肉葡萄', price: 26 }, { name: '鸭屎香柠檬茶', price: 16 }, { name: '黑糖珍珠鲜奶', price: 21 }] },
  { id: 'coffee', name: '转角咖啡', icon: '☕', tag: '咖啡', items: [{ name: '生椰拿铁', price: 24 }, { name: '冰美式', price: 18 }, { name: '燕麦拿铁', price: 26 }, { name: '海盐焦糖玛奇朵', price: 28 }, { name: '可颂', price: 15 }] },
  { id: 'chicken', name: '咔滋炸鸡', icon: '🍗', tag: '炸鸡', items: [{ name: '招牌炸鸡（半只）', price: 39 }, { name: '芝士雪花鸡块', price: 26 }, { name: '甜辣鸡翅（6只）', price: 32 }, { name: '薯条（大）', price: 14 }, { name: '可乐', price: 6 }, { name: '炸鸡套餐（双人）', price: 79 }] },
  { id: 'bbq', name: '深夜炭火烧烤', icon: '🍢', tag: '烧烤', items: [{ name: '羊肉串（10串）', price: 35 }, { name: '烤鸡翅（4只）', price: 24 }, { name: '蒜蓉烤生蚝（6只）', price: 42 }, { name: '烤韭菜', price: 8 }, { name: '烤馒头片', price: 6 }, { name: '冰镇啤酒', price: 9 }] },
  { id: 'congee', name: '阿嬷砂锅粥', icon: '🥣', tag: '粥铺', items: [{ name: '鲜虾砂锅粥', price: 38 }, { name: '皮蛋瘦肉粥', price: 18 }, { name: '艇仔粥', price: 22 }, { name: '玉米烙', price: 16 }, { name: '虾饺（4只）', price: 20 }] },
  { id: 'sushi', name: '小樽寿司', icon: '🍣', tag: '日料', items: [{ name: '三文鱼刺身（9片）', price: 58 }, { name: '炙烤寿司拼盘', price: 68 }, { name: '鳗鱼饭', price: 48 }, { name: '豚骨拉面', price: 36 }, { name: '味增汤', price: 8 }, { name: '抹茶大福', price: 12 }] },
  { id: 'dessert', name: '甜度百分百', icon: '🍰', tag: '甜品', items: [{ name: '芒果千层', price: 32 }, { name: '杨枝甘露西米露', price: 22 }, { name: '双皮奶', price: 15 }, { name: '巴斯克芝士蛋糕', price: 28 }, { name: '烧仙草', price: 14 }] },
  { id: 'beef', name: '八合里潮汕牛肉火锅', icon: '🥩', tag: '潮汕牛肉火锅', items: [{ name: '吊龙', price: 48 }, { name: '匙仁', price: 52 }, { name: '手打牛肉丸', price: 28 }, { name: '牛骨清汤锅底', price: 18 }, { name: '粿条', price: 8 }, { name: '沙茶酱', price: 3 }] },
]

/** 面板里选的数量 → 菜品列表和合计。 */
export function takeoutCart(shop: TakeoutShop, quantities: Record<string, number>) {
  const items = shop.items.filter((item) => (quantities[item.name] || 0) > 0).map((item) => ({ name: item.name, qty: Math.min(20, quantities[item.name]), price: item.price }))
  return { items, total: items.reduce((sum, item) => sum + item.price * item.qty, 0) }
}
