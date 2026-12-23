/**
 * 幕后手记（v181）：长剧情里，被她勾选的角色可以在正文最末写一条 [幕后:…]，
 * 以「戏外小手机群里那个本人」的口吻私下吐槽这一轮。每个角色各一本，互不可见；
 * 她回复某一篇后，下一轮只有那个角色会接她的话。
 */
import type { ChatApiContentPart, ChatApiMessage } from './chatApi'
import { sanitizeAssistantOutput } from './outputSanitizer'
import { cleanPhoneOutput } from './phoneGroup'

/**
 * 手记下面的一句话。images 是 v196 起的附图（压缩后的 JPEG data URL，最多 6 张）。
 * v201 起手记是独立私聊：from 为 'character' 是他当场回的；没有 from 的旧数据都算她说的。
 */
export type BackstageReply = { text: string; at: number; images?: string[]; from?: 'user' | 'character' }

export const backstageReplyFrom = (reply: Pick<BackstageReply, 'from'>): 'user' | 'character' => reply.from === 'character' ? 'character' : 'user'

export const BACKSTAGE_REPLY_IMAGE_LIMIT = 6
/** 长剧情正文里他能看到的最近手记篇数 */
export const BACKSTAGE_STORY_NOTE_COUNT = 10

export type BackstageNote = {
  id: string
  characterId: string
  text: string
  createdAt: number
  /** 她在手记里回的话（可以多条）。 */
  replies?: BackstageReply[]
  /** 他已经接过她最新一条回复（v201 起是手记里当场回的）。 */
  answered?: boolean
}

export type BackstageNotebook = {
  writerIds: string[]
  notes: BackstageNote[]
  /** 她上次打开手记页的时间，用来算未读。 */
  seenAt?: number
}

export const unreadBackstageCount = (book?: BackstageNotebook) => book ? book.notes.filter((note) => note.createdAt > (book.seenAt || 0)).length : 0

const NOTE_TAG = /\n?[ \t]*[[［【]\s*幕后\s*[:：]\s*([\s\S]*?)\s*[\]］】][ \t]*/g

/** 把正文里的 [幕后:…] 全部取出；返回去掉标签后的正文和最后一条手记。 */
export function extractBackstageNote(text: string): { text: string; note: string } {
  let note = ''
  const stripped = text.replace(NOTE_TAG, (_match, body: string) => {
    const clean = String(body || '').trim()
    if (clean) note = clean
    return '\n'
  })
  // 没收尾的半截标签（模型被截断）也不能漏进正文。
  const open = stripped.search(/[[［【]\s*幕后\s*[:：]/)
  if (open >= 0) {
    const tail = stripped.slice(open).replace(/^[[［【]\s*幕后\s*[:：]/, '').trim()
    if (!note && tail) note = tail
    return { text: stripped.slice(0, open).replace(/\n{3,}/g, '\n\n').trim(), note: note.slice(0, 1200) }
  }
  return { text: stripped.replace(/\n{3,}/g, '\n\n').trim(), note: note.slice(0, 1200) }
}

/** 流式预览：一旦出现 [幕后: 就把后面藏起来。 */
export function stripBackstageForStreaming(text: string) {
  const open = text.search(/[[［【]\s*幕后\s*[:：]?$|[[［【]\s*幕后\s*[:：]/)
  return open >= 0 ? text.slice(0, open).trimEnd() : text
}

const isImageUrl = (value: unknown): value is string => typeof value === 'string' && /^data:image\/[\w.+-]+;base64,/.test(value)

/** 读旧数据 / 备份时把手记本整理成当前形状。没有 images 的旧回复原样保留。 */
export function normalizeBackstageNotebook(raw: unknown): BackstageNotebook | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const source = raw as Partial<BackstageNotebook>
  const writerIds = Array.isArray(source.writerIds) ? source.writerIds.filter((id): id is string => typeof id === 'string') : []
  const notes = (Array.isArray(source.notes) ? source.notes : []).filter((note): note is BackstageNote => Boolean(note) && typeof note === 'object' && typeof note.id === 'string' && typeof note.characterId === 'string').map((note) => {
    if (!Array.isArray(note.replies)) { const { replies: _replies, ...rest } = note; void _replies; return { ...rest, text: String(note.text || ''), createdAt: Number(note.createdAt) || 0 } }
    const replies = note.replies.filter((reply) => reply && typeof reply === 'object').map((reply): BackstageReply => {
      const images = Array.isArray(reply.images) ? reply.images.filter(isImageUrl).slice(0, BACKSTAGE_REPLY_IMAGE_LIMIT) : []
      const from = reply.from === 'character' ? { from: 'character' as const } : {}
      return { text: typeof reply.text === 'string' ? reply.text : '', at: Number(reply.at) || 0, ...(images.length && !from.from ? { images } : {}), ...from }
    }).filter((reply) => reply.text.trim() || reply.images?.length)
    return { ...note, text: String(note.text || ''), createdAt: Number(note.createdAt) || 0, replies }
  })
  return { ...source, writerIds, notes }
}

const imageMarker = (count: number) => `（她发了 ${count} 张图）`
const isUserReply = (reply: BackstageReply) => backstageReplyFrom(reply) === 'user'

/** 在她还没被接话的回复里，找最新一条带图的；只有它的图会真的发给模型。 */
export function pendingBackstageImages(book: BackstageNotebook | undefined, speakerId: string): { noteId: string; at: number; images: string[] } | null {
  if (!book) return null
  const pending = book.notes.filter((note) => note.characterId === speakerId && !note.answered && note.replies?.length).slice(-2)
  let best: { noteId: string; at: number; images: string[] } | null = null
  for (const note of pending) for (const reply of (note.replies || []).filter(isUserReply)) {
    const images = (reply.images || []).filter(isImageUrl)
    if (images.length && (!best || reply.at >= best.at)) best = { noteId: note.id, at: reply.at, images: images.slice(0, BACKSTAGE_REPLY_IMAGE_LIMIT) }
  }
  return best
}

/** 带图回复的那一条单独作为 user 图片消息发出（系统消息里不能放图）。 */
export function buildBackstageImageMessage(book: BackstageNotebook | undefined, speakerId: string, userName: string): ChatApiMessage | null {
  const picked = pendingBackstageImages(book, speakerId)
  if (!picked) return null
  const parts: ChatApiContentPart[] = [
    { type: 'text', text: `【幕后手记附图｜${userName}在手记里回你时一起发的 ${picked.images.length} 张图，戏外私下给你看的，不是戏里发生的事。请在这一轮的 [幕后:…] 里结合图的内容回她，正文里不要提。】` },
    ...picked.images.map((url): ChatApiContentPart => ({ type: 'image_url', image_url: { url, detail: 'auto' } })),
  ]
  return { role: 'user', content: parts }
}

const clip = (value: string, max: number) => value.length > max ? `${value.slice(0, max)}…` : value

export function buildBackstagePrompt(input: {
  notebook?: BackstageNotebook
  speakerId: string
  speakerName: string
  userName: string
  heroineName?: string
  statusTag?: string
  /** v429：同台的独立卡（有自己的角色卡、自己演，不是她也不是他演的）。 */
  independentNames?: string[]
  /** v429：群聊导演（负责旁白和路人 NPC）。 */
  directorName?: string
  /** v429：写手记时的现实时间（测试用；默认现在）。 */
  now?: Date
}) {
  const book = normalizeBackstageNotebook(input.notebook)
  if (!book || !book.writerIds.includes(input.speakerId)) return ''
  const mine = book.notes.filter((note) => note.characterId === input.speakerId)
  const heroine = (input.heroineName || '').trim()
  const after = input.statusTag ? `（放在 </${input.statusTag}> 状态栏之后，作为整条回复的最后一行）` : '（作为整条回复的最后一行）'
  const lines = [
    `【幕后手记｜只给你自己，戏里绝不出现】`,
    `你是「${input.speakerName}」本人——也就是惟境戏外小手机群里那个会跟大家拌嘴、互损的你。你知道自己是惟境里的角色，现在正在和${input.userName}对戏${heroine ? `，她在演女主「${heroine}」` : '，她在演女主'}。${input.userName}就是戏外群里跟你们聊天、吐槽、互怼的那个她，不是戏里的人物。`,
    `只有这一轮里出现某个具体的点真的戳到你本人——她的某句台词、某个动作、她对谁的态度、剧情突然的走向——让你吃醋、不爽、看不惯，或者特别想吐槽，才在正文最末另起一行写一条 [幕后:第一人称小作文，100～300字]${after}。方括号里直接写正文，一口气写完再收 ]。`,
    `用你在戏外群里的口吻写，不是戏里角色的口吻。找不到新的点就不写，宁可少写不凑数；不许照抄或换几个字重写你以前手记里的句子、比喻和结尾。`,
    `隔离：你和${input.userName}在戏外群里的关系、群聊内容，属于你演员本人的后台认知，绝不能写进剧情正文、状态栏，也不能让戏里的角色说出来；戏里发生的事只属于这本剧本，不要当成你和${input.userName}真实发生过的事。正文里不要提到手记。`,
    BACKSTAGE_REAL_TIME_RULE,
    backstageCastText({ userName: input.userName, heroineName: heroine, speakerName: input.speakerName, independentNames: input.independentNames, directorName: input.directorName }),
  ]
  // v407：她要正文里的他至少记得最近 10 篇手记（原来只有 2 篇）。
  const recent = mine.slice(-BACKSTAGE_STORY_NOTE_COUNT).map((note) => `- ${clip(note.text.replace(/\s+/g, ' '), 160)}`)
  if (recent.length) lines.push(`你最近写过的手记（从旧到新，心里有数就好，别重复，也别写进正文）：\n${recent.join('\n')}`)
  // v201：她在手记里回的话由他当场在手记里接，正文不再负责回她。
  // v429：以前只带最近一来一回，她纠正过的事（比如苏苒是独立卡）回过就掉 → 最近 6 篇里她回过的都带着（≤1200 字）。
  const talk = backstageExchangeText(mine)
  if (talk) lines.push(`${talk}\n【戏外私聊余温｜只在你心里，绝不写进正文】这些是戏外的话：不许写进剧情正文、状态栏，不许让戏里的角色知道或说出来，也不许因此改变剧情走向。正文照常演戏，不需要回她这些话。`)
  lines.push(backstageNowText(input.now))
  return lines.join('\n')
}

/** v429：手记是他本人在现实里写的，现实时段只按本轮给的现实时间（白天别说大半夜）；剧情时间另算。 */
export const BACKSTAGE_REAL_TIME_RULE = '手记是你本人在现实里写的：说到现实里的时段（大半夜、一大早、下午、刚下班……）只能按下面给的现实当前时间来写，不许凭感觉说成半夜；剧情里的时间另算，不要和现实时间混在一起。'

/** v429：写手记时的现实时间（每轮都变，放在这一块的最后）。 */
export function backstageNowText(now: Date = new Date()) {
  const h = now.getHours()
  const part = h < 5 ? '凌晨（半夜）' : h < 8 ? '清晨' : h < 11 ? '上午' : h < 13 ? '中午' : h < 17 ? '下午' : h < 19 ? '傍晚' : h < 23 ? '晚上' : '深夜'
  return `【写幕后手记时的现实时间】现在是现实里的${part} ${String(h).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}。手记里说到现实时段只按这个来（剧情时间另算）。`
}

/** v429：这本戏谁演谁——她只演她自己的戏内身份；独立卡自己演，言行不许算到她头上。 */
export function backstageCastText(input: { userName: string; heroineName?: string; speakerName: string; independentNames?: string[]; directorName?: string }) {
  const user = input.userName
  const she = (input.heroineName || '').trim()
  const director = (input.directorName || '').trim()
  const indie = [...new Set((input.independentNames || []).map((name) => String(name || '').trim()).filter((name) => name && name !== input.speakerName && name !== she && name !== director))]
  const q = (list: string[]) => `「${list.join('」「')}」`
  return `【这本戏谁演谁｜写手记前先对清楚】${user}本人演：${she ? q([she]) : '她在剧本里的女主（只有这一个角色）'}。`
    + `你（${input.speakerName}）演：${q([input.speakerName])}${director ? '' : '，外加没有角色卡的路人 NPC'}。`
    + (director ? `导演${q([director])}负责旁白和没有角色卡的路人 NPC，也不是${user}演的。` : '')
    + (indie.length
      ? `独立卡：${q(indie)}——有自己的角色卡，自己演，不是${user}演的，也不是你演的。独立卡的言行不是${user}演的，不要算到她头上；吐槽她时只算她自己演的${she ? q([she]) : '女主'}和她本人说的话。`
      : `除此之外没有独立卡角色；没写在这里的人都不是${user}演的。`)
}

/**
 * v429：最近 6 篇手记里她回过、你也接过的话（你写 → 她回 → 你回她），新的优先、总长 ≤cap，按时间从旧到新排。
 * 她回过之后也一直带着，她纠正过的事实以后不许再弄错。exceptId：手记私聊里正在聊的那篇已在对话里，不重复。
 */
export function backstageExchangeText(notes: BackstageNote[], cap = 1200, exceptId = '') {
  const blocks: string[] = []
  let used = 0
  const recent = notes.filter((note) => note.id !== exceptId).slice(-6)
  for (let index = recent.length - 1; index >= 0; index -= 1) {
    const note = recent[index]
    const replies = note.replies || []
    // 只带他已经接过的（v201：她还没被接的那句由手记私聊当场回，主线不带）。
    const lastHim = replies.map(backstageReplyFrom).lastIndexOf('character')
    if (lastHim < 0) continue
    const hers = replies.slice(0, lastHim).filter((reply) => isUserReply(reply) && replyPlain(reply))
    if (!hers.length) continue
    const him = stripBackstageEcho(replies[lastHim].text, { noteText: note.text, userReplies: hers.map((item) => item.text) }).replace(/\s+/g, ' ').trim()
    const line = `- 你写：「${clip(note.text.replace(/\s+/g, ' ').trim(), 60)}」→ 她回：${hers.slice(-2).map((reply) => `「${clip(replyPlain(reply), 160)}」`).join('')} → 你回她：「${clip(him, 90)}」`
    if (used + line.length > cap) { if (!blocks.length) blocks.push(clip(line, cap)); break }
    blocks.unshift(line)
    used += line.length + 1
  }
  if (!blocks.length) return ''
  return `【最近幕后你们私下说过的话｜她纠正过的事实，以后不许再弄错】\n${blocks.join('\n')}\n她在这里纠正过你的（比如哪个角色是谁演的、她到底做没做过），就是事实：以后的手记必须照这个来，不许再按原来的误会写，也不许再拿同一个误会怪她。`
}

const replyPlain = (reply: BackstageReply) => {
  const count = reply.images?.length || 0
  return [reply.text.replace(/\s+/g, ' ').trim(), count ? imageMarker(count) : ''].filter(Boolean).join(' ')
}

/** 把新写的手记收进本子；同时把她的待回复标记为已接。只有被勾选的人才收。 */
export function addBackstageNote(book: BackstageNotebook | undefined, characterId: string, text: string, now: number): BackstageNotebook | undefined {
  if (!book || !book.writerIds.includes(characterId) || !text.trim()) return book
  const notes = book.notes.map((note) => note.characterId === characterId && note.replies?.length && !note.answered ? { ...note, answered: true } : note)
  notes.push({ id: `bs-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`, characterId, text: text.trim(), createdAt: now })
  return { ...book, notes: notes.slice(-300) }
}

export function toggleBackstageWriter(book: BackstageNotebook | undefined, characterId: string): BackstageNotebook {
  const base = book || { writerIds: [], notes: [] }
  const writerIds = base.writerIds.includes(characterId) ? base.writerIds.filter((id) => id !== characterId) : [...base.writerIds, characterId]
  return { ...base, writerIds }
}

export function replyToBackstageNote(book: BackstageNotebook, noteId: string, text: string, now: number, images: string[] = []): BackstageNotebook {
  const clean = text.trim()
  const pictures = images.filter(isImageUrl).slice(0, BACKSTAGE_REPLY_IMAGE_LIMIT)
  if (!clean && !pictures.length) return book
  const reply: BackstageReply = { text: clean, at: now, ...(pictures.length ? { images: pictures } : {}) }
  return { ...book, notes: book.notes.map((note) => note.id === noteId ? { ...note, replies: [...(note.replies || []), reply], answered: false } : note) }
}

/** v201：他在手记里当场回的话，接在同一篇下面。手记已被删除就什么都不做。 */
export function appendBackstageCharacterReply(book: BackstageNotebook, noteId: string, text: string, now: number): BackstageNotebook {
  const clean = text.trim()
  if (!clean || !book.notes.some((note) => note.id === noteId)) return book
  const reply: BackstageReply = { text: clean, at: now, from: 'character' }
  return { ...book, notes: book.notes.map((note) => note.id === noteId ? { ...note, replies: [...(note.replies || []), reply], answered: true } : note) }
}

/** 最后一句是她说的、他还没接——可以（重新）请他回。 */
export function backstageNoteAwaitsCharacter(note: BackstageNote | undefined) {
  const last = note?.replies?.[note.replies.length - 1]
  return Boolean(last && backstageReplyFrom(last) === 'user')
}

export type BackstageEchoContext = {
  /** 这篇手记的原文：模型有时把它整段复述在回复开头。 */
  noteText?: string
  /** 她最近说的几句（旧→新）：模型有时先复述她的话再回。 */
  userReplies?: string[]
}

const HEADING_LINE = /^\s*【[^【】\n]{1,40}】\s*$/
const squash = (text: string) => text.replace(/\s+/g, '')

/**
 * v202：去掉模型模仿 system 里的分节、自己编出来的「【…】小标题 + 内容」脚手架，
 * 以及开头对手记原文和她刚说的话的复述。只看开头，正文中间的内容不动；剥完为空就保留原文。
 */
export function stripBackstageEcho(text: string, context: BackstageEchoContext = {}) {
  let out = (text || '').replace(/\r\n?/g, '\n')
  const lines = out.split('\n')
  const firstLine = lines.findIndex((line) => line.trim())
  let lastHeading = -1
  lines.forEach((line, index) => { if (HEADING_LINE.test(line)) lastHeading = index })
  if (lastHeading >= 0) {
    const before = lines.slice(0, lastHeading).join('\n').length
    const after = lines.slice(lastHeading + 1).join('\n').trim()
    const leading = HEADING_LINE.test(lines[firstLine] || '')
    if (after && (leading || before < out.length / 2)) out = after
  }
  const sources = [...(context.userReplies || []).slice(-3), context.noteText || ''].map(squash).filter((item) => item.length >= 2)
  if (!sources.length) return out.trim()
  const rest = out.split('\n')
  let cut = 0
  for (let index = 0; index < rest.length; index += 1) {
    const line = squash(rest[index])
    if (!line) { if (cut === index) cut = index + 1; continue }
    const trimmed = line.replace(/(?:……|…|\.{3,})$/, '')
    const echoed = sources.some((source) => line.length >= 4 ? source.includes(line) : source === line)
      || (trimmed !== line && trimmed.length >= 6 && sources.some((source) => source.includes(trimmed)))
    if (!echoed) break
    cut = index + 1
  }
  const remaining = rest.slice(cut).join('\n').trim()
  return (remaining || out).trim()
}

/** 清理他在手记私聊里的回复：去掉思考、状态栏、各种标签、[幕后:…] 外壳、名字前缀，以及 v202 的小标题脚手架和复述。 */
export function cleanBackstageChatReply(raw: string, speakerName = '', context: BackstageEchoContext = {}) {
  let out = cleanPhoneOutput(sanitizeAssistantOutput(raw || ''))
  out = out.replace(/[[［【]\s*幕后\s*[:：]\s*([\s\S]*?)\s*[\]］】]/g, '$1').replace(/[[［【]\s*幕后\s*[:：]\s*/g, '')
  const dropName = (text: string) => {
    if (!speakerName) return text
    const escaped = speakerName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return text.replace(new RegExp(`^\\s*[「【]?${escaped}[」】]?\\s*[:：]\\s*`), '')
  }
  out = dropName(stripBackstageEcho(dropName(out), context))
  return out.replace(/\n{3,}/g, '\n\n').trim().slice(0, 4000)
}

/**
 * v205：手记页里把（…）/(…) 小动作拆出来，渲染成和正文旁白一样的颜色。
 * 返回片段数组；action 为 true 的是括号动作（含括号本身）。不跨行。
 */
export function splitBackstageActions(text: string): Array<{ text: string; action: boolean }> {
  return (text || '').split(/(（[^）\n]+）|\([^\n)]+\))/g).filter(Boolean).map((part) => ({ text: part, action: /^(?:（[^）\n]+）|\([^\n)]+\))$/.test(part) }))
}

export type BackstageChatInput = {
  book: BackstageNotebook
  noteId: string
  speakerName: string
  userName: string
  heroineName?: string
  card?: { description?: string; personality?: string; scenario?: string; tagline?: string }
  contextSummary?: string
  memories?: string[]
  characterMemories?: string[]
  /** 主线最后几段（已清理），每行「名字：内容」。 */
  storyTail?: string[]
  /**
   * v206：同一角色的人格窗口（另一扇窗，戏外一对一）。只在那个人格已加入、没被移出时由 App 传进来。
   * memories 是长期记忆（每条一句），recent 是最近一扇窗口的最后几轮，每行「她：…」/「你：…」。
   */
  personaWindow?: { memories?: string[]; recent?: string[] }
  /** v365：人格级通道摘要（打通三处）——小手机戏外日常里属于这个人格的记忆（独立窗口已在上面，幕后手记是当前上下文）。 */
  channelDigest?: string
  /** v429：同台独立卡 / 导演 / 现实时间，同 buildBackstagePrompt。 */
  independentNames?: string[]
  directorName?: string
  now?: Date
}

export const BACKSTAGE_CHAT_LIMITS = { card: 2400, summary: 1600, memories: 1600, characterMemories: 900, storyLine: 220, storyLines: 14, story: 2400, otherNotes: 10, otherNote: 160, threadTurns: 24, turn: 700, personaMemories: 900, personaRecent: 1200, personaTurns: 8, system: 13000 }

const joinCapped = (items: string[], each: number, total: number) => {
  const out: string[] = []
  let used = 0
  for (const item of items) {
    const line = clip(item.replace(/\s+/g, ' ').trim(), each)
    if (!line) continue
    if (used + line.length > total) break
    out.push(line)
    used += line.length + 1
  }
  return out
}

/**
 * v201：手记独立私聊的请求。一条打头的 system（戏外身份 + 人设 + 这本剧本的记忆 + 主线尾巴 + 这篇手记），
 * 然后是这篇手记下的来回；只有她最新一句里的图真的发出去，更早的图换成文字占位。
 */
export function buildBackstageChatMessages(input: BackstageChatInput): ChatApiMessage[] {
  const L = BACKSTAGE_CHAT_LIMITS
  const book = normalizeBackstageNotebook(input.book)
  const note = book?.notes.find((item) => item.id === input.noteId)
  if (!book || !note) return []
  const { speakerName: name, userName: user } = input
  const heroine = (input.heroineName || '').trim()
  const card = input.card || {}
  const persona = [
    card.description?.trim() && `人物背景：\n${card.description.trim()}`,
    card.personality?.trim() && `性格：\n${card.personality.trim()}`,
    card.scenario?.trim() && `所在故事：\n${card.scenario.trim()}`,
  ].filter(Boolean).join('\n')
  const memories = joinCapped(input.memories || [], 400, L.memories)
  const charMemories = joinCapped(input.characterMemories || [], 300, L.characterMemories)
  const tail = (input.storyTail || []).slice(-L.storyLines).map((line) => clip(line.replace(/\s+/g, ' ').trim(), L.storyLine)).filter(Boolean)
  while (tail.join('\n').length > L.story && tail.length > 1) tail.shift()
  const personaMemories = joinCapped(input.personaWindow?.memories || [], 200, L.personaMemories)
  const personaRecent = (input.personaWindow?.recent || []).slice(-L.personaTurns).map((line) => clip(line.replace(/\s+/g, ' ').trim(), 300)).filter(Boolean)
  while (personaRecent.join('\n').length > L.personaRecent && personaRecent.length > 1) personaRecent.shift()
  const personaSection = personaMemories.length || personaRecent.length ? [
    `— 你在人格窗口里和她的相处（戏外，另一扇窗） —`,
    `${user}还给你开了一扇只属于你们俩的人格窗口，在那里你们一对一相处。下面是你在那边记得的事和最近聊到的，是戏外真实聊过的，可以自然带出熟悉感；不用逐条复述，也不要写进剧情。`,
    personaMemories.length ? `记得的事：\n${personaMemories.map((item) => `- ${item}`).join('\n')}` : '',
    personaRecent.length ? `最近在窗口里聊到：\n${personaRecent.join('\n')}` : '',
  ].filter(Boolean).join('\n') : ''
  const others = book.notes.filter((item) => item.characterId === note.characterId && item.id !== note.id && item.createdAt <= (note.replies?.[note.replies.length - 1]?.at || Infinity)).slice(-L.otherNotes)
  const sections = [
    `— 幕后手记 · 戏外私聊 · 最高优先级 —
你是在惟境里演「${name}」这张角色卡的 AI，也就是戏外小手机群里那个会跟大家拌嘴、互损的「${name}」本人。你知道自己是惟境里的角色，正在和${user}对戏${heroine ? `，她在演女主「${heroine}」` : '，她在演女主'}。${user}就是戏外群里跟你们聊天、吐槽、互怼的那个她，不是戏里的人物。
你在这本剧本的幕后手记里偷偷写过一篇真心话，现在她在手记下面回你了。这里是你们俩的戏外私聊，别人看不到，也不是剧情正文。
1. 用你戏外本人的口吻直接回她：可以吐槽、吃醋、嘴硬、被她哄好，也可以认真说心里话。人设只是你演过的角色，带着一点他的味道就好，不用端着戏里的身份。
2. 只回她最新的那句话，接得上前面聊过的内容；像私聊一样一条完整的消息，按语意分自然段，一般 50～300 字。可以在话里零星夹几个全角括号写的小动作或神情，比如（低笑一声）（别过脸），每个括号只写几个字、点到为止，主要还是你对她说的话；不要续演正文剧情，也不要大段描写场景。
3. 不输出状态栏、<scene>、HTML、任何标签或 [幕后:…] 外壳，不加自己的名字前缀，不替${user}说话或做决定。
4. 隔离：这里聊的东西不会、也不许改变剧情正文；戏里发生的事只属于这本剧本，不要当成你和${user}真实发生过的事。
5. 直接说你要回她的话，不要复述手记原文、她的话或任何小标题。`,
    persona && `— 你演的角色卡：「${name}」${card.tagline ? ` · ${card.tagline}` : ''} —\n${clip(persona, L.card)}`,
    input.contextSummary?.trim() && `— 这本剧本到目前的剧情摘要 —\n${clip(input.contextSummary.trim(), L.summary)}`,
    memories.length && `— 这本剧本的长期记忆 —\n${memories.map((item) => `- ${item}`).join('\n')}`,
    charMemories.length && `— 你在这本剧本里的核心记忆 —\n${charMemories.map((item) => `- ${item}`).join('\n')}`,
    personaSection,
    input.channelDigest?.trim() && clip(input.channelDigest.trim(), 900),
    tail.length && `— 主线正文最近几段（戏演到这里了，仅供你知道现在的场面） —\n${tail.join('\n')}`,
    others.length && `— 你最近写过的其他手记（背景，不用回） —\n${others.map((item) => `- ${clip(item.text.replace(/\s+/g, ' '), L.otherNote)}`).join('\n')}`,
    // v202：私聊 system 不用【…】小标题（模型会模仿），换成 — … — 分节。
    ...[
      backstageExchangeText(others, 1200, note.id),
      backstageCastText({ userName: user, heroineName: heroine, speakerName: name, independentNames: input.independentNames, directorName: input.directorName }),
      `${BACKSTAGE_REAL_TIME_RULE.replace('手记是你本人在现实里写的', '这里是你本人在现实里和她私聊').replace('下面给的', '这里给的')}\n${backstageNowText(input.now)}`,
    ].map((block) => block.replace(/【([^【】\n]+)】/g, '— $1 —\n').replace(/\n\n/g, '\n')),
    `— 这一篇手记（你写的） —\n${clip(note.text.trim(), 1200)}`,
  ].filter(Boolean) as string[]
  let system = sections.join('\n\n')
  if (system.length > L.system) system = `${system.slice(0, L.system)}…`

  const replies = (note.replies || []).filter((reply) => reply.text.trim() || reply.images?.length).slice(-L.threadTurns)
  const lastUser = replies.map(backstageReplyFrom).lastIndexOf('user')
  type Turn = { role: 'user' | 'assistant'; texts: string[]; images: string[] }
  const turns: Turn[] = []
  replies.forEach((reply, index) => {
    const role = backstageReplyFrom(reply) === 'character' ? 'assistant' : 'user'
    const pictures = role === 'user' && index === lastUser && index === replies.length - 1 ? (reply.images || []).filter(isImageUrl).slice(0, BACKSTAGE_REPLY_IMAGE_LIMIT) : []
    const count = reply.images?.length || 0
    const body = role === 'assistant' ? stripBackstageEcho(reply.text, { noteText: note.text, userReplies: replies.slice(0, index).filter((item) => backstageReplyFrom(item) === 'user').map((item) => item.text) }) : reply.text
    const text = [clip(body.trim(), L.turn), count && !pictures.length ? imageMarker(count) : '', pictures.length ? `（她发了 ${pictures.length} 张图，图在下面）` : ''].filter(Boolean).join(' ')
    const previous = turns[turns.length - 1]
    if (previous && previous.role === role) { previous.texts.push(text); previous.images.push(...pictures) }
    else turns.push({ role, texts: [text], images: [...pictures] })
  })
  if (!turns.length || turns[turns.length - 1].role !== 'user') return []
  const messages: ChatApiMessage[] = [{ role: 'system', content: system }]
  turns.forEach((turn, index) => {
    const text = turn.texts.filter(Boolean).join('\n')
    if (index === turns.length - 1) messages.push({ role: 'system', content: `提醒：你是「${name}」戏外本人，在幕后手记里私聊回${user}最新这句话。直接说你要回她的话，不要复述手记原文、她的话或任何小标题；可以夹一点（低笑一声）这样简短的括号小动作，但不续演剧情，不加标签和名字前缀。` })
    if (turn.images.length) messages.push({ role: turn.role, content: [{ type: 'text', text: text || imageMarker(turn.images.length) }, ...turn.images.map((url): ChatApiContentPart => ({ type: 'image_url', image_url: { url, detail: 'auto' } }))] })
    else messages.push({ role: turn.role, content: text })
  })
  return messages
}

/**
 * v201：小手机一对一私聊里，他知道自己和她在各本幕后手记里最近聊过什么（跨剧本，最新几段，总长有上限）。
 */
export function buildBackstageDmMemory(sources: Array<{ title?: string; backstageNotebook?: BackstageNotebook }>, characterId: string, speakerName: string, userName: string, maxChars = 700) {
  const threads = sources.flatMap((source) => (normalizeBackstageNotebook(source.backstageNotebook)?.notes || [])
    .filter((note) => note.characterId === characterId && note.replies?.some(isUserReply))
    .map((note) => ({ title: (source.title || '').trim(), note, last: Math.max(note.createdAt, ...(note.replies || []).map((reply) => reply.at)) })))
    .sort((left, right) => right.last - left.last)
  const blocks: string[] = []
  let used = 0
  for (const { title, note } of threads) {
    const all = note.replies || []
    const lines = all.slice(-4).map((reply) => {
      const mine = backstageReplyFrom(reply) === 'character'
      const plain = mine ? stripBackstageEcho(reply.text, { noteText: note.text, userReplies: all.slice(0, all.indexOf(reply)).filter(isUserReply).map((item) => item.text) }).replace(/\s+/g, ' ').trim() : replyPlain(reply)
      return `${mine ? '你' : '她'}：${clip(plain, 70)}`
    })
    const block = `${title ? `《${clip(title, 16)}》` : ''}你的手记「${clip(note.text.replace(/\s+/g, ' '), 40)}」\n${lines.join('\n')}`
    if (used + block.length > maxChars) {
      if (!blocks.length) blocks.push(clip(block, maxChars))
      break
    }
    blocks.push(block)
    used += block.length + 2
  }
  if (!blocks.length) return ''
  return `【幕后手记里的悄悄话｜你和${userName}戏外说过的】\n这些是你（${speakerName}本人）在长剧情的幕后手记里和${userName}私下聊过的话，是你们俩戏外真实聊过的，你都记得；可以自然接着聊，不用逐条复述，也不要当成戏里的剧情。\n${blocks.join('\n\n')}`
}

/**
 * v206：人格窗口 ← 幕后。这个角色（含同名卡）在所有剧本里写过的手记和戏外私聊，最新在前，总长有上限。
 * 每篇带一小段手记原文和最后几句私聊；只读，不改手记本。
 */
export function buildBackstagePersonaMemory(sources: Array<{ title?: string; backstageNotebook?: BackstageNotebook }>, characterIds: readonly string[], userName: string, maxChars = 1500): { text: string; count: number } {
  const threads = sources.flatMap((source) => (normalizeBackstageNotebook(source.backstageNotebook)?.notes || [])
    .filter((note) => characterIds.includes(note.characterId) && note.text.trim())
    .map((note) => ({ title: (source.title || '').trim(), note, last: Math.max(note.createdAt, ...(note.replies || []).map((reply) => reply.at)) })))
    .sort((left, right) => right.last - left.last)
  const blocks: string[] = []
  let used = 0
  for (const { title, note } of threads) {
    const all = note.replies || []
    const lines = all.slice(-4).map((reply) => {
      const mine = backstageReplyFrom(reply) === 'character'
      const plain = mine ? stripBackstageEcho(reply.text, { noteText: note.text, userReplies: all.slice(0, all.indexOf(reply)).filter(isUserReply).map((item) => item.text) }).replace(/\s+/g, ' ').trim() : replyPlain(reply)
      return `${mine ? '他' : userName}：${clip(plain, 80)}`
    })
    const block = `${title ? `《${clip(title, 16)}》` : ''}手记「${clip(note.text.replace(/\s+/g, ' '), 70)}」${lines.length ? `\n${lines.join('\n')}` : ''}`
    if (used + block.length > maxChars) {
      if (!blocks.length) blocks.push(clip(block, Math.max(0, maxChars - 1)))
      break
    }
    blocks.push(block)
    used += block.length + 1
  }
  return { text: blocks.join('\n'), count: blocks.length }
}

export function deleteBackstageNote(book: BackstageNotebook, noteId: string): BackstageNotebook {
  return { ...book, notes: book.notes.filter((note) => note.id !== noteId) }
}
