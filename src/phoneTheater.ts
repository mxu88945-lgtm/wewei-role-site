/**
 * v453 小手机群聊「小剧场」：在群里临时演一段番外。纯函数，测试直接调。
 *
 * - 她在群「＋」→「小剧场」挑 1–3 个演员、当场写一段「番外背景」（必填）、可选一个标题；
 *   或者在愿望板点一条 →「演这个」（演员 = 许愿的人，背景 = 愿望，记下 wishId）。
 * - 进行中：conversation.phone.theater = { id, castIds, background, title?, wishId?, startedAt, startMsgId }。
 *   只有演员开口（@ 不在戏里的人等于没 @，不显示禁言、不出灰字）；管理员的【踢出】【禁言】【记下】、踢人投票、退群在戏里一律不执行。
 * - 开演 / 落幕各一行灰字，沿用 v418 的 phoneMute 行（kind theater-start / theater-end），
 *   所以也会以一行中性的「〔群消息〕…」进所有人的聊天记录——落幕后没上场的人也知道刚才演过什么。
 * - 落幕：theater 收进 phone.theaters（最近 8 场，留着给渲染判断哪几条是戏里的、给落幕后的提示用）；
 *   连着愿望板的那条标成「完成」。
 * - 弹幕：不进聊天记录、不进模型历史；只是演员每回 2 条左右、隔 ≥30 秒，用一个观众的渠道请一次，
 *   要 2–4 条 ≤15 字的观众弹幕（JSON）。
 */
import { matchPhoneMember } from './phoneAdmin'
import type { PhoneMuteLine } from './phoneMute'
import { readPhoneWishes, setPhoneWishStatus, type PhoneWish } from './phoneWish'
import { THEATER_SCENE_ENV_MAX, THEATER_SCENE_FIELD_MAX, sameTheaterScene, type TheaterScene } from './theaterScene'

export { parseTheaterScene, sameTheaterScene, stripTheaterSceneTag, type TheaterScene } from './theaterScene'

/** v454：time / place = 顶上状态栏（开演面板可填，演员可用【场景：时间｜地点】改）。 */
export type PhoneTheater = { id: string; castIds: string[]; background: string; title?: string; wishId?: string; startedAt: number; startMsgId: number; time?: string; place?: string; /** v456 环境：一句氛围（演员场景栏里写的，或她手动写的）。 */ env?: string; /** v456 演员写过一次场景栏（开场那条）。没写过 = 下一条要以场景栏开头。 */ sceneWritten?: boolean; /** v455 time/place 里有按背景猜的（不是演员写的、也不是她定的）：提示词仍要演员写【场景】。 */ sceneGuess?: boolean; /** v461 中途上场的人：演员 id → 上场那行灰字的消息 id（还没在那之后开过口 = 刚上场）。 */ entered?: Record<string, number> }
export type PhoneTheaterRecord = PhoneTheater & { endedAt: number; endMsgId: number }
export type PhoneDanmaku = { name: string; text: string }

export const THEATER_MAX_CAST = 3
/** v461 开演后中途加人：台上最多 5 个（开演面板仍是 1–3）。 */
export const THEATER_LIVE_MAX_CAST = 5
export const THEATER_BACKGROUND_MAX = 300
export const THEATER_TITLE_MAX = 20
export const THEATER_LOG_MAX = 8
/** 落幕后多久内还给大家一句「刚才演过小剧场」。 */
export const THEATER_AFTER_MS = 3 * 3_600_000
export const DANMAKU_MAX_ITEMS = 4
export const DANMAKU_MIN_ITEMS = 2
export const DANMAKU_MAX_CHARS = 15
/** v459 每段演员的戏后都试一次（还是隔 ≥20 秒、一次只请一个）。v453 是攒 2 条 + 隔 30 秒。 */
export const DANMAKU_EVERY_REPLIES = 1
export const DANMAKU_MIN_GAP_MS = 20_000
/** v459 弹幕没请到时，弹幕开关旁那行小字留几秒。 */
export const DANMAKU_NOTE_MS = 4_000
/** v460 弹幕没请到的详情（点「弹幕没连上」展开那条）留多久。 */
export const DANMAKU_DETAIL_MS = 120_000

const chars = (text: string, max: number) => Array.from(String(text || '').replace(/\s+/g, ' ').trim()).slice(0, max).join('')
const cleanBlock = (text: string, max: number) => Array.from(String(text || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim()).slice(0, max).join('')

export function readPhoneTheater(raw: unknown): PhoneTheater | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as PhoneTheater
  if (typeof item.id !== 'string' || !Array.isArray(item.castIds) || !item.castIds.length || typeof item.background !== 'string') return null
  return item
}

export function readPhoneTheaterLog(raw: unknown): PhoneTheaterRecord[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((item): item is PhoneTheaterRecord => Boolean(readPhoneTheater(item)) && typeof (item as PhoneTheaterRecord).endMsgId === 'number')
}

/** 开演：演员要是群里现在的人（去重，1–3 个），背景必填。读不出 → 返回一句给她看的话。 */
export function createPhoneTheater(input: { castIds: string[]; background: string; title?: string; time?: string; place?: string; wishId?: string; memberIds: string[]; startMsgId: number; now?: number; makeId?: () => string }): PhoneTheater | { error: string } {
  const members = new Set(input.memberIds)
  const castIds = [...new Set(input.castIds)].filter((id) => members.has(id))
  if (!castIds.length) return { error: '先挑至少一个上场的人' }
  if (castIds.length > THEATER_MAX_CAST) return { error: `最多 ${THEATER_MAX_CAST} 个人上场` }
  const background = cleanBlock(input.background, THEATER_BACKGROUND_MAX)
  if (!background) return { error: '写一句番外背景' }
  const title = chars(input.title || '', THEATER_TITLE_MAX)
  const now = input.now ?? Date.now()
  const time = chars(input.time || '', THEATER_SCENE_FIELD_MAX)
  const place = chars(input.place || '', THEATER_SCENE_FIELD_MAX)
  return { id: input.makeId ? input.makeId() : `theater-${now}-${Math.random().toString(36).slice(2, 7)}`, castIds, background, ...(title ? { title } : {}), ...(input.wishId ? { wishId: input.wishId } : {}), startedAt: now, startMsgId: input.startMsgId, ...(time ? { time } : {}), ...(place ? { place } : {}) }
}

/** v454 演员写了【场景：…】：只改写到的那一项；没变 → 原样返回（同一个对象）。 */
export function applyTheaterScene<T extends PhoneTheater>(theater: T, scene: TheaterScene | null): T {
  if (!scene) return theater
  const time = scene.time || theater.time
  const place = scene.place || theater.place
  // v456 环境：写了就换；没写但时间 / 地点变了 → 旧的环境不再对，去掉。
  const moved = (time || '') !== (theater.time || '') || (place || '') !== (theater.place || '')
  const env = scene.env || (moved ? '' : theater.env || '')
  // v455 演员写过（写完两项都齐了）→ 不再算「猜的」。
  const guess = theater.sceneGuess && !(time && place) ? true : undefined
  if (!moved && env === (theater.env || '') && theater.sceneWritten && Boolean(guess) === Boolean(theater.sceneGuess)) return theater
  const { sceneGuess: _old, env: _env, ...rest } = theater
  void _old; void _env
  return { ...rest, ...(time ? { time } : {}), ...(place ? { place } : {}), ...(env ? { env } : {}), sceneWritten: true, ...(guess ? { sceneGuess: true } : {}) } as T
}

/** v455 场景栏还缺项：按背景猜（guessTheaterScene），只补缺的，标 sceneGuess。没得补 → 原样。 */
export function fillTheaterSceneGuess<T extends PhoneTheater>(theater: T): T {
  if (theater.time && theater.place) return theater
  const guess = guessTheaterScene(theater.background)
  const time = theater.time || guess.time
  const place = theater.place || guess.place
  if (time === (theater.time || '') && place === (theater.place || '')) return theater
  return { ...theater, ...(time ? { time } : {}), ...(place ? { place } : {}), sceneGuess: true }
}

/** v455 她在窗口里手动改场景栏：两项照她写的（空 = 清掉），不再算猜的。没变 → 原样。 */
export function setTheaterSceneManual<T extends PhoneTheater>(theater: T, input: { time: string; place: string; env?: string }): T {
  const time = chars(input.time, THEATER_SCENE_FIELD_MAX)
  const place = chars(input.place, THEATER_SCENE_FIELD_MAX)
  // v456 环境：传了就照她写的（空 = 清掉）；没传时时间 / 地点变了就去掉旧的。
  const moved = time !== (theater.time || '') || place !== (theater.place || '')
  const env = input.env !== undefined ? chars(input.env, THEATER_SCENE_ENV_MAX) : moved ? '' : theater.env || ''
  if (!moved && env === (theater.env || '') && !theater.sceneGuess) return theater
  const { time: _t, place: _p, sceneGuess: _g, env: _e, ...rest } = theater
  void _t; void _p; void _g; void _e
  return { ...rest, ...(time ? { time } : {}), ...(place ? { place } : {}), ...(env ? { env } : {}) } as T
}

/** v455 这次请求要不要逼演员写【场景】：时间或地点还空着，或者是按背景猜的。 */
export function theaterSceneNeeded(theater: { time?: string; place?: string; sceneGuess?: boolean }) {
  return !theater.time || !theater.place || Boolean(theater.sceneGuess)
}

/** v456 这次回复要不要以场景栏开头：缺项 / 猜的（同上），或者演员还一次都没写过（开场那条）。 */
export function theaterSceneHeaderDue(theater: { time?: string; place?: string; sceneGuess?: boolean; sceneWritten?: boolean }) {
  return theaterSceneNeeded(theater) || !theater.sceneWritten
}

/** v456 场景栏的写法：跟正文剧情模式的场景栏一样，三行开头，空一行再写正文。 */
export const THEATER_SCENE_HEADER_FORMAT = '时间：……\n地点：……\n环境：……（一句氛围，光线、声音、气味、温度）'
export const THEATER_SCENE_HEADER_EXAMPLE = '时间：周末午后\n地点：瑞士雪山滑雪场·半山木屋\n环境：窗外的雪还在落，壁炉里的松木噼啪作响，空气里有热可可的甜味。'

const TIME_WORDS = /(除夕夜?|元旦|春节|中秋夜?|七夕|圣诞夜?|平安夜|跨年夜?|情人节|生日那天|周末|周[一二三四五六日天](?:晚上|早上)?|清晨|黎明|早上|上午|正午|中午|午后|下午|傍晚|黄昏|入夜|夜里|深夜|半夜|凌晨|今晚|昨晚|晚上|雪夜|雨夜|夏夜|冬夜|春日|夏日|秋日|冬日|放学后|下班后)/
const PLACE_AFTER = /(?:去了|到了|来到|走进|住进|回到|在)([\u4e00-\u9fa5A-Za-z]{2,10}?)(?=[，。,、；;！!？?\s]|$|然后|准备|一起|过夜|度假|看|玩|吃|里|的|上)/g

// v455 背景里常见的场景词（比「去了X」更可靠，先看这个）；没有再看「去了/在X」，最后才用国家 / 城市名。
const PLACE_WORDS = /(滑雪场|雪道|雪山|雪地|木屋|小木屋|壁炉边|温泉|海边|沙滩|海岛|游轮|甲板|山顶|山间|森林|草原|湖边|河边|客栈|酒店|民宿|套房|别墅|公寓|天台|阳台|书房|卧室|厨房|客厅|办公室|会议室|董事会|片场|后台|教室|图书馆|操场|宿舍|咖啡馆|餐厅|酒吧|夜店|游乐园|摩天轮|电影院|演唱会|机场|车站|火车上|车里|医院|寺庙|古镇|街头|雨巷|庭院|花园|宫里|御书房|战场|军营)/g
const REGION_WORDS = /(瑞士|冰岛|挪威|芬兰|北海道|京都|东京|大阪|首尔|巴黎|伦敦|罗马|威尼斯|纽约|洛杉矶|马尔代夫|巴厘岛|普吉岛|三亚|西藏|新疆|云南|大理|丽江|长白山|哈尔滨|上海|北京|香港|澳门|台北|江南|苏州|杭州)/

/** v454 开演面板预填：背景里一眼能看出的时间词 / 地点。看不出就空着，让演员自己定。v455 先认场景词（雪山、木屋…），再「去了X」，最后国家 / 城市名。 */
export function guessTheaterScene(background: string): { time: string; place: string } {
  const text = String(background || '')
  const time = text.match(TIME_WORDS)?.[1] || ''
  const words = [...text.matchAll(PLACE_WORDS)].map((match) => match[1])
  if (words.length) return { time, place: words[words.length - 1] }
  const places = [...text.matchAll(PLACE_AFTER)].map((match) => match[1]).filter((item) => !/^(一起|这里|那里|家里|一间|一个|身边|旁边|他们|我们|你们)/.test(item))
  return { time, place: places[places.length - 1] || text.match(REGION_WORDS)?.[1] || '' }
}

/** 戏里能不能开口：没有小剧场 = 谁都能；有 = 只有演员。 */
export function theaterAllows(theater: PhoneTheater | null | undefined, id: string) {
  return !theater || theater.castIds.includes(id)
}

/** 去掉不在戏里的人（候选、@ 到的、被叫到的…）。不在戏里 ≠ 禁言：不提示、不出灰字。 */
export function onlyCast<T extends string | { id: string }>(list: T[], theater: PhoneTheater | null | undefined): T[] {
  if (!theater) return list
  return list.filter((item) => theater.castIds.includes(typeof item === 'string' ? item : item.id))
}

/** 戏里 / 落幕后都认：这条消息是不是某一场小剧场里的（startMsgId < id ≤ endMsgId，进行中的没有上限）。 */
export function theaterOfMessage(phone: { theater?: unknown; theaters?: unknown } | undefined, messageId: number): PhoneTheater | PhoneTheaterRecord | null {
  if (!phone) return null
  const active = readPhoneTheater(phone.theater)
  if (active && messageId > active.startMsgId) return active
  return readPhoneTheaterLog(phone.theaters).find((item) => messageId > item.startMsgId && messageId <= item.endMsgId) || null
}

const castLabel = (names: string[]) => names.filter(Boolean).join('、') || '群友'
const oneLine = (text: string, max: number) => { const flat = text.replace(/\s+/g, ' ').trim(); return Array.from(flat).length > max ? `${Array.from(flat).slice(0, max).join('')}…` : flat }

/** 开演 / 落幕那一行灰字：text = 她看到的，history = 进所有人聊天记录的。 */
export function phoneTheaterTexts(kind: 'start' | 'end', input: { castNames: string[]; background: string; title?: string; userName: string }) {
  const cast = castLabel(input.castNames)
  const title = input.title ? `「${input.title}」` : ''
  const bg = oneLine(input.background, 60)
  if (kind === 'start') return { text: `小剧场开演${title}：${cast} · 番外：${bg}`, history: `群主${input.userName}在群里开了一场小剧场${title}：${cast}上场演一段番外（背景：${bg}），其他人在台下看。` }
  return { text: `小剧场落幕${title}`, history: `小剧场${title}落幕：刚才${cast}在群里演了一段番外（背景：${bg}），现在回到戏外日常。` }
}

export function phoneTheaterMessage(id: number, kind: 'start' | 'end', input: { castNames: string[]; background: string; title?: string; userName: string }) {
  const texts = phoneTheaterTexts(kind, input)
  return {
    id,
    role: 'assistant' as const,
    text: texts.text,
    phoneNotice: true,
    phoneMute: { kind: kind === 'start' ? 'theater-start' : 'theater-end', targetId: '', targetName: '', history: texts.history } as PhoneMuteLine,
  }
}

/** 演员这次请求的【小剧场】说明（接在群里那些说明后面，只给演员）。 */
export function buildPhoneTheaterBlock(input: { theater: PhoneTheater; speakerName: string; castNames: string[]; audienceNames: string[]; userName: string; /** v461 中途上场的演员名字 */ joinedNames?: string[]; /** v461 这位刚中途上场、还没开过口 */ justJoined?: boolean }) {
  const others = input.castNames.filter((name) => name !== input.speakerName)
  const { time, place } = input.theater
  return [
    `【小剧场｜正在演】${input.theater.title ? `「${input.theater.title}」` : ''}`,
    `${input.userName}在群里临时开了一场小剧场：一段当场写的番外。它会在一个单独的小剧场窗口里像小说一样排版，不是聊天气泡。`,
    `番外背景：${input.theater.background}`,
    `此刻场景：时间 ${time || '（还没定，你按背景定）'}｜地点 ${place || '（还没定，你按背景定）'}${input.theater.env ? `｜环境 ${input.theater.env}` : ''}`,
    `上场的：${input.userName}${others.length ? `、${others.join('、')}` : ''}和你（「${input.speakerName}」）。${input.audienceNames.length ? `${input.audienceNames.join('、')}在台下看，不上场，你不用理他们。` : ''}`,
    ...(input.justJoined ? [`你是刚被${input.userName}中途拉上场的：这次先写你怎么出现在这场戏里（自然地入场，接上眼下的情境），再接戏；别重复别人已经演过的开场。`] : []),
    ...((input.joinedNames || []).filter((name) => name !== input.speakerName).length && !input.justJoined ? [`${(input.joinedNames || []).filter((name) => name !== input.speakerName).join('、')}是中途上场的，现在也是演员，可以和他们对戏。`] : []),
    `这场戏里不适用「一句一行、只写说出口的话、不写动作」那条群聊规则：按小说番外来写——用第三人称写「${input.speakerName}」的动作、神态、环境（旁白段落，不用括号），对白用引号“”单独成段；一次可以写两到五段、两三百字左右，留个口子给${input.userName}接戏。一条回复就是一整段戏，不要拆成一句一行的聊天消息。不替${input.userName}说话、做决定或写她的心理。${input.userName}发的消息就是她在戏里的台词和动作。`,
    `场景栏（跟正文剧情模式的场景栏同一个写法）：回复最开头连着写三行，空一行再写正文——\n${THEATER_SCENE_HEADER_FORMAT}\n它会在小剧场窗口里排成一张场景卡（时间、地点写具体，环境写一句氛围）。`,
    theaterSceneHeaderDue(input.theater)
      ? `${!time || !place ? '现在时间 / 地点还没定' : input.theater.sceneGuess ? '现在时间 / 地点只是按背景猜的' : '这是你们这场戏的开场'}：这次回复必须以场景栏开头。例如：\n${THEATER_SCENE_HEADER_EXAMPLE}`
      : `之后只有转场（过了一夜、换了地方、时间跳了）才在那条回复开头再写一次场景栏；没变就不写，直接写戏。`,
    `一直待在戏里，不跳出来聊群聊、积分、愿望板，不写【踢出】【禁言】【记下】【退群】之类的群操作。最后仍另起一行写 [心声:…]（戏里此刻没说出口的一句，≤80 字；只在窗口里点你头像才看得到。番外是娱乐，心声可以俏皮、坦白、吐槽自己，不必端着）。`,
  ].join('\n')
}

/** 演员这次的「输出前最后检查」（代替平时「只写说出口的话」那份）。 */
export function phoneTheaterFinalGuard(speakerName: string, userName: string, scene?: { time?: string; place?: string; sceneGuess?: boolean; sceneWritten?: boolean }) {
  const needed = scene ? theaterSceneHeaderDue(scene) : false
  const base = `【小剧场｜输出前最后检查】
现在在演群里的小剧场番外，不是平时的戏外聊天：按番外背景入戏，用小说番外的写法演「${speakerName}」这一段——第三人称旁白写动作、神态（不用括号），对白用引号单独成段，两到五段、别写太长；一条回复是一整段戏，不拆成一句一行的聊天；不替${userName}说话或做决定。
不跳出戏、不写群操作标签、不写状态栏或任何 <标签>，不加自己的名字前缀。${needed ? '' : '转场（时间或地点变了）才在回复开头写三行场景栏（时间：/地点：/环境：），没变不写。'}最后一行写 [心声:…]（没说出口的一句，可以俏皮坦白）。
严禁输出思考过程或分析；第一行就直接是戏。`
  if (!needed) return base
  // v455 场景栏还空着 / 是猜的：放在最后检查的最末尾，写死格式和例子（模型只在「变了才写」时几乎从不写）。
  // v456 改成正文剧情模式的场景栏写法（开头三行），开场那条也必须写；窗口里排成场景卡。
  return `${base}
【必须】这次回复第一行就是场景栏，连着三行，格式跟正文剧情模式的场景栏一样，然后空一行再写戏：
${THEATER_SCENE_HEADER_FORMAT}
例如：
${THEATER_SCENE_HEADER_EXAMPLE}
时间写具体时段（如「周末午后」「第二天清晨」），地点写具体地方（可以「城市·具体地方」），环境写一句氛围；按番外背景和刚才的戏来定。场景栏会排成窗口里的场景卡。不写场景栏 = 这次回复不合格。`
}

/** 落幕后 3 小时内给群里每个人一句（聊天记录里那行可能已经滑出窗口）。 */
export function buildPhoneTheaterAfterNote(log: unknown, now: number, input: { nameOf: (id: string) => string; userName: string }) {
  const last = readPhoneTheaterLog(log).sort((a, b) => b.endedAt - a.endedAt)[0]
  if (!last || now - last.endedAt > THEATER_AFTER_MS) return ''
  const cast = castLabel(last.castIds.map(input.nameOf))
  return `【刚才的小剧场】群里刚演过一段小剧场${last.title ? `「${last.title}」` : ''}：${cast}和${input.userName}演的番外（背景：${oneLine(last.background, 80)}）。已经落幕，现在是戏外日常；想聊可以自然聊起它，不用接着演。`
}

/** 落幕：theater 收进 theaters（最近 8 场），连着的愿望标「完成」。没有进行中的 → 原样返回。 */
export function endPhoneTheater<P extends { theater?: PhoneTheater; theaters?: PhoneTheaterRecord[]; wishes?: PhoneWish[] }>(phone: P, endMsgId: number, now = Date.now()): P {
  const theater = readPhoneTheater(phone.theater)
  if (!theater) return phone
  const record: PhoneTheaterRecord = { ...theater, endedAt: now, endMsgId }
  const theaters = [...readPhoneTheaterLog(phone.theaters), record].slice(-THEATER_LOG_MAX)
  const wish = theater.wishId ? readPhoneWishes(phone.wishes).find((item) => item.id === theater.wishId) : undefined
  const wishes = wish && wish.status !== 'done' ? setPhoneWishStatus(phone.wishes, wish.id, 'done', now) : phone.wishes
  const { theater: _gone, ...rest } = phone
  void _gone
  return { ...rest, theaters, ...(wishes ? { wishes } : {}) } as P
}

/** 从愿望预填：演员 = 许愿的人（还在群里才算），背景 = 愿望。 */
export function theaterDraftFromWish(wish: PhoneWish, memberIds: string[]) {
  return { castIds: memberIds.includes(wish.memberId) ? [wish.memberId] : [], background: wish.text, wishId: wish.id }
}

/* ---------- v461 中途加人 / 请下台 ---------- */

/** v461 中途加人：只能加群里现在的人（不在台上、没被留置 / 禁言由调用方先筛掉），台上最多 THEATER_LIVE_MAX_CAST 个。 */
export function addTheaterCast<T extends PhoneTheater>(theater: T, id: string, memberIds: string[], joinMsgId: number): T | { error: string } {
  if (theater.castIds.includes(id)) return { error: '已经在台上了' }
  if (!memberIds.includes(id)) return { error: '不在群里，拉不上来' }
  if (theater.castIds.length >= THEATER_LIVE_MAX_CAST) return { error: `台上最多 ${THEATER_LIVE_MAX_CAST} 个人` }
  return { ...theater, castIds: [...theater.castIds, id], entered: { ...(theater.entered || {}), [id]: joinMsgId } }
}

/** v461 请下台：至少留一个演员（要全下台就落幕）。 */
export function removeTheaterCast<T extends PhoneTheater>(theater: T, id: string): T | { error: string } {
  if (!theater.castIds.includes(id)) return { error: '不在台上' }
  if (theater.castIds.length <= 1) return { error: '台上只剩一个人了，要结束就点「落幕」' }
  const entered = { ...(theater.entered || {}) }
  delete entered[id]
  const { entered: _old, ...rest } = theater
  void _old
  return { ...rest, castIds: theater.castIds.filter((item) => item !== id), ...(Object.keys(entered).length ? { entered } : {}) } as T
}

/** v461 加人 / 下台那一行灰字（窗口里也是一行小字）：text = 她看到的，history = 进所有人聊天记录的。 */
export function phoneTheaterCastTexts(kind: 'join' | 'leave', input: { name: string; userName: string }) {
  if (kind === 'join') return { text: `${input.name} 上场了`, history: `群主${input.userName}把${input.name}拉上了小剧场，${input.name}中途加入这场番外，接下来也是演员。` }
  return { text: `${input.name} 下台了`, history: `群主${input.userName}请${input.name}下了台：${input.name}退出这场小剧场，回台下看戏，不再上场说话。` }
}

export function phoneTheaterCastMessage(id: number, kind: 'join' | 'leave', input: { targetId: string; name: string; userName: string }) {
  const texts = phoneTheaterCastTexts(kind, input)
  return {
    id,
    role: 'assistant' as const,
    text: texts.text,
    phoneNotice: true,
    phoneMute: { kind: kind === 'join' ? 'theater-join' : 'theater-leave', targetId: input.targetId, targetName: input.name, history: texts.history } as PhoneMuteLine,
  }
}

/** v461 这个演员是中途上场、上场后还没开过口：这次要先入场。 */
export function theaterJustJoined(theater: PhoneTheater | null | undefined, speakerId: string, messages: Array<{ id: number; role: string; characterId?: string; phoneNotice?: boolean }>) {
  const at = theater?.entered?.[speakerId]
  if (typeof at !== 'number') return false
  return !messages.some((item) => item.id > at && item.role === 'assistant' && !item.phoneNotice && item.characterId === speakerId)
}

/** v461 加人面板里的候选：台下、没被留置 / 禁言（调用方传进来的 members 已经去掉这些）。 */
export function theaterAddCandidates<T extends { id: string }>(members: T[], theater: PhoneTheater | null | undefined) {
  if (!theater) return []
  return members.filter((item) => !theater.castIds.includes(item.id))
}

/** v461 @ 选人：只列台上的人；台上只有一个时不用选（返回空）。 */
export function theaterMentionTargets<T extends { id: string }>(cast: T[]) {
  return cast.length > 1 ? cast : []
}

/** v461 在输入框里插 @名字：已经 @ 过就不再插；插在最前面（「@名字 」+ 原来写的）。 */
export function insertStageMention(line: string, name: string) {
  const tag = `@${name}`
  if (line.includes(tag)) return line
  const rest = line.replace(/^\s+/, '')
  return `${tag} ${rest}`
}

/* ---------- 弹幕 ---------- */

/** 该不该请一次弹幕：开着、没在请、演员又回了 ≥1 段、离上次 ≥20 秒、台下有人。 */
export function shouldRequestDanmaku(input: { enabled: boolean; inFlight: boolean; repliesSince: number; lastAt: number; now: number; audience: number }) {
  return input.enabled && !input.inFlight && input.audience > 0 && input.repliesSince >= DANMAKU_EVERY_REPLIES && input.now - input.lastAt >= DANMAKU_MIN_GAP_MS
}

/** 台下的人：不在戏里、没被禁言 / 移出（调用方传进来已经筛过的）。 */
/** v459 只差「离上次不够 20 秒」时，还要等多久（ms）；别的条件不满足 → null（不用排）。 */
export function danmakuWaitMs(input: { enabled: boolean; inFlight: boolean; repliesSince: number; lastAt: number; now: number; audience: number }) {
  if (!input.enabled || input.inFlight || input.audience <= 0 || input.repliesSince < DANMAKU_EVERY_REPLIES) return null
  return Math.max(0, DANMAKU_MIN_GAP_MS - (input.now - input.lastAt))
}

/** v459 弹幕开关旁的小字：台下有几个人在看（没人 = 不会有弹幕，直说）。 */
export function theaterAudienceLabel(count: number) {
  return count > 0 ? `台下 ${count} 人在看` : '台下没人'
}

export function theaterAudience<T extends { id: string }>(members: T[], theater: PhoneTheater | null | undefined) {
  if (!theater) return []
  return members.filter((item) => !theater.castIds.includes(item.id))
}

/** 只一条 system（她的中转只认第一条）+ 一条 user。 */
export function buildDanmakuMessages(input: { theater: PhoneTheater; castNames: string[]; audience: Array<{ name: string; brief?: string }>; userName: string; sceneLines: string[] }) {
  const system = `你替群聊「台下的观众」写弹幕。只输出 JSON，不聊天、不解释。`
  const user = [
    `群里正在演小剧场${input.theater.title ? `「${input.theater.title}」` : ''}：${castLabel(input.castNames)}和${input.userName}在演一段番外（背景：${oneLine(input.theater.background, 120)}）。`,
    `台下的观众：\n${input.audience.map((item) => `- ${item.name}${item.brief ? `：${oneLine(item.brief, 50)}` : ''}`).join('\n')}`,
    `【刚演到】\n${input.sceneLines.join('\n') || '（刚开演）'}`,
    `写 ${DANMAKU_MIN_ITEMS}–${DANMAKU_MAX_ITEMS} 条观众弹幕，对刚演到的内容起哄、吐槽、嗑、惊叹，各按自己的性子；每条 ${DANMAKU_MAX_CHARS} 字以内，像视频弹幕那样短；名字只能用上面的观众。`,
    `只输出 JSON 数组，例如：[{"name":"名字","text":"这也太会了吧"}]`,
  ].join('\n\n')
  return [{ role: 'system' as const, content: system }, { role: 'user' as const, content: user }]
}

/** 解析：去 <think>，取第一个 JSON 数组；名字要对得上观众，每条 ≤15 字，最多 4 条，去重。读不出 → null（和 [] 区分开）。 */
export function parseDanmaku(raw: string, audience: Array<{ id: string; name: string }>): PhoneDanmaku[] | null {
  const text = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^[\s\S]*<\/think>/i, '').replace(/```(?:json)?/gi, '')
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  let list: unknown = null
  if (start >= 0 && end > start) {
    const body = text.slice(start, end + 1)
    // v459 宽松一点：尾逗号、中文引号包键名都认。
    for (const candidate of [body, body.replace(/,\s*([\]}])/g, '$1'), body.replace(/[“”]/g, '"').replace(/,\s*([\]}])/g, '$1')]) {
      try { list = JSON.parse(candidate); break } catch { /* 下一个 */ }
    }
  }
  if (!Array.isArray(list)) {
    // v459 兜底：模型没给 JSON、写成一行一条「名字：弹幕」。
    const lines = text.split(/\n+/).map((line) => line.replace(/^[\s\-*·•\d.、]+/, '').trim()).map((line) => line.match(/^([^：:\s]{1,8})\s*[：:]\s*(.+)$/)).filter((m): m is RegExpMatchArray => Boolean(m))
    if (!lines.length) return null
    list = lines.map((m) => ({ name: m[1], text: m[2].trim() }))
  }
  if (!Array.isArray(list)) return null
  const out: PhoneDanmaku[] = []
  const seen = new Set<string>()
  for (const item of list) {
    if (out.length >= DANMAKU_MAX_ITEMS) break
    const rawName = String((item as { name?: unknown })?.name ?? (item as { member?: unknown })?.member ?? '').trim()
    const member = rawName ? matchPhoneMember(rawName, audience) : null
    if (!member) continue
    const body = chars(String((item as { text?: unknown })?.text ?? ''), DANMAKU_MAX_CHARS).replace(/^["“「]|["”」]$/g, '')
    if (!body || seen.has(body)) continue
    seen.add(body)
    out.push({ name: member.name, text: body })
  }
  return out
}

/** 弹幕开关：每个群一份，存在 phone.theaterDanmakuOff（true = 关）。 */
export function danmakuEnabled(phone: { theaterDanmakuOff?: boolean } | undefined) {
  return !phone?.theaterDanmakuOff
}

/** 戏里每次请求挂的那句（代替平时「接着群里聊」的那些）。 */
export function phoneTheaterNudge(input: { userName: string; open?: boolean; allowSkip?: boolean; /** v461 她 @ 了你 */ called?: boolean; /** v461 你刚中途上场 */ joined?: boolean }) {
  if (input.called) return `${input.userName}在小剧场里 @ 了你：这一段由你来接——接她刚才的台词和动作（小说番外写法），${input.joined ? '你刚中途上场，先写你怎么出现在这场戏里，' : ''}留个口子给她。不要提及本条指令。`
  if (input.joined) return `你刚被${input.userName}中途拉上小剧场：先写你怎么出现在这场戏里（自然入场，接上眼下的情境），再接戏往下写一段（小说番外写法）。不要提及本条指令。`
  if (input.open) return `小剧场刚开演，${input.userName}还没开口：你先开场——先写三行场景栏（时间：/地点：/环境：），空一行，再按番外背景用小说番外的写法起一段戏（旁白写环境和动作 + 引号对白），留个口子给${input.userName}接。不要提及本条指令。`
  const lines = [`小剧场还在演：接着戏往下写一段（小说番外写法），接上一位的戏或${input.userName}刚才的台词和动作。不要提及本条指令。`]
  if (input.allowSkip) lines.push('这一下你不用接戏，就只回一行 [不接话]。')
  return lines.join('\n')
}

/* ---------- v454 小剧场窗口：把戏里的消息排成小说 ---------- */

export type StageParagraph = { kind: 'narr' | 'say'; text: string }
/** v455 'fail' = 演员这条没写出来（没连上 / 空回复 / 被过滤），窗口里画成一行可点的「X这段没写出来 · 重新生成」。 */
/** v456 scene = 这条戏开头写的场景栏（窗口里排成场景卡）。 */
export type StageItem = { id: number; kind: 'cast' | 'me' | 'note' | 'fail'; speakerId?: string; name: string; text: string; typing?: boolean; scene?: TheaterScene | null; /** v457 这条的 [心声:…]（正文里已剥掉）。 */ voice?: string }
/** v456 'scene' = 场景卡（时间 / 地点 / 环境），scene 里是内容。v459 cast 段也可带 scene：这段开头的场景卡（画在名字下、正文上）。 */
export type StagePassage = { key: string; kind: 'cast' | 'me' | 'note' | 'fail' | 'scene'; speakerId?: string; name: string; ids: number[]; paragraphs: StageParagraph[]; typing: boolean; scene?: TheaterScene; /** v457 这段里各条的心声（并段时按顺序）；点头像看。 */ voices?: string[] }

const OPEN_QUOTE = /^[“「『"‘]/
const ACT_ONLY = /^(?:（([^（）]+)）|\(([^()]+)\)|\*([^*]+)\*)$/
const INLINE_ACT = /（[^（）\n]{1,200}）|\([^()\n]{1,200}\)|\*[^*\n]{1,200}\*/g

/**
 * 一条戏拆成段落：旁白（narr）/ 对白（say）。
 * - 小说写法：带引号开头的行 = 对白；「……嗓音低沉：“……”」在冒号后断开，引号那半单独成对白段；其余 = 旁白。
 * - 旧写法（v453，括号动作 + 不带引号的台词）：括号 → 旁白，其余 → 对白。她自己写的不带引号的话也算对白（bareIsSay）。
 */
export function stageParagraphs(text: string, options: { bareIsSay?: boolean } = {}): StageParagraph[] {
  const body = String(text || '').replace(/\r/g, '')
  const hasQuote = /[“「『"]/.test(body)
  const oldStyle = !hasQuote && INLINE_ACT.test(body)
  INLINE_ACT.lastIndex = 0
  const bare: StageParagraph['kind'] = options.bareIsSay || oldStyle ? 'say' : 'narr'
  const out: StageParagraph[] = []
  const push = (kind: StageParagraph['kind'], piece: string) => { const value = piece.trim(); if (value) out.push({ kind, text: value }) }
  for (const raw of body.split(/\n+/)) {
    const line = raw.trim()
    if (!line) continue
    const act = line.match(ACT_ONLY)
    if (act) { push('narr', act[1] || act[2] || act[3] || ''); continue }
    if (OPEN_QUOTE.test(line)) { push('say', line); continue }
    const lead = line.match(/^([^“「『"]*?[：:])\s*([“「『"][\s\S]*)$/)
    if (lead) { push('narr', lead[1]); push('say', lead[2]); continue }
    if (!hasQuote && INLINE_ACT.test(line)) {
      INLINE_ACT.lastIndex = 0
      let cursor = 0
      for (const match of line.matchAll(INLINE_ACT)) {
        push(bare, line.slice(cursor, match.index))
        push('narr', match[0].slice(1, -1))
        cursor = (match.index || 0) + match[0].length
      }
      push(bare, line.slice(cursor))
      continue
    }
    INLINE_ACT.lastIndex = 0
    push(bare, line)
  }
  return out
}

/** 连着的同一个人（演员按 speakerId，她算一个人）并成一段 passage；灰字（note）各自一段。正在写的那条挂 typing。 */
export function buildStagePassages(items: StageItem[], options: { opening?: TheaterScene | null } = {}): StagePassage[] {
  const out: StagePassage[] = []
  // v456 场景卡：最上面一张（第一条戏自己写的场景栏，没有就用 opening：当前场景 / 按背景猜的），之后时间或地点变了再来一张。
  // v459 戏里自己写的场景卡归那段戏：挂在那段 cast passage 的 scene 上（头像+名字 → 场景卡 → 正文）；只有 opening（没人认领）才单独一张放最上面。
  const firstCast = items.find((item) => item.kind === 'cast')
  const ownOpen = firstCast?.scene && (firstCast.scene.time || firstCast.scene.place) ? firstCast.scene : null
  const open = ownOpen || (options.opening && (options.opening.time || options.opening.place) ? options.opening : null)
  let lastScene: TheaterScene | null = null
  if (open && !ownOpen) {
    out.push({ key: 'scene-open', kind: 'scene', name: '', ids: [], paragraphs: [], typing: false, scene: open })
    lastScene = open
  }
  for (const item of items) {
    let card: TheaterScene | null = null
    if (item.kind === 'cast' && item.scene && (item.scene.time || item.scene.place) && !sameTheaterScene(lastScene, item.scene)) {
      // 只写了一项（比如只换了地点）：另一项接着上一张的。
      const scene = { time: item.scene.time || lastScene?.time, place: item.scene.place || lastScene?.place, env: item.scene.env }
      card = Object.fromEntries(Object.entries(scene).filter(([, v]) => v)) as TheaterScene
      lastScene = scene
    }
    if (item.kind === 'fail') {
      out.push({ key: `f${item.id}`, kind: 'fail', ...(item.speakerId ? { speakerId: item.speakerId } : {}), name: item.name, ids: [item.id], paragraphs: [], typing: false })
      continue
    }
    const paragraphs = item.kind === 'note' ? [{ kind: 'narr' as const, text: item.text.trim() }].filter((p) => p.text) : stageParagraphs(item.text, { bareIsSay: item.kind === 'me' })
    if (!paragraphs.length && !item.typing) {
      // 这条没正文：卡没人可挂，单独放。
      if (card) out.push({ key: `s${item.id}`, kind: 'scene', name: '', ids: [], paragraphs: [], typing: false, scene: card })
      continue
    }
    const last = out[out.length - 1]
    if (!card && last && item.kind !== 'note' && last.kind === item.kind && last.speakerId === item.speakerId && !last.typing) {
      last.ids.push(item.id)
      last.paragraphs.push(...paragraphs)
      last.typing = Boolean(item.typing)
      if (item.voice) last.voices = [...(last.voices || []), item.voice]
      continue
    }
    out.push({ key: `p${item.id}`, kind: item.kind, ...(item.speakerId ? { speakerId: item.speakerId } : {}), name: item.name, ids: [item.id], paragraphs, typing: Boolean(item.typing), ...(card ? { scene: card } : {}), ...(item.voice ? { voices: [item.voice] } : {}) })
  }
  return out
}

/** 群聊里那张收起来的卡：「🎭 小剧场《标题》· N 段 · 点开看」。段 = 合并后的 passage 数（不算灰字）。 */
export function theaterCardLabel(theater: { title?: string }, passages: number, ended: boolean) {
  return `🎭 小剧场${theater.title ? `《${theater.title}》` : ''} · ${passages} 段 · ${ended ? '已落幕 · 点开重看' : '点开看'}`
}

/**
 * v456 最上面那张场景卡用什么（第一条戏没写场景栏时）：
 * 后面的戏里没有换过场 → 当前场景（时间 / 地点 / 环境，猜的也算）；换过场 → 当前场景已经是后来的了，改按番外背景猜（没环境）。
 */
export function stageOpeningScene(theater: { background: string; time?: string; place?: string; env?: string; sceneGuess?: boolean }, items: StageItem[]): TheaterScene | null {
  const firstCast = items.findIndex((item) => item.kind === 'cast')
  const laterScene = items.some((item, index) => index > firstCast && item.kind === 'cast' && item.scene && (item.scene.time || item.scene.place))
  if (laterScene) {
    const guess = guessTheaterScene(theater.background)
    return guess.time || guess.place ? { ...(guess.time ? { time: guess.time } : {}), ...(guess.place ? { place: guess.place } : {}) } : null
  }
  if (!theater.time && !theater.place) return null
  return { ...(theater.time ? { time: theater.time } : {}), ...(theater.place ? { place: theater.place } : {}), ...(theater.env ? { env: theater.env } : {}) }
}

/** v456 场景卡上那行小字（没有拼音工具，统一写这个）。 */
export const THEATER_SCENE_LABEL = 'THEATER · SCENE'

/** 顶上场景栏：🕰 时间 · 📍 地点（没有的项不写）。 */
export function theaterStatusParts(theater: { time?: string; place?: string }) {
  return [theater.time ? `🕰 ${theater.time}` : '', theater.place ? `📍 ${theater.place}` : ''].filter(Boolean)
}

/** v455 失败那行的字：「傅承砚这段没写出来」。 */
export function stageFailLabel(name: string): string {
  return `${name || '他'}这段没写出来`
}

/**
 * v455 窗口里哪一段带「重新生成」：最后一段非灰字的戏是演员写的（后面没有她的话、没有失败行）、没在写、没落幕。
 * 返回那段最后一条消息的 id（重生成只换最后一条），没有就 null。
 */
export function stageRegenTarget(passages: StagePassage[], ended: boolean): number | null {
  if (ended) return null
  for (let i = passages.length - 1; i >= 0; i -= 1) {
    const passage = passages[i]
    if (passage.kind === 'note') continue
    if (passage.kind !== 'cast' || passage.typing) return null
    return passage.ids[passage.ids.length - 1] ?? null
  }
  return null
}

/** v455 小手机里演员这条算「没写出来」：没连上的灰字，或者（不在写的时候）洗完一个字都不剩。 */
export function isStageFailedReply(message: { role: string; phoneNotice?: boolean; finishReason?: string | null; characterId?: string }, cleanText: string): boolean {
  if (message.role !== 'assistant' || !message.characterId) return false
  if (message.phoneNotice) return message.finishReason === 'request_failed'
  return !cleanText.trim()
}

/** v460 弹幕没请到的原因，写成她看得懂的一句（窗口里点「弹幕没连上」能看到）。 */
export function danmakuFailReason(input: { error?: unknown; output?: string; finishReason?: string | null }) {
  if (input.error) {
    const msg = input.error instanceof Error ? input.error.message : String(input.error)
    if (/429|rate|limit|频繁|限流|too many/i.test(msg)) return `渠道限流了（429），刚写完戏马上请弹幕被挡：${oneLine(msg, 80)}`
    return oneLine(msg, 120) || '请求失败'
  }
  const out = String(input.output || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
  if (!out) return input.finishReason === 'length' ? '模型把字数都用在思考上了，正文是空的（finish: length）' : `模型回了空的${input.finishReason ? `（finish: ${input.finishReason}）` : ''}`
  return `读不出弹幕，模型回的是：${oneLine(out, 80)}${input.finishReason === 'length' ? '（被截断）' : ''}`
}
