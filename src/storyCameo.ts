/**
 * v432 长剧情「拉客串」（跨世界观）。
 *
 * - 只用在长剧情单聊（非小手机、非群戏）：conversation.cameos 里是从角色库拉来的客串者，
 *   每人一段她写的「跨世界观的背景和关系」（可空），可选自己的渠道/模型（不填 = 跟主角）。
 * - 开口方式照独立窗口临时群聊 v286：每人单独请求一次（主角那次请求结构不动）；
 *   @ 点名 = 只让被 @ 的人回；自然接话 = 主角先回，她这句或主角这段里叫到名字的客串者再接（可 [不接话]）。
 * - 客串者说的话存在本剧消息上（characterId = 他的卡 id），他在本剧里新记下的事存在
 *   conversation.characterMemories[他的 id]，所以他自己的前世记忆（人格窗口、下次长剧情）都能读到这次客串。
 * - 没有客串者、历史里也没有客串者说过话时，所有函数都返回空/false，请求逐字不变。
 * - 纯函数：不读写存储、不调模型。
 */
import type { Character } from './characterCard'
import type { Conversation } from './conversationLifecycle'
import { stripPersonaFormatInstructions } from './personaWindowPresentation'

export type StoryCameoReplyMode = 'mention' | 'natural'

export type StoryCameo = {
  characterId: string
  /** 她写的：他在这本戏里是谁、和主角/她是什么关系。空 = 按原卡性格自己融进本剧世界观。 */
  background?: string
  /** 自己的渠道/模型；不填 = 跟主角同一个。 */
  apiChannelId?: string
  modelName?: string
  /** false = 已请出（卡、背景、记忆都留着，随时请回来）。 */
  present: boolean
  joinedAt: number
  /** 他的客串记忆已整理到哪条消息（消息 id）。 */
  memoryThrough?: number
}

export const STORY_CAMEO_LIMIT = 4
/** 自然接话：主角之后最多再请几位客串者。 */
export const STORY_CAMEO_NATURAL_CAP = 2
export const STORY_CAMEO_BACKGROUND_MAX = 2000
/** 他在场的新消息攒到这么多条就自动整理一次他的客串记忆。 */
export const STORY_CAMEO_MEMORY_EVERY = 30
const CAMEO_PERSONA_MAX = 900
const MAIN_WORLD_MAX = 1400

export const STORY_CAMEO_DEFAULT_NOTE = '（她没写）按他原卡的性格、说话方式和气质，自然融进本剧的世界观，给自己找一个说得通的身份；不搬原卡世界里的职位、关系和剧情。'

const clip = (value: string, max: number) => value.length > max ? `${value.slice(0, Math.max(0, max - 1))}…` : value
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

export function normalizeStoryCameos(value: unknown): StoryCameo[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: StoryCameo[] = []
  for (const raw of value) {
    if (!isRecord(raw) || typeof raw.characterId !== 'string' || !raw.characterId || seen.has(raw.characterId)) continue
    seen.add(raw.characterId)
    out.push({
      characterId: raw.characterId,
      ...(typeof raw.background === 'string' && raw.background.trim() ? { background: raw.background.slice(0, STORY_CAMEO_BACKGROUND_MAX) } : {}),
      ...(typeof raw.apiChannelId === 'string' && raw.apiChannelId ? { apiChannelId: raw.apiChannelId, ...(typeof raw.modelName === 'string' && raw.modelName ? { modelName: raw.modelName } : {}) } : {}),
      present: raw.present !== false,
      joinedAt: Number(raw.joinedAt) || 0,
      ...(Number.isSafeInteger(raw.memoryThrough) ? { memoryThrough: Number(raw.memoryThrough) } : {}),
    })
  }
  return out
}

/** 这段会话能不能拉客串：只有长剧情单聊。 */
export const canHostCameos = (conversation: Pick<Conversation, 'phone' | 'kind'> | undefined | null) => Boolean(conversation && !conversation.phone && conversation.kind !== 'group')

export function cameoOf(conversation: Pick<Conversation, 'cameos' | 'characterId' | 'phone' | 'kind'> | undefined | null, characterId: string | undefined) {
  if (!conversation || !characterId || !canHostCameos(conversation) || characterId === conversation.characterId) return undefined
  return normalizeStoryCameos(conversation.cameos).find((item) => item.characterId === characterId)
}

export type ResolvedCameo = StoryCameo & { character: Character }

/** 此刻在场、卡还在的客串者（按拉进来的顺序）。 */
export function presentCameos(conversation: Pick<Conversation, 'cameos' | 'characterId' | 'phone' | 'kind'> | undefined | null, characters: readonly Character[]): ResolvedCameo[] {
  if (!conversation || !canHostCameos(conversation)) return []
  return normalizeStoryCameos(conversation.cameos).filter((item) => item.present && item.characterId !== conversation.characterId).flatMap((item) => {
    const character = characters.find((card) => card.id === item.characterId)
    return character ? [{ ...item, character }] : []
  }).slice(0, STORY_CAMEO_LIMIT)
}

/** 历史里有没有客串者说过话（主角以外的 characterId）。 */
export function cameoSpokeIds(conversation: Pick<Conversation, 'messages' | 'characterId' | 'phone' | 'kind' | 'directorCharacterId'>) {
  if (!canHostCameos(conversation)) return []
  return [...new Set(conversation.messages.filter((message) => message.role === 'assistant' && message.characterId && message.characterId !== conversation.characterId && message.characterId !== conversation.directorCharacterId).map((message) => message.characterId!))]
}

/** 这本戏现在是不是「多人」：有在场客串者，或历史里有客串者说过话。都没有 = 原样单聊。 */
export function cameoActive(conversation: Pick<Conversation, 'messages' | 'characterId' | 'phone' | 'kind' | 'directorCharacterId' | 'cameos'>, characters: readonly Character[]) {
  return presentCameos(conversation, characters).length > 0 || cameoSpokeIds(conversation).length > 0
}

/** 消息实际是谁说的（单聊里没写 characterId 的旧消息/开场白 = 主角）。 */
export const cameoAuthorId = (message: { role: string; characterId?: string }, conversation: Pick<Conversation, 'characterId'>) => message.role === 'assistant' ? message.characterId || conversation.characterId : ''

export type CameoTurnStep = { id: string; main: boolean; mentioned: boolean; allowSkip: boolean }

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** @ 点名（按她写的先后），@所有人 = 主角 + 在场客串者。 */
export function cameoMentions(text: string, speakers: readonly { id: string; name: string }[]) {
  if (!/[@＠]/.test(text)) return []
  const named = speakers.filter((item) => item.name.trim()).slice().sort((a, b) => b.name.length - a.name.length)
  if (!named.length) return []
  const pattern = new RegExp(`[@＠](所有人|全体|${named.map((item) => escapeRegExp(item.name)).join('|')})`, 'g')
  const ids: string[] = []
  for (const match of text.matchAll(pattern)) {
    if (match[1] === '所有人' || match[1] === '全体') { for (const item of speakers) if (!ids.includes(item.id)) ids.push(item.id); continue }
    const hit = named.find((item) => item.name === match[1])
    if (hit && !ids.includes(hit.id)) ids.push(hit.id)
  }
  return ids
}

/**
 * 这一轮依次请谁开口。没有在场客串者 → null（照旧只请主角，请求不动）。
 * - 她 @ 了人：只请被 @ 的（按顺序），两种模式都一样；
 * - 自然接话：主角先回；她这句里叫到名字的客串者跟上（不许 [不接话]），其余在场客串者不请；
 *   主角回完后，主角这段里叫到名字的客串者也跟上（可以 [不接话]）。后者由 followUpCameos 算。
 * - @ 点名模式没 @：只请主角。
 */
export function planCameoTurn(input: { text: string; main: { id: string; name: string }; cameos: readonly { characterId: string; character: { name: string } }[]; mode?: StoryCameoReplyMode }): CameoTurnStep[] | null {
  if (!input.cameos.length) return null
  const speakers = [input.main, ...input.cameos.map((item) => ({ id: item.characterId, name: item.character.name }))]
  const mentioned = cameoMentions(input.text, speakers)
  if (mentioned.length) return mentioned.map((id) => ({ id, main: id === input.main.id, mentioned: true, allowSkip: false }))
  const steps: CameoTurnStep[] = [{ id: input.main.id, main: true, mentioned: false, allowSkip: false }]
  if (input.mode === 'mention') return steps
  const named = speakers.slice(1).filter((item) => item.name.trim().length >= 2 && input.text.includes(item.name.trim()))
  for (const item of named.slice(0, STORY_CAMEO_NATURAL_CAP)) steps.push({ id: item.id, main: false, mentioned: true, allowSkip: false })
  return steps
}

/** 自然接话：主角这段里叫到名字、这轮还没开口的客串者接着说（可 [不接话]）。 */
export function followUpCameos(reply: string, cameos: readonly { characterId: string; character: { name: string } }[], already: readonly string[], cap = STORY_CAMEO_NATURAL_CAP) {
  const room = Math.max(0, cap - already.filter((id) => cameos.some((item) => item.characterId === id)).length)
  return cameos.filter((item) => !already.includes(item.characterId) && item.character.name.trim().length >= 2 && reply.includes(item.character.name.trim())).slice(0, room).map((item) => ({ id: item.characterId, main: false, mentioned: false, allowSkip: true }))
}

const personaOf = (character: Pick<Character, 'name' | 'description' | 'personality'>, max = CAMEO_PERSONA_MAX) => clip([character.description, character.personality].map((part) => stripPersonaFormatInstructions(part || '')).filter((part) => part.trim()).join('\n').replace(/\{\{char\}\}/gi, character.name).trim(), max)

/**
 * 客串者自己那次请求用的卡：借他的人（性格、说话方式、外貌），不借他原卡的戏（开局场景、开场白、
 * 美化/状态栏、他自己世界的世界书）；本剧的世界书用主角卡的（这是主角的世界）。
 */
export function cameoCharacterCard(cameo: Character, main: Character, conversation: Pick<Conversation, 'characterMemories'>): Character {
  return {
    ...cameo,
    description: stripPersonaFormatInstructions(cameo.description || ''),
    personality: stripPersonaFormatInstructions(cameo.personality || ''),
    systemPrompt: stripPersonaFormatInstructions(cameo.systemPrompt || ''),
    scenario: '',
    greeting: '',
    alternateGreetings: [],
    beautificationProtocol: '',
    postHistoryInstructions: '',
    characterBook: main.characterBook,
    characterMemory: conversation.characterMemories?.[cameo.id] || [],
  }
}

const cameoLine = (item: ResolvedCameo, mainName: string, userName: string) => [
  `〔${item.character.name}｜客串者，来自另一个世界观〕`,
  personaOf(item.character, 400) && `样子与性格（借自他的卡，供你认人）：${personaOf(item.character, 400).replace(/\n+/g, ' ')}`,
  `在这本戏里：${item.background?.trim() ? clip(item.background.trim(), STORY_CAMEO_BACKGROUND_MAX) : STORY_CAMEO_DEFAULT_NOTE}`.replace(/\{\{char\}\}/gi, item.character.name).replace(/\{\{user\}\}/gi, userName).replace(/\{\{main\}\}/gi, mainName),
].filter(Boolean).join('\n')

/** 指路：他在别处和她有过往（只在确有记录时写进稳定区，一句话，不随话题变）。 */
export const cameoMemoryPointer = (name: string, user: string) => `${name}的过往记忆｜按需召回：${name}在别的剧本、长剧情、小手机群聊和独立窗口里和${user}有过往记录（那是别的世界、别的故事里的事，不是这本戏此刻的身份与关系）。聊到相关的人和事时，应用会在本轮附上【${name}的过往记忆·按需召回】片段，只有${name}自己记得；没附上的细节不编造。`
export const cameoCrossPointer = (name: string, others: readonly string[]) => `和客串者的交集｜按需召回：${name}和${others.join('、')}在别的剧本或群聊里打过照面（那是别的故事里的事）。聊到相关的人和事时，应用会在本轮附上【${name}和客串者的交集·按需召回】片段；没附上的不编造，也不把那些故事里的身份搬进这本戏。`

/**
 * 主角那次请求的稳定块（只在 cameoActive 时进第一条 system）：谁在客串、在本剧里是谁，
 * 客串者自己演，主角不替他们说话。cross = 主角和这些客串者确有交集记录。
 */
export function buildCameoMainBlock(input: { main: Character; cameos: readonly ResolvedCameo[]; spokeNames: readonly string[]; userName: string; cross?: readonly string[] }) {
  const { main, cameos, userName } = input
  const gone = input.spokeNames.filter((name) => !cameos.some((item) => item.character.name === name))
  const lines = [
    `【本剧客串｜跨世界观】`,
    cameos.length ? `这本戏里临时来了客串的人：${cameos.map((item) => item.character.name).join('、')}。他们来自别的世界观，各自由独立的卡单独回复（应用一次只请一个人开口）。` : '',
    ...cameos.map((item) => cameoLine(item, main.name, userName)),
    `- 你仍然只演${main.name}（和你原本负责的 NPC 与旁白），不替客串者说话、行动或决定，也不替${userName}发言；可以观察、回应、对他们说话，他们会自己接。`,
    `- 记录里以【名字｜客串者的发言…】开头的那几段是客串者自己说的，不是你写的，不要接着演他们。`,
    gone.length ? `- ${gone.join('、')}之前来客串过，现在已经离场：记得发生过的事，但别再替他们开口。` : '',
    input.cross?.length ? `- ${cameoCrossPointer(main.name, input.cross)}` : '',
  ]
  return lines.filter(Boolean).join('\n')
}

/** 客串者那次请求的稳定块：本剧的世界（来自主角卡）、他在本剧里是谁、只演他自己。 */
export function buildCameoSpeakerBlock(input: { main: Character; self: ResolvedCameo; others: readonly ResolvedCameo[]; userName: string; pastLife?: boolean }) {
  const { main, self, userName } = input
  const name = self.character.name
  const world = clip([main.scenario, main.description].map((part) => stripPersonaFormatInstructions(part || '')).filter((part) => part.trim()).join('\n').replace(/\{\{char\}\}/gi, main.name).replace(/\{\{user\}\}/gi, userName).trim(), MAIN_WORLD_MAX)
  return [
    `【本剧客串｜你是来客串的${name}】`,
    `这是${main.name}的长剧情（${main.name}的世界观）。你从另一个世界观来客串，这一次你只演${name}一个人；${main.name}由他自己的卡单独回复。`,
    world ? `本剧的世界与主角（来自${main.name}的卡，只供你理解所在的世界，不是你的人设）：\n${world}` : '',
    `${name}在这本戏里：\n${self.background?.trim() ? clip(self.background.trim(), STORY_CAMEO_BACKGROUND_MAX).replace(/\{\{user\}\}/gi, userName).replace(/\{\{char\}\}/gi, name) : STORY_CAMEO_DEFAULT_NOTE}`,
    input.others.length ? `一起客串的还有：${input.others.map((item) => `${item.character.name}（${clip((item.background || '').replace(/\s+/g, ' ').trim() || '身份未写明，别替他编', 80)}）`).join('、')}。他们也各自回复，你不替他们说话。` : '',
    `- 你的性格、说话方式、外貌按你自己卡里写的人设；你在本剧的身份、关系以上面「在这本戏里」为准，没写明的按性格自然融进本剧世界观，不搬你原卡世界里的职位、关系和剧情。`,
    input.pastLife ? `- ${cameoMemoryPointer(name, userName)}你可以因此对${userName}有熟悉感、认出她，但别把那些故事当成这本戏里已经发生的事。` : '',
    `- 记录里以【名字｜…不是你写的…】开头的段落是别人说的；只写${name}自己的话、动作和心思，不替${main.name}、其他客串者或${userName}发言、行动、决定。`,
    `- 不输出状态栏、面板或原卡的美化格式（那是${main.name}这本戏的显示）；正文按本剧的叙述风格写。`,
  ].filter(Boolean).join('\n')
}

/** 客串者那次请求的【本轮背景】：轮到他、能不能 [不接话]。 */
export const CAMEO_SKIP_TAG = '[不接话]'
export function buildCameoTurnTail(name: string, allowSkip: boolean) {
  return `【本轮发言｜轮到客串的${name}】这次只写${name}一个人的一段，接着上面最新的剧情说；别人会各自回复，不要替任何人写。${allowSkip ? `\n${name}要是这一轮没什么要说的，就只回一行 ${CAMEO_SKIP_TAG}，不用硬接。` : ''}`
}

/** 历史发给某位说话人时，别人（主角/客串者）的发言怎么标。 */
export function cameoOtherLabel(authorName: string, authorIsMain: boolean) {
  return authorIsMain ? `【${authorName}｜本剧主角的发言，不是你写的，不要接着演他】` : `【${authorName}｜客串者的发言，不是你写的，不要接着演他】`
}

/** 她气泡里不留 @名字（点名照样生效）。 */
export function stripCameoMentions(text: string, names: readonly string[]) {
  if (!names.length || !/[@＠]/.test(text)) return text
  const sorted = [...names, '所有人', '全体'].filter(Boolean).sort((a, b) => b.length - a.length)
  return text.replace(new RegExp(`[@＠](?:${sorted.map(escapeRegExp).join('|')})[\\s,，、]*`, 'g'), '').trim()
}

/** 他待整理的客串消息：他的记忆游标之后、他说过话的那一段起（含她和主角的接话）。 */
export function pendingCameoMessages(conversation: Pick<Conversation, 'messages' | 'cameos' | 'characterId' | 'phone' | 'kind' | 'directorCharacterId'>, characterId: string) {
  // v433：群剧情的客串者也一样（客串标记在 conversation.cameos）。
  const cameo = anyCameoOf(conversation, characterId)
  if (!cameo) return []
  const through = cameo.memoryThrough || 0
  const messages = conversation.messages.filter((message) => message.id > through && message.text?.trim() && !message.phoneNotice)
  const first = messages.findIndex((message) => message.role === 'assistant' && message.characterId === characterId)
  if (first < 0) return []
  // 他第一次开口前的那一条（她或主角的引子）也带上。
  return messages.slice(Math.max(0, first - 1))
}

export const cameoMemoryExtractionPrompt = (name: string, mainName: string, userName: string, background: string) => `【客串记忆整理器｜只输出 JSON，不要续写剧情】
${name}从另一个世界观来${mainName}的长剧情里客串。请从“本次新增对话”里整理出值得 ${name} 自己记住的事（以后他在自己的戏里、独立窗口里都会想起这次客串）。
- 只记 ${name} 亲历、亲耳听到的事，用“我”指 ${name}，写清是在《${mainName}的戏》里客串时发生的；
- 值得记：${userName} 对他说的话、和他有关的约定、称呼、关系变化，他和 ${mainName} 之间发生的事，他明确表达过的立场；
- 不记氛围描写、普通寒暄、猜测；不记 ${mainName} 和 ${userName} 私下、${name}不在场的事。
${background.trim() ? `他在这本戏里的身份（参考）：${clip(background.trim(), 300)}\n` : ''}输出一个 JSON 对象，不要 Markdown 代码围栏、解释或其他文字：
{"memories":[{"title":"简短标题","content":"一两句话"}]}
没有值得记的内容时返回 {"memories":[]}。`

export function parseCameoMemories(raw: string): Array<{ title: string; content: string }> {
  const text = raw.replace(/```(?:json)?/gi, '').trim()
  const start = text.indexOf('{'), end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return []
  try {
    const parsed = JSON.parse(text.slice(start, end + 1)) as { memories?: unknown }
    if (!Array.isArray(parsed.memories)) return []
    return parsed.memories.flatMap((item) => isRecord(item) && typeof item.content === 'string' && item.content.trim() ? [{ title: typeof item.title === 'string' && item.title.trim() ? item.title.trim().slice(0, 40) : '客串', content: item.content.trim().slice(0, 400) }] : []).slice(0, 12)
  } catch { return [] }
}

/** ———— 状态变换 ———— */

export function addCameos(conversation: Conversation, characterIds: readonly string[], now = Date.now()): Conversation {
  if (!canHostCameos(conversation)) return conversation
  const list = normalizeStoryCameos(conversation.cameos)
  for (const id of characterIds) {
    if (!id || id === conversation.characterId) continue
    const existing = list.find((item) => item.characterId === id)
    if (existing) { existing.present = true; continue }
    if (list.filter((item) => item.present).length >= STORY_CAMEO_LIMIT) break
    list.push({ characterId: id, present: true, joinedAt: now })
  }
  return { ...conversation, cameos: list }
}

export function updateCameo(conversation: Conversation, characterId: string, patch: Partial<Omit<StoryCameo, 'characterId' | 'joinedAt'>>): Conversation {
  const list = normalizeStoryCameos(conversation.cameos).map((item) => {
    if (item.characterId !== characterId) return item
    const next: StoryCameo = { ...item, ...patch }
    if ('background' in patch && !patch.background?.trim()) delete next.background
    if ('apiChannelId' in patch && !patch.apiChannelId) { delete next.apiChannelId; delete next.modelName }
    else if ('modelName' in patch && !patch.modelName) delete next.modelName
    if (next.background) next.background = next.background.slice(0, STORY_CAMEO_BACKGROUND_MAX)
    return next
  })
  return { ...conversation, cameos: list }
}

/** 请出：卡、背景、他记下的事都留着。 */
export const dismissCameo = (conversation: Conversation, characterId: string) => updateCameo(conversation, characterId, { present: false })

/** 彻底移除（只删客串设置，他说过的话和记忆都留着）。 */
export function removeCameo(conversation: Conversation, characterId: string): Conversation {
  const list = normalizeStoryCameos(conversation.cameos).filter((item) => item.characterId !== characterId)
  const next = { ...conversation }
  if (list.length) next.cameos = list
  else delete next.cameos
  return next
}

/** ———— v433 群剧情（群聊长剧情）拉客串 ————
 *
 * 做法 = 「加成员 + 客串标记」：客串者直接加进 participantIds（群剧情本来就是每人单独请求、有成员机制，
 * 被 @ / 轮流 / 自然接话都按群里现有规则挑人），conversation.cameos 里同一个 id 就是客串标记，
 * 记着她写的跨世界观背景、在不在场、客串记忆整理到哪。请出 = 从 participantIds 拿掉、标记留着；请回来 = 放回去。
 * 渠道/模型就是群成员那份（participantApiIds），默认跟群里第一位原成员。
 * 没有客串标记（cameos 为空）时，下面所有判断都返回 false/空，群剧情请求逐字不变。
 */

/** 这段会话是不是群剧情（长剧情群聊，非小手机）。 */
export const canHostGroupCameos = (conversation: Pick<Conversation, 'phone' | 'kind'> | undefined | null) => Boolean(conversation && !conversation.phone && conversation.kind === 'group')

/** 群剧情里的客串标记（在不在场都算）。导演不能当客串者。 */
export function groupCameoOf(conversation: Pick<Conversation, 'cameos' | 'phone' | 'kind' | 'directorCharacterId'> | undefined | null, characterId: string | undefined) {
  if (!conversation || !characterId || !canHostGroupCameos(conversation) || characterId === conversation.directorCharacterId) return undefined
  return normalizeStoryCameos(conversation.cameos).find((item) => item.characterId === characterId)
}

/** 单聊或群剧情里的客串标记。 */
export const anyCameoOf = (conversation: Pick<Conversation, 'cameos' | 'characterId' | 'phone' | 'kind' | 'directorCharacterId'> | undefined | null, characterId: string | undefined) => cameoOf(conversation, characterId) || groupCameoOf(conversation, characterId)

/** 群剧情此刻在场的客串者：标记 present，而且人在成员里。 */
export function presentGroupCameos(conversation: Pick<Conversation, 'cameos' | 'participantIds' | 'phone' | 'kind' | 'directorCharacterId'> | undefined | null, characters: readonly Character[]): ResolvedCameo[] {
  if (!conversation || !canHostGroupCameos(conversation)) return []
  const members = conversation.participantIds || []
  return normalizeStoryCameos(conversation.cameos).filter((item) => item.present && members.includes(item.characterId) && item.characterId !== conversation.directorCharacterId).flatMap((item) => {
    const character = characters.find((card) => card.id === item.characterId)
    return character ? [{ ...item, character }] : []
  })
}

/** 群里的原成员（不是客串者、不是导演），按群里的顺序。 */
export function groupOriginalMemberIds(conversation: Pick<Conversation, 'cameos' | 'participantIds' | 'directorCharacterId'>) {
  const marked = new Set(normalizeStoryCameos(conversation.cameos).map((item) => item.characterId))
  return (conversation.participantIds || []).filter((id) => !marked.has(id) && id !== conversation.directorCharacterId)
}

/** 群剧情现在是不是「有客串」：有客串标记，并且有人在场或说过话。没有标记 = false（请求不动）。 */
export function groupCameoActive(conversation: Pick<Conversation, 'cameos' | 'participantIds' | 'messages' | 'phone' | 'kind' | 'directorCharacterId'>, characters: readonly Character[]) {
  if (!canHostGroupCameos(conversation)) return false
  const ids = normalizeStoryCameos(conversation.cameos).map((item) => item.characterId)
  if (!ids.length) return false
  return presentGroupCameos(conversation, characters).length > 0 || conversation.messages.some((message) => message.role === 'assistant' && Boolean(message.characterId) && ids.includes(message.characterId!))
}

/** 群剧情说过话、已经请出的客串者 id。 */
export function groupCameoGoneIds(conversation: Pick<Conversation, 'cameos' | 'participantIds' | 'messages' | 'phone' | 'kind' | 'directorCharacterId'>) {
  if (!canHostGroupCameos(conversation)) return []
  const members = conversation.participantIds || []
  const ids = normalizeStoryCameos(conversation.cameos).map((item) => item.characterId).filter((id) => !members.includes(id))
  return ids.filter((id) => conversation.messages.some((message) => message.role === 'assistant' && message.characterId === id))
}

/** 群剧情客串者的「本剧世界」：原成员的卡（第一位为主）。世界书合并原成员的。 */
export function groupCameoWorldCard(conversation: Pick<Conversation, 'cameos' | 'participantIds' | 'directorCharacterId' | 'characterId'>, characters: readonly Character[]): Character | undefined {
  const originals = groupOriginalMemberIds(conversation).map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[]
  const host = originals[0] || characters.find((item) => item.id === conversation.characterId)
  if (!host) return undefined
  const seen = new Set<string>()
  const entries = originals.flatMap((card) => card.characterBook?.entries || []).filter((entry) => {
    const key = JSON.stringify([entry.keys, entry.content])
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const merged = originals.filter((card) => card.characterBook?.entries?.length).length > 1
  // 几本世界书合在一起时重新编号，免得 id 撞车（只用在客串者这次请求里）。
  return { ...host, characterBook: entries.length ? { ...(host.characterBook || { name: '本剧世界书' }), entries: merged ? entries.map((entry, index) => ({ ...entry, id: index + 1 })) : entries } : host.characterBook }
}

/** 拉进群剧情：加成员 + 客串标记（同时 ≤4 位在场）。原成员、导演不拉。 */
export function addGroupCameos(conversation: Conversation, characterIds: readonly string[], defaults: { apiId?: string; modelName?: string } = {}, now = Date.now()): Conversation {
  if (!canHostGroupCameos(conversation)) return conversation
  const list = normalizeStoryCameos(conversation.cameos)
  const originals = groupOriginalMemberIds(conversation)
  const participantIds = [...(conversation.participantIds || [])]
  const participantApiIds = { ...(conversation.participantApiIds || {}) }
  const participantModelNames = { ...(conversation.participantModelNames || {}) }
  const host = originals[0]
  for (const id of characterIds) {
    if (!id || originals.includes(id) || id === conversation.directorCharacterId) continue
    const existing = list.find((item) => item.characterId === id)
    const presentCount = list.filter((item) => item.present && participantIds.includes(item.characterId)).length
    if (!(existing?.present && participantIds.includes(id)) && presentCount >= STORY_CAMEO_LIMIT) break
    if (existing) existing.present = true
    else list.push({ characterId: id, present: true, joinedAt: now })
    if (!participantIds.includes(id)) participantIds.push(id)
    // 渠道默认跟群里第一位原成员（她之后可以在客串面板或「添加 / 配置 API」里改）。
    if (!participantApiIds[id]) { const apiId = (host && participantApiIds[host]) || defaults.apiId; if (apiId) participantApiIds[id] = apiId }
    if (!participantModelNames[id]) { const model = (host && participantModelNames[host]) || defaults.modelName; if (model) participantModelNames[id] = model }
  }
  return { ...conversation, cameos: list, participantIds, participantApiIds, participantModelNames }
}

/** 请出群剧情：从成员里拿掉，标记、背景、渠道、他记下的事都留着。 */
export function dismissGroupCameo(conversation: Conversation, characterId: string): Conversation {
  if (!groupCameoOf(conversation, characterId)) return conversation
  const next = updateCameo(conversation, characterId, { present: false })
  return { ...next, participantIds: (conversation.participantIds || []).filter((id) => id !== characterId) }
}

/** 彻底移除群剧情客串设置（也不在成员里了；他说过的话和记忆留着）。 */
export function removeGroupCameo(conversation: Conversation, characterId: string): Conversation {
  const next = removeCameo(conversation, characterId)
  return { ...next, participantIds: (conversation.participantIds || []).filter((id) => id !== characterId) }
}

const personaBrief = (character: Character) => clip(personaOf(character, 200).replace(/\n+/g, ' '), 80)

/** 群剧情里原成员那次请求的稳定块：谁来客串、在本剧里是谁；客串者自己演。 */
export function buildGroupCameoMemberBlock(input: { speaker: Character; cameos: readonly ResolvedCameo[]; goneNames: readonly string[]; userName: string; cross?: readonly string[] }) {
  const { speaker, cameos, userName } = input
  return [
    `【本剧客串｜跨世界观】`,
    cameos.length ? `这本群剧情里临时来了客串的人：${cameos.map((item) => item.character.name).join('、')}。他们来自别的世界观，是群里的临时成员，各自由独立的卡单独回复（和群里其他成员一样）。` : '',
    ...cameos.map((item) => cameoLine(item, speaker.name, userName)),
    `- 你仍然只演${speaker.name}，不替客串者说话、行动或决定；可以观察、回应、对他们说话，他们会自己接。`,
    input.goneNames.length ? `- ${input.goneNames.join('、')}之前来客串过，现在已经离场：记得发生过的事，但别再替他们开口。` : '',
    input.cross?.length ? `- ${cameoCrossPointer(speaker.name, input.cross)}` : '',
  ].filter(Boolean).join('\n')
}

/** 群剧情里客串者那次请求的稳定块：本剧的世界（原成员的卡 + 本剧场世界观背景）、他在本剧里是谁。 */
export function buildGroupCameoSpeakerBlock(input: { title: string; world: Character; members: readonly Character[]; self: ResolvedCameo; others: readonly ResolvedCameo[]; userName: string; pastLife?: boolean }) {
  const { world: host, self, userName } = input
  const name = self.character.name
  const world = clip([host.scenario, host.description].map((part) => stripPersonaFormatInstructions(part || '')).filter((part) => part.trim()).join('\n').replace(/\{\{char\}\}/gi, host.name).replace(/\{\{user\}\}/gi, userName).trim(), MAIN_WORLD_MAX)
  const memberNames = input.members.map((item) => item.name)
  return [
    `【本剧客串｜你是来客串的${name}】`,
    `这是群剧情《${input.title || memberNames.join('、')}》（${memberNames.join('、')}的世界观）。你从另一个世界观来客串，是群里的临时成员，这一次你只演${name}一个人；群里每位成员由各自的卡单独回复。`,
    world ? `本剧的世界（来自${host.name}的卡，和上面的本剧场世界观背景一起，只供你理解所在的世界，不是你的人设）：\n${world}` : '',
    input.members.length ? `群里的原成员：${input.members.map((item) => `${item.name}${personaBrief(item) ? `（${personaBrief(item)}）` : ''}`).join('；')}。` : '',
    `${name}在这本戏里：\n${self.background?.trim() ? clip(self.background.trim(), STORY_CAMEO_BACKGROUND_MAX).replace(/\{\{user\}\}/gi, userName).replace(/\{\{char\}\}/gi, name) : STORY_CAMEO_DEFAULT_NOTE}`,
    input.others.length ? `一起客串的还有：${input.others.map((item) => `${item.character.name}（${clip((item.background || '').replace(/\s+/g, ' ').trim() || '身份未写明，别替他编', 80)}）`).join('、')}。` : '',
    `- 你的性格、说话方式、外貌按你自己卡里写的人设；你在本剧的身份、关系以上面「在这本戏里」为准，没写明的按性格自然融进本剧世界观，不搬你原卡世界里的职位、关系和剧情。`,
    input.pastLife ? `- ${cameoMemoryPointer(name, userName)}你可以因此对${userName}有熟悉感、认出她，但别把那些故事当成这本戏里已经发生的事。` : '',
    `- 只写${name}自己的话、动作和心思，不替群里其他成员、其他客串者或${userName}发言、行动、决定。`,
    `- 不输出状态栏、面板或你原卡的美化格式；正文按本剧的叙述风格写。`,
  ].filter(Boolean).join('\n')
}
