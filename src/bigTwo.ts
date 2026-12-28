/**
 * v468 锄大地（大老二）——潮汕 / 广东常见打法，纯本地裁判，模型只负责边打边聊。
 *
 * 牌：一副 52 张，无大小王。牌编号 0..51：id = 点数序号 × 4 + 花色序号。
 *   点数序号 0..12 = 3 4 5 6 7 8 9 10 J Q K A 2（3 最小，2 最大）
 *   花色序号 0..3  = ♦ 方块 < ♣ 梅花 < ♥ 红桃 < ♠ 黑桃
 * 所以单张直接比 id：id 越大牌越大；方块 3 = 0 号牌。
 *
 * 牌型：单张、对子、三条、五张牌型。五张牌型大小：顺子 < 同花 < 葫芦（三带二）< 铁支（四带一）< 同花顺。
 * 跟牌必须同张数；单张 / 对子 / 三条只能被同类压，五张牌型之间先比牌型再比大小（铁支、同花顺不能炸单张对子）。
 *
 * 顺子取舍（写死在这里，测试也按这个）：
 *   - 普通顺子 3-4-5-6-7 … 10-J-Q-K-A，10-J-Q-K-A 是最大的普通顺子。
 *   - A-2-3-4-5、2-3-4-5-6 也算顺子，但当最小：A2345 < 23456 < 34567 < … < 10JQKA。
 *   - J-Q-K-A-2、Q-K-A-2-3、K-A-2-3-4 不算顺子（2 不能接在 A 后面往上连）。
 *   - 同位置的两个顺子比「顶张」的花色：普通顺子顶张是最大那张（34567 看 7），A2345 看 5，23456 看 6。
 * 同花：先从大到小逐张比点数，点数全一样再比花色。葫芦比三张那组的点数，铁支比四张那组的点数。
 * 对子：同点数比较大那张的花色（例如 ♠8♦8 > ♥8♣8）。三条比点数。
 * 同花顺跟顺子一样排位置，同位置比花色。
 */

export const BIG_TWO_FACES = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'] as const
export const BIG_TWO_SUITS = ['♦', '♣', '♥', '♠'] as const
export const BIG_TWO_SUIT_NAMES = ['方块', '梅花', '红桃', '黑桃'] as const
/** 方块 3 */
export const DIAMOND_THREE = 0

export const rankOf = (card: number) => Math.floor(card / 4)
export const suitOf = (card: number) => card % 4
export const isRedCard = (card: number) => suitOf(card) === 0 || suitOf(card) === 2
export const cardFace = (card: number) => BIG_TWO_FACES[rankOf(card)]
export const cardLabel = (card: number) => `${BIG_TWO_SUITS[suitOf(card)]}${cardFace(card)}`
export const cardsLabel = (cards: number[]) => [...cards].sort((a, b) => a - b).map(cardLabel).join(' ')

export type BigTwoType = 'single' | 'pair' | 'triple' | 'straight' | 'flush' | 'fullhouse' | 'four' | 'straightflush'
export const BIG_TWO_TYPE_NAMES: Record<BigTwoType, string> = { single: '单张', pair: '对子', triple: '三条', straight: '顺子', flush: '同花', fullhouse: '葫芦', four: '铁支', straightflush: '同花顺' }
const FIVE_ORDER: BigTwoType[] = ['straight', 'flush', 'fullhouse', 'four', 'straightflush']
export type BigTwoCombo = { type: BigTwoType; size: number; power: number }

/** 顺子的位置（越大越大）和顶张；不是顺子返回 null。 */
function straightInfo(ranks: number[]): { position: number; topRank: number } | null {
  const sorted = [...ranks].sort((a, b) => a - b)
  if (new Set(sorted).size !== 5) return null
  const key = sorted.join(',')
  if (key === '0,1,2,11,12') return { position: 0, topRank: 2 }   // A-2-3-4-5（最小）
  if (key === '0,1,2,3,12') return { position: 1, topRank: 3 }    // 2-3-4-5-6
  if (sorted[4] - sorted[0] === 4 && sorted[4] <= 11) return { position: sorted[0] + 2, topRank: sorted[4] }   // 3-7 … 10-A
  return null
}

/** 识别牌型；不成牌型（或有重复牌）返回 null。 */
export function classifyCards(cards: number[]): BigTwoCombo | null {
  if (!cards.length || new Set(cards).size !== cards.length || cards.some((card) => !Number.isInteger(card) || card < 0 || card > 51)) return null
  const ranks = cards.map(rankOf)
  const same = ranks.every((rank) => rank === ranks[0])
  const top = Math.max(...cards)
  if (cards.length === 1) return { type: 'single', size: 1, power: top }
  if (cards.length === 2) return same ? { type: 'pair', size: 2, power: top } : null
  if (cards.length === 3) return same ? { type: 'triple', size: 3, power: ranks[0] } : null
  if (cards.length !== 5) return null
  const counts = new Map<number, number>()
  ranks.forEach((rank) => counts.set(rank, (counts.get(rank) || 0) + 1))
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])
  const flush = cards.every((card) => suitOf(card) === suitOf(cards[0]))
  const straight = straightInfo(ranks)
  const five = (type: BigTwoType, sub: number): BigTwoCombo => ({ type, size: 5, power: FIVE_ORDER.indexOf(type) * 1e8 + sub })
  const topSuitOf = (topRank: number) => suitOf(cards.find((card) => rankOf(card) === topRank)!)
  if (straight && flush) return five('straightflush', straight.position * 4 + suitOf(cards[0]))
  if (groups[0][1] === 4) return five('four', groups[0][0])
  if (groups[0][1] === 3 && groups[1][1] === 2) return five('fullhouse', groups[0][0])
  if (flush) {
    const desc = [...ranks].sort((a, b) => b - a)
    return five('flush', desc.reduce((sum, rank) => sum * 13 + rank, 0) * 4 + suitOf(cards[0]))
  }
  if (straight) return five('straight', straight.position * 4 + topSuitOf(straight.topRank))
  return null
}

/** play 能不能压住 table（同张数；单张/对子/三条要同类）。 */
export function beats(play: BigTwoCombo, table: BigTwoCombo) {
  if (play.size !== table.size) return false
  if (play.size < 5 && play.type !== table.type) return false
  return play.power > table.power
}

export type BigTwoSeat = { id: string; name: string; avatar?: string }
/** cards 为空 = 不要（PASS）。 */
export type BigTwoAction = { seat: number; cards: number[] }
export type BigTwoState = {
  id: string
  startedAt: number
  /** 座位按出牌顺序；0 号座永远是她自己（id 'user'）。 */
  seats: BigTwoSeat[]
  hands: number[][]
  turn: number
  /** 桌上最后一手（三家都不要后清空，轮到出这手的人自由出）。 */
  table: { seat: number; cards: number[] } | null
  /** 这手之后连续几家不要 */
  passes: number
  /** 第一手（含方块 3）已经出过 */
  opened: boolean
  /** 最近 16 个动作（出牌 / 不要） */
  log: BigTwoAction[]
  /** 一共出了 / 过了多少次 */
  plays: number
  /** 上次请群友说话时的 plays */
  talkAt: number
  /** 已经报过单（剩 1 张）的座位 */
  ones: number[]
  winner?: number
  finishedAt?: number
  /** v471 赢家出的惩罚；'' = 赢家不罚，输家都直接扣分；undefined = 还没出 */
  penalty?: string
  /** v471 每个座位的选择（赢家那格 null）：pay 扣分 / dare 认罚照做；null = 还没选 */
  choices?: (BigTwoChoice | null)[]
  /** v471 积分已经记账 */
  settled?: boolean
  settledAt?: number
}
export type BigTwoChoice = 'pay' | 'dare'

export function shuffledDeck(random: () => number = Math.random) {
  const deck = Array.from({ length: 52 }, (_, index) => index)
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(random() * (i + 1)))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

/** 发牌：每人 13 张；拿方块 3 的人先出。 */
export function dealBigTwo(seats: BigTwoSeat[], options: { random?: () => number; now?: number } = {}): BigTwoState {
  if (seats.length !== 4) throw new Error('锄大地要刚好 4 个人')
  const random = options.random || Math.random
  const deck = shuffledDeck(random)
  const hands = [0, 1, 2, 3].map((seat) => deck.slice(seat * 13, seat * 13 + 13).sort((a, b) => a - b))
  const now = options.now ?? Date.now()
  return {
    id: `${now}-${random().toString(36).slice(2, 8)}`, startedAt: now, seats: seats.map((seat) => ({ ...seat })), hands,
    turn: hands.findIndex((hand) => hand.includes(DIAMOND_THREE)), table: null, passes: 0, opened: false, log: [], plays: 0, talkAt: 0, ones: [],
  }
}

export const tableCombo = (state: BigTwoState) => state.table ? classifyCards(state.table.cards) : null
/** 这个座位现在是自由出（桌上没牌）。 */
export const isLeading = (state: BigTwoState) => !state.table

/** 出这几张合不合法；合法返回 null，不合法返回一句给她看的原因。 */
export function checkPlay(state: BigTwoState, seat: number, cards: number[]): string | null {
  if (state.winner !== undefined) return '这局已经打完了'
  if (seat !== state.turn) return '还没轮到你'
  if (!cards.length) return '先选牌'
  if (cards.some((card) => !state.hands[seat].includes(card))) return '手里没有这张牌'
  const combo = classifyCards(cards)
  if (!combo) return cards.length === 4 ? '四张不能出，铁支要带一张' : '这几张不成牌型'
  if (!state.opened && !cards.includes(DIAMOND_THREE)) return '第一手要带方块 3'
  const table = tableCombo(state)
  if (table) {
    if (combo.size !== table.size) return `要出 ${table.size} 张`
    if (!beats(combo, table)) return '压不过桌上的牌'
  }
  return null
}

export function checkPass(state: BigTwoState, seat: number): string | null {
  if (state.winner !== undefined) return '这局已经打完了'
  if (seat !== state.turn) return '还没轮到你'
  if (!state.table) return '这轮你先出，不能不要'
  return null
}

const pushLog = (log: BigTwoAction[], action: BigTwoAction) => [...log, action].slice(-16)

export function applyPlay(state: BigTwoState, seat: number, cards: number[], now = Date.now()): BigTwoState {
  const error = checkPlay(state, seat, cards)
  if (error) throw new Error(error)
  const hands = state.hands.map((hand, index) => index === seat ? hand.filter((card) => !cards.includes(card)) : hand)
  const sorted = [...cards].sort((a, b) => a - b)
  const done = hands[seat].length === 0
  return {
    ...state, hands, table: { seat, cards: sorted }, passes: 0, opened: true, log: pushLog(state.log, { seat, cards: sorted }), plays: state.plays + 1,
    ones: hands[seat].length === 1 && !state.ones.includes(seat) ? [...state.ones, seat] : state.ones,
    turn: done ? seat : (seat + 1) % 4,
    ...(done ? { winner: seat, finishedAt: now } : {}),
  }
}

export function applyPass(state: BigTwoState, seat: number): BigTwoState {
  const error = checkPass(state, seat)
  if (error) throw new Error(error)
  const passes = state.passes + 1
  const base = { ...state, log: pushLog(state.log, { seat, cards: [] }), plays: state.plays + 1 }
  // 三家都不要：最后出牌的人重新自由出。
  if (passes >= 3 && state.table) return { ...base, passes: 0, turn: state.table.seat, table: null }
  return { ...base, passes, turn: (seat + 1) % 4 }
}

/** 手里所有能组成的牌型（13 张最多 1287 个五张组合，直接枚举）。 */
export function allCombos(hand: number[]) {
  const cards = [...hand].sort((a, b) => a - b)
  const out: Array<{ cards: number[]; combo: BigTwoCombo }> = []
  const add = (pick: number[]) => { const combo = classifyCards(pick); if (combo) out.push({ cards: pick, combo }) }
  const n = cards.length
  for (let a = 0; a < n; a += 1) {
    add([cards[a]])
    for (let b = a + 1; b < n; b += 1) {
      if (rankOf(cards[a]) === rankOf(cards[b])) {
        add([cards[a], cards[b]])
        for (let c = b + 1; c < n; c += 1) if (rankOf(cards[c]) === rankOf(cards[a])) add([cards[a], cards[b], cards[c]])
      }
    }
  }
  if (n >= 5) {
    for (let a = 0; a < n; a += 1) for (let b = a + 1; b < n; b += 1) for (let c = b + 1; c < n; c += 1) for (let d = c + 1; d < n; d += 1) for (let e = d + 1; e < n; e += 1) add([cards[a], cards[b], cards[c], cards[d], cards[e]])
  }
  return out
}

const comboOrder = (a: { cards: number[]; combo: BigTwoCombo }, b: { cards: number[]; combo: BigTwoCombo }) => a.combo.size - b.combo.size || a.combo.power - b.combo.power
/** 现在这个座位能出的全部合法牌（从小到大）；跟牌时只有压得住的。给「提示」用。 */
export function playableCombos(state: BigTwoState, seat: number) {
  if (state.winner !== undefined || seat !== state.turn) return []
  const table = tableCombo(state)
  return allCombos(state.hands[seat])
    .filter((item) => (state.opened || item.cards.includes(DIAMOND_THREE)) && (!table || beats(item.combo, table)))
    .sort(comboOrder)
}

const countRank = (hand: number[], rank: number) => hand.filter((card) => rankOf(card) === rank).length
const usesTwo = (cards: number[]) => cards.some((card) => rankOf(card) === 12)
const isBomb = (combo: BigTwoCombo) => combo.type === 'four' || combo.type === 'straightflush'

/**
 * 群友的出牌（纯代码，不问模型）：返回要出的牌，null = 不要。保证合法。
 * - 跟牌：出最小能压的；不拆对子 / 三条去跟单张（有别的选择时）；
 *   手牌还多、没人快走完时，最小能压的是 2 或炸弹，有一半机会先留着不要。
 *   下家报单且桌上是单张：顶最大的单张。
 * - 自由出：带上手里最小那张，优先五张牌型 > 三条 > 对子 > 单张（炸弹留着）；有人报单时不出单张，非出不可就出最大的。
 */
export function botMove(state: BigTwoState, seat: number, random: () => number = Math.random): number[] | null {
  const options = playableCombos(state, seat)
  if (!options.length) return null
  const hand = state.hands[seat]
  const others = [1, 2, 3].map((step) => (seat + step) % 4)
  const nextSeat = others[0]
  const someoneOnOne = others.some((other) => state.hands[other].length === 1)
  const danger = others.some((other) => state.hands[other].length <= 2)
  const finishing = options.find((item) => item.cards.length === hand.length)
  if (finishing) return finishing.cards
  const table = tableCombo(state)
  if (table) {
    if (table.type === 'single' && state.hands[nextSeat].length === 1) return options[options.length - 1].cards
    let pick = options[0]
    if (table.size < 5) {
      const clean = options.find((item) => countRank(hand, rankOf(item.cards[0])) === item.cards.length)
      if (clean && (!usesTwo(clean.cards) || usesTwo(pick.cards))) pick = clean
    } else {
      const soft = options.find((item) => !isBomb(item.combo))
      if (soft) pick = soft
    }
    const aggressive = danger || hand.length <= 4 || state.hands[state.table!.seat].length <= 3
    if (!aggressive && hand.length > 6 && (usesTwo(pick.cards) || isBomb(pick.combo)) && random() < 0.5) return null
    return pick.cards
  }
  const low = Math.min(...hand)
  const withLow = options.filter((item) => item.cards.includes(low) && (!isBomb(item.combo) || hand.length <= 6))
  const pool = withLow.length ? withLow : options
  const bySize = (size: number) => pool.filter((item) => item.combo.size === size).sort((a, b) => a.combo.power - b.combo.power)[0]
  if (someoneOnOne) {
    const multi = bySize(5) || bySize(3) || bySize(2) || [5, 3, 2].map((size) => options.filter((item) => item.combo.size === size && !isBomb(item.combo))[0]).find(Boolean)
    if (multi) return multi.cards
    return options.filter((item) => item.combo.size === 1).sort((a, b) => b.combo.power - a.combo.power)[0].cards
  }
  return (bySize(5) || bySize(3) || bySize(2) || bySize(1) || pool[0]).cards
}

/** 理牌：按点数（默认）或按花色排。 */
export function sortHand(hand: number[], mode: 'rank' | 'suit' = 'rank') {
  return [...hand].sort((a, b) => mode === 'suit' ? suitOf(a) - suitOf(b) || a - b : a - b)
}

/** 存档读回来：结构不对就当没在打。 */
export function readBigTwo(raw: unknown): BigTwoState | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const state = raw as BigTwoState
  if (!Array.isArray(state.seats) || state.seats.length !== 4 || !Array.isArray(state.hands) || state.hands.length !== 4) return undefined
  if (state.hands.some((hand) => !Array.isArray(hand) || hand.some((card) => !Number.isInteger(card) || card < 0 || card > 51))) return undefined
  if (!Number.isInteger(state.turn) || state.turn < 0 || state.turn > 3 || typeof state.id !== 'string') return undefined
  return { ...state, log: Array.isArray(state.log) ? state.log : [], ones: Array.isArray(state.ones) ? state.ones : [], plays: state.plays || 0, talkAt: state.talkAt || 0, passes: state.passes || 0 }
}

// ───────── 群友说话 ─────────

export type BigTwoMomentKind = 'start' | 'bomb' | 'big' | 'one' | 'chatter' | 'end' | 'settle'
export type BigTwoMoment = { kind: BigTwoMomentKind; seat: number }
/** 平时闲聊：要一轮清台（三家都不要）且离上次说话至少这么多个动作。 */
export const BIG_TWO_CHATTER_GAP = 6
/** 出大牌（2）也要隔一点，免得每张 2 都叫人。 */
export const BIG_TWO_BIG_GAP = 3

/** 这一下（prev → next）值不值得叫群友说话。 */
export function bigTwoMoment(prev: BigTwoState, next: BigTwoState): BigTwoMoment | null {
  const action = next.log[next.log.length - 1]
  if (!action || next.plays === prev.plays) return null
  if (next.winner !== undefined) return { kind: 'end', seat: next.winner }
  if (action.cards.length) {
    const combo = classifyCards(action.cards)
    if (next.ones.includes(action.seat) && !prev.ones.includes(action.seat)) return { kind: 'one', seat: action.seat }
    if (combo && isBomb(combo)) return { kind: 'bomb', seat: action.seat }
    if (usesTwo(action.cards) && next.plays - next.talkAt >= BIG_TWO_BIG_GAP) return { kind: 'big', seat: action.seat }
  } else if (!next.table && prev.table && next.plays - next.talkAt >= BIG_TWO_CHATTER_GAP) return { kind: 'chatter', seat: next.turn }
  return null
}

const pickOne = <T,>(list: T[], random: () => number) => list[Math.min(list.length - 1, Math.floor(random() * list.length))]

/** 这次谁说（最多 2 个；不含她）。liveIds = 现在在群里能说话的人。 */
export function bigTwoSpeakers(state: BigTwoState, moment: BigTwoMoment, liveIds: string[], random: () => number = Math.random) {
  const seated = state.seats.slice(1).map((seat) => seat.id).filter((id) => liveIds.includes(id))
  const watchers = liveIds.filter((id) => id !== 'user' && !state.seats.some((seat) => seat.id === id))
  const actor = state.seats[moment.seat]?.id
  const out: string[] = []
  const add = (id?: string) => { if (id && !out.includes(id) && out.length < 2) out.push(id) }
  const otherSeated = seated.filter((id) => id !== actor)
  if (moment.kind === 'start') { add(pickOne(seated, random)); if (watchers.length && random() < 0.5) add(pickOne(watchers, random)) }
  else if (moment.kind === 'settle') {
    // 赢家先说（盯人兑现），再叫一个认罚的群友把惩罚做出来；没人认罚就叫个输家
    const dare = state.seats.map((seat, index) => index > 0 && state.choices?.[index] === 'dare' ? seat.id : '').filter((id) => id && seated.includes(id))
    const losers = otherSeated.filter((id) => id !== actor)
    if (seated.includes(actor)) add(actor)
    add(pickOne(dare.length ? dare : losers, random))
    if (!dare.length && watchers.length && random() < 0.3) add(pickOne(watchers, random))
  }
  else if (moment.kind === 'end') { if (seated.includes(actor)) add(actor); add(pickOne(watchers.length && random() < 0.5 ? watchers : otherSeated, random)); add(pickOne(otherSeated, random)) }
  else if (moment.kind === 'bomb' || moment.kind === 'big') { add(seated.includes(actor) && random() < 0.6 ? actor : pickOne(otherSeated, random)); if (watchers.length && random() < 0.35) add(pickOne(watchers, random)) }
  else if (moment.kind === 'one') add(seated.includes(actor) && random() < 0.5 ? actor : pickOne(otherSeated.length ? otherSeated : watchers, random))
  else add(pickOne([...seated, ...watchers], random))
  return out.filter(Boolean)
}

function actionLine(state: BigTwoState, action: BigTwoAction) {
  const name = state.seats[action.seat]?.name || '某人'
  if (!action.cards.length) return `${name} 不要`
  const combo = classifyCards(action.cards)
  return `${name} 出${combo ? BIG_TWO_TYPE_NAMES[combo.type] : ''} ${cardsLabel(action.cards)}`
}

function momentLine(state: BigTwoState, moment: BigTwoMoment, userName: string) {
  const who = moment.seat === 0 ? userName : state.seats[moment.seat]?.name || '某人'
  const last = state.log[state.log.length - 1]
  const combo = last?.cards.length ? classifyCards(last.cards) : null
  switch (moment.kind) {
    case 'start': return '刚发完牌，牌局开始。'
    case 'bomb': return `${who} 刚甩出${combo ? BIG_TWO_TYPE_NAMES[combo.type] : '大牌'}（${last ? cardsLabel(last.cards) : ''}）！`
    case 'big': return `${who} 刚出了带 2 的大牌（${last ? cardsLabel(last.cards) : ''}）。`
    case 'one': return `${who} 只剩 1 张了（报单）！`
    case 'end': return `${who} 先出完，赢了这局。`
    case 'settle': return `${who} 赢了，惩罚出了、输家也都选好了，正在结算。`
    default: return '打到一半，三家都不要，刚清了一轮。'
  }
}

/** 给模型的牌局说明：只放公开信息；上桌的人额外知道自己手牌。 */
export function buildBigTwoNote(state: BigTwoState, speakerId: string, userName: string, moment?: BigTwoMoment | null) {
  const nameAt = (seat: number) => seat === 0 ? userName : state.seats[seat]?.name || '某人'
  const seatLines = state.seats.map((_, seat) => `${nameAt(seat)} 剩 ${state.hands[seat].length} 张${state.hands[seat].length === 1 && state.winner === undefined ? '（报单！）' : ''}`)
  const mySeat = state.seats.findIndex((seat, index) => index > 0 && seat.id === speakerId)
  const lines = [
    '【群里正在打锄大地（大老二）｜发牌、出牌、输赢都由程序裁判，不能改】',
    `上桌（按出牌顺序）：${seatLines.join('、')}。`,
  ]
  if (state.winner !== undefined) {
    lines.push(`结果：${nameAt(state.winner)} 先出完，赢了。${state.seats.map((_, seat) => seat).filter((seat) => seat !== state.winner).map((seat) => `${nameAt(seat)} 还剩 ${state.hands[seat].length} 张`).join('，')}。`)
    lines.push(...penaltyLines(state, speakerId, userName))
  } else {
    const passedNames = state.log.slice(-state.passes || state.log.length).filter((action) => !action.cards.length).map((action) => nameAt(action.seat))
    lines.push(state.table ? `桌上最后一手：${nameAt(state.table.seat)} 出的${BIG_TWO_TYPE_NAMES[classifyCards(state.table.cards)?.type || 'single']} ${cardsLabel(state.table.cards)}${state.passes && passedNames.length ? `（${passedNames.join('、')} 不要）` : ''}。` : state.opened ? `桌面刚清空，轮到 ${nameAt(state.turn)} 自由出。` : `还没人出牌，${nameAt(state.turn)} 拿着方块 3 先出。`)
    lines.push(`现在轮到：${nameAt(state.turn)}。`)
  }
  const recent = state.log.slice(-6).map((action) => actionLine({ ...state, seats: state.seats.map((seat, index) => index === 0 ? { ...seat, name: userName } : seat) }, action))
  if (recent.length) lines.push(`最近几手：${recent.join('；')}。`)
  if (mySeat > 0) lines.push(`你在桌上。你的手牌（只有你自己看得到，别把整副手牌念出来，可以含糊地得意或叫苦）：${state.hands[mySeat].length ? cardsLabel(state.hands[mySeat]) : '已经出完了'}。`)
  else lines.push('你没上桌，在旁边围观：你看不到任何人的手牌，只能看到上面这些公开的信息。可以起哄、吐槽、给人出主意。')
  if (moment) lines.push(`这次说话的由头：${momentLine(state, moment, userName)}`)
  lines.push(`规则：3 最小、2 最大，花色 方块<梅花<红桃<黑桃；单张、对子、三条、五张（顺子<同花<葫芦<铁支<同花顺），跟牌要同张数。
说话要求：像打牌时群里随口说的话，一两句就好；只代表你自己，不替任何人出牌、不改牌局、不编造没发生的出牌，也不要猜中别人具体的手牌。${userName}出牌由她自己点，不要替她决定。`)
  return lines.join('\n')
}

/** 牌局要不要还写进模型说明：没打完，或者打完 10 分钟内。 */
export function bigTwoNoteLive(state: BigTwoState | undefined, now = Date.now()) {
  if (!state) return false
  return state.winner === undefined || now - Math.max(state.finishedAt || 0, state.settledAt || 0) <= 10 * 60 * 1000
}

/**
 * v470 结算积分（潮汕常见算法）：每个输家按剩牌数给赢家，剩 10–12 张翻倍，一张没出（13 张）翻三倍。
 * 返回每个座位的增减（赢家 = 三家之和）。
 */
export const bigTwoPay = (state: BigTwoState, seat: number) => { const left = state.hands[seat]?.length || 0; return left * (left >= 13 ? 3 : left >= 10 ? 2 : 1) }

export function bigTwoScores(state: BigTwoState) {
  const deltas = state.seats.map(() => 0)
  if (state.winner === undefined) return deltas
  state.seats.forEach((_, seat) => {
    if (seat === state.winner) return
    const pay = bigTwoPay(state, seat)
    deltas[seat] -= pay
    deltas[state.winner!] += pay
  })
  return deltas
}

// ───────── v471 输家二选一：扣分 or 认罚 ─────────

/** 赢家没空想的时候用的惩罚（群聊里能做到的）。 */
export const BIG_TWO_PENALTY_POOL = [
  '发一条语音，用最肉麻的语气喊赢家三声“老大”',
  '说一句真心话：最近一次心动是因为谁',
  '在群里夸赢家三句，不许重样',
  '唱两句歌发群里（文字写出来也行）',
  '用撒娇的语气求赢家下局放水',
  '发一张现在的自拍（描述出来）',
  '说出自己最近一件糗事',
  '接下来五句话每句结尾都要加“喵”',
]
export const randomBigTwoPenalty = (random: () => number = Math.random) => pickOne(BIG_TWO_PENALTY_POOL, random)

/** 群友输了怎么选：要扣的分越多越愿意认罚（35%–80%）。 */
export function botBigTwoChoice(pay: number, random: () => number = Math.random): BigTwoChoice {
  const dare = Math.min(0.8, 0.35 + pay / 40)
  return random() < dare ? 'dare' : 'pay'
}

/** 赢家出惩罚：群友输家当场选好；她输了留空等她选。text 空 = 不罚，全部扣分。 */
export function bigTwoSetPenalty(state: BigTwoState, text: string, random: () => number = Math.random): BigTwoState {
  if (state.winner === undefined || state.penalty !== undefined) return state
  const penalty = text.trim().slice(0, 120)
  const choices = state.seats.map((_, seat): BigTwoChoice | null => seat === state.winner ? null : !penalty ? 'pay' : seat === 0 ? null : botBigTwoChoice(bigTwoPay(state, seat), random))
  return { ...state, penalty, choices }
}

/** 她自己二选一。 */
export function bigTwoChoose(state: BigTwoState, choice: BigTwoChoice): BigTwoState {
  if (state.winner === undefined || state.winner === 0 || state.penalty === undefined || !state.choices || state.choices[0]) return state
  return { ...state, choices: state.choices.map((item, seat) => seat === 0 ? choice : item) }
}

/** 惩罚出了、输家都选好了 = 可以记账。 */
export const bigTwoReady = (state: BigTwoState) => state.winner !== undefined && state.penalty !== undefined && Boolean(state.choices) && state.seats.every((_, seat) => seat === state.winner || Boolean(state.choices![seat]))

/** 按选择结算：认罚的不扣分（赢家也拿不到这份）。 */
export function bigTwoSettleScores(state: BigTwoState) {
  const deltas = state.seats.map(() => 0)
  if (!bigTwoReady(state)) return deltas
  state.seats.forEach((_, seat) => {
    if (seat === state.winner || state.choices![seat] !== 'pay') return
    const pay = bigTwoPay(state, seat)
    deltas[seat] -= pay
    deltas[state.winner!] += pay
  })
  return deltas
}

function penaltyLines(state: BigTwoState, speakerId: string, userName: string) {
  const nameAt = (seat: number) => seat === 0 ? userName : state.seats[seat]?.name || '某人'
  const winner = state.winner!
  const mySeat = state.seats.findIndex((seat, index) => index > 0 && seat.id === speakerId)
  if (state.penalty === undefined) return [`赢家 ${nameAt(winner)} 还在想给输家什么惩罚（输家可以二选一：按剩牌扣分，或者认罚照做）。`]
  if (!state.penalty) return [`赢家 ${nameAt(winner)} 没出惩罚，输家都按剩牌扣分。`]
  const picks = state.seats.map((_, seat) => seat).filter((seat) => seat !== winner).map((seat) => {
    const choice = state.choices?.[seat]
    return choice === 'dare' ? `${nameAt(seat)} 选了认罚照做` : choice === 'pay' ? `${nameAt(seat)} 选了扣 ${bigTwoPay(state, seat)} 分` : `${nameAt(seat)} 还在选`
  })
  const lines = [`赢家 ${nameAt(winner)} 出的惩罚：「${state.penalty}」。输家二选一（扣分或者照做）：${picks.join('，')}。`]
  if (mySeat > 0 && mySeat !== winner && state.choices?.[mySeat] === 'dare') lines.push('你选了认罚：就在这条回复里把惩罚做出来（用群聊里能做到的方式，可以害羞、嘴硬，但要兑现）。')
  if (mySeat > 0 && mySeat !== winner && state.choices?.[mySeat] === 'pay') lines.push(`你选了扣 ${bigTwoPay(state, mySeat)} 分，没认罚，可以嘴硬或者心疼分。`)
  if (mySeat === winner && state.choices?.[0] === 'dare') lines.push(`${userName}选了认罚，等她自己照做；你可以盯着她兑现、起哄，别替她做。`)
  else if (winner !== 0 && state.choices?.[0] === 'dare') lines.push(`${userName}选了认罚，等她自己照做，别替她做。`)
  return lines
}

export function bigTwoTexts(kind: 'start' | 'end' | 'quit' | 'settle', state: BigTwoState, userName: string) {
  const nameAt = (seat: number) => seat === 0 ? userName : state.seats[seat]?.name || '某人'
  const players = state.seats.map((_, seat) => nameAt(seat)).join('、')
  if (kind === 'start') return { text: `🃏 锄大地开局：${players} 上桌`, history: `群主${userName}在群里开了一桌锄大地（大老二），上桌的是${players}，其他人围观。` }
  if (kind === 'quit') return { text: '🃏 锄大地散局了', history: `刚才那桌锄大地（${players}）没打完就散了。` }
  const winner = state.winner ?? 0
  const rest = state.seats.map((_, seat) => seat).filter((seat) => seat !== winner).map((seat) => `${nameAt(seat)} ${state.hands[seat].length} 张`).join(' · ')
  if (kind === 'end') return { text: `🃏 锄大地：${nameAt(winner)} 先出完，赢了！剩牌：${rest}`, history: `群里刚打完一局锄大地：${nameAt(winner)} 先出完赢了；其他人剩牌：${rest}。接下来赢家出惩罚，输家二选一：按剩牌扣分或者认罚照做。` }
  const scores = bigTwoSettleScores(state)
  const money = state.seats.map((_, seat) => `${nameAt(seat)} ${scores[seat] > 0 ? '+' : ''}${scores[seat]}`).join(' · ')
  const picks = state.seats.map((_, seat) => seat).filter((seat) => seat !== winner).map((seat) => `${nameAt(seat)}${state.choices?.[seat] === 'dare' ? '认罚' : ` 扣${bigTwoPay(state, seat)}`}`).join(' · ')
  if (!state.penalty) return { text: `⚖️ 锄大地结算：${nameAt(winner)} 不罚，直接扣分\n${money}`, history: `锄大地结算：赢家${nameAt(winner)}没出惩罚，输家按剩牌扣分（真扣真加）：${money}。` }
  return { text: `🎯 ${nameAt(winner)} 的惩罚：「${state.penalty}」\n${picks}\n⚖️ 积分：${money}`, history: `锄大地结算：赢家${nameAt(winner)}出的惩罚是「${state.penalty}」；输家二选一：${picks}。认罚的不扣分。积分（真扣真加）：${money}。` }
}
