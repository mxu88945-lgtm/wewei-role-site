import type { PhonePoll } from './phonePoll'
import type { PhoneAlt, PhoneAltGone } from './phoneAlts'
import type { GameInvite } from './phoneGameInvite'
import type { TakeoutOrder } from './phoneTakeout'
import type { PhoneGameRound } from './phoneGames'
import type { ChatImage, PlotImage } from './chatImages'
import type { DirectorTemplateConfig } from './directorTemplate'
import type { Character, CharacterMemoryEntry } from './characterCard'
import type { LongMemoryEntry } from './memoryEngine'
import type { StoryScript, StoryVariable } from './storyScripts'
import type { MessageSticker } from './phoneStickers'
import type { BigTwoState } from './bigTwo'
import type { UndercoverState } from './undercover'
import type { PhoneMuteLine, PhoneMuteMap } from './phoneMute'
import type { PhoneTheater, PhoneTheaterRecord } from './phoneTheater'
import type { PhoneRecallLine } from './phoneRecall'
import type { PhoneWish } from './phoneWish'
import type { PhoneHoldMap, PhoneKickCard, PhoneKickOutcome } from './phoneKick'
import type { MessageReaction } from './messageReactions'

export type ReplyAlternative = { text: string; finishReason?: string | null; contextSnapshotId?: string }
export type Message = { id: number; role: 'user' | 'assistant'; text: string; sensorEvent?: { events: Array<{ event: string; strength?: number; direction?: string; duration_ms?: number; timestamp?: number }>; label: string }; images?: ChatImage[]; /** v284：他在正文里用 [配图:名称] 贴出的幕后配图。 */ plotImages?: PlotImage[]; characterId?: string; finishReason?: string | null; alternatives?: ReplyAlternative[]; selectedAlternative?: number; contextSnapshotId?: string; /** 小手机群里的系统小字（例如剧情更新提醒），不发给模型、不算发言。 */ phoneNotice?: boolean; /** 本条游戏的固定抽签结果。 */ phoneGame?: PhoneGameRound; /** 小手机「引用回复」：被引用那句的快照（约 80 字）。 */ quote?: { messageId: string; author: string; text: string }; /** v413 小手机：她发的表情（库里一张 / 内置 / 粘贴来的动图）。 */ sticker?: MessageSticker; /** v418 禁言 / 解除 / 到期的灰字：history 是记进角色们聊天记录的中性写法。 */ phoneMute?: PhoneMuteLine; /** v419 留置区的人写来的入群申请卡（同意 / 拒绝）。 */ phoneKickApply?: PhoneKickCard; /** v447 表情回应（像 iMessage tapback）：by = 'user' 或角色 id，每人一个。旧数据没有。 */ reactions?: MessageReaction[]; /** v452 她撤回的消息：原文已清掉，history 是成员们看到的那一行。 */ phoneRecall?: PhoneRecallLine; /** v456 小剧场演员这条开头写的场景栏（时间 / 地点 / 环境），窗口里排成场景卡。 */ stageScene?: { time?: string; place?: string; env?: string }; /** v474 小手机外卖卡片（他给她点 / 她给他点）。 */ takeout?: TakeoutOrder; /** v479 群友张罗的开局邀请卡。 */ gameInvite?: GameInvite; /** v481 她发起的群投票。 */ poll?: PhonePoll; /** v489 她用小手机群里的「其他身份」（真人马甲）发的：马甲 id + 发言时的名字。旧数据没有 = 她本人。 */ asAlt?: string; altName?: string; /** v495 红包 / 转账 / 礼物 / 外卖卡片用身份发时存一份身份头像（删了身份卡片头像也还在）。 */ altAvatar?: string; /** v497 她在论坛发新帖时群里那行灰字（📢 …发了新帖），下一次群回复认它标 🆕。 */ phoneForumPost?: { threadId: string }; /** v502 一轮没人接上时那行灰字：点一下按她没人回的那串重跑一轮。 */ phoneRetry?: boolean }

export type ConversationContextSnapshot = {
  memories: LongMemoryEntry[]
  characterMemories?: Record<string, CharacterMemoryEntry[]>
  contextSummary?: string
  compressedUntil?: number
  memorySummarizedCount?: number
  relationshipStages?: Record<string, number>
  projectContext?: Record<string, string>
  storyVariables?: StoryVariable[]
  storyScriptRuns?: Record<string, number>
}

export type Conversation = {
  id: string
  characterId: string
  title: string
  messages: Message[]
  createdAt: number
  updatedAt: number
  contextSummary?: string
  contextSummaryRevision?: number
  compressedUntil?: number
  historyRevision?: number
  kind?: 'single' | 'group'
  /** 聊天记录分组（故事名），只在聊天列表里整理用。 */
  chatGroup?: string
  /** 小手机戏外日常群：每张卡绑定的过往对话。 */
  phone?: { game?: PhoneGameRound; bindings: Record<string, string>; /** 每张卡额外绑定的过往对话（第二、三段）。 */ moreBindings?: Record<string, string[]>; /** v414 起不再读取（谁回由 phoneGroupTurn 自己判断），只为旧存档保留。 */ mode?: 'named' | 'at' | 'free' | 'smart' | 'all'; /** 小手机私聊：一对一，能看到 TA 所在群的聊天和论坛，群里看不到私聊。 */ dm?: boolean; /** 自己退群的角色，再被拉回来时走“二进宫”报到。 */ left?: Record<string, { at: number; reason: string; kicked?: boolean }>; /** 自定义群头像（256 方图）。 */ avatar?: string; /** 群头像是「拼成员」生成的：成员或成员头像变了就自动重拼。 */ avatarCollage?: boolean; /** 群公告：until 为空表示一直挂着。 */ notice?: { text: string; at: number; until?: number | null }; /** 允许角色自己【退群】，undefined 视为开启。 */ allowQuit?: boolean; /** 允许【踢人】投票，undefined 视为开启。 */ allowKick?: boolean; /** 允许角色【转发论坛】到群里，undefined 视为开启。 */ allowForumShare?: boolean; /** v497「论坛动态同步」关掉：不插新帖灰字、不带论坛动态和旧帖召回。undefined = 开。 */ forumSyncOff?: boolean; /** 小手机未读：看过的最后一条消息 id（id 单调递增）。 */ readId?: number; /** 每个成员绑定的长剧情上次被群里看到时的消息数。 */ storySeen?: Record<string, number>; /** v337：删过「没连上」提示后，这个群再有人连不上就安静跳过。 */ muteFailNotice?: boolean; /** v418 群主禁言：角色 id → 到期时间（null = 直到解除）。 */ mutes?: PhoneMuteMap; /** v419 群主移出群聊的人（留置区）：角色 id → 移出时间、理由、叫醒、申请。 */ holding?: PhoneHoldMap; /** v419 申请卡结果：消息 id → 同意 / 拒绝 / 作废。 */ kickOutcomes?: Record<string, PhoneKickOutcome>; /** v435 聊天信息里选过「全员统一」：只做显示 + 新拉进来的人默认跟它；请求仍只读 participantApiIds / participantModelNames。 */ uniformModel?: { apiId: string; modelName: string }; /** v448 她设的 AI 管理员（角色 id）：能在发言里【踢出】/【禁言】群友。旧数据没有 = 没有管理员。 */ admins?: string[]; /** v450 愿望板：管理员【记下】的群友愿望（她自己选 待办 / 延后 / 完成）。旧数据没有 = 空。 */ wishes?: PhoneWish[]; /** v450 她上次打开愿望板的时间：比它新的待办算「新」（红点）。 */ wishesSeenAt?: number; /** v453 小剧场：进行中的那场（只有演员开口）。旧数据没有 = 没在演。 */ theater?: PhoneTheater; /** v453 演完的小剧场（最近 8 场）：判断哪几条是戏里的、落幕后给大家一句。 */ theaters?: PhoneTheaterRecord[]; /** v453 小剧场弹幕关掉了（每个群一份）。 */ theaterDanmakuOff?: boolean; /** v468 锄大地：进行中（或刚打完还没收起）的那一桌。旧数据没有 = 没在打。 */ bigTwo?: BigTwoState; /** v473 谁是卧底：进行中（或刚结束还没收起）的那一局。旧数据没有 = 没在玩。 */ undercover?: UndercoverState; /** v489 她在这个群里的「其他身份」（真人马甲）。旧数据没有 = 没有。 */ alts?: PhoneAlt[]; /** v489 现在用哪个马甲说话（空 = 她本人）。 */ speakingAs?: string; /** v489 删掉的马甲（历史消息还要显示名字 / 头像）。 */ altsGone?: PhoneAltGone; /** v492 接力裁判关掉了（没有 = 开）。 */ relayOff?: boolean; /** v492 接力上限：她不说话时群友最多连着说几句（没有 = 6）。 */ relayMax?: number }
  participantIds?: string[]
  participantApiIds?: Record<string, string>
  participantModelNames?: Record<string, string>
  memorySummarizedCount?: number
  personaId?: string
  themePresetId?: string
  themeFrost?: number
  bookmarks?: Record<string, { note: string; createdAt: number }>
  temporaryPlot?: { id: string; text: string; mode?: 'once' | 'counted' | 'persistent'; remainingUses?: number; recipientIds?: string[]; /** v284 幕后配图：她传给他、可在正文 [配图:名称] 处显示的图。 */ images?: PlotImage[] }
  storyVariables?: StoryVariable[]
  storyScripts?: StoryScript[]
  storyScriptRuns?: Record<string, number>
  contextSnapshots?: Record<string, ConversationContextSnapshot>
  projectContextSnapshot?: Record<string, string>
  fork?: { parentId: string; messageId: number; createdAt: number }
  theaterWorldBackground?: string
  /** 长剧情：指定带入哪几个小手机群的戏外近况（最多 2 个）；空 = 自动取最近活跃的两个。 */
  backstageGroupIds?: string[]
  /** 长剧情：幕后手记（勾选谁能写，每人一本）。 */
  backstageNotebook?: import('./backstageNotes').BackstageNotebook
  /** v432 长剧情单聊：从别的世界观拉来的客串者（她写的跨世界观背景、各自渠道、是否在场）。 */
  cameos?: import('./storyCameo').StoryCameo[]
  /** v432：客串开口方式，默认自然接话。 */
  cameoReplyMode?: import('./storyCameo').StoryCameoReplyMode
  /** 小手机（群聊/私聊）：手动绑定的人格窗口 id，绑了之后这些人格的窗口记忆会注入给说话的角色。 */
  boundPersonaIds?: string[]
  /** v472 长剧情：戏里也记得戏外（独立窗口 + 小手机）。undefined = 开 */
  offstageMemory?: boolean
  /** v510 表格记忆（人物现状 / 关系 / 约定与伏笔 / 物品）：长剧情一对一单聊，随记忆总结同次更新。旧数据没有 = 空表。读时一律 normalizeMemoryTables。 */
  memoryTables?: import('./memoryTables').MemoryTables
  /** v510「表格记忆」开关：true = 关（不更新、不注入、不进召回，已有的表保留）。undefined = 开。 */
  memoryTablesOff?: boolean
  directorCharacterId?: string
  directorConfig?: DirectorTemplateConfig
  relationshipStages?: Record<string, number>
  /**
   * Core facts learned inside this conversation. Keeping them on the
   * conversation prevents one cast/story from leaking into another chat that
   * happens to reuse the same character card.
   */
  characterMemories?: Record<string, CharacterMemoryEntry[]>
  /**
   * A deleted group member's display card is retained here so historical
   * messages keep their original author name, avatar and regex rendering.
   * It is deliberately not a live participant and is never injected as a
   * selectable speaker.
   */
  archivedCharacters?: Record<string, Character>
}

export function addConversationParticipant(source: Conversation, participantId: string, defaults: { apiId: string; modelName: string; title?: string }): Conversation {
  const existingIds = source.kind === 'group' && source.participantIds?.length ? source.participantIds : [source.characterId]
  if (existingIds.includes(participantId)) return source
  const participantIds = [...existingIds, participantId]
  const participantApiIds = { ...(source.participantApiIds || {}) }
  const participantModelNames = { ...(source.participantModelNames || {}) }
  participantIds.forEach((id) => {
    if (!participantApiIds[id]) participantApiIds[id] = defaults.apiId
    if (!participantModelNames[id]) participantModelNames[id] = defaults.modelName
  })

  return {
    ...source,
    kind: 'group',
    participantIds,
    participantApiIds,
    participantModelNames,
    title: source.kind === 'group' ? source.title : defaults.title || source.title,
    messages: source.messages.map((message) => message.role === 'assistant' && !message.characterId ? { ...message, characterId: source.characterId } : message),
    updatedAt: Date.now(),
  }
}

/** Remove one member while retaining the conversation, message history and conversation memory. */
export function removeConversationParticipant(source: Conversation, participantId: string, singleMemberName = '角色'): Conversation | null {
  const existingIds = source.kind === 'group' && source.participantIds?.length ? source.participantIds : [source.characterId]
  if (!existingIds.includes(participantId)) return source
  const participantIds = existingIds.filter((id) => id !== participantId)
  if (!participantIds.length) return null

  const participantApiIds = { ...(source.participantApiIds || {}) }
  const participantModelNames = { ...(source.participantModelNames || {}) }
  delete participantApiIds[participantId]
  delete participantModelNames[participantId]
  const removedDirector = source.directorCharacterId === participantId
  const directorPatch = removedDirector ? { directorCharacterId: undefined, directorConfig: undefined, theaterWorldBackground: undefined } : {}

  if (participantIds.length === 1) {
    return {
      ...source,
      ...directorPatch,
      kind: 'single',
      characterId: participantIds[0],
      participantIds: undefined,
      // Keep the remaining role's binding even while the conversation is
      // temporarily a single chat. If another member is added later,
      // addConversationParticipant can restore the group without silently
      // falling back to the global/default API and model.
      participantApiIds,
      participantModelNames,
      title: `与${singleMemberName}的对话`,
      updatedAt: Date.now(),
    }
  }

  return {
    ...source,
    ...directorPatch,
    kind: 'group',
    characterId: participantIds[0],
    participantIds,
    participantApiIds,
    participantModelNames,
    updatedAt: Date.now(),
  }
}

/** Remove several members as one management action without ever emptying the conversation. */
export function removeConversationParticipants(source: Conversation, participantIds: string[], singleMemberName = '角色'): Conversation {
  const existingIds = source.kind === 'group' && source.participantIds?.length ? source.participantIds : [source.characterId]
  const removalIds = [...new Set(participantIds)].filter((id) => existingIds.includes(id))
  if (!removalIds.length || existingIds.length - removalIds.length < 1) return source

  return removalIds.reduce((current, id) => removeConversationParticipant(current, id, singleMemberName) || current, source)
}

export function createFreshConversationFrom(source: Conversation, greeting: string, greetingCharacterId?: string): Conversation {
  const now = Date.now()
  const openingMessage: Message = { id: now, role: 'assistant', text: greeting }
  if (source.kind === 'group' && greetingCharacterId) openingMessage.characterId = greetingCharacterId
  const baseTitle = source.title.replace(/(?: · 新对话)+$/, '')
  return {
    id: `${source.kind === 'group' ? 'group' : source.characterId}-${now}-${Math.random().toString(36).slice(2, 8)}`,
    characterId: source.characterId,
    title: `${baseTitle} · 新对话`,
    messages: [openingMessage],
    createdAt: now,
    updatedAt: now,
    historyRevision: 0,
    memorySummarizedCount: 0,
    kind: source.kind,
    chatGroup: source.chatGroup,
    participantIds: source.participantIds ? [...source.participantIds] : undefined,
    participantApiIds: source.participantApiIds ? { ...source.participantApiIds } : undefined,
    participantModelNames: source.participantModelNames ? { ...source.participantModelNames } : undefined,
    personaId: source.personaId,
    themePresetId: source.themePresetId,
    themeFrost: source.themeFrost,
    theaterWorldBackground: source.theaterWorldBackground,
    backstageGroupIds: source.backstageGroupIds,
    boundPersonaIds: source.boundPersonaIds ? [...source.boundPersonaIds] : undefined,
    directorCharacterId: source.directorCharacterId,
    directorConfig: source.directorConfig ? { ...source.directorConfig } : undefined,
  }
}

const pendingAssistantText = /^(?:正在回应|正在整理回复)(?:…|\.{3}|。)?$/

/**
 * Restart the current conversation in place. The conversation identity and
 * presentation settings stay attached to the same chat, while all plot
 * history becomes an archived memory branch and the visible timeline returns
 * to its original opening message.
 */
export function restartConversationInPlace(source: Conversation, fallbackGreeting: string, fallbackCharacterId?: string): Conversation {
  const firstAssistant = source.messages.find((message) => message.role === 'assistant')
  const opening = firstAssistant && firstAssistant.text.trim() && !pendingAssistantText.test(firstAssistant.text.trim()) ? firstAssistant : undefined
  const openingMessage: Message = {
    id: Math.max(Date.now() + 1, ...source.messages.map((message) => message.id + 1)),
    role: 'assistant',
    text: opening?.text || fallbackGreeting,
    ...((opening?.characterId || fallbackCharacterId) ? { characterId: opening?.characterId || fallbackCharacterId } : {}),
  }

  return {
    ...source,
    messages: [openingMessage],
    updatedAt: Date.now(),
    contextSummary: undefined,
    contextSummaryRevision: undefined,
    compressedUntil: undefined,
    historyRevision: (source.historyRevision || 0) + 1,
    memorySummarizedCount: 0,
    relationshipStages: undefined,
    temporaryPlot: undefined,
    bookmarks: undefined,
    contextSnapshots: undefined,
    projectContextSnapshot: undefined,
    characterMemories: {},
    storyVariables: [],
    storyScripts: undefined,
    storyScriptRuns: {},
  }
}
