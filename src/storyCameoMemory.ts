/**
 * v432 客串记忆打通（按需召回，不整份塞）。
 *
 * 素材从哪来（都只读）：
 * - 长剧情 / 群戏 / 小手机群聊与私聊 / 幕后手记 / 角色卡记忆：collectPastLifeMemory（v256 前世记忆同一份，
 *   v432 起他去别人戏里客串的那段也在里面，标〔长剧情·客串〕）。
 * - 独立窗口：他自己那扇一对一窗口的记忆；他去别人窗口做客（临时群聊客人）的记忆和在场那段；
 *   别人来他窗口做客时他在场那段（personaGroupBlocks）。
 *
 * 三种池子：
 * - cameoSelfPool：客串者自己的全部过往（排除这本戏本身——本剧原文已在请求里）。
 * - cameoCrossPool：本剧主角和在场客串者的交集（两人都在的会话 / 窗口）。
 * - cameoStintPool：他在自己的戏里，想起去别人戏里客串的那几段。
 * 召回都走 recallPastLife（同一套线索打分 + 冷却），每人每轮有上限。
 */
import type { Character } from './characterCard'
import type { Conversation, Message } from './conversationLifecycle'
import type { LongMemoryMap } from './memoryEngine'
import { characterAliasIds, collectPastLifeMemory, conversationInvolvesCharacter, type PastLifeBlock, type PersonaMessage, type PersonaWindowState } from './personaWindow'
import { chunkPastLife, recallPastLife, type PastLifeChunk, type PastLifeRecall } from './personaPastLifeRecall'
import { personaMemoryEntryAvailable } from './personaWindowMemory'
import { isGuestMessage } from './personaGroup'
import { stripUiOnlyStatusBlocks } from './modelContext'
import { buildCameoMainBlock, buildCameoSpeakerBlock, buildCameoTurnTail, buildGroupCameoMemberBlock, buildGroupCameoSpeakerBlock, cameoActive, cameoOf, cameoSpokeIds, canHostCameos, canHostGroupCameos, groupCameoActive, groupCameoGoneIds, groupCameoOf, groupCameoWorldCard, groupOriginalMemberIds, presentCameos, presentGroupCameos } from './storyCameo'

export const CAMEO_RECALL_BUDGET = 1200
export const CAMEO_RECALL_MAX_CHUNKS = 3
export const CAMEO_POOL_MAX_CHARS = 12000
const WINDOW_EXCERPT_LINES = 14

export type CameoMemorySources = {
  conversations: readonly Conversation[]
  memoryEntries: Readonly<LongMemoryMap>
  characters: readonly Character[]
  personaState?: PersonaWindowState | null
  userName: string
}

const clip = (value: string, max: number) => value.length > max ? `${value.slice(0, Math.max(0, max - 1))}…` : value
const oneLine = (value: string) => stripUiOnlyStatusBlocks(value || '').replace(/\s+/g, ' ').trim()

/**
 * 独立窗口里的记忆。subjectIds = 这个人（含同名卡）；withIds 给了就只要和这些人有交集的部分。
 * - 他自己的窗口（他是主人）：一对一记忆（只在不限交集时）；来做客的人在场那段。
 * - 他去别人窗口做客：他的客人记忆 + 在场那段。
 */
export function personaGroupBlocks(state: PersonaWindowState | null | undefined, subjectIds: readonly string[], subjectName: string, userName: string, characters: readonly Pick<Character, 'id' | 'name'>[], withIds: readonly string[] | null = null): PastLifeBlock[] {
  if (!state?.personas?.length) return []
  const nameOf = (id: string) => characters.find((item) => item.id === id)?.name || ''
  const blocks: PastLifeBlock[] = []
  const lineOf = (who: string, text: string) => `${who}：${clip(oneLine(text), 200)}`
  for (const persona of state.personas) {
    const hostName = nameOf(persona.characterId) || '他'
    const isHost = subjectIds.includes(persona.characterId)
    const guests = persona.guests || []
    if (isHost) {
      if (!withIds) {
        const available = persona.memories.filter((item) => personaMemoryEntryAvailable(persona, item))
        const memories = [...available.filter((item) => item.pinned || item.locked), ...available.filter((item) => !item.pinned && !item.locked).slice(-16)]
          .map((item) => `· ${item.title && item.title !== '记忆' ? `${item.title}：` : ''}${oneLine(item.content)}`)
        if (memories.length) blocks.push({ conversationId: '', title: `${subjectName}的独立窗口`, kind: '独立窗口', source: 'memory', bound: false, text: `〔独立窗口｜和${userName}的一对一窗口〕\n他记得的事：\n${memories.join('\n')}` })
      }
      for (const guest of guests) {
        if (guest.source !== 'card' || !guest.characterId) continue
        if (withIds && !withIds.includes(guest.characterId)) continue
        const guestName = nameOf(guest.characterId) || guest.name
        const lines = persona.threads.flatMap((thread) => thread.messages.filter((message) => message.text.trim() && message.finishReason !== 'error' && (message.speakerId === guest.id || message.present?.includes(guest.id))))
          .slice(-WINDOW_EXCERPT_LINES)
          .map((message) => lineOf(message.role === 'user' ? userName : isGuestMessage(message) ? (message.speakerId === guest.id ? guestName : message.speakerName || '客人') : subjectName, message.text))
        if (lines.length) blocks.push({ conversationId: '', title: `${guestName}来做客`, kind: '独立窗口·临时群聊', source: 'excerpt', bound: false, names: [guestName], text: `〔独立窗口·临时群聊｜${guestName}来我的窗口做客〕\n${lines.join('\n')}` })
      }
      continue
    }
    if (withIds && !withIds.includes(persona.characterId)) continue
    for (const guest of guests) {
      if (guest.source !== 'card' || !guest.characterId || !subjectIds.includes(guest.characterId)) continue
      const memories = guest.memories.filter((item) => item.content.trim()).slice(-12).map((item) => `· ${item.title && item.title !== '记忆' ? `${item.title}：` : ''}${oneLine(item.content)}`)
      const lines = persona.threads.flatMap((thread) => thread.messages.filter((message) => message.text.trim() && message.finishReason !== 'error' && (message.speakerId === guest.id || message.present?.includes(guest.id))))
        .slice(-WINDOW_EXCERPT_LINES)
        .map((message) => lineOf(message.role === 'user' ? userName : isGuestMessage(message) ? (message.speakerId === guest.id ? subjectName : message.speakerName || '客人') : hostName, message.text))
      const parts = [memories.length ? `他记得的事：\n${memories.join('\n')}` : '', lines.length ? `在场时：\n${lines.join('\n')}` : ''].filter(Boolean)
      if (parts.length) blocks.push({ conversationId: '', title: `在${hostName}的窗口做客`, kind: '独立窗口·临时群聊', source: memories.length ? 'memory' : 'excerpt', bound: false, names: [hostName], text: `〔独立窗口·临时群聊｜去${hostName}的窗口做客〕\n${parts.join('\n')}` })
    }
  }
  return blocks
}

const keyed = (chunks: PastLifeChunk[], prefix: string) => chunks.map((chunk) => ({ ...chunk, key: `${prefix}|${chunk.key}` }))

/** 客串者自己的全部过往（他的剧本、群聊、幕后、独立窗口），这本戏本身除外。 */
export function cameoSelfPool(character: Character, sources: CameoMemorySources, currentConversationId: string): PastLifeChunk[] {
  const conversations = sources.conversations.filter((item) => item.id !== currentConversationId)
  const past = collectPastLifeMemory({ character, characters: sources.characters, conversations: [...conversations], memoryEntries: sources.memoryEntries, userName: sources.userName, maxChars: CAMEO_POOL_MAX_CHARS })
  const ids = past.characterIds.length ? past.characterIds : characterAliasIds(character, sources.characters)
  const windows = personaGroupBlocks(sources.personaState, ids, character.name, sources.userName, sources.characters)
  return keyed(chunkPastLife([...(past.blocks || []), ...windows]), `cameo:${character.id}`)
}

/** 本剧主角和客串者们的交集：两人都在的会话，和独立窗口里互相做客的那段。 */
export function cameoCrossPool(main: Character, others: readonly Character[], sources: CameoMemorySources, currentConversationId: string): { chunks: PastLifeChunk[]; names: string[] } {
  if (!others.length) return { chunks: [], names: [] }
  const otherIds = others.flatMap((item) => characterAliasIds(item, sources.characters))
  const conversations = sources.conversations.filter((item) => item.id !== currentConversationId && conversationInvolvesCharacter(item, otherIds))
  const past = conversations.length ? collectPastLifeMemory({ character: main, characters: sources.characters, conversations, memoryEntries: sources.memoryEntries, userName: sources.userName, maxChars: CAMEO_POOL_MAX_CHARS, includeBackstage: false }) : null
  const blocks = (past?.blocks || []).filter((block) => block.conversationId && conversations.some((item) => item.id === block.conversationId))
  const mainIds = past?.characterIds.length ? past.characterIds : characterAliasIds(main, sources.characters)
  const windows = personaGroupBlocks(sources.personaState, mainIds, main.name, sources.userName, sources.characters, otherIds)
  const all = [...blocks, ...windows]
  const names = others.filter((item) => {
    const ids = characterAliasIds(item, sources.characters)
    // v433：要两人都在的会话里真有这一段才算交集（以前只看客串者在不在，主角不在的会话也会被算上）。
    return blocks.some((block) => { const conversation = conversations.find((entry) => entry.id === block.conversationId); return Boolean(conversation && conversationInvolvesCharacter(conversation, ids)) }) || windows.some((block) => block.names?.includes(item.name))
  }).map((item) => item.name)
  return { chunks: keyed(chunkPastLife(all), `cross:${main.id}`), names }
}

/** 他自己的戏里：去别人戏里客串的那几段（没客串过 = 空，请求不动）。 */
export function cameoStintPool(character: Character, sources: CameoMemorySources, currentConversationId: string): PastLifeChunk[] {
  const ids = characterAliasIds(character, sources.characters)
  const stints = sources.conversations.filter((item) => item.id !== currentConversationId && !item.phone && (item.kind === 'group' || !ids.includes(item.characterId)) && item.cameos?.some((cameo) => ids.includes(cameo.characterId)) && conversationInvolvesCharacter(item, ids))
  if (!stints.length) return []
  const past = collectPastLifeMemory({ character, characters: sources.characters, conversations: stints, memoryEntries: sources.memoryEntries, userName: sources.userName, maxChars: 6000, includeBackstage: false })
  return keyed(chunkPastLife((past.blocks || []).filter((block) => block.kind === '长剧情·客串')), `stint:${character.id}`)
}

export const cameoRecallLead = (name: string, kind: 'self' | 'cross' | 'stint') => kind === 'cross'
  ? `【${name}和客串者的交集·按需召回｜只读】\n和这轮话题有关的、${name}和客串者在别的故事或群聊里的过往片段（那是别的世界观里的事，不是这本戏此刻）。自然想起即可，不逐条复述；与这本戏的记录冲突时以这本戏为准。`
  : kind === 'stint'
  ? `【${name}去别人戏里客串的记忆·按需召回｜只读】\n和这轮话题有关的、${name}去别的长剧情客串时的片段（那是别人的故事和世界观，不是这本戏此刻）。自然想起即可，不逐条复述；与这本戏冲突时以这本戏为准。`
  : `【${name}的过往记忆·按需召回｜只读】\n和这轮话题有关的、${name}在别的剧本、群聊和独立窗口里的过往片段（那是别的世界、别的故事里的事，不是这本戏此刻的身份与关系）。只有${name}自己记得；自然想起即可，不逐条复述。`

/** 长剧情消息 → 召回用的历史（只看文字）。 */
export function recallHistoryOf(messages: readonly Message[]): PersonaMessage[] {
  return messages.filter((message) => !message.phoneNotice && message.text?.trim()).slice(-12).map((message) => ({ id: message.id, role: message.role, text: stripUiOnlyStatusBlocks(message.text), createdAt: 0 } as unknown as PersonaMessage))
}

export function recallCameoMemory(chunks: readonly PastLifeChunk[], options: { messages: readonly Message[]; name: string; userName: string; kind: 'self' | 'cross' | 'stint'; ledger?: Record<string, number>; turn?: number; budget?: number; maxChunks?: number }): PastLifeRecall | null {
  if (!chunks.length) return null
  return recallPastLife(chunks, { history: recallHistoryOf(options.messages), charName: options.name, userName: options.userName, ledger: options.ledger, turn: options.turn, budget: options.budget ?? CAMEO_RECALL_BUDGET, maxChunks: options.maxChunks ?? CAMEO_RECALL_MAX_CHUNKS, lead: cameoRecallLead(options.name, options.kind) })
}

/**
 * AI 工坊参考卡：这几位以往剧本、群聊、独立窗口的记忆。
 * 稳定的一行来源目录（每人 ≤240 字）+ 按她这句话召回的相关片段（每人 ≤1200 字）。
 */
export function workshopReferenceMemory(cards: readonly Character[], sources: CameoMemorySources, request: string, history: readonly { role: string; content: string }[] = []): string {
  if (!cards.length) return ''
  const messages: Message[] = [...history.slice(-4).map((item, index) => ({ id: index + 1, role: item.role === 'user' ? 'user' as const : 'assistant' as const, text: item.content })), { id: 99, role: 'user', text: request }]
  const sections: string[] = []
  for (const card of cards.slice(0, 3)) {
    const past = collectPastLifeMemory({ character: card, characters: sources.characters, conversations: [...sources.conversations], memoryEntries: sources.memoryEntries, userName: sources.userName, maxChars: CAMEO_POOL_MAX_CHARS })
    const ids = past.characterIds.length ? past.characterIds : characterAliasIds(card, sources.characters)
    const windows = personaGroupBlocks(sources.personaState, ids, card.name, sources.userName, sources.characters)
    const blocks = [...(past.blocks || []), ...windows]
    if (!blocks.length) continue
    const catalog = clip([...new Set(blocks.map((block) => `${block.kind}《${block.title}》`))].join('、'), 240)
    const chunks = chunkPastLife(blocks)
    const asked = /记忆|以往|过往|之前|以前|经历|剧本|剧情|群聊|群里|客串|发生过|记得|关系/.test(request)
    // 问到往事时没对上线索，也给最近两段（素材本身按最近排序），方便写跨世界观客串卡。
    const recall = recallPastLife(chunks, { history: messages as unknown as PersonaMessage[], charName: card.name, userName: sources.userName, budget: CAMEO_RECALL_BUDGET, maxChunks: CAMEO_RECALL_MAX_CHUNKS, lead: '' })
    const picked = recall.chunks.length ? recall.chunks : asked ? chunks.slice(0, 2) : []
    sections.push([`〔${card.name}〕以往记录：${catalog}`, ...picked.map((chunk) => clip(chunk.text, 600))].join('\n'))
  }
  if (!sections.length) return ''
  return `【参考卡角色的以往记忆｜只读，摘要与相关片段】\n这些是参考卡里的角色在她以往的长剧情、小手机群聊、独立窗口里留下的记录（不是卡面设定）。写跨世界观客串卡、或她问起他们经历过什么时参考；没列出的细节不编造，需要更多就问她。\n${sections.join('\n\n')}`
}

/**
 * v432：一次长剧情请求里客串要加的东西（App 只负责把 stable 插进第一条 system 之前、tail 并进【本轮背景】）。
 * - 有客串者（在场或说过话）：主角 → 客串名单 + 交集指路 + 交集召回；客串者 → 他的本剧身份 + 过往指路 + 过往召回 + 轮到他。
 * - 没有客串者：只在他确实去别人戏里客串过、且这轮聊到时，尾巴里附上那几段；否则 stable/tail 都空，请求逐字不变。
 */
export function cameoRequestParts(input: { conversation: Conversation; nextMessages: Message[]; speaker: Character; characters: readonly Character[]; userName: string; sources: CameoMemorySources; ledger?: Record<string, number>; allowSkip?: boolean }): { stable: string; tail: string[]; keys: string[] } {
  const { conversation, nextMessages, speaker, characters, userName, sources, ledger } = input
  const out = { stable: '', tail: [] as string[], keys: [] as string[] }
  if (canHostGroupCameos(conversation)) return groupCameoRequestParts(input)
  if (!canHostCameos(conversation) || (conversation.directorCharacterId && speaker.id === conversation.directorCharacterId)) return out
  const turn = nextMessages.filter((message) => message.role === 'user').length
  const into = (recall: PastLifeRecall | null) => { if (recall?.text) { out.tail.push(recall.text); out.keys.push(...recall.keys) } }
  const selfCameo = cameoOf(conversation, speaker.id)
  const multi = Boolean(selfCameo) || cameoActive({ ...conversation, messages: nextMessages }, characters)
  if (!multi) {
    into(recallCameoMemory(cameoStintPool(speaker, sources, conversation.id), { messages: nextMessages, name: speaker.name, userName, kind: 'stint', ledger, turn }))
    return out
  }
  const main = characters.find((item) => item.id === conversation.characterId) || speaker
  const present = presentCameos(conversation, characters)
  if (selfCameo) {
    const pool = cameoSelfPool(speaker, sources, conversation.id)
    out.stable = buildCameoSpeakerBlock({ main, self: { ...selfCameo, character: speaker }, others: present.filter((item) => item.characterId !== speaker.id), userName, pastLife: pool.length > 0 })
    into(recallCameoMemory(pool, { messages: nextMessages, name: speaker.name, userName, kind: 'self', ledger, turn }))
    out.tail.push(buildCameoTurnTail(speaker.name, Boolean(input.allowSkip)))
    return out
  }
  const cross = present.length ? cameoCrossPool(speaker, present.map((item) => item.character), sources, conversation.id) : { chunks: [], names: [] }
  const spokeNames = cameoSpokeIds({ ...conversation, messages: nextMessages }).map((id) => characters.find((item) => item.id === id)?.name || '').filter(Boolean)
  out.stable = buildCameoMainBlock({ main: speaker, cameos: present, spokeNames, userName, cross: cross.names })
  into(recallCameoMemory(cross.chunks, { messages: nextMessages, name: speaker.name, userName, kind: 'cross', ledger, turn }))
  return out
}

/**
 * v433 群剧情（群聊长剧情）里客串要加的东西。没有客串标记 / 没人在场也没人说过话 → 全空，群剧情请求逐字不变。
 * - 客串者：本剧世界（原成员的卡）+ 他在本剧的身份 + 过往指路（稳定块）；他以往剧本/群聊/独立窗口记忆按需召回（尾巴）。
 * - 原成员：客串名单 + 她写的背景（稳定块）；只召回他和在场客串者的交集（尾巴）。
 * 谁开口、能不能不接话按群剧情现有规则，不另加「轮到谁」。
 */
function groupCameoRequestParts(input: { conversation: Conversation; nextMessages: Message[]; speaker: Character; characters: readonly Character[]; userName: string; sources: CameoMemorySources; ledger?: Record<string, number> }): { stable: string; tail: string[]; keys: string[] } {
  const { conversation, nextMessages, speaker, characters, userName, sources, ledger } = input
  const out = { stable: '', tail: [] as string[], keys: [] as string[] }
  if (conversation.directorCharacterId && speaker.id === conversation.directorCharacterId) return out
  const working = { ...conversation, messages: nextMessages }
  if (!groupCameoActive(working, characters)) return out
  const turn = nextMessages.filter((message) => message.role === 'user').length
  const into = (recall: PastLifeRecall | null) => { if (recall?.text) { out.tail.push(recall.text); out.keys.push(...recall.keys) } }
  const present = presentGroupCameos(conversation, characters)
  const selfCameo = groupCameoOf(conversation, speaker.id)
  if (selfCameo) {
    const world = groupCameoWorldCard(conversation, characters) || speaker
    const members = groupOriginalMemberIds(conversation).map((id) => characters.find((item) => item.id === id)).filter(Boolean) as Character[]
    const pool = cameoSelfPool(speaker, sources, conversation.id)
    out.stable = buildGroupCameoSpeakerBlock({ title: conversation.title, world, members, self: { ...selfCameo, character: speaker }, others: present.filter((item) => item.characterId !== speaker.id), userName, pastLife: pool.length > 0 })
    into(recallCameoMemory(pool, { messages: nextMessages, name: speaker.name, userName, kind: 'self', ledger, turn }))
    return out
  }
  const cross = present.length ? cameoCrossPool(speaker, present.map((item) => item.character), sources, conversation.id) : { chunks: [], names: [] }
  const goneNames = groupCameoGoneIds(working).map((id) => characters.find((item) => item.id === id)?.name || '').filter(Boolean)
  out.stable = buildGroupCameoMemberBlock({ speaker, cameos: present, goneNames, userName, cross: cross.names })
  into(recallCameoMemory(cross.chunks, { messages: nextMessages, name: speaker.name, userName, kind: 'cross', ledger, turn }))
  return out
}
