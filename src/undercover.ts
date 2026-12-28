/**
 * v473 谁是卧底——纯本地裁判：发词、轮流描述、计票、出局、胜负都在这里算，模型只负责「说一句描述」「投一票」和起哄。
 *
 * 座位：seats[i]，她自己的 id 固定是 'user'（她勾掉自己只当主持时，座位里就没有 'user'）。
 * 每人只知道自己的词：words[i]。卧底 spies（座位号），≥7 人 2 个卧底，不做白板。
 * 阶段：describe（按座位顺序每人一句）→ vote（存活的人投票，不能投自己）→ 出局 / 平票 → 下一轮。
 * 平票：平票的人各再描述一句，然后全体只在平票的人里重投一次；还平就这一轮没人出局。
 * 胜负：卧底全出局 → 平民赢；存活 ≤ 3 人且卧底还在，或卧底数 ≥ 平民数 → 卧底赢。
 */

export type UndercoverSeat = { id: string; name: string; avatar?: string }
export type UndercoverClue = { round: number; seat: number; text: string; retry?: boolean }
export type UndercoverVote = { round: number; from: number; to: number; reason?: string; retry?: boolean }
export type UndercoverEvent = { kind: 'out' | 'tie' | 'none'; round: number; seat?: number; seats?: number[]; votes: UndercoverVote[] }
export type UndercoverPhase = 'describe' | 'vote' | 'over'
export type UndercoverState = {
  id: string
  startedAt: number
  seats: UndercoverSeat[]
  /** 每个座位自己的词（只有本人看得到） */
  words: string[]
  civilianWord: string
  spyWord: string
  spies: number[]
  /** 出局的座位（按出局顺序） */
  out: number[]
  round: number
  phase: UndercoverPhase
  /** 这一段描述的顺序（座位号） */
  queue: number[]
  /** queue 里轮到第几个 */
  turn: number
  /** 平票加赛：平票的人再描述一句 + 只在他们里重投 */
  retry: boolean
  tie?: number[]
  clues: UndercoverClue[]
  votes: UndercoverVote[]
  events: UndercoverEvent[]
  winner?: 'civilian' | 'spy'
  finishedAt?: number
  settled?: boolean
}

/** 内置词库：前平民后卧底（发词时随机对调）。 */
export const UNDERCOVER_WORDS: Array<[string, string]> = [
  ['牛奶', '豆浆'], ['饺子', '馄饨'], ['眉笔', '眼线笔'], ['包子', '馒头'], ['火锅', '麻辣烫'], ['可乐', '雪碧'],
  ['奶茶', '咖啡'], ['口红', '唇釉'], ['面膜', '眼膜'], ['香水', '花露水'], ['洗发水', '护发素'], ['牙膏', '洗面奶'],
  ['手机', '平板'], ['耳机', '音箱'], ['微信', 'QQ'], ['淘宝', '京东'], ['外卖', '快递'], ['地铁', '公交'],
  ['高铁', '飞机'], ['自行车', '电动车'], ['电影院', '剧场'], ['演唱会', '音乐节'], ['图书馆', '书店'], ['医生', '护士'],
  ['老师', '教练'], ['警察', '保安'], ['婚礼', '订婚'], ['情人节', '七夕'], ['春节', '元宵'], ['月饼', '汤圆'],
  ['粽子', '年糕'], ['西瓜', '哈密瓜'], ['草莓', '樱桃'], ['橙子', '橘子'], ['荔枝', '龙眼'], ['芒果', '菠萝'],
  ['猫', '老虎'], ['狗', '狼'], ['蝴蝶', '蜜蜂'], ['玫瑰', '月季'], ['向日葵', '菊花'], ['大海', '湖泊'],
  ['雨伞', '雨衣'], ['围巾', '口罩'], ['拖鞋', '凉鞋'], ['裙子', '短裤'], ['钢琴', '电子琴'], ['吉他', '尤克里里'],
  ['篮球', '排球'], ['羽毛球', '网球'], ['跑步', '散步'], ['游泳', '潜水'], ['魔术', '杂技'], ['相声', '小品'],
  ['美甲', '美睫'], ['烧烤', '铁板烧'], ['蛋糕', '面包'], ['薯条', '薯片'], ['冰淇淋', '雪糕'], ['酸奶', '养乐多'],
  ['红包', '压岁钱'], ['闺蜜', '同桌'], ['初恋', '暗恋'], ['男朋友', '前任'], ['枕头', '抱枕'], ['被子', '毯子'],
  ['镜子', '玻璃'], ['台灯', '手电筒'], ['空调', '风扇'], ['冰箱', '冰柜'], ['微波炉', '烤箱'], ['筷子', '勺子'],
  ['日记', '作文'], ['自拍', '合照'], ['奶糖', '巧克力'], ['辣条', '鸭脖'], ['螺蛳粉', '酸辣粉'], ['牛排', '猪排'],
]

const pickIndex = (length: number, random: () => number) => Math.min(length - 1, Math.floor(random() * length))
const shuffle = <T,>(list: T[], random: () => number) => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i -= 1) { const j = pickIndex(i + 1, random); [out[i], out[j]] = [out[j], out[i]] }
  return out
}

export const UNDERCOVER_MIN = 4
export const UNDERCOVER_MAX = 8
export const undercoverSpyCount = (players: number) => players >= 7 ? 2 : 1

/** 发词开局。seats 4–8 人（她上桌就在里面，id = 'user'）。 */
export function dealUndercover(seats: UndercoverSeat[], options: { random?: () => number; now?: number; pairs?: Array<[string, string]> } = {}): UndercoverState {
  const random = options.random || Math.random
  const pairs = options.pairs?.length ? options.pairs : UNDERCOVER_WORDS
  const pair = pairs[pickIndex(pairs.length, random)]
  const [civilianWord, spyWord] = random() < 0.5 ? pair : [pair[1], pair[0]]
  const spies = shuffle(seats.map((_, index) => index), random).slice(0, undercoverSpyCount(seats.length)).sort((a, b) => a - b)
  const now = options.now ?? Date.now()
  return {
    id: `uc-${now}-${Math.floor(random() * 1e6)}`,
    startedAt: now,
    seats: seats.map((seat) => ({ id: seat.id, name: seat.name })),
    words: seats.map((_, index) => spies.includes(index) ? spyWord : civilianWord),
    civilianWord, spyWord, spies,
    out: [], round: 1, phase: 'describe', queue: seats.map((_, index) => index), turn: 0, retry: false,
    clues: [], votes: [], events: [],
  }
}

export const userSeatOf = (state: UndercoverState) => state.seats.findIndex((seat) => seat.id === 'user')
export const aliveSeats = (state: UndercoverState) => state.seats.map((_, index) => index).filter((index) => !state.out.includes(index))
export const isSpy = (state: UndercoverState, seat: number) => state.spies.includes(seat)
/** 现在轮到谁描述（不在描述阶段 = -1）。 */
export const describingSeat = (state: UndercoverState) => state.phase === 'describe' ? state.queue[state.turn] ?? -1 : -1

/** 这一段（第几轮 + 是不是加赛）的票。 */
export const stageVotes = (state: UndercoverState) => state.votes.filter((vote) => vote.round === state.round && Boolean(vote.retry) === state.retry)
export const stageClues = (state: UndercoverState, round = state.round) => state.clues.filter((clue) => clue.round === round)
/** 要投票的人：存活的都投。 */
export const undercoverVoters = (state: UndercoverState) => state.phase === 'vote' ? aliveSeats(state) : []
/** voter 能投谁：存活的其他人；加赛只在平票的人里投。 */
export function voteCandidates(state: UndercoverState, voter: number) {
  const pool = state.retry && state.tie?.length ? state.tie.filter((seat) => !state.out.includes(seat)) : aliveSeats(state)
  return pool.filter((seat) => seat !== voter)
}
export const hasVoted = (state: UndercoverState, seat: number) => stageVotes(state).some((vote) => vote.from === seat)

/** 记一句描述（必须轮到他）。描述完这一段就进投票。 */
export function addClue(state: UndercoverState, seat: number, text: string): UndercoverState {
  if (describingSeat(state) !== seat) return state
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, 80) || '（没说出来）'
  const clues = [...state.clues, { round: state.round, seat, text: clean, ...(state.retry ? { retry: true } : {}) }]
  const turn = state.turn + 1
  if (turn < state.queue.length) return { ...state, clues, turn }
  return { ...state, clues, turn, phase: 'vote' }
}

/** 胜负：卧底全出局 → 平民；存活 ≤ 3 且卧底还在，或卧底 ≥ 平民 → 卧底。 */
export function undercoverWinner(state: Pick<UndercoverState, 'seats' | 'spies' | 'out'>): 'civilian' | 'spy' | undefined {
  const alive = state.seats.map((_, index) => index).filter((index) => !state.out.includes(index))
  const spiesAlive = alive.filter((index) => state.spies.includes(index)).length
  if (!spiesAlive) return 'civilian'
  if (alive.length <= 3 || spiesAlive >= alive.length - spiesAlive) return 'spy'
  return undefined
}

function nextRound(state: UndercoverState): UndercoverState {
  const alive = aliveSeats(state)
  return { ...state, round: state.round + 1, phase: 'describe', queue: alive, turn: 0, retry: false, tie: undefined }
}

/** 票数统计：座位号 → 票数（只算这一段）。 */
export function tallyVotes(votes: UndercoverVote[]) {
  const tally = new Map<number, number>()
  votes.forEach((vote) => tally.set(vote.to, (tally.get(vote.to) || 0) + 1))
  return tally
}

/** 投一票；所有人投完就开票（出局 / 平票加赛 / 没人出局 / 结束）。 */
export function castVote(state: UndercoverState, from: number, to: number, reason = '', now = Date.now()): UndercoverState {
  if (state.phase !== 'vote' || !undercoverVoters(state).includes(from) || hasVoted(state, from) || !voteCandidates(state, from).includes(to)) return state
  const vote: UndercoverVote = { round: state.round, from, to, ...(reason.trim() ? { reason: reason.trim().slice(0, 40) } : {}), ...(state.retry ? { retry: true } : {}) }
  const next = { ...state, votes: [...state.votes, vote] }
  const votes = stageVotes(next)
  if (votes.length < undercoverVoters(next).length) return next
  const tally = tallyVotes(votes)
  const top = Math.max(...tally.values())
  const leaders = [...tally.entries()].filter(([, count]) => count === top).map(([seat]) => seat).sort((a, b) => a - b)
  if (leaders.length === 1) {
    const out = [...next.out, leaders[0]]
    const events = [...next.events, { kind: 'out' as const, round: next.round, seat: leaders[0], votes }]
    const winner = undercoverWinner({ ...next, out })
    if (winner) return { ...next, out, events, winner, phase: 'over', finishedAt: now }
    return nextRound({ ...next, out, events })
  }
  if (!next.retry) return { ...next, events: [...next.events, { kind: 'tie', round: next.round, seats: leaders, votes }], retry: true, tie: leaders, phase: 'describe', queue: leaders, turn: 0 }
  return nextRound({ ...next, events: [...next.events, { kind: 'none', round: next.round, seats: leaders, votes }] })
}

/** 群友投票的输出：【投票：名字】理由。认不出名字 = null（调用方随机投）。 */
export function parseVote(output: string, candidates: Array<{ seat: number; name: string }>): { seat: number; reason: string } | null {
  const text = output.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
  if (!text || !candidates.length) return null
  const byLength = [...candidates].sort((a, b) => b.name.length - a.name.length)
  const tagged = text.match(/[【[]\s*投票\s*[:：]\s*([^】\]\n]+)[】\]]?/) || text.match(/投(?:票)?给?\s*[:：]?\s*([^\s，。,.!！?？\n]+)/)
  const reasonOf = (rest: string) => rest.replace(/^[\s:：，,。.、\-—]+/, '').split('\n').map((line) => line.trim()).find(Boolean)?.replace(/^理由[:：]\s*/, '').slice(0, 40) || ''
  if (tagged) {
    const target = tagged[1].trim()
    const hit = byLength.find((item) => target.includes(item.name)) || byLength.find((item) => item.name.includes(target) && target.length >= 1)
    if (hit) return { seat: hit.seat, reason: reasonOf(text.slice((tagged.index || 0) + tagged[0].length)) }
  }
  // 没按格式：取第一个出现的名字
  let best: { seat: number; at: number } | null = null
  byLength.forEach((item) => { const at = text.indexOf(item.name); if (at >= 0 && (!best || at < best.at)) best = { seat: item.seat, at } })
  if (!best) return null
  const found = best as { seat: number; at: number }
  return { seat: found.seat, reason: reasonOf(text.replace(/[【[]?\s*投票\s*[:：][^】\]\n]*[】\]]?/, '')) }
}

export const randomVote = (state: UndercoverState, from: number, random: () => number = Math.random) => {
  const options = voteCandidates(state, from)
  return options.length ? options[pickIndex(options.length, random)] : -1
}

/** 存档读回来：结构不对就当没在玩。 */
export function readUndercover(raw: unknown): UndercoverState | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const state = raw as UndercoverState
  if (typeof state.id !== 'string' || !Array.isArray(state.seats) || state.seats.length < UNDERCOVER_MIN || state.seats.length > UNDERCOVER_MAX) return undefined
  if (state.seats.some((seat) => !seat || typeof seat.id !== 'string' || typeof seat.name !== 'string')) return undefined
  if (!Array.isArray(state.words) || state.words.length !== state.seats.length || state.words.some((word) => typeof word !== 'string')) return undefined
  if (typeof state.civilianWord !== 'string' || typeof state.spyWord !== 'string') return undefined
  const seatOk = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) < state.seats.length
  if (!Array.isArray(state.spies) || !state.spies.length || !state.spies.every(seatOk)) return undefined
  if (!['describe', 'vote', 'over'].includes(state.phase) || !Number.isInteger(state.round) || state.round < 1) return undefined
  const out = Array.isArray(state.out) ? state.out.filter(seatOk) : []
  const queue = Array.isArray(state.queue) ? state.queue.filter(seatOk) : []
  return {
    ...state, out, queue,
    turn: Number.isInteger(state.turn) && state.turn >= 0 ? state.turn : 0,
    retry: Boolean(state.retry),
    tie: Array.isArray(state.tie) ? state.tie.filter(seatOk) : undefined,
    clues: Array.isArray(state.clues) ? state.clues.filter((clue) => clue && seatOk(clue.seat) && typeof clue.text === 'string') : [],
    votes: Array.isArray(state.votes) ? state.votes.filter((vote) => vote && seatOk(vote.from) && seatOk(vote.to)) : [],
    events: Array.isArray(state.events) ? state.events : [],
  }
}

// ───────── 给模型的说明 ─────────

export type UndercoverMoment = { kind: 'describe' | 'out' | 'end'; seat?: number }

const nameAtOf = (state: UndercoverState, userName: string) => (seat: number) => state.seats[seat]?.id === 'user' ? userName : state.seats[seat]?.name || '某人'

/** 所有描述，按轮次写出来。 */
export function clueLines(state: UndercoverState, userName: string) {
  const nameAt = nameAtOf(state, userName)
  const rounds = [...new Set(state.clues.map((clue) => clue.round))].sort((a, b) => a - b)
  return rounds.map((round) => {
    const list = state.clues.filter((clue) => clue.round === round)
    const main = list.filter((clue) => !clue.retry).map((clue) => `${nameAt(clue.seat)}：「${clue.text}」`)
    const extra = list.filter((clue) => clue.retry).map((clue) => `${nameAt(clue.seat)}：「${clue.text}」`)
    return `第 ${round} 轮描述——${main.join('；') || '（还没人说）'}${extra.length ? `；平票加赛——${extra.join('；')}` : ''}`
  })
}

function eventLine(state: UndercoverState, event: UndercoverEvent, userName: string, reveal = true) {
  const nameAt = nameAtOf(state, userName)
  if (event.kind === 'out') return `第 ${event.round} 轮 ${nameAt(event.seat!)} 被投出局${reveal ? `（${isSpy(state, event.seat!) ? '是卧底' : '不是卧底，是平民'}）` : ''}`
  if (event.kind === 'tie') return `第 ${event.round} 轮 ${event.seats!.map(nameAt).join('、')} 平票，加赛`
  return `第 ${event.round} 轮加赛后还是平票，没人出局`
}

/**
 * 给说话那个人的说明。绝不写别人的词：上桌的人只知道自己的词；围观的人一个词都不知道。
 * 打完了（双方词已经公布）才把两个词、卧底是谁写进去。
 */
export function buildUndercoverNote(state: UndercoverState, speakerId: string, userName: string, moment?: UndercoverMoment | null) {
  const nameAt = nameAtOf(state, userName)
  const mySeat = state.seats.findIndex((seat) => seat.id === speakerId && seat.id !== 'user')
  const alive = aliveSeats(state)
  const spyCount = state.spies.length
  const lines = [
    '【群里正在玩「谁是卧底」｜发词、计票、出局、胜负都由程序裁判，不能改】',
    `规则：每人拿到一个词，平民的词都一样，卧底（${spyCount} 个）拿到的是相近但不同的词，没人知道自己是不是卧底。每轮按顺序每人用一句话描述自己的词（不能说出词本身），然后投票投出最像卧底的人。卧底全出局平民赢；剩 3 人或卧底不少于平民时卧底还在，卧底赢。`,
    `上桌（按顺序）：${state.seats.map((_, seat) => `${nameAt(seat)}${state.out.includes(seat) ? '（已出局）' : ''}`).join('、')}。现在存活：${alive.map(nameAt).join('、')}。`,
  ]
  lines.push(...clueLines(state, userName))
  if (state.events.length) lines.push(`投票结果：${state.events.map((event) => eventLine(state, event, userName)).join('；')}。`)
  if (state.phase === 'over') {
    lines.push(`游戏结束：${state.winner === 'civilian' ? '平民赢了' : '卧底赢了'}。平民词「${state.civilianWord}」，卧底词「${state.spyWord}」，卧底是 ${state.spies.map(nameAt).join('、')}。`)
    if (mySeat >= 0) lines.push(`你这局是${isSpy(state, mySeat) ? '卧底' : '平民'}，${(state.winner === 'spy') === isSpy(state, mySeat) ? '赢了' : '输了'}。`)
  } else {
    lines.push(state.phase === 'describe' ? `现在：第 ${state.round} 轮${state.retry ? '平票加赛' : ''}描述，轮到 ${nameAt(describingSeat(state))}。` : `现在：第 ${state.round} 轮${state.retry ? '加赛' : ''}投票中。`)
    if (mySeat >= 0 && !state.out.includes(mySeat)) lines.push(`【只有你知道：你的词是「${state.words[mySeat]}」】你不知道别人的词，也不知道自己是不是卧底；从别人的描述判断——如果大家说的跟你的词对不上，你很可能是卧底，就要往大家的方向靠、含糊伪装。平时聊天也绝对不要说出你的词，不要猜出别人的具体词。`)
    else if (mySeat >= 0) lines.push(`你已经出局了，你的词是「${state.words[mySeat]}」。出局后不能透露你的词，也不要帮别人分析谁是卧底，只能旁观、吐槽。`)
    else lines.push('你没上桌，在旁边围观：你不知道任何人的词，只能看大家的描述起哄、吐槽；不要瞎猜具体是什么词，也不要替任何人描述或投票。')
  }
  if (moment?.kind === 'describe' && mySeat >= 0 && moment.seat === mySeat) {
    lines.push(`这次轮到你描述${state.retry ? '（平票加赛，再说一句不一样的）' : ''}：只发一句话（20 字以内）描述你的词。不能说出词本身，不能用词里的字，也不要明显的字面拆解或谐音；别太直白，也别离谱。你怀疑自己是卧底就往大家描述的方向靠。只说你自己这一句描述，不要替别人描述、不要投票、不要解释规则、不要说「我的词是」。`)
  } else if (moment?.kind === 'out') lines.push('这次说话的由头：刚刚投票有人出局了，可以就着结果说一句（出局的人可以留句遗言，但不能说出自己的词）。')
  else if (moment?.kind === 'end') lines.push('这次说话的由头：这局刚结束、词都公布了。赢了的可以得意，输了的吐槽一句；一两句就好。')
  lines.push(`${userName}的描述和投票由她自己来，不要替她说、也不要替任何人说。`)
  return lines.join('\n')
}

/** 投票用的一次性提示（只给投票那个人：他自己的词 + 公开描述）。 */
export function buildUndercoverVotePrompt(state: UndercoverState, voter: number, userName: string) {
  const nameAt = nameAtOf(state, userName)
  const candidates = voteCandidates(state, voter)
  return {
    system: [
      `你们在群里玩「谁是卧底」。平民的词都一样，卧底（${state.spies.length} 个）的词相近但不同，没人知道自己是不是卧底。`,
      `【只有你知道：你的词是「${state.words[voter]}」】`,
      ...clueLines(state, userName),
      state.events.length ? `之前：${state.events.map((event) => eventLine(state, event, userName)).join('；')}。` : '',
    ].filter(Boolean).join('\n'),
    user: `现在${state.retry ? '平票加赛重投' : '投票'}：从 ${candidates.map(nameAt).join('、')} 里投一个你觉得最像卧底的人（不能投自己）。对比每个人的描述和你自己的词；如果你觉得自己才是卧底，就投一个平民保自己。只输出一行：【投票：名字】一句理由（15 字以内，用你自己的口吻，不要说出你的词）。`,
  }
}

/** 打完 10 分钟内还写进模型说明。 */
export function undercoverNoteLive(state: UndercoverState | undefined, now = Date.now()) {
  if (!state) return false
  return state.phase !== 'over' || now - (state.finishedAt || 0) <= 10 * 60 * 1000
}

/** 结束积分：每个赢家 +5，每个输家 −5（她只当主持不算）。 */
export const UNDERCOVER_STAKE = 5
export function undercoverScores(state: UndercoverState) {
  if (!state.winner) return state.seats.map(() => 0)
  return state.seats.map((_, seat) => (state.winner === 'spy') === isSpy(state, seat) ? UNDERCOVER_STAKE : -UNDERCOVER_STAKE)
}

/** 谁说话：出局时偶尔叫一个（围观的或刚出局的群友）；结束叫 1–2 个（一个赢家一个输家）。不含她。 */
export function undercoverSpeakers(state: UndercoverState, kind: 'out' | 'end', liveIds: string[], random: () => number = Math.random) {
  const seatedBots = state.seats.map((seat, index) => ({ id: seat.id, index })).filter((item) => item.id !== 'user' && liveIds.includes(item.id))
  const watchers = liveIds.filter((id) => id !== 'user' && !state.seats.some((seat) => seat.id === id))
  if (kind === 'out') {
    const last = state.events[state.events.length - 1]
    const outBot = last?.kind === 'out' ? seatedBots.find((item) => item.index === last.seat) : undefined
    if (watchers.length && random() < 0.4) return [watchers[pickIndex(watchers.length, random)]]
    if (outBot && random() < 0.5) return [outBot.id]
    return []
  }
  const won = (index: number) => (state.winner === 'spy') === isSpy(state, index)
  const winners = seatedBots.filter((item) => won(item.index))
  const losers = seatedBots.filter((item) => !won(item.index))
  const out: string[] = []
  if (winners.length) out.push(winners[pickIndex(winners.length, random)].id)
  if (losers.length && (random() < 0.8 || !out.length)) out.push(losers[pickIndex(losers.length, random)].id)
  else if (!out.length && watchers.length) out.push(watchers[pickIndex(watchers.length, random)])
  return out
}

/** 灰字（text 是她看到的，history 是写进群友聊天记录的中性写法）。不会出现任何人的词，结束时才公布。 */
export function undercoverTexts(kind: 'start' | 'event' | 'end' | 'quit', state: UndercoverState, userName: string, event?: UndercoverEvent) {
  const nameAt = nameAtOf(state, userName)
  const players = state.seats.map((_, seat) => nameAt(seat)).join('、')
  const host = userSeatOf(state) < 0
  if (kind === 'start') {
    const text = `🕵️ 谁是卧底开局：${players} 上桌，${state.spies.length} 个卧底${host ? `，${userName}当主持` : ''}。每人一句描述，按顺序来`
    return { text, history: `群主${userName}在群里开了一局「谁是卧底」：${players} 上桌（${state.spies.length} 个卧底）${host ? `，${userName}自己不玩、当主持` : ''}，其他人围观。词由程序私下发给每个人。` }
  }
  if (kind === 'quit') return { text: '🕵️ 谁是卧底散局了', history: `刚才那局谁是卧底（${players}）没玩完就散了，词没有公布。` }
  if (kind === 'event' && event) {
    const tally = tallyVotes(event.votes)
    const counts = [...tally.entries()].sort((a, b) => b[1] - a[1]).map(([seat, count]) => `${nameAt(seat)} ${count} 票`).join('、')
    const detail = event.votes.map((vote) => `${nameAt(vote.from)}→${nameAt(vote.to)}${vote.reason ? `：${vote.reason}` : ''}`).join('\n')
    const head = event.kind === 'out' ? `🗳️ 第 ${event.round} 轮投票：${counts}\n${nameAt(event.seat!)} 出局——${isSpy(state, event.seat!) ? '是卧底！' : '不是卧底'}`
      : event.kind === 'tie' ? `🗳️ 第 ${event.round} 轮投票：${counts}\n${event.seats!.map(nameAt).join('、')} 平票，各再说一句后重投`
        : `🗳️ 第 ${event.round} 轮重投：${counts}\n还是平票，这轮没人出局`
    return { text: `${head}\n${detail}`, history: `谁是卧底：${eventLine(state, event, userName)}。投票：${event.votes.map((vote) => `${nameAt(vote.from)}投${nameAt(vote.to)}`).join('，')}。` }
  }
  const scores = undercoverScores(state)
  const money = state.seats.map((_, seat) => `${nameAt(seat)} ${scores[seat] > 0 ? '+' : ''}${scores[seat]}`).join(' · ')
  const result = state.winner === 'civilian' ? '平民赢了！' : '卧底赢了！'
  const text = `🕵️ 谁是卧底结束：${result}\n卧底：${state.spies.map(nameAt).join('、')}（词「${state.spyWord}」）\n平民词「${state.civilianWord}」\n⚖️ 积分：${money}`
  return { text, history: `谁是卧底结束：${result}卧底是${state.spies.map(nameAt).join('、')}，卧底词「${state.spyWord}」，平民词「${state.civilianWord}」。积分（真扣真加）：${money}。` }
}
