/** 小手机“金币”：每日签到、角色自报加减分、兑换特权、造物主裁决。全部存在本机 localStorage。 */
export const PHONE_POINTS_KEY = 'weijing.phonePoints'
export const PHONE_POINTS_EVENT = 'weijing-phone-points'
export const CHECKIN_POINTS = 10
export const SELF_CLAIM_MAX = 5

export type PointsLog = { id: string; delta: number; reason: string; at: number }
export type PointsState = { balances: Record<string, number>; lastCheckin: Record<string, string>; log: PointsLog[] }
export const EMPTY_POINTS: PointsState = { balances: {}, lastCheckin: {}, log: [] }

export const POINT_REWARDS = [
  { name: '私聊优先权', cost: 30 },
  { name: '匿名发帖', cost: 20 },
  { name: '论坛置顶', cost: 40 },
  { name: '免于公开处刑', cost: 50 },
  { name: '剧情减刑申请', cost: 80 },
] as const

export function readPoints(): PointsState {
  try { return { ...EMPTY_POINTS, ...(JSON.parse(localStorage.getItem(PHONE_POINTS_KEY) || 'null') || {}) } } catch { return EMPTY_POINTS }
}
export function writePoints(state: PointsState) {
  // v504：别的界面拿着旧快照写回来时，不把「今天已签到」冲掉（不然同一天又签一次）。
  let merged = state
  try {
    const stored = JSON.parse(localStorage.getItem(PHONE_POINTS_KEY) || 'null') as Partial<PointsState> | null
    merged = { ...state, lastCheckin: mergeCheckins(stored?.lastCheckin, state.lastCheckin, Date.now()) }
  } catch { /* ignore */ }
  try { localStorage.setItem(PHONE_POINTS_KEY, JSON.stringify({ ...merged, log: merged.log.slice(-600) })) } catch { /* ignore */ }
  window.dispatchEvent(new Event(PHONE_POINTS_EVENT))
}

export const dayKey = (at: number) => { const d = new Date(at); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }

/** v504 签到按北京时间（Asia/Shanghai，无夏令时）的自然日算，和设备时区无关；格式同 dayKey（2027-1-1）。 */
export const checkinDayKey = (at: number) => { const d = new Date(at + 8 * 3600_000); return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}` }

/** 两份 lastCheckin 合并：任何一份记着今天已签，就算今天已签。 */
export function mergeCheckins(stored: Record<string, string> | undefined, incoming: Record<string, string> | undefined, at: number) {
  const today = checkinDayKey(at)
  const out = { ...(incoming || {}) }
  for (const [id, day] of Object.entries(stored || {})) if (day === today || !(id in out)) out[id] = day
  return out
}

/** v504 模型照着聊天记录抄的签到行 / 标签（📋 今日签到 +10、【签到】、[签到+10]…）：一律吞掉，不显示、不加分。 */
const CHECKIN_LINE = /^[ \t]*(?:📋\uFE0F?[ \t]*)?(?:今日|每日)?签到(?:成功)?[ \t]*(?:[+＋][ \t]*\d{1,3}(?:[ \t]*(?:金币|积分|分))?)?[ \t]*[。！!]?[ \t]*$/gmu
const CHECKIN_EMOJI_LINE = /^[ \t]*📋\uFE0F?[^\n]*签到[^\n]*$/gmu
const CHECKIN_TAG = /[【[]\s*(?:今日|每日)?签到(?:\s*[+＋]?\s*\d{0,3}\s*(?:金币|积分|分)?)?\s*[】\]]/gu
export function stripCheckinLines(text: string) {
  return (text || '').replace(CHECKIN_TAG, '').replace(CHECKIN_EMOJI_LINE, '').replace(CHECKIN_LINE, '').replace(/\n{3,}/g, '\n\n').trim()
}
export const hasCheckinLine = (text: string) => /📋\uFE0F?[^\n]*今日签到/u.test(text || '')
/** 这个会话里，这个角色今天（北京时间）是不是已经出过签到行。消息 id 是发出时的时间戳。 */
export function checkedInToday(messages: Array<{ id: number; role?: string; characterId?: string; text?: string }>, id: string, at: number) {
  const today = checkinDayKey(at)
  return messages.some((message) => message.role === 'assistant' && message.characterId === id && Number(message.id) > 1e12 && checkinDayKey(Number(message.id)) === today && hasCheckinLine(message.text || ''))
}

export function addPoints(state: PointsState, id: string, delta: number, reason: string, at: number): PointsState {
  return { ...state, balances: { ...state.balances, [id]: (state.balances[id] || 0) + delta }, log: [...state.log, { id, delta, reason, at }] }
}

const POINTS_TAG = /[【[]\s*(?:金币|积分)\s*([+＋\-－−]?\s*\d{1,3})\s*(?:[：:，,]\s*([^】\]]{0,40}))?[】\]]/g
const REDEEM_TAG = /[【[]\s*兑换\s*[：:]?\s*([^】\]]{1,20})[】\]]/g

/**
 * 处理一条角色消息：当天第一次说话自动签到；【金币 +N：理由】自报（加分最多 +5，扣分不限但最多 -50）；
 * 【兑换：特权名】扣分兑换。标签在消息里换成一行可见的小字，群友都看得到。
 */
export function applyMessagePoints(state: PointsState, id: string, text: string, at: number, opts: { checkedInHere?: boolean } = {}) {
  let next = state
  const redeemed: string[] = []
  let out = stripCheckinLines(text).replace(POINTS_TAG, (_all, raw: string, reason?: string) => {
    const value = Number(raw.replace(/\s/g, '').replace(/[＋]/, '+').replace(/[－−]/, '-'))
    if (!Number.isFinite(value) || value === 0) return ''
    const delta = value > 0 ? Math.min(value, SELF_CLAIM_MAX) : Math.max(value, -50)
    const why = (reason || '').trim() || (delta > 0 ? '自报加分' : '自报扣分')
    next = addPoints(next, id, delta, why, at)
    return `⚖️ 金币 ${delta > 0 ? '+' : ''}${delta}｜${why}`
  })
  out = out.replace(REDEEM_TAG, (_all, raw: string) => {
    const reward = POINT_REWARDS.find((item) => raw.includes(item.name) || item.name.includes(raw.trim()))
    if (!reward) return _all
    const balance = next.balances[id] || 0
    if (balance < reward.cost) return `🎫 兑换「${reward.name}」失败：金币不够（${balance}/${reward.cost}）`
    next = addPoints(next, id, -reward.cost, `兑换：${reward.name}`, at)
    redeemed.push(reward.name)
    return `🎫 兑换「${reward.name}」-${reward.cost}`
  })
  // v504：每人每个北京时间自然日最多签一次（老数据是她设备上的日期，格式一样、她在北京时区，今天照样认）；
  // 这个会话里今天已经出过他的签到行也不再签（防本机存储没写进去时重复）；只有真签上的那次才显示一行。
  const today = checkinDayKey(at)
  if (next.lastCheckin[id] !== today && !opts.checkedInHere && out.trim()) {
    next = addPoints({ ...next, lastCheckin: { ...next.lastCheckin, [id]: today } }, id, CHECKIN_POINTS, '每日签到', at)
    out = `${out.trim()}\n📋 今日签到 +${CHECKIN_POINTS}`
  }
  return { state: next, text: out.replace(/\n{3,}/g, '\n\n').trim(), redeemed }
}

/** 给模型看的金币规则和当前排名。 */
export function buildPointsNote(state: PointsState, people: Array<{ id: string; name: string }>, userName: string) {
  const ranking = people.map((person) => ({ ...person, points: state.balances[person.id] || 0 })).sort((a, b) => b.points - a.points)
  return `【整改中心·金币】${userName}是造物主兼监狱长，你们是被她拉进来“整改”的角色，靠金币减刑。（以前叫“积分”，现在统一叫“金币”，聊天记录里的积分就是金币；以后都说金币。）
规则：签到系统在后台自动记，你的消息里永远不要写签到行，也别提签到；完成剧本要求（造物主在剧情里点名要你做的事、交代的任务）、主动认错、守规矩这类行为表现，可以在消息最后单独一行自报【金币 +N：理由】（每次最多 +5，别每条都报）；被抓包、私聊争宠被转发公开、剧情里再犯旧罪，要自己老实写【金币 -N：理由】；锁造物主手机由造物主看效果酌情加减。提醒造物主吃饭、喝水、睡觉不算加分项，别为了金币去催她，更别几个人轮流催。
金币拿去【整改小商店】花（规则见下）。
当前金币：${ranking.map((item) => `${item.name} ${item.points}`).join('，') || '大家都是 0'}。可以拿排名互相嘲讽。`
}

/** 今天（本机日期）每人净得多少金币，取前 N 名；没人得分就空。 */
export function todayTopPoints(state: PointsState, people: Array<{ id: string; name: string }>, at: number, limit = 3) {
  const today = dayKey(at)
  const totals = new Map<string, number>()
  for (const entry of state.log) if (dayKey(entry.at) === today) totals.set(entry.id, (totals.get(entry.id) || 0) + entry.delta)
  return people.map((person) => ({ ...person, points: totals.get(person.id) || 0 })).filter((item) => item.points > 0).sort((a, b) => b.points - a.points).slice(0, limit)
}
