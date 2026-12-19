import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { fetchApiModels, type ApiConfig, type ApiModel } from './chatApi'
import { isApiChannelComplete, type ApiChannel } from './apiChannels'
import type { Character } from './characterCard'
import type { Conversation } from './conversationLifecycle'
import type { LongMemoryMap } from './memoryEngine'
import type { StoryProject } from './storyProject'
import type { ChatApiMessage } from './chatApi'
import { applyMacros } from './regexEngine'
import { CHAT_IMAGE_LIMIT, prepareChatImage, type ChatImage } from './chatImages'
import { readCachedModels, readPickedModel, saveCachedModels, savePickedModel } from './modelListCache'
import ChatImageViewer from './ChatImageViewer'
import { buildPhoneRealWorldNote } from './phoneGroup'
import { refreshPhoneWeatherIfEnabled } from './phoneWeather'
import { CHAT_ATTACHMENT_ACCEPT, CHAT_ATTACHMENT_LIMIT, attachmentSizeLabel, isReadableAttachment, prepareChatAttachment, type ChatAttachment } from './chatAttachments'
import { CHAT_RENDER_WINDOW, earlierChatMessageCount, earlierChatWindowAnchor, resolveChatWindowStart } from './chatWindow'
import { createKeyboardScrollPin, VIEWPORT_CHANGE_EVENT, VIEWPORT_WILL_CHANGE_EVENT } from './keyboardScrollPin'
import { composerTailHeight } from './chatViewport'
import MessageContent, { isPendingAssistantText } from './MessageContent'
import { personaReplyText } from './personaWindowPresentation'
import PersonaSelfCardPanel from './PersonaSelfCardPanel'
import { restoreSelfCard, selfCardLabel, selfCardLength, setSelfCardSection } from './personaSelfCard'
import PersonaSettingsHome, { type PersonaSettingsPanel } from './PersonaSettingsHome'
import PersonaAppearanceSettings, { type PersonaAppearanceControls } from './PersonaAppearanceSettings'
import { PersonaTaskCards, PersonaTaskPanel, PersonaTaskPin } from './PersonaTaskCards'
import { PERSONA_TASK_PIN_LIMIT, createPersonaTask, taskIsActive, updatePersonaTask } from './personaTasks'
import { pastLifeChunksFrom } from './personaPastLifeRecall'
import { HISTORY_TOKEN_BUDGET } from './historyWindow'
import { PersonaCompressionCard, PersonaMemoryInspection } from './PersonaMemoryInspection'
import { phoneTimeLabel } from './phoneTime'
import { canLockPersonaMemory, PERSONA_LOCKED_BUDGET, personaMemoryDate } from './personaWindowMemory'
import { tlMemoryDateText } from './timeLabels'
import { activeThread, addPersonaThread, buildPersonaSetting, characterAliasIds, reattachPersona, collectFreshFeed, collectPastLifeMemory, conversationInvolvesCharacter, deletePersona, deletePersonaThread, deletePersonaMessage, withdrawPersonaMessagesFrom, disablePersona, editPersonaMessage, enablePersona, PERSONA_MEMORY_EVERY, PERSONA_WINDOW_PRESET, pendingPersonaMemoryCount, personaMemoryApi, renamePersonaThread, resolvePersonaApi, switchPersona, switchPersonaThread, updatePersona, updatePersonaThread, type PersonaMemoryEntry, type PersonaMessage, type PersonaWindow } from './personaWindow'
import { hydratePersonaStore, setPersonaState, usePersonaHydrated, usePersonaState } from './personaWindowStore'
import { buildPersonaRequest, planPersonaRequest, dismissPeopleToast, extractGuestMemories, extractPersonaMemory, generatePersonaReply, getPersonaRuntime, maybeCompressPersonaContext, setPersonaError, stopPersonaReply, subscribePersonaRuntime, type PersonaRuntimeDeps } from './personaWindowRuntime'
import { applyChannelCorrection, buildPersonaChannelDigest, collectPersonaChannelEntries, pendingChannelStale } from './personaChannel'
import { buildMemoryHealthInput } from './memoryHealth'
import { beginMemoryEdit, restoreMemoryVersion } from './memoryVersions'
import { MemoryHealthCard, type MemoryCleanupControls } from './MemoryHealthCard'
import { PersonaChannelStaleCard } from './PersonaChannelStaleCard'
import { readPhoneDiary } from './phoneDiary'
import { draftScopeKey, useScopedDraft } from './draftStore'

import { findTrackByTitle, useMusicStore } from './musicStore'
import { buildNowPlayingNote } from './nowPlayingNote'
import { semanticRecallForPersona } from './semanticRuntime'
import { memoryCues, memoryImportance } from './personaMemoryRank'
import ArchiveHeading from './ArchiveHeading'
import { PuddingCapsule, PuddingLetter } from './PuddingLetter'
import { messageThemeLayout } from './chatThemeLayout'
import { useMessageEditorHeight } from './useMessageEditorHeight'
import './persona-window.css'
import { registerPushContext, type PushContext as PushContextValue } from './personaPush'
import { buildWakePackage, wakeTimedRecent } from './roleWake'
import { acceptSensorBundle, labelForEvent, PERSONA_SENSE_EVENT, SENSOR_PROMPT, type SensorEventBundle } from './senseInteraction'
import { ChannelOptions } from './ChannelOptions'
import PersonaPeriodPanel from './PersonaPeriodPanel'
import PersonaPeoplePanel from './PersonaPeoplePanel'
import { PersonaGiftCard, PersonaGiftSheet, PersonaGiftsPanel } from './PersonaGifts'
import { addPersonaGift, personaGiftHistory, removePersonaGift, PERSONA_GIFT_REQUEST_TEXT, type PersonaGift, type PersonaGiftEvent } from './personaGifts'
import { localToday, peopleStore, periodStore, usePeople, usePeriodLog } from './lifeRecordsStore'
import { periodStats, periodTurnNote } from './periodLog'
import { applyPersonTags, peopleTurnNote, undoPersonTags } from './peopleProfiles'
import PersonaGroupPanel from './PersonaGroupPanel'
import PersonaAgencyPanel from './PersonaAgencyPanel'
import PersonaHome from './PersonaHome'
import { addAlbumPhotos, currentBody, formatLeft, pauseActive, roomAskEvent, type PersonaPrivateNote } from './personaAgency'
import PersonaSprite from './PersonaSprite'
import ErrorBoundary from './ErrorBoundary'
import { isSafeMode } from './safeMode'
import { spriteAppearOf, spriteEnabled, spriteSetFor } from './personaSprite'
import { setSpritePrefs, useSpriteState } from './personaSpriteStore'
import MentionPicker from './MentionPicker'
import { dismissGuest, groupMentionNames, insertMention, isMentionOnlyText, resolveGuest, stripGroupMentions, isGuestMessage, isImageAvatar, presentGuests, replyModeOf, speakerOf, typedMentionTrigger, updateGuest } from './personaGroup'
import { resolvePersonaLatestScrollTop } from './personaScroll'

type Props = {
  characters: Character[]
  conversations: Conversation[]
  /** v390：孤儿人格接到新卡时，把旧卡 id 的幕后手记、对话记忆一起改挂。 */
  onRemapCharacterId?: (oldId: string, newId: string) => void
  /** v408 记忆健康：清理重复 / 孤儿 / 撤销。 */
  memoryCleanup?: MemoryCleanupControls
  memoryEntries: LongMemoryMap
  identity: { name: string; description: string; avatar?: string }
  /** Main chat's current channel (the default for every persona). */
  api: ApiChannel
  apiChannels: ApiChannel[]
  /** The memory API chosen in 设置 → 长记忆 (may be incomplete; then the persona's own channel is used). */
  memoryApiFor: (characterId: string) => ApiConfig
  temperature: number
  topP: number
  maxTokens: number
  streaming: boolean
  memoryLength: number
  /** v251：最近原文 token 上限（App 读 weijing.historyTokenBudget，默认 8200）。 */
  historyTokenBudget?: number
  /** Same global worldbook as the main story chat. */
  globalWorldbook?: string
  storyProjects?: StoryProject[]
  onBack: () => void
  appearanceControls: PersonaAppearanceControls
  /** v207：当前人格生效的主题 mode（画布上的 theme-* 类），消息按主聊天同一规则排。 */
  themeMode?: string
  /** v207：「显示与回复」里的气泡 / 平铺，和主聊天一致。 */
  chatLayout?: 'bubble' | 'flat'
}

type View = 'chat' | 'manage' | 'memory'
const EMPTY_MESSAGES: PersonaMessage[] = []

/**
 * iPhone sometimes swallows the first tap on a button while the keyboard is up.
 * Fire on pointerup for touch and ignore the click that follows it.
 */
/** v208 输入框高度：16px × 1.4 行高 + 上下 12px 内边距；1 行 ≈ 34px，6 行 ≈ 147px。 */
const PERSONA_COMPOSER_MIN = 34
const PERSONA_COMPOSER_MAX = 147

function useOneTap() {
  const suppressUntil = useRef(0)
  return (action: () => void) => ({
    onPointerUp: (event: React.PointerEvent) => {
      if (event.pointerType !== 'touch') return
      event.preventDefault()
      suppressUntil.current = Date.now() + 500
      action()
    },
    onClick: () => {
      if (Date.now() < suppressUntil.current) return
      action()
    },
  })
}

function timeLabel(at: number) {
  if (!at) return ''
  const date = new Date(at)
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  if (date.toDateString() === now.toDateString()) return `${pad(date.getHours())}:${pad(date.getMinutes())}`
  return `${date.getMonth() + 1}/${date.getDate()}`
}

function messagePreview(message: PersonaMessage) {
  const text = (message.role === 'user' ? message.text : personaReplyText(message.text)).replace(/\s+/g, ' ').trim()
  if (text) return text.slice(0, 40)
  if (message.attachments?.length) return `[文件：${message.attachments.map((item) => item.name).join('、')}]`.slice(0, 40)
  if (message.images?.length) return `[图片 × ${message.images.length}]`
  return '等待正文'
}

/** Channel + model for one persona (same fields as the main chat's member API binding). */
function PersonaModelPicker({ persona, channels, mainApi, onChange, onFocus, followLabel }: { persona: Pick<PersonaWindow, 'id' | 'apiChannelId' | 'modelName'>; channels: ApiChannel[]; mainApi: ApiChannel; onChange: (patch: { apiChannelId?: string; modelName?: string }) => void; onFocus: (event: React.FocusEvent<HTMLElement>) => void; followLabel?: string }) {
  const listId = useId()
  const tap = useOneTap()
  const follows = !persona.apiChannelId || !channels.some((item) => item.id === persona.apiChannelId)
  const channel = follows ? mainApi : channels.find((item) => item.id === persona.apiChannelId) || mainApi
  // v229：切渠道时直接显示该渠道上次获取的模型列表（与主聊天、API 渠道页共用缓存），获取模型仍可刷新。
  const [models, setModels] = useState<ApiModel[]>(() => readCachedModels(channel.id))
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    const cached = readCachedModels(channel.id)
    setModels(cached)
    setMessage(cached.length ? `已获取 ${cached.length} 个模型` : '')
  }, [channel.id])
  const pickModel = (modelName: string | undefined) => {
    savePickedModel(persona.id, channel.id, modelName)
    onChange({ apiChannelId: persona.apiChannelId, modelName })
  }
  const switchChannel = (nextId: string) => {
    if (!follows) savePickedModel(persona.id, channel.id, persona.modelName)
    onChange(nextId ? { apiChannelId: nextId, modelName: readPickedModel(persona.id, nextId) } : { apiChannelId: undefined, modelName: undefined })
  }
  const load = async () => {
    setLoading(true)
    setMessage('正在获取模型…')
    try {
      const next = await fetchApiModels(channel)
      saveCachedModels(channel.id, next)
      setModels(next.length ? next : readCachedModels(channel.id))
      setMessage(next.length ? `已获取 ${next.length} 个模型` : '接口没有返回可用模型，可手动填写。')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '获取模型失败，可手动填写。')
    } finally { setLoading(false) }
  }
  return <div className="member-api-binding persona-model-picker">
    <label><span>回复渠道</span><select value={follows ? '' : channel.id} onChange={(event) => switchChannel(event.target.value)}><option value="">{followLabel || '跟随主聊天'}（{mainApi.name}）</option><ChannelOptions channels={channels} renderLabel={(item) => item.name} /></select></label>
    {!follows && <label><span>回复模型</span><div className="member-model-field"><input list={listId} value={persona.modelName || ''} onFocus={onFocus} onChange={(event) => pickModel(event.target.value || undefined)} placeholder={channel.modelName || '手动填写模型名称'} autoCapitalize="none" autoCorrect="off" /><button type="button" {...tap(() => { void load() })} disabled={loading}>{loading ? '获取中…' : '获取模型'}</button></div></label>}
    <datalist id={listId}>{models.map((model) => <option value={model.id} key={model.id} />)}</datalist>
    {!follows && models.length > 0 && <label><span>模型列表</span><select value={models.some((model) => model.id === persona.modelName) ? persona.modelName : ''} onChange={(event) => { if (event.target.value) pickModel(event.target.value) }}><option value="">从 {models.length} 个模型中选择</option>{models.map((model) => <option value={model.id} key={model.id}>{model.id}</option>)}</select></label>}
    {message && <small className="member-model-message">{message}</small>}
  </div>
}

/** v207：他点的歌。点一下放；歌单里没有就导入（导入后歌名对得上会直接放）。 */
function PersonaSongChip({ title, tap }: { title: string; tap: ReturnType<typeof useOneTap> }) {
  const tracks = useMusicStore((music) => music.tracks)
  const blockedId = useMusicStore((music) => music.autoplayBlockedId)
  const playingId = useMusicStore((music) => (music.now?.playing ? music.activeId : ''))
  const track = findTrackByTitle(tracks, title)
  const action = () => {
    const music = useMusicStore.getState()
    if (track) { if (!(music.activeId === track.id && music.now?.playing)) music.requestPlay(track.id) }
    else music.requestImport(title, '')
  }
  const hint = !track ? '· 点这里导入' : blockedId === track.id ? '· 点一下播放' : playingId === track.id ? '· 正在放' : ''
  return <button type="button" className={`persona-song-chip${!track ? ' missing' : ''}${track && playingId === track.id ? ' playing' : ''}`} aria-label={track ? `播放《${title}》` : `导入《${title}》`} {...tap(action)}>🎵 他点了《{title}》{hint && <em>{hint}</em>}</button>
}

const isTouchDevice = () => typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches

export default function PersonaWindowPage(props: Props) {
  const { characters, conversations, memoryEntries, identity, onBack } = props
  const hydrated = usePersonaHydrated()
  const state = usePersonaState()
  const runtime = useSyncExternalStore(subscribePersonaRuntime, getPersonaRuntime, getPersonaRuntime)
  useEffect(() => { void hydratePersonaStore() }, [])

  const enabled = state.personas.filter((item) => item.enabled && characters.some((character) => character.id === item.characterId))
  // v389：卡被删了、但对话和记忆还在的人格
  const orphanPersonas = state.personas.filter((item) => !characters.some((character) => character.id === item.characterId) && (item.threads.some((thread) => thread.messages.length > 0) || item.memories.length > 0))
  const [orphanPick, setOrphanPick] = useState<Record<string, string>>({})
  const active = enabled.find((item) => item.id === state.activeId) || enabled[0]
  const activeCharacter = active ? characters.find((character) => character.id === active.characterId) : undefined
  const [view, setView] = useState<View>(() => 'chat')
  // 从设置页进记忆/管理时记住，返回键要回到设置页而不是直接回聊天
  const [viewReturn, setViewReturn] = useState<'settings' | null>(null)
  const [switcherOpen, setSwitcherOpen] = useState(false)
  // v267：进人格窗口先到 TA 的小主页；点「继续聊天」才进对话。
  const [homeOpen, setHomeOpen] = useState(true)
  // v233：输入框 ＋ 菜单（图片或文件 / 礼物）和礼物图鉴
  const [plusOpen, setPlusOpen] = useState(false)
  const [giftSheetOpen, setGiftSheetOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [settingsPanel, setSettingsPanel] = useState<PersonaSettingsPanel>('home')
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null)
  const [libraryOpen, setLibraryOpen] = useState<boolean | null>(null)
  const [pendingImages, setPendingImages] = useState<ChatImage[]>([])
  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachment[]>([])
  const [imageBusy, setImageBusy] = useState(false)
  const [attachmentBusy, setAttachmentBusy] = useState(false)
  const [viewerImage, setViewerImage] = useState<{ images: ChatImage[]; index: number } | null>(null)
  const [menuMessageId, setMenuMessageId] = useState<number | null>(null)
  // v247：TA 的消息可直接改写（大编辑框，和主聊天「模型消息 · 编辑改写」同一套样式）。
  const [replyEditor, setReplyEditor] = useState<{ personaId: string; threadId: string; messageId: number; text: string } | null>(null)
  const replyEditorHeight = useMessageEditorHeight(Boolean(replyEditor))
  const [editingMessageId, setEditingMessageId] = useState<number | null>(null)
  const [quoteDraft, setQuoteDraft] = useState<{ messageId: number; author: string; text: string } | null>(null)
  const [windowAnchors, setWindowAnchors] = useState<Record<string, number | null>>({})
  const [libraryQuery, setLibraryQuery] = useState('')
  const [pastLifeOpen, setPastLifeOpen] = useState(false)
  const [requestOpen, setRequestOpen] = useState(false)
  const [memoryUiNotice, setMemoryUiNotice] = useState('')
  const [memoryLimit, setMemoryLimit] = useState(30)
  // v234：群聊 @ 选择器（输入 @ 时弹出）
  const [mentionOpen, setMentionOpen] = useState(false)
  const periodLog = usePeriodLog()
  const lifePeople = usePeople()
  const spritePrefs = useSpriteState()
  // 主聊天同款小圆钮：↑ 离顶部超 280px 才出现（回顶部），↓ 离底部超 280px 才出现（跳最新）
  const listRef = useRef<HTMLDivElement>(null)
  const [personaJump, setPersonaJump] = useState({ up: false, down: false, visible: false })
  const personaJumpHideTimer = useRef<number | null>(null)
  const pokePersonaJump = () => {
    const list = listRef.current
    if (!list) return
    // 输入框聚焦（键盘打开）时不打扰
    if (textareaRef.current && document.activeElement === textareaRef.current) {
      setPersonaJump((current) => ({ ...current, visible: false }))
      if (personaJumpHideTimer.current) window.clearTimeout(personaJumpHideTimer.current)
      return
    }
    const distanceToBottom = list.scrollHeight - list.scrollTop - list.clientHeight
    const next = { up: list.scrollTop > 280, down: distanceToBottom > 280 }
    const visible = next.up || next.down
    setPersonaJump({ ...next, visible })
    if (personaJumpHideTimer.current) window.clearTimeout(personaJumpHideTimer.current)
    if (visible) personaJumpHideTimer.current = window.setTimeout(() => { personaJumpHideTimer.current = null; setPersonaJump((current) => ({ ...current, visible: false })) }, 3000)
  }
  useEffect(() => () => { if (personaJumpHideTimer.current) window.clearTimeout(personaJumpHideTimer.current) }, [])
  const composerRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const attachmentInputRef = useRef<HTMLInputElement>(null)
  // v215：进人格窗口时顺手刷新定位天气（她在小手机开过才取）。
  useEffect(() => { void refreshPhoneWeatherIfEnabled() }, [])
  const settingsRef = useRef<HTMLElement>(null)
  const stickRef = useRef(true)
  const prependRef = useRef<{ height: number; top: number } | null>(null)
  const tap = useOneTap()
  const trackCount = useMusicStore((music) => music.tracks.length)
  const setMusicSheetOpen = useMusicStore((music) => music.setSheetOpen)
  const nowPlayingTitle = useMusicStore((music) => (music.now?.playing ? music.tracks.find((track) => track.id === music.activeId)?.name || '' : ''))

  const thread = active ? activeThread(active) : undefined
  const threadId = thread?.id || ''
  const [draft, setDraft] = useScopedDraft(draftScopeKey('persona', threadId || active?.id || ''))
  const generating = Boolean(thread && runtime.generating[thread.id])
  // v261：TA 暂停这扇窗口时，每 30 秒刷新一下剩余时间，到点自动恢复。
  const [agencyTick, setAgencyTick] = useState(0)
  const pausedNow = Boolean(active?.pauseEnabled && thread && pauseActive(thread.pause, Date.now() + agencyTick * 0))
  const bodyOn = active?.bodyStateEnabled === true
  // v271：状态栏那句话只在他换新一句时亮约 6 秒，随后淡出，只留两条小进度；全句仍在「TA 的小天地」里
  const statusNote = bodyOn ? currentBody(active?.bodyState).note || '' : ''
  const [noteShown, setNoteShown] = useState('')
  const seenNoteRef = useRef<string | null>(null)
  useEffect(() => {
    if (seenNoteRef.current === null) { seenNoteRef.current = statusNote; return }
    if (!statusNote || statusNote === seenNoteRef.current) return
    seenNoteRef.current = statusNote
    setNoteShown(statusNote)
    const timer = window.setTimeout(() => setNoteShown(''), 6000)
    return () => window.clearTimeout(timer)
  }, [statusNote])
  useEffect(() => {
    if (!pausedNow && !bodyOn) return
    const timer = window.setInterval(() => setAgencyTick((value) => value + 1), pausedNow ? 30_000 : 60_000)
    return () => window.clearInterval(timer)
  }, [pausedNow, bodyOn])
  const error = thread ? runtime.errors[thread.id] || '' : ''
  const notice = active ? runtime.notices[active.id] || '' : ''
  // v232：「👥 记进人物档案：X」轻提示，3 秒后自己收起。
  const peopleToast = active ? runtime.peopleToasts[active.id] : undefined
  const activeIdForToast = active?.id || ''
  useEffect(() => {
    if (!peopleToast || !activeIdForToast) return
    const timer = window.setTimeout(() => dismissPeopleToast(activeIdForToast), 3200)
    return () => window.clearTimeout(timer)
  }, [peopleToast, activeIdForToast])
  const messages = thread?.messages ?? EMPTY_MESSAGES
  const windowStart = resolveChatWindowStart(messages, thread ? windowAnchors[thread.id] : null)
  const earlierCount = earlierChatMessageCount(windowStart)
  const rendered = windowStart > 0 ? messages.slice(windowStart) : messages
  const mentionNames = groupMentionNames(activeCharacter?.name || '', (active?.guests || []).map((guest) => resolveGuest(guest, characters)))
  const tasks = thread?.tasks || []
  // v234 临时群聊：在场客人（空 = 只有主人格，界面与以前一样）
  const guestsHere = active && thread ? presentGuests(active, thread, characters) : []
  const groupOn = guestsHere.length > 0
  const activeTasks = tasks.filter(taskIsActive)
  // 滚轮初次出现时也开始 3 秒隐入计时
  const hasMessages = messages.length > 0
  useEffect(() => { if (hasMessages) pokePersonaJump() }, [hasMessages])
  const tasksByMessage = new Map<number, typeof tasks>()
  for (const task of tasks) if (task.sourceMessageId !== undefined) tasksByMessage.set(task.sourceMessageId, [...(tasksByMessage.get(task.sourceMessageId) || []), task])

  const depsFor = (characterId: string): PersonaRuntimeDeps | null => {
    // Always the live, full card from the character library (description, personality, lore…).
    const character = characters.find((item) => item.id === characterId)
    if (!character) return null
    const persona = state.personas.find((item) => item.characterId === characterId)
    const chatApi = resolvePersonaApi(persona, props.apiChannels, props.api)
    return {
      character,
      user: { name: identity.name, description: identity.description },
      api: chatApi,
      // v286：群聊里客人用自己选的渠道和模型；没选 = 跟 TA 同一个。
      guestApi: (guestId) => { const guest = persona?.guests?.find((item) => item.id === guestId); return guest?.apiChannelId ? resolvePersonaApi(guest, props.apiChannels, chatApi) : chatApi },
      memoryApi: personaMemoryApi(props.memoryApiFor(characterId), chatApi),
      temperature: props.temperature,
      topP: props.topP,
      maxTokens: props.maxTokens,
      streaming: props.streaming,
      memoryLength: props.memoryLength,
      historyTokenBudget: props.historyTokenBudget ?? HISTORY_TOKEN_BUDGET,
      // Read-only snapshot of this character's phone/story life, built per request.
      pastLife: () => collectPastLifeMemory({ character, characters, conversations, memoryEntries, userName: identity.name, boundGroupIds: persona?.boundGroupIds, boundConversationIds: persona?.boundConversationIds }),
      // v365：人格级通道摘要（打通三处）——小手机戏外日常 + 长剧情幕后手记里属于这个人格的记忆；
      // 独立窗口自己的长期记忆不重复带（它已在锁定/核心层）。
      channelDigest: (options) => buildPersonaChannelDigest(characterId, {
        personas: state.personas.map((item) => ({ id: item.characterId, name: characters.find((entry) => entry.id === item.characterId)?.name || '', memories: item.memories })),
        conversations, memoryEntries, phoneDiary: readPhoneDiary(),
      }, ['persona-window', ...(options?.excludeSources || [])]),
      guestPastLife: (characterId, boundStoryIds) => { const guest = characters.find((item) => item.id === characterId); return guest ? collectPastLifeMemory({ character: guest, characters, conversations, memoryEntries, userName: identity.name, boundConversationIds: boundStoryIds ? [...boundStoryIds] : [] }) : '' },
      freshFeed: (cursor) => collectFreshFeed({ character, characters, conversations, userName: identity.name, boundGroupIds: persona?.boundGroupIds, boundConversationIds: persona?.boundConversationIds, cursor }),
      globalWorldbook: props.globalWorldbook || '',
      setting: () => buildPersonaSetting({ character, characters, conversations, storyProjects: props.storyProjects || [] }),
      songList: () => useMusicStore.getState().tracks.map((track) => track.name),
      nowPlaying: () => { const music = useMusicStore.getState(); return buildNowPlayingNote(music.now, music.lyrics, music.lyricIndex) },
      period: () => periodTurnNote(periodStore.read(), localToday(), identity.name),
      people: (texts) => peopleTurnNote(peopleStore.read(), texts, localToday()),
      // v232：TA 自己建档、自己补充（她最近两条消息里出现过的名字才写）。
      peopleSelfRecord: () => peopleStore.read().selfRecord,
      recordPeople: (tags, userTexts, source) => {
        let saved: string[] = []
        peopleStore.set((current) => { const applied = applyPersonTags(current, tags, { userTexts, source, today: localToday(), exclude: [character.name, identity.name, ...characters.map((item) => item.name)] }); saved = applied.saved; return applied.saved.length ? applied.state : current })
        return saved
      },
      undoPeople: (source) => peopleStore.set((current) => undoPersonTags(current, source)),
      // v234：客人是角色卡时实时读卡。
      characters,
      // v236：语义召回（设置 → API 连接 → 语义召回）开着就先按意思找；关着/失败自动回退到线索 + 关键词。
      semanticRecall: semanticRecallForPersona,
      realWorld: () => { const closing = '这是你们此刻真实的时间、地点与天气；聊天时自然地顺着它（很晚了可以催睡、下雨会提醒带伞），不用每条都提，也不要编造别的时间、地点或天气。'; try { return buildPhoneRealWorldNote(new Date(), JSON.parse(localStorage.getItem('weijing.phoneWeather') || 'null'), closing) } catch { return buildPhoneRealWorldNote(new Date(), null, closing) } },
    }
  }
  // v297 手机推送：切到后台时把当前人格的系统提示和最近聊天交给推送服务器，TA 主动来找你时用。
  const pushBuilderRef = useRef<() => PushContextValue | null>(() => null)
  pushBuilderRef.current = () => {
    if (!active || !thread) return null
    const deps = depsFor(active.characterId)
    if (!deps) return null
    const plan = planPersonaRequest(active, thread.messages, deps, thread)
    const request = plan.messages
    const first = request.find((item) => item.role === 'system')
    const system = typeof first?.content === 'string' ? first.content : Array.isArray(first?.content) ? first.content.map((part) => ('text' in part && typeof part.text === 'string' ? part.text : '')).join('\n') : ''
    const name = deps.character.name
    // v371：近况每句带〔绝对时间〕、标出他主动发的（推送服务那边才知道她上一条是多久前）
    const timed = thread.messages.map((item) => ({ role: item.role, text: item.text, createdAt: item.createdAt, images: item.images, proactive: Boolean(item.proactiveSource) }))
    const recent = wakeTimedRecent(timed, { me: identity.name || '她', ai: name })
    return { name, personaId: active.id, threadId: thread.id, system, recent, wake: buildWakePackage({ system: plan.wake.system, memory: plan.wake.memory, messages: timed, userName: identity.name }) }
  }
  useEffect(() => {
    registerPushContext(() => pushBuilderRef.current(), characters.map((item) => [item.id, item.name] as [string, string]))
  }, [characters])

  // v208：输入框随内容长高（同主聊天 composer）：1 行起，约 6 行封顶后内部滚动；发送清空后缩回。
  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(Math.max(textarea.scrollHeight, PERSONA_COMPOSER_MIN), PERSONA_COMPOSER_MAX)}px`
  }, [draft, view, threadId])

  // Keep the newest message in view while she is at the bottom (new replies, streaming).
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list || view !== 'chat') return
    const prepend = prependRef.current
    if (prepend) {
      prependRef.current = null
      list.scrollTop = prepend.top + (list.scrollHeight - prepend.height)
      return
    }
    if (stickRef.current) {
      // 独立窗口用真实 tail 元素承担 composer clearance；只写 scrollTop 在 iOS
      // flex 滚动容器里可能仍把最后一段留在输入框下面，尤其是流式正文持续变高时。
      const alignLatest = () => {
        if (!stickRef.current || !list.isConnected) return
        list.scrollTop = resolvePersonaLatestScrollTop(true, list.scrollHeight, list.clientHeight) ?? list.scrollTop
        list.querySelector<HTMLElement>('.persona-list-tail')?.scrollIntoView({ block: 'end', inline: 'nearest', behavior: 'auto' })
        list.scrollTop = resolvePersonaLatestScrollTop(true, list.scrollHeight, list.clientHeight) ?? list.scrollTop
      }
      alignLatest()
      const frame = window.requestAnimationFrame(alignLatest)
      return () => window.cancelAnimationFrame(frame)
    }
  }, [messages, view, threadId, homeOpen])

  // v269：从 TA 的主页进聊天，消息列表是新挂上的——直接落到最新一条（图片晚加载再补一次）。
  useLayoutEffect(() => {
    if (homeOpen) return
    stickRef.current = true
    const toBottom = () => { const list = listRef.current; if (list && stickRef.current) list.scrollTop = list.scrollHeight }
    toBottom()
    const frame = requestAnimationFrame(toBottom)
    const late = window.setTimeout(toBottom, 260)
    return () => { cancelAnimationFrame(frame); window.clearTimeout(late) }
  }, [homeOpen])

  useEffect(() => { stickRef.current = true; setPersonaJump({ up: false, down: false, visible: false }) }, [threadId])
  useEffect(() => { setMemoryLimit(30) }, [active?.id])

  // The drawer is an input-bearing layer: give it the app height like other 惟境 sheets.
  useEffect(() => {
    if (!drawerOpen && !sidebarOpen) return
    const applyAppHeight = (window as Window & { __weijingApplyAppHeight?: () => void }).__weijingApplyAppHeight
    applyAppHeight?.()
    const previousFocus = document.activeElement as HTMLElement | null
    const focusable = () => Array.from(settingsRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary') || [])
    focusable()[0]?.focus({ preventScroll: true })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setDrawerOpen(false); setSidebarOpen(false); setRenaming(null); return }
      if (event.key !== 'Tab') return
      const controls = focusable()
      const first = controls[0], last = controls[controls.length - 1]
      if (!first || !last) return
      if (event.shiftKey && (document.activeElement === first || !settingsRef.current?.contains(document.activeElement))) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && (document.activeElement === last || !settingsRef.current?.contains(document.activeElement))) { event.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => { window.removeEventListener('keydown', onKeyDown); if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true }) }
  }, [drawerOpen, sidebarOpen])

  const chatMounted = Boolean(active && activeCharacter)
  // Composer clearance and iOS keyboard pinning (same rules as the main chat).
  useEffect(() => {
    if (view !== 'chat') return
    const list = listRef.current
    const composer = composerRef.current
    if (!list) return
    const pageElement = list.closest<HTMLElement>('.chat-page')
    const pin = createKeyboardScrollPin(() => listRef.current, {
      now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
      requestAnimationFrame: (callback) => window.requestAnimationFrame(callback),
      setTimeout: (callback, ms) => window.setTimeout(callback, ms),
    })
    const sync = () => {
      if (!composer) return
      const composerRect = composer.getBoundingClientRect()
      const pageRect = pageElement?.getBoundingClientRect()
      const clearance = pageRect ? composerTailHeight(pageRect, composerRect) : Math.max(122, Math.ceil(composerRect.height) + 42)
      list.style.setProperty('--composer-clearance', `${clearance}px`)
      const page = composer.closest<HTMLElement>('.persona-window-page')
      // v353：列表底可能比页面底更靠下（iOS 键盘升起时页面高度先缩、列表后缩），垫子高度按两者里更靠下的那条算，最后一行才不会躲在输入框后面。
      if (page) {
        const listBottom = list.getBoundingClientRect().bottom
        const bottom = Math.max(page.getBoundingClientRect().bottom, listBottom)
        page.style.setProperty('--persona-scroll-bottom', `${Math.max(0, Math.ceil(bottom - composer.getBoundingClientRect().top)) + 12}px`)
      }
    }
    let focusPinLive = false
    const focusTimers: number[] = []
    const arm = () => { pin.arm() }
    const repin = () => { sync(); if (pin.pin() && focusPinLive) listRef.current?.querySelector('.persona-list-tail')?.scrollIntoView({ block: 'end', inline: 'nearest', behavior: 'auto' }) }
    // v305：点输入框 = 要回最新那条。直接钉到底，并在键盘动画期间多补几次（iOS 的 resize 常常来得晚）。
    const focusLatest = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLTextAreaElement)) { arm(); return }
      stickRef.current = true
      focusPinLive = true
      // v307：同主聊天——iOS 的 flex 滚动容器 scrollHeight 会慢一帧，光算 scrollTop 会停在半路；让末尾垫子自己 scrollIntoView。
      const toTail = () => { if (!focusPinLive) return; sync(); stickRef.current = true; pin.armStuck(); pin.pin(); listRef.current?.querySelector('.persona-list-tail')?.scrollIntoView({ block: 'end', inline: 'nearest', behavior: 'auto' }) }
      toTail()
      window.requestAnimationFrame(toTail)
      // v351：带壁纸/磨砂气泡的主题（如月光珍珠）iOS 键盘动画后布局更晚才稳定——多补几次，并在键盘升起的 1.6 秒内跟着 visualViewport 一起钉。
      for (const delay of [180, 420, 700, 1000, 1400, 1900]) focusTimers.push(window.setTimeout(toTail, delay))
      const vv = window.visualViewport
      if (vv) {
        const follow = () => { toTail(); window.requestAnimationFrame(toTail) }
        vv.addEventListener('resize', follow)
        vv.addEventListener('scroll', follow)
        focusTimers.push(window.setTimeout(() => { vv.removeEventListener('resize', follow); vv.removeEventListener('scroll', follow) }, 1600))
      }
    }
    const release = () => { focusPinLive = false; pin.release() }
    const composerObserver = composer && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null
    const listObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(repin) : null
    const pageObserver = pageElement && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(repin) : null
    if (composer) composerObserver?.observe(composer)
    listObserver?.observe(list)
    if (pageElement) pageObserver?.observe(pageElement)
    sync()
    const applyAppHeight = (window as Window & { __weijingApplyAppHeight?: () => void }).__weijingApplyAppHeight
    applyAppHeight?.()
    window.addEventListener(VIEWPORT_WILL_CHANGE_EVENT, arm)
    window.addEventListener(VIEWPORT_CHANGE_EVENT, repin)
    composer?.addEventListener('focusin', focusLatest)
    list.addEventListener('touchstart', release, { passive: true })
    return () => {
      focusPinLive = false
      focusTimers.forEach((timer) => window.clearTimeout(timer))
      composerObserver?.disconnect()
      listObserver?.disconnect()
      pageObserver?.disconnect()
      window.removeEventListener(VIEWPORT_WILL_CHANGE_EVENT, arm)
      window.removeEventListener(VIEWPORT_CHANGE_EVENT, repin)
      composer?.removeEventListener('focusin', focusLatest)
      list.removeEventListener('touchstart', release)
      list.style.removeProperty('--composer-clearance')
    }
    // v356：她先看到角色主页（homeOpen）或“正在读取”，那时列表/输入框还没挂上，这个 effect 会直接 return；
    // 以前依赖里没有 homeOpen/hydrated，进聊天后不再重跑——输入框聚焦钉底、垫子高度全都没装上，就是“压字”的根因。
  }, [view, threadId, homeOpen, drawerOpen, hydrated, chatMounted])

  const onScroll = () => {
    const list = listRef.current
    if (!list) return
    stickRef.current = list.scrollHeight - list.scrollTop - list.clientHeight <= 96
    pokePersonaJump()
  }

  const scrollChat = (target: 'top' | 'up' | 'down' | 'bottom' | number) => {
    const list = listRef.current
    if (!list) return
    const extent = Math.max(0, list.scrollHeight - list.clientHeight)
    const top = typeof target === 'number' ? extent * target / 100 : target === 'top' ? 0 : target === 'bottom' ? extent : list.scrollTop + (target === 'up' ? -1 : 1) * list.clientHeight * .8
    stickRef.current = target === 'bottom' || (typeof target === 'number' && target === 100)
    if (target === 'top' && earlierCount > 0 && list.scrollTop <= 10) { loadEarlier(); return }
    list.scrollTo({ top: Math.max(0, Math.min(extent, top)), behavior: 'auto' })
    onScroll()
  }

  const loadEarlier = () => {
    const list = listRef.current
    if (!thread || !list) return
    prependRef.current = { height: list.scrollHeight, top: list.scrollTop }
    setWindowAnchors((current) => ({ ...current, [thread.id]: earlierChatWindowAnchor(messages, windowStart, CHAT_RENDER_WINDOW) }))
  }

  // v261：申请看隐私室的某一篇——作为应用事件发一轮，TA 决定给不给。
  const askRoomNote = (note: PersonaPrivateNote) => {
    if (!active || !activeCharacter || !thread || generating) return
    const deps = depsFor(active.characterId)
    if (!deps) return
    setDrawerOpen(false)
    stickRef.current = true
    void generatePersonaReply(active.id, deps, { threadId: thread.id, appEvent: { text: roomAskEvent(note, identity.name), roomAskId: note.id } })
  }
  // v318：感知互动也在人格窗口里生效：长按、吹气、摇晃作为应用事件发一轮，TA 自然回应。
  const senseStateRef = useRef({ lastReactionAt: 0, replyBusy: false })
  useEffect(() => {
    const onSense = (event: Event) => {
      const bundle = (event as CustomEvent<SensorEventBundle>).detail
      if (view !== 'chat' || !active || !thread) return
      senseStateRef.current.replyBusy = Boolean(generating)
      if (!acceptSensorBundle(bundle, senseStateRef.current)) return
      const deps = depsFor(active.characterId)
      if (!deps) return
      const labels = bundle.events.map((item) => labelForEvent(item)).join('、')
      stickRef.current = true
      void generatePersonaReply(active.id, deps, { threadId: thread.id, appEvent: { text: `【应用事件，不是用户打字】${labels}。${SENSOR_PROMPT}` } })
    }
    window.addEventListener(PERSONA_SENSE_EVENT, onSense)
    return () => window.removeEventListener(PERSONA_SENSE_EVENT, onSense)
  })
  const send = () => {
    if (!active || !activeCharacter || !thread) return
    if (generating) { stopPersonaReply(thread.id); return }
    const text = draft.trim()
    if (!text && !pendingImages.length && !pendingAttachments.length) return
    if (imageBusy || attachmentBusy) return
    const deps = depsFor(active.characterId)
    if (!deps) return
    setDraft('')
    const images = pendingImages
    const attachments = pendingAttachments
    setPendingImages([])
    setPendingAttachments([])
    // 编辑重发：先删掉原消息，避免重复
    const editingId = editingMessageId
    setEditingMessageId(null)
    if (editingId !== null) {
      setPersonaState((current) => deletePersonaMessage(current, active.id, thread.id, editingId))
    }
    const quote = quoteDraft
    setQuoteDraft(null)
    stickRef.current = true
    setWindowAnchors((current) => ({ ...current, [thread.id]: null }))
    if (isTouchDevice()) textareaRef.current?.blur()
    void generatePersonaReply(active.id, deps, { text, images, attachments, threadId: thread.id, ...(quote ? { quote } : {}) })
  }

  // v233：她送礼物——作为她的一条消息（礼物卡）发出；草稿、待发图片不动。
  const sendGift = (gift: PersonaGiftEvent) => {
    if (!active || !thread || generating) return
    const deps = depsFor(active.characterId)
    if (!deps) return
    setGiftSheetOpen(false)
    stickRef.current = true
    setWindowAnchors((current) => ({ ...current, [thread.id]: null }))
    void generatePersonaReply(active.id, deps, { gift, threadId: thread.id })
  }
  const requestGift = () => {
    if (!active || !thread || generating) return
    const deps = depsFor(active.characterId)
    if (!deps) return
    setGiftSheetOpen(false)
    stickRef.current = true
    setWindowAnchors((current) => ({ ...current, [thread.id]: null }))
    void generatePersonaReply(active.id, deps, { text: PERSONA_GIFT_REQUEST_TEXT, threadId: thread.id })
  }
  const saveGift = (gift: PersonaGift) => { if (active) setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, customGifts: addPersonaGift(item.customGifts, gift) }))) }
  const removeGift = (id: string) => { if (active) setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, customGifts: removePersonaGift(item.customGifts, id) }))) }

  const letThemSpeak = () => {
    if (!active || generating) return
    const deps = depsFor(active.characterId)
    if (!deps) return
    stickRef.current = true
    void generatePersonaReply(active.id, deps, { threadId })
  }

  const regenerate = () => {
    if (!active || generating) return
    const deps = depsFor(active.characterId)
    if (deps) void generatePersonaReply(active.id, deps, { regenerate: true, threadId })
  }

  const taskReact = (id: string) => {
    if (!active || generating) return
    const deps = depsFor(active.characterId)
    if (deps) void generatePersonaReply(active.id, deps, { threadId, taskCompletionId: id })
  }
  const taskAction = (id: string, action: 'done' | 'cancel') => {
    if (!active) return
    setPersonaState((current) => updatePersonaThread(current, active.id, threadId, (item) => ({ ...item, tasks: updatePersonaTask(item.tasks || [], id, action) })))
    if (action === 'done') taskReact(id)
  }

  const resend = (message: PersonaMessage) => {
    if (!active || generating || message.role !== 'user' || (!message.text.trim() && !message.images?.length && !message.attachments?.length && !message.gift)) return
    const deps = depsFor(active.characterId)
    if (!deps) return
    setMenuMessageId(null)
    stickRef.current = true
    setWindowAnchors((current) => ({ ...current, [threadId]: null }))
    void generatePersonaReply(active.id, deps, { text: message.text, images: message.images, attachments: message.attachments, ...(message.gift ? { gift: { ...message.gift, createdAt: Date.now() } } : {}), threadId })
  }

  const editForResend = (message: PersonaMessage) => {
    if ((draft.trim() || pendingImages.length || pendingAttachments.length) && !window.confirm('输入框里已有未发送的内容，要替换成这条消息吗？')) return
    setDraft(message.text)
    setPendingImages(message.images ? [...message.images] : [])
    setPendingAttachments(message.attachments ? [...message.attachments] : [])
    setEditingMessageId(message.id)
    setMenuMessageId(null)
    textareaRef.current?.focus({ preventScroll: true })
  }

  const addFiles = async (files: FileList | null) => {
    const list = Array.from(files || [])
    if (!list.length || !active) return
    const imageFiles = list.filter((file) => !isReadableAttachment(file)).slice(0, Math.max(0, CHAT_IMAGE_LIMIT - pendingImages.length))
    const documentFiles = list.filter(isReadableAttachment).slice(0, Math.max(0, CHAT_ATTACHMENT_LIMIT - pendingAttachments.length))
    if (!imageFiles.length && !documentFiles.length) return
    setImageBusy(imageFiles.length > 0)
    setAttachmentBusy(documentFiles.length > 0)
    try {
      const images: ChatImage[] = []
      const attachments: ChatAttachment[] = []
      for (const file of imageFiles) images.push(await prepareChatImage(file))
      for (const file of documentFiles) attachments.push(await prepareChatAttachment(file))
      if (images.length) setPendingImages((current) => [...current, ...images].slice(0, CHAT_IMAGE_LIMIT))
      if (attachments.length) setPendingAttachments((current) => [...current, ...attachments].slice(0, CHAT_ATTACHMENT_LIMIT))
    } catch (problem) {
      setPersonaError(threadId, problem instanceof Error ? problem.message : '文件处理失败，换一个试试。')
    } finally {
      setImageBusy(false)
      setAttachmentBusy(false)
    }
  }

  const choosePersona = (id: string) => {
    setPersonaState((current) => switchPersona(current, id))
    setSwitcherOpen(false)
    setDrawerOpen(false)
    setSidebarOpen(false)
    setMenuMessageId(null)
    setPendingImages([])
    setPendingAttachments([])
    setView('chat')
  }

  const chooseThread = (id: string) => {
    if (!active) return
    setPersonaState((current) => switchPersonaThread(current, active.id, id))
    setDrawerOpen(false)
    setSidebarOpen(false)
    setView('chat')
    setMenuMessageId(null)
    setPendingImages([])
    setPendingAttachments([])
    setRenaming(null)
  }

  const togglePastLife = () => { if (active) setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, pastLifeEnabled: item.pastLifeEnabled === false }))) }

  const updateActiveMemories = (transform: (entries: PersonaMemoryEntry[]) => PersonaMemoryEntry[]) => {
    if (!active) return
    const memories = transform(active.memories)
    if (!canLockPersonaMemory(memories)) { setMemoryUiNotice(`锁定层最多 12 条、合计 ${PERSONA_LOCKED_BUDGET} 字；请先精简内容或取消部分锁定。`); return }
    setMemoryUiNotice('')
    setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, memories })))
  }
  // v365：第 3 条纠正连锁——这里改/删一条独立窗口记忆，小手机和幕后手记里对不上的旧版只记待确认，不自动改、不自动删。
  const cascadePersonaChange = (entry: PersonaMemoryEntry, changedText: string, deleted = false) => {
    applyChannelCorrection(active.characterId, { text: changedText, deleted, source: 'persona-window', sourceRef: entry.id }, collectPersonaChannelEntries(active.characterId, {
      personas: state.personas.map((item) => ({ id: item.characterId, name: characters.find((entry) => entry.id === item.characterId)?.name || '', memories: item.memories })),
      conversations, memoryEntries, phoneDiary: readPhoneDiary(),
    }))
  }

  const scrollFieldIntoView = (event: React.FocusEvent<HTMLElement>) => {
    const target = event.currentTarget
    window.setTimeout(() => target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 320)
  }

  const avatarOf = (character: Character | undefined, size = '') => <span className={`persona-avatar ${size}`}>{character?.avatar ? <img src={character.avatar} alt="" /> : (character?.name || '?').slice(-1)}</span>

  const addAlbumFiles = async (files: FileList) => {
    if (!active) return
    const personaId = active.id
    const images: ChatImage[] = []
    for (const file of Array.from(files).slice(0, 9)) {
      try { images.push(await prepareChatImage(file)) } catch (error) { window.alert(error instanceof Error ? error.message : '这张图读不了') }
    }
    if (!images.length) return
    const caption = (window.prompt(images.length > 1 ? `给这 ${images.length} 张照片写一句说明（可以不写）` : '给这张照片写一句说明（可以不写）', '') || '').trim()
    const now = Date.now()
    setPersonaState((current) => updatePersona(current, personaId, (item) => ({ ...item, album: addAlbumPhotos(item.album, images, [caption], 'user', now) })))
  }

  const openSidebar = () => {
    setDrawerOpen(false)
    setSwitcherOpen(false)
    setRenaming(null)
    textareaRef.current?.blur()
    setSidebarOpen(true)
  }

  const header = <header className="chat-header persona-header">
    <button className="icon-button persona-back" aria-label={view === 'chat' && active ? '打开聊天侧栏' : viewReturn === 'settings' ? '返回设置' : active ? '返回聊天' : '返回首页'} aria-expanded={view === 'chat' && active ? sidebarOpen : undefined} {...tap(() => { setSwitcherOpen(false); if (view !== 'chat' && active) { if (viewReturn === 'settings') { setViewReturn(null); setView('chat'); setSettingsPanel('home'); setDrawerOpen(true) } else setView('chat') } else if (active) openSidebar(); else onBack() })}>{view === 'chat' && active ? <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h12M4 17h8" /></svg> : '‹'}</button>
    {/* v230：顶栏中间不再放头像/名字/切换入口，切换人格移到 ••• 设置页 */}
    {view === 'chat' && active && activeCharacter && (bodyOn || pausedNow) ? (() => {
      // v262 状态栏：精力、困意两条小进度 + 他写的一句；暂停时显示倒计时。点一下打开「TA 的小天地」。
      const body = bodyOn ? currentBody(active.bodyState) : null
      return <button type="button" className={`persona-status-bar${pausedNow ? ' paused' : ''}`} aria-label={`${activeCharacter.name}的状态`} {...tap(() => { setSidebarOpen(false); setSettingsPanel('agency'); setDrawerOpen(true) })}>
        {pausedNow && thread?.pause && <span className="persona-status-pause">🌙 暂停中 · {formatLeft(thread.pause.until - Date.now())}</span>}
        {body && <><span className="persona-status-meter" title="精力"><i aria-hidden="true">⚡</i><b><em style={{ width: `${body.energy}%` }} /></b><small>{body.energy}</small></span>
          <span className="persona-status-meter sleepy" title="困意"><i aria-hidden="true">💤</i><b><em style={{ width: `${body.sleepy}%` }} /></b><small>{body.sleepy}</small></span>
          {body.note && !pausedNow && <span className={`persona-status-note${noteShown && noteShown === body.note ? ' show' : ''}`} aria-hidden={noteShown !== body.note}>{body.note}</span>}</>}
      </button>
    })() : <span className="persona-header-spacer" aria-hidden="true" />}
    {view === 'chat' && active ? <button className="more-button" aria-label="窗口与设置" aria-expanded={drawerOpen} {...tap(() => { setSwitcherOpen(false); setSidebarOpen(false); setSettingsPanel('home'); setDrawerOpen(true) })}>•••</button> : <button className="more-button" aria-label="返回聊天" {...tap(() => { setSwitcherOpen(false); setView('chat') })}>✓</button>}
  </header>

  // 北极星式房间抽屉：所有人格摆在一页，点卡即切；切换走 choosePersona，各人格的对话/记忆本就按 id 隔离
  const switcher = switcherOpen && <div className="persona-room-drawer" role="dialog" aria-modal="true" aria-label="切换人格">
    <div className="persona-room-scrim" {...tap(() => setSwitcherOpen(false))} />
    <div className="persona-room-panel">
      <div className="persona-room-head"><strong>切换人格</strong><small>共 {enabled.length} 位 · 点卡即切</small></div>
      <div className="persona-room-list">
        {enabled.map((item) => {
          const character = characters.find((entry) => entry.id === item.characterId)
          const generating = item.threads.some((entry) => runtime.generating[entry.id])
          return <button key={item.id} className={item.id === active?.id ? 'persona-room-card active' : 'persona-room-card'} aria-current={item.id === active?.id} {...tap(() => choosePersona(item.id))}>{avatarOf(character, 'small')}<span className="persona-room-info"><strong>{character?.name}{generating && <i> · 回复中…</i>}</strong><small>{character?.tagline || character?.libraryGroup || '独立人格'}</small></span><em>{item.threads.length} 段</em></button>
        })}
      </div>
      <button className="persona-room-manage" {...tap(() => { setSwitcherOpen(false); setViewReturn(null); setView('manage') })}>＋ 添加 / 管理人格</button>
    </div>
  </div>

  if (!hydrated) return <section className="chat-page persona-window-page">{header}<div className="persona-panel"><p className="persona-empty">正在读取人格窗口…</p></div></section>

  if (view === 'manage' || !active || !activeCharacter) {
    const query = libraryQuery.trim().toLocaleLowerCase()
    const available = characters.filter((character) => !enabled.some((item) => item.characterId === character.id) && (!query || character.name.toLocaleLowerCase().includes(query) || (character.libraryGroup || '').toLocaleLowerCase().includes(query)))
    // 收纳: collapsed by default once she already has personas.
    const libraryShown = libraryOpen ?? (enabled.length === 0 || Boolean(query))
    const hidden = (characterId: string) => state.personas.some((item) => item.characterId === characterId && !item.enabled)
    return <section className="chat-page persona-window-page">{header}{switcher}<div className="persona-panel">
      <div className="privacy-note">每个人格都有自己的对话和长期记忆。角色卡只提供背景与性格参考，不会自动接续原卡剧情。打开「前世记忆」后，可参考小手机里的过往交流和长剧情里的共同故事（只读）；他在小手机里也能参考自己在这扇窗口的记忆。</div>
      <h3 className="persona-section-title">已启用的人格（{enabled.length}）</h3>
      {enabled.length === 0 && <p className="persona-empty">还没有人格。从下面的角色库里选一个加入吧。</p>}
      {enabled.map((item) => {
        const character = characters.find((entry) => entry.id === item.characterId)
        return <article key={item.id} className={`persona-card ${item.id === active?.id ? 'active' : ''}`}>
          <button className="persona-card-main" {...tap(() => choosePersona(item.id))}>{avatarOf(character)}<span><strong>{character?.name}</strong><small>{item.threads.length} 个窗口 · {item.threads.reduce((sum, entry) => sum + entry.messages.length, 0)} 条对话 · {item.memories.length} 条记忆</small></span></button>
          <div className="persona-card-actions">
            <button className="soft-button" {...tap(() => setPersonaState((current) => updatePersona(current, item.id, (entry) => ({ ...entry, pastLifeEnabled: entry.pastLifeEnabled === false }))))}>前世记忆：{item.pastLifeEnabled === false ? '关' : '开'}</button>
            <button className="danger-link" {...tap(() => { if (window.confirm(`把「${character?.name}」移出人格窗口？对话和记忆会保留，重新加入即可恢复。`)) setPersonaState((current) => disablePersona(current, item.id)) })}>移出</button>
          </div>
        </article>
      })}
      <button className="persona-library-toggle" aria-expanded={libraryShown} {...tap(() => setLibraryOpen(!libraryShown))}><span>从角色库加入（{available.length}）</span><i>{libraryShown ? '收起 ⌃' : '展开 ⌄'}</i></button>
      {libraryShown && <><input className="persona-search" value={libraryQuery} onChange={(event) => setLibraryQuery(event.target.value)} onFocus={scrollFieldIntoView} placeholder="搜索角色名或分组" />
      <div className="persona-library">
        {available.map((character) => <button key={character.id} className="persona-library-item" {...tap(() => { setPersonaState((current) => enablePersona(current, character.id)); setView('chat') })}>{avatarOf(character, 'small')}<span><strong>{character.name}</strong><small>{hidden(character.id) ? '曾经加入过 · 恢复原来的对话与记忆' : character.tagline || character.libraryGroup || '加入为人格'}</small></span><i>＋</i></button>)}
        {available.length === 0 && <p className="persona-empty">{characters.length ? '角色库里的角色都已加入。' : '角色库是空的，先去导入或创建角色。'}</p>}
      </div></>}
      {orphanPersonas.length > 0 && <div className="persona-orphan-list"><strong>卡被删掉的人格（对话和记忆都还在）</strong><small>选一张卡接上，原来的窗口、对话和记忆就回来了。</small>{orphanPersonas.map((item) => {
        const count = item.threads.reduce((sum, entry) => sum + entry.messages.length, 0)
        const last = item.threads.flatMap((entry) => entry.messages).sort((a, b) => b.id - a.id)[0]
        return <div key={item.id} className="persona-orphan-row"><span>{count} 条对话 · {item.memories.length} 条记忆 · {item.threads.length} 个窗口{last ? `｜最后一句：${last.text.replace(/\s+/g, ' ').slice(0, 40)}` : ''}</span><select aria-label="接到哪张卡" value={orphanPick[item.id] || ''} onChange={(event) => { const value = event.target.value; setOrphanPick((current) => ({ ...current, [item.id]: value })) }}><option value="">选一张卡…</option>{characters.map((character) => <option key={character.id} value={character.id}>{character.name}{character.tagline ? ` · ${character.tagline.slice(0, 16)}` : ''}</option>)}</select><button disabled={!orphanPick[item.id]} {...tap(() => { const target = characters.find((character) => character.id === orphanPick[item.id]); if (!target || !window.confirm(`把这段人格（${count} 条对话、${item.memories.length} 条记忆）接到「${target.name}」？${state.personas.some((entry) => entry.characterId === target.id) ? 'TA 现在窗口里有内容的对话也会一起保留。' : ''}`)) return; setPersonaState((current) => reattachPersona(current, item.id, target.id)); props.onRemapCharacterId?.(item.characterId, target.id); setView('chat') })}>接上</button></div>
      })}</div>}
      {state.personas.some((item) => !item.enabled) && <details className="persona-hidden-list"><summary>已移出的人格（数据仍保留）</summary>{state.personas.filter((item) => !item.enabled).map((item) => {
        const character = characters.find((entry) => entry.id === item.characterId)
        return <div key={item.id} className="persona-hidden-row"><span>{character?.name || '已删除的角色'} · {item.threads.reduce((sum, entry) => sum + entry.messages.length, 0)} 条对话 · {item.memories.length} 条记忆</span><button className="danger-link" {...tap(() => { if (window.confirm(`彻底删除「${character?.name || '这个人格'}」的对话和记忆？此操作无法撤销。`)) setPersonaState((current) => deletePersona(current, item.id)) })}>彻底删除</button></div>
      })}</details>}
    </div></section>
  }

  if (view === 'memory') {
    const pendingCount = pendingPersonaMemoryCount(active)
    const memoryBusy = Boolean(runtime.memoryBusy[active.id])
    return <section className="chat-page persona-window-page">{header}{switcher}<div className="persona-panel">
      <div className="privacy-note">这份记忆只属于「{activeCharacter.name}」，TA 的 {active.threads.length} 个窗口共用。平时只常驻人设、最近对话和 36 小时内的事；其余记忆按「线索」——她最新一句和 TA 上一条回复里的人名、地点、物件、情绪——提到才想起（开了 设置 → API 连接 → 语义召回 会按意思找，没开就按线索和关键词）。被想起的记忆会刷新，很久没想起的慢慢变淡但不删。重要内容可随回复存为待确认线索。每累积 {PERSONA_MEMORY_EVERY} 条才维护连续性档案，至少保留最近 96 条原文，旧文完整保留、可再召回。</div>
      <div className="persona-toggle-row"><div><strong>自动维护连续性</strong><small>满 240 条后用记忆 API 整理；关闭后仍可手动提炼与检索原文。</small></div><button className={`switch ${active.autoMemory !== false ? 'on' : ''}`} aria-label="自动维护连续性" aria-pressed={active.autoMemory !== false} {...tap(() => setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, autoMemory: item.autoMemory === false }))))}><span /></button></div>
      <div className="persona-toggle-row"><div><strong>自动原文召回</strong><small>相关话题自动找原话，重复片段冷却 4 轮；明确询问往事时可再次找回。</small></div><button className={`switch ${active.recallEnabled !== false ? 'on' : ''}`} aria-label="自动原文召回" aria-pressed={active.recallEnabled !== false} {...tap(() => setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, recallEnabled: item.recallEnabled === false }))))}><span /></button></div>
      <label className="persona-memory-field"><strong>旧文检索范围</strong><select aria-label="旧文检索范围" value={active.recallScope || 'persona'} onChange={(event) => { const recallScope = event.target.value === 'thread' ? 'thread' as const : 'persona' as const; setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, recallScope }))) }}><option value="persona">这个人格的全部窗口</option><option value="thread">仅当前窗口</option></select><small>自动召回与主动查阅使用同一范围，始终不会读取其他人格。</small></label>
      <label className="persona-memory-field"><strong>关键词与别名</strong><textarea rows={2} maxLength={4000} value={active.memoryAliases || ''} onFocus={scrollFieldIntoView} placeholder="每行一组，例如：小米|米米|小鹦鹉" onChange={(event) => { const memoryAliases = event.target.value; setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, memoryAliases }))) }} /><small>用 | 分隔同一事物的不同叫法，自动保存。</small></label>
      <PersonaMemoryInspection audit={runtime.memoryAudits[threadId]} personaName={activeCharacter.name} />
      <PersonaChannelStaleCard personaId={active.characterId} personaName={activeCharacter.name} canDelete={(item) => item.source === 'persona-window'} onDelete={(item) => updateActiveMemories((entries) => entries.filter((entry) => entry.id !== item.sourceRef))} />
      <MemoryHealthCard cleanup={props.memoryCleanup} input={buildMemoryHealthInput({ conversations, characterIds: characters.map((item) => item.id), memoryEntries, personas: state.personas.map((item) => ({ characterId: item.characterId, name: characters.find((entry) => entry.id === item.characterId)?.name || '', memories: item.memories, threads: item.threads })), channelStalePending: pendingChannelStale().length })} />
      {thread && (() => {
        const deps = depsFor(active.characterId)
        return <PersonaCompressionCard tap={tap} input={{
          thread,
          autoMemory: active.autoMemory !== false,
          memoryLength: props.memoryLength,
          historyTokenBudget: props.historyTokenBudget ?? HISTORY_TOKEN_BUDGET,
          memoryApiReady: Boolean(deps && isApiChannelComplete(deps.memoryApi)),
          chatApiReady: Boolean(deps && isApiChannelComplete(deps.api)),
          running: Boolean(runtime.compressing[thread.id]),
          busy: Boolean(runtime.generating[thread.id] || runtime.memoryBusy[active.id]),
          failure: runtime.compressionFailures[thread.id],
        }} onCompress={() => { const fresh = depsFor(active.characterId); if (fresh) void maybeCompressPersonaContext(active.id, fresh, thread.id) }} />
      })()}
      <div className="persona-toggle-row"><div><strong>前世记忆</strong><small>只读参考小手机交流与长剧情故事，不自动续演原卡剧情。</small></div><button className={`switch ${active.pastLifeEnabled !== false ? 'on' : ''}`} aria-label="前世记忆" {...tap(() => setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, pastLifeEnabled: item.pastLifeEnabled === false }))))}><span /></button></div>
      {active.pastLifeEnabled !== false && (() => {
        const groups = conversations.filter((c) => c.phone && !c.phone.dm)
        if (!groups.length) return null
        const bound = active.boundGroupIds || []
        const toggle = (id: string) => {
          setPersonaState((current) => updatePersona(current, active.id, (item) => {
            const current = item.boundGroupIds || []
            const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id]
            return { ...item, boundGroupIds: next.length ? next : undefined }
          }))
        }
        return <div className="persona-bound-groups"><div><strong>绑定小手机群聊</strong><small>{bound.length ? `已绑定 ${bound.length} 个群，优先抓这些群的最新消息。` : '点选要绑定的群，优先抓这些群的最新消息。不选则自动按相关度抓。'}</small></div><div className="persona-bound-group-list">{groups.map((group) => <button key={group.id} aria-pressed={bound.includes(group.id)} className={bound.includes(group.id) ? 'on' : ''} {...tap(() => toggle(group.id))}><span>{group.title || '未命名群'}</span><i>{bound.includes(group.id) ? '✓' : '＋'}</i></button>)}</div></div>
      })()}
      {active.pastLifeEnabled !== false && (() => {
        // v206：绑定剧本（长剧情）。只列有 TA（含同名卡）的剧本会话。
        const aliasIds = characterAliasIds(activeCharacter, characters)
        const stories = conversations.filter((c) => !c.phone && conversationInvolvesCharacter(c, aliasIds)).slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        if (!stories.length) return null
        const bound = (active.boundConversationIds || []).filter((id) => stories.some((story) => story.id === id))
        const toggle = (id: string) => {
          setPersonaState((current) => updatePersona(current, active.id, (item) => {
            const current = item.boundConversationIds || []
            const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id]
            return { ...item, boundConversationIds: next.length ? next : undefined }
          }))
        }
        return <div className="persona-bound-groups"><div><strong>绑定剧本</strong><small>{bound.length ? `已绑定 ${bound.length} 本，优先带上它们的记忆、摘要和最近写到的地方。` : '点选要绑定的剧本，优先带上它们的记忆和摘要。不选则按最近更新自动带。'}</small></div><div className="persona-bound-group-list">{stories.map((story) => <button key={story.id} aria-pressed={bound.includes(story.id)} className={bound.includes(story.id) ? 'on' : ''} {...tap(() => toggle(story.id))}><span>{story.title || '未命名剧本'}</span><i>{bound.includes(story.id) ? '✓' : '＋'}</i></button>)}</div></div>
      })()}
      {(() => {
        const past = collectPastLifeMemory({ character: activeCharacter, characters, conversations, memoryEntries, userName: identity.name, boundGroupIds: active.boundGroupIds, boundConversationIds: active.boundConversationIds })
        const pastText = applyMacros(past.text, activeCharacter, identity.name)
        const pool = pastLifeChunksFrom(past)
        const deps = requestOpen ? depsFor(active.characterId) : null
        const request: ChatApiMessage[] = deps && thread ? buildPersonaRequest(active, thread.messages.filter((item) => item.text.trim() || item.images?.length || item.attachments?.length), deps, thread) : []
        const contentText = (message: ChatApiMessage) => typeof message.content === 'string' ? message.content : message.content.map((part) => part.type === 'text' ? part.text : '[图片]').join('\n')
        const recalled = runtime.memoryAudits[threadId]?.pastLife
        return <div className="persona-source-card">
          <strong>前世记忆来源 · 按需召回</strong>
          <small>{active.pastLifeEnabled === false ? '（前世记忆已关闭，下面只是预览，不会发送）' : '不再每轮整段发送：聊到相关的人、群、剧本或往事（以前/之前/那次/还记得…）时，才挑命中的小段带入本轮，每轮最多 4 段 · 约 1,800 字；同一段 4 轮内不重复。'}</small>
          <small>找到 {past.relatedConversationCount} 段有 TA 的小手机/长剧情对话，素材 {past.sources.length} 段 · 约 {pastText.length.toLocaleString()} 字，切成 {pool.length} 小段待召回{past.characterIds.length > 1 ? ` · 合并了 ${past.characterIds.length} 张同名角色卡` : ''}</small>
          {past.sources.length > 0 && <ul>{past.sources.map((item, index) => <li key={`${item.conversationId}-${index}`}>{item.source === 'backstage' ? '' : `${item.kind}｜${item.title} · `}{item.source === 'memory' ? '记忆' : item.source === 'summary' ? '摘要' : item.source === 'card' ? '角色卡记忆' : item.source === 'backstage' ? '幕后手记与戏外私聊' : '最近对话节选'} · {item.chars} 字</li>)}</ul>}
          {!past.sources.length && <small>还没有可带入的前世经历：TA 在小手机和长剧情里还没有对话或记忆。</small>}
          {active.pastLifeEnabled !== false && <small className="persona-past-life-recall">{!recalled ? '本轮召回：发送一条消息后显示。' : recalled.recalled.length ? `本轮召回 ${recalled.recalled.length} 段 · ${recalled.chars.toLocaleString()} 字：${recalled.recalled.map((item) => `${item.label}（${item.chars} 字）`).join('、')}` : '本轮未召回'}</small>}
          {pastText && <details open={pastLifeOpen} onToggle={(event) => setPastLifeOpen((event.currentTarget as HTMLDetailsElement).open)}><summary>查看前世记忆素材（按需召回的来源，不整段发送）</summary>{pastLifeOpen && <pre>{pastText}</pre>}</details>}
          <details open={requestOpen} onToggle={(event) => setRequestOpen((event.currentTarget as HTMLDetailsElement).open)}><summary>请求预览 · 下一次发送给模型的完整内容</summary>{requestOpen && <div className="persona-request-preview"><small>共 {request.length} 段 · {request.reduce((sum, message) => sum + contentText(message).length, 0).toLocaleString()} 字符（只查看，不发送）</small>{request.map((message, index) => <details key={index}><summary>{index + 1}. {message.role === 'system' ? '幕后设定 / 记忆' : message.role === 'user' ? '用户消息' : '角色回复'}</summary><pre>{contentText(message)}</pre></details>)}</div>}</details>
        </div>
      })()}
      {notice && <div className="memory-auto-notice">{notice}</div>}
      {memoryUiNotice && <div className="memory-auto-notice" role="status">{memoryUiNotice}</div>}
      <div className="persona-memory-actions">
        <button className="primary-button" disabled={memoryBusy} {...tap(() => { const deps = depsFor(active.characterId); if (deps && !memoryBusy) void extractPersonaMemory(active.id, deps, true) })}>{memoryBusy ? '正在整理…' : `手动提炼新对话（${pendingCount} 条）`}</button>
        <button className="secondary-button" {...tap(() => updateActiveMemories((entries) => [...entries, { id: crypto.randomUUID(), title: '手写记忆', content: '', createdAt: Date.now() }]))}>＋ 手写一条</button>
      </div>
      <h3 className="persona-section-title">长期记忆（{active.memories.length}）</h3>
      <div className="persona-memory-scroll" role="region" aria-label="长期记忆列表，可在框内滚动" tabIndex={0}>
      {active.memories.length === 0 && <div className="empty-memory"><span>✦</span><strong>还没有长期记忆</strong><p>多聊几句，或点上面的按钮整理。</p></div>}
      {active.memories.slice().reverse().slice(0, memoryLimit).map((entry) => <article key={entry.id} className={`memory-entry ${entry.pinned ? 'pinned' : ''}`}>
        <input className="persona-memory-title" value={entry.title} onFocus={(event) => { scrollFieldIntoView(event); updateActiveMemories((entries) => entries.map((item) => item.id === entry.id ? beginMemoryEdit(item) : item)) }} onChange={(event) => { const value = event.target.value; updateActiveMemories((entries) => entries.map((item) => item.id === entry.id ? { ...item, title: value, autoGenerated: false, updatedAt: Date.now() } : item)) }} />
        <small>{`📅 ${tlMemoryDateText(personaMemoryDate(active, entry))}`}{entry.createdAt ? ` · 记于 ${new Date(entry.createdAt).toLocaleString()}` : ''}{entry.autoGenerated ? ' · TA 提炼，待确认' : ' · 你确认'}{entry.locked ? ' · 🔒 高权重锁定' : ''}{` · 重要度 ${memoryImportance(entry)}${entry.recallCount ? ` · 想起 ${entry.recallCount} 次` : ''}`}{memoryCues(entry).length ? ` · 线索：${memoryCues(entry).join('、')}` : ''}{entry.sourceThreadId ? ` · 来源：${active.threads.find((item) => item.id === entry.sourceThreadId)?.title || '已删除的窗口'}` : ''}</small>
        <textarea rows={4} value={entry.content} onFocus={(event) => { scrollFieldIntoView(event); updateActiveMemories((entries) => entries.map((item) => item.id === entry.id ? beginMemoryEdit(item) : item)) }} onBlur={(event) => { const value = event.currentTarget.value; const last = entry.history?.[entry.history.length - 1]; if (last && last.content !== value) cascadePersonaChange(entry, value) }} placeholder="写下要他长期记住的事" onChange={(event) => { const value = event.target.value; updateActiveMemories((entries) => entries.map((item) => item.id === entry.id ? { ...item, content: value, autoGenerated: false, updatedAt: Date.now() } : item)) }} />
        <div className="memory-entry-actions">
          <button className="soft-button" {...tap(() => updateActiveMemories((entries) => entries.map((item) => item.id === entry.id ? { ...item, pinned: !item.pinned } : item)))}>{entry.pinned ? '取消核心' : '设为核心记忆'}</button>
          <button className="soft-button" {...tap(() => updateActiveMemories((entries) => entries.map((item) => item.id === entry.id ? { ...item, locked: !item.locked } : item)))}>{entry.locked ? '取消锁定' : '🔒 高权重锁定'}</button>
          {entry.autoGenerated && <button className="soft-button" {...tap(() => updateActiveMemories((entries) => entries.map((item) => item.id === entry.id ? { ...item, autoGenerated: false, updatedAt: Date.now() } : item)))}>确认为长期事实</button>}
          <button className="danger-link" {...tap(() => { cascadePersonaChange(entry, entry.content, true); updateActiveMemories((entries) => entries.filter((item) => item.id !== entry.id)) })}>删除</button>
        </div>
        {entry.history?.length ? <details className="memory-history"><summary>改过 {entry.history.length} 次 · 看旧版</summary>{entry.history.map((version, index) => <div key={`${version.at}-${index}`}><small>{new Date(version.at).toLocaleString()}</small><p>{version.content}</p><button className="soft-button" {...tap(() => { const restored = restoreMemoryVersion(entry, index); updateActiveMemories((entries) => entries.map((item) => item.id === entry.id ? restored : item)); cascadePersonaChange(entry, restored.content) })}>恢复这一版</button></div>)}</details> : null}
      </article>)}
      {active.memories.length > memoryLimit && <button className="secondary-button" {...tap(() => setMemoryLimit((count) => count + 30))}>加载更多记忆（还剩 {active.memories.length - memoryLimit} 条）</button>}
      </div>
    </div></section>
  }

  // v239 Q 版立绘：有立绘套装的人格才有（登记在 personaSprite.ts 的 SPRITE_SETS）
  const spriteSet = spriteSetFor(activeCharacter.name)
  const spriteOn = spriteEnabled(spriteSet, spritePrefs[active.id])
  const lastMessage = messages[messages.length - 1]
  if (homeOpen && !drawerOpen) {
    const lastAssistant = [...messages].reverse().find((message) => message.role === 'assistant' && message.text.trim())
    return <section className="chat-page persona-window-page persona-home-page">
      <PersonaHome name={activeCharacter.name} avatar={activeCharacter.avatar} userName={identity.name} tap={tap}
        lastLine={lastAssistant ? personaReplyText(lastAssistant.text).replace(/\s+/g, ' ').slice(0, 46) : ''}
        roomOn={active.privateRoomEnabled === true} album={active.album || []} body={bodyOn ? active.bodyState || null : null} pause={active.pauseEnabled ? thread?.pause : undefined}
        songTitle={nowPlayingTitle}
        onBack={onBack} onChat={() => setHomeOpen(false)}
        onAlbum={() => { setSettingsPanel('agency'); setDrawerOpen(true) }}
        onAgency={() => { setSettingsPanel('agency'); setDrawerOpen(true) }}
        onMusic={() => setMusicSheetOpen(true)} />
    </section>
  }
  return <section className={`chat-page persona-window-page${activeTasks.length ? ' has-task-pin' : ''}`} style={activeTasks.length ? { '--persona-task-pin-rows': Math.min(activeTasks.length, PERSONA_TASK_PIN_LIMIT) + (activeTasks.length > PERSONA_TASK_PIN_LIMIT ? 0.5 : 0) } as CSSProperties : undefined}>{header}{switcher}
    {error && <div className="chat-error" role="alert"><button className="chat-error-action" {...tap(() => setPersonaError(threadId, ''))}><span>连接提示</span>{error}</button><button className="chat-error-close" aria-label="关闭提示" {...tap(() => setPersonaError(threadId, ''))}>×</button></div>}
    {peopleToast && <div className="persona-task-toast persona-people-toast" role="status"><div><strong>{peopleToast.text}</strong></div><button {...tap(() => { dismissPeopleToast(active.id); setSidebarOpen(false); setSettingsPanel('lifePeople'); setDrawerOpen(true) })}>看看</button><button aria-label="关闭人物档案提示" {...tap(() => dismissPeopleToast(active.id))}>×</button></div>}
    <div ref={listRef} className="message-list persona-message-list" onScroll={onScroll}>
      {earlierCount > 0 && <button type="button" className="chat-load-earlier" onClick={loadEarlier}>加载更早 {earlierCount} 条</button>}
      {messages.length === 0 && <div className="persona-intro">{avatarOf(activeCharacter, 'large')}<strong>{activeCharacter.name}</strong><p>从这里，慢慢熟悉彼此。角色卡留作背景参考，你们的关系从此刻的交流继续。</p><button className="soft-button" {...tap(letThemSpeak)}>让 TA 先开口</button></div>}
      {rendered.map((message) => {
        const isUser = message.role === 'user'
        const streamingNow = !isUser && generating && message.id === lastMessage?.id
        if (!isUser && !streamingNow && !message.text.trim() && !message.gift) return null
        if (isUser && mentionNames && !message.gift && !message.quote && !message.images?.length && !message.attachments?.length && isMentionOnlyText(message.text, mentionNames)) return null
        // v234：客人说的话用他的名字和头像（emoji 头像直接显示）；旧消息、主人格照旧。
        const guestSpeaker = isGuestMessage(message) ? speakerOf(message, active, activeCharacter.name, characters) : null
        const name = isUser ? identity.name : guestSpeaker ? guestSpeaker.name : activeCharacter.name
        const emojiAvatar = guestSpeaker && guestSpeaker.avatar && !isImageAvatar(guestSpeaker.avatar) ? guestSpeaker.avatar.trim().slice(0, 2) : ''
        const avatar = isUser ? identity.avatar : guestSpeaker ? (isImageAvatar(guestSpeaker.avatar) ? guestSpeaker.avatar : undefined) : activeCharacter.avatar
        const look = messageThemeLayout(props.themeMode || '', props.chatLayout || 'flat', message.role)
        const avatarNode = <div className="message-avatar">{avatar ? <img src={avatar} alt="" /> : emojiAvatar || name.slice(-1)}</div>
        const content = <>
              {isUser && message.gift ? <PersonaGiftCard gift={message.gift} from={identity.name || '我'} to={activeCharacter.name} /> : null}
              {message.quote && <div className="persona-message-quote"><b>{message.quote.author}：</b>{message.quote.text}</div>}
              {message.images?.length ? <div className={`message-images persona-message-images count-${Math.min(message.images.length, 4)}`}>{message.images.map((image, imageIndex) => <button type="button" key={image.id} aria-label="查看图片" {...tap(() => setViewerImage({ images: message.images || [], index: imageIndex }))}><img src={image.dataUrl} alt="" loading="lazy" decoding="async" draggable={false} style={message.images!.length === 1 && image.width && image.height ? { aspectRatio: `${image.width} / ${image.height}` } : undefined} /></button>)}</div> : null}
              {message.attachments?.length ? <div className="persona-attachment-list" aria-label="消息文件">{message.attachments.map((attachment) => <div className="persona-attachment-card" key={attachment.id}><span aria-hidden="true">📄</span><div><strong>{attachment.name}</strong><small>{attachmentSizeLabel(attachment.size)}{attachment.truncated ? ' · 过长，已保存前 20 万字' : ' · 只读参考'}</small></div></div>)}</div> : null}
              {streamingNow && (!message.text || isPendingAssistantText(message.text)) ? <div className="persona-typing">（{name}正在回应…）</div> : (message.text.trim() ? <MessageContent text={isUser ? (mentionNames ? stripGroupMentions(message.text, mentionNames) : message.text) : personaReplyText(message.text)} role={message.role} character={activeCharacter} userName={identity.name} streaming={streamingNow} noStatus layout={look.layout} paper={look.paper} /> : null)}
        </>
        const actionRow = streamingNow ? null : <div className="message-action-row">
            <button className="message-action-trigger" aria-label="消息操作" {...tap(() => setMenuMessageId(menuMessageId === message.id ? null : message.id))}>•••</button>
            {menuMessageId === message.id && <span className="persona-message-menu">
              <button {...tap(() => { void navigator.clipboard?.writeText(message.text).catch(() => undefined); setMenuMessageId(null) })}>复制</button>
              <button {...tap(() => { const author = message.role === 'user' ? (identity.name || '我') : name; const quoted = message.text.trim() || (message.attachments?.length ? `[文件：${message.attachments.map((item) => item.name).join('、')}]` : message.images?.length ? '[图片]' : message.gift ? `🎁 ${message.gift.name}` : ''); setQuoteDraft({ messageId: message.id, author, text: quoted.slice(0, 120) }); setMenuMessageId(null); textareaRef.current?.focus({ preventScroll: true }) })}>引用</button>
              {isUser && <><button disabled={generating || imageBusy || attachmentBusy} {...tap(() => resend(message))}>重新发送</button>{!message.gift && <button disabled={imageBusy || attachmentBusy} {...tap(() => editForResend(message))}>编辑后重发</button>}</>}
              {!isUser && <button disabled={generating} {...tap(() => { setMenuMessageId(null); setReplyEditor({ personaId: active.id, threadId, messageId: message.id, text: message.text }) })}>编辑</button>}
              {!isUser && message.id === lastMessage?.id && <button disabled={generating} {...tap(() => { setMenuMessageId(null); regenerate() })}>重新生成</button>}
              <button className="danger" disabled={generating} {...tap(() => { if (window.confirm('从这条消息开始撤回？这条以及后面的全部消息都会移除。')) setPersonaState((current) => withdrawPersonaMessagesFrom(current, active.id, threadId, message.id)); setMenuMessageId(null) })}>撤回</button>
              <button className="danger" {...tap(() => { if (window.confirm('删除这条消息？')) setPersonaState((current) => deletePersonaMessage(current, active.id, threadId, message.id)); setMenuMessageId(null) })}>删除</button>
            </span>}
            {!isUser && message.id === lastMessage?.id && !generating && <button className="continue-turn-button" aria-label="让 TA 继续说" title="继续" {...tap(letThemSpeak)}>▶</button>}
            {message.createdAt > 1_500_000_000_000 && menuMessageId !== message.id && <time className="message-time">{phoneTimeLabel(message.createdAt)}</time>}
          </div>
        return <div key={message.id} data-message-id={message.id} className={look.rowClass}>
          {look.archive === 'pudding' ? <><PuddingCapsule name={name} avatar={avatar} user={isUser} /><PuddingLetter user={isUser} actions={actionRow}>{content}</PuddingLetter></> : look.archive ? <><ArchiveHeading theme={look.archive} name={name} avatar={avatar} user={isUser} /><div className="archive-body">{content}</div></> : look.layout === 'flat' ? <div className="message-line message-line-flat">
            <div className="message-author">{avatarNode}<span>{name}</span></div>
            <div className="message-flat-body">{content}</div>
          </div> : <div className="message-line message-line-bubble">
            {avatarNode}
            <div className="message-bubble-column"><span className="message-bubble-author">{name}</span>{content}</div>
          </div>}
          {look.archive !== 'pudding' && actionRow}
          {!isUser && (message.finishReason === 'length' || message.finishReason === 'max_tokens') && <span className="message-finish-note">回复达到上限，可点 ▶ 让 TA 接着说</span>}
          {!isUser && message.gift && !streamingNow ? <PersonaGiftCard gift={message.gift} from={activeCharacter.name} to={identity.name || '你'} /> : null}
          {!isUser && message.songPick && !streamingNow ? <PersonaSongChip title={message.songPick} tap={tap} /> : null}
          {!isUser && message.selfCardEdit && !streamingNow ? <button type="button" className="persona-selfcard-chip" {...tap(() => { setSidebarOpen(false); setSettingsPanel('selfCard'); setDrawerOpen(true) })}>✎ 他改了自己的「{selfCardLabel(message.selfCardEdit)}」</button> : null}
          {/* v267：她不想在聊天里看到「已召回 N 条旧原文」，回执不再显示（召回照常进提示词）。 */}
          {!isUser && tasksByMessage.has(message.id) && <PersonaTaskCards tasks={tasksByMessage.get(message.id)!} busy={generating} onAction={taskAction} onReact={taskReact} tap={tap} />}
        </div>
      })}
      {/* v306：iOS Safari 的 flex 滚动容器不算底部 padding，最后一段会压在输入框下面——用一块真实的垫子撑出空位。 */}
      <div className="persona-list-tail" aria-hidden="true" />
    </div>
    {messages.length > 0 && !drawerOpen && !sidebarOpen && !viewerImage && (personaJump.up || personaJump.down) && <nav className={`persona-jump-controls${personaJump.visible ? ' visible' : ''}`} aria-label="快速浏览对话">{personaJump.up && <button aria-label="回到顶部" {...tap(() => scrollChat('top'))}>↑</button>}{personaJump.down && <button aria-label="跳到最新消息" {...tap(() => scrollChat('bottom'))}>↓</button>}</nav>}
    {activeTasks.length > 0 && !drawerOpen && !sidebarOpen && <PersonaTaskPin tasks={activeTasks} tap={tap} onOpen={() => { setSidebarOpen(false); setSettingsPanel('tasks'); setDrawerOpen(true) }} onDone={(id) => taskAction(id, 'done')} />}
    {spriteSet && spriteOn && !isSafeMode() && <ErrorBoundary name="立绘"><PersonaSprite key={active.id} personaId={active.id} set={spriteSet} messages={messages} generating={generating} error={error} suppressed={menuMessageId !== null || plusOpen || mentionOpen || Boolean(viewerImage) || giftSheetOpen || drawerOpen || sidebarOpen} readText={(message) => personaReplyText(message.text)} isGuest={(message) => isGuestMessage(message as PersonaMessage)} /></ErrorBoundary>}
    {plusOpen && <button type="button" className="persona-plus-scrim" aria-label="收起菜单" {...tap(() => setPlusOpen(false))} />}
    {giftSheetOpen && <PersonaGiftSheet roleName={activeCharacter.name} shelf={active.customGifts || []} history={personaGiftHistory(active.threads)} canRoleSend={active.giftsEnabled !== false} busy={generating} tap={tap}
      onSend={sendGift} onSave={saveGift} onRemove={removeGift} onRequest={requestGift} onClose={() => setGiftSheetOpen(false)} />}
    <div ref={composerRef} className={`composer persona-composer${pendingImages.length || imageBusy || pendingAttachments.length || attachmentBusy ? ' has-images' : ''}`}>
      {(pendingImages.length > 0 || imageBusy || pendingAttachments.length > 0 || attachmentBusy) && <div className="persona-composer-media">
        {(pendingImages.length > 0 || imageBusy) && <div className="composer-images" aria-label="待发送图片">{pendingImages.map((image, imageIndex) => <div key={image.id}><img src={image.dataUrl} alt="" role="button" aria-label="查看大图" onClick={() => setViewerImage({ images: pendingImages, index: imageIndex })} /><button type="button" aria-label="移除图片" onClick={() => setPendingImages((current) => current.filter((item) => item.id !== image.id))}>×</button></div>)}{imageBusy && <span className="composer-images-busy">处理中…</span>}</div>}
        {(pendingAttachments.length > 0 || attachmentBusy) && <div className="persona-composer-attachments" aria-label="待发送文件">{pendingAttachments.map((attachment) => <div className="persona-pending-attachment" key={attachment.id}><span aria-hidden="true">📄</span><div><strong>{attachment.name}</strong><small>{attachmentSizeLabel(attachment.size)}</small></div><button type="button" aria-label={`移除${attachment.name}`} onClick={() => setPendingAttachments((current) => current.filter((item) => item.id !== attachment.id))}>×</button></div>)}{attachmentBusy && <span className="persona-attachment-busy">正在读取文件…</span>}</div>}
      </div>}
      {quoteDraft && <div className="persona-quote-draft" aria-label="引用回复"><span><b>{quoteDraft.author}：</b>{quoteDraft.text}</span><button type="button" aria-label="取消引用" onClick={() => setQuoteDraft(null)}>×</button></div>}
      {pausedNow && thread?.pause && <div className="persona-editing-hint persona-pause-hint" role="status"><span>🌙 {activeCharacter.name}暂停了这段对话，还剩 {formatLeft(thread.pause.until - Date.now())}{thread.pause.reason ? ` ·「${thread.pause.reason}」` : ''}</span></div>}
      {editingMessageId !== null && <div className="persona-editing-hint" aria-label="正在编辑"><span>正在编辑已发送的消息，发送后替换原文</span><button type="button" aria-label="取消编辑" onClick={() => { setEditingMessageId(null); setDraft(''); setPendingImages([]); setPendingAttachments([]) }}>×</button></div>}
      <button className="composer-plus" aria-label="更多：图片、文件或礼物" aria-expanded={plusOpen} {...tap(() => setPlusOpen((open) => !open))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>
      {plusOpen && <div className="persona-plus-menu" role="menu">
        <button type="button" role="menuitem" {...tap(() => { setPlusOpen(false); attachmentInputRef.current?.click() })}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="m4.5 17 4.8-4.6 3.4 3.1 2.6-2.3 4.2 3.8" /></svg>图片或文件</button>
        <button type="button" role="menuitem" {...tap(() => { setPlusOpen(false); setGiftSheetOpen(true) })}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="9" width="16" height="11" rx="2" /><path d="M3 9h18M12 9v11M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9Zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 9 12 9Z" /></svg>礼物</button>
      </div>}
      {/* v294：群聊不再在输入框上方摆头像条，打 @ 弹出点名列表（和顾祁砚一样藏起来） */}
      <textarea ref={textareaRef} rows={1} value={draft} onChange={(event) => { const next = event.target.value; if (groupOn && typedMentionTrigger(draft, next)) { event.currentTarget.blur(); setMentionOpen(true) } setDraft(next) }} onFocus={() => { setPersonaJump((current) => ({ ...current, visible: false })); if (personaJumpHideTimer.current) window.clearTimeout(personaJumpHideTimer.current) }} placeholder={generating ? '可以先写下一条，停止后再发送' : pausedNow ? `写一句话，递「申请继续」给${activeCharacter.name}` : groupOn ? '对大家说……（打 @ 点名）' : `对${activeCharacter.name}说……`} />
      <button className={`send-button ${generating ? 'stop' : ''}`} aria-label={generating ? '停止生成' : '发送'} {...tap(send)}>{generating ? '■' : '↑'}</button>
      <input ref={attachmentInputRef} type="file" accept={`image/*,${CHAT_ATTACHMENT_ACCEPT}`} multiple hidden onChange={(event) => { const files = event.currentTarget.files; void addFiles(files).finally(() => { if (attachmentInputRef.current) attachmentInputRef.current.value = '' }) }} />
    </div>
    {(drawerOpen || sidebarOpen) && <div className="drawer-layer persona-drawer-layer" role="presentation">
      <button className="drawer-backdrop" aria-label="关闭侧栏" {...tap(() => { setDrawerOpen(false); setSidebarOpen(false); setRenaming(null) })} />
      <aside ref={settingsRef} className={`app-drawer persona-drawer ${sidebarOpen ? 'left-drawer persona-history-sidebar' : 'right-drawer'}`} role="dialog" aria-modal="true" aria-label={sidebarOpen ? '聊天侧栏' : '窗口与设置'}>
        {sidebarOpen && <header className="persona-history-header">{avatarOf(activeCharacter, 'small')}<div><strong>{activeCharacter.name}</strong><small>聊天记录 · {active.threads.length} 个窗口</small></div><button className="persona-settings-close" aria-label="关闭聊天侧栏" {...tap(() => { setSidebarOpen(false); setRenaming(null) })}>×</button></header>}
        {!sidebarOpen && <header className={`persona-settings-header ${settingsPanel === 'home' ? 'is-home' : ''}`}>
          {settingsPanel !== 'home' && <button className="persona-settings-back" aria-label="返回设置" {...tap(() => { setSettingsPanel('home'); setRenaming(null) })}>‹</button>}
          {settingsPanel === 'home' && avatarOf(activeCharacter, 'large')}
          <div><small>{settingsPanel === 'home' ? '人格窗口' : activeCharacter.name}</small><h2>{settingsPanel === 'home' ? activeCharacter.name : { model: '模型与渠道', prompts: '系统提示词', appearance: '外观与文字', tasks: '任务卡', selfCard: '他自己写的卡', period: '经期记录', lifePeople: '人物档案', gifts: '礼物架', group: '群聊成员', agency: 'TA 的小天地' }[settingsPanel]}</h2>{settingsPanel === 'home' && <p>和 {identity.name}，在这里慢慢相处。</p>}</div>
          <button className="persona-settings-close" aria-label="关闭" {...tap(() => { setDrawerOpen(false); setRenaming(null) })}>×</button>
        </header>}
        <div className="right-drawer-scroll">
          {drawerOpen && settingsPanel === 'home' && <PersonaSettingsHome promptLength={active.systemPrompt?.trim().length || 0} memoryCount={active.memories.length} threadCount={active.threads.length} threadTitle={thread?.title || ''} channelName={resolvePersonaApi(active, props.apiChannels, props.api).name} modelName={resolvePersonaApi(active, props.apiChannels, props.api).modelName || ''} pastLifeEnabled={active.pastLifeEnabled !== false} onNavigate={setSettingsPanel} onThreads={openSidebar} onMemory={() => { setDrawerOpen(false); setViewReturn('settings'); setView('memory') }} onManage={() => { setDrawerOpen(false); setViewReturn('settings'); setView('manage') }} onTogglePastLife={togglePastLife} trackCount={trackCount} songPickEnabled={active.songPickEnabled !== false} onMusic={() => { setDrawerOpen(false); setMusicSheetOpen(true) }} onToggleSongPick={() => setPersonaState((current) => updatePersona(current, active.id, (item) => { const next = { ...item }; if (item.songPickEnabled === false) delete next.songPickEnabled; else next.songPickEnabled = false; return next }))} selfCardLength={selfCardLength(active.selfCard)} personaCount={enabled.length} onSwitchPersona={() => { setDrawerOpen(false); setRenaming(null); setSwitcherOpen(true) }} periodLabel={periodStats(periodLog, localToday()).short} peopleCount={lifePeople.people.length} giftCount={active.customGifts?.length || 0} agencyLabel={[active.pauseEnabled && (pausedNow ? '暂停中' : '暂停'), active.privateRoomEnabled && `隐私室 ${active.privateRoom?.length || 0}`, active.bodyStateEnabled && '身体'].filter(Boolean).join(' · ') || '都关着'} groupLabel={groupOn ? `${guestsHere.length + 1} 人 · ${thread && replyModeOf(thread) === 'natural' ? '自然' : '@'}` : '仅 TA'} sprite={spriteSet ? { on: spriteOn, appear: spriteAppearOf(spritePrefs[active.id]), onToggle: () => setSpritePrefs(active.id, (current) => ({ ...current, on: !spriteOn })), onAppear: (appear) => setSpritePrefs(active.id, (current) => ({ ...current, appear, hidden: false })) } : undefined} tap={tap} />}
          {drawerOpen && settingsPanel === 'group' && thread && <PersonaGroupPanel storiesFor={(characterId) => { const card = characters.find((item) => item.id === characterId); if (!card) return []; const ids = characterAliasIds(card, characters); return conversations.filter((item) => !item.phone && conversationInvolvesCharacter(item, ids)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 12).map((item) => ({ id: item.id, title: item.title })) }} persona={active} thread={thread} characters={characters} mainName={activeCharacter.name} mainAvatar={activeCharacter.avatar} userName={identity.name} tap={tap} onFocus={scrollFieldIntoView} modelPicker={(guest) => <PersonaModelPicker persona={{ id: `${active.id}:${guest.id}`, apiChannelId: guest.apiChannelId, modelName: guest.modelName }} channels={props.apiChannels} mainApi={resolvePersonaApi(active, props.apiChannels, props.api)} followLabel={`跟 ${activeCharacter.name} 一样`} onFocus={scrollFieldIntoView} onChange={(patch) => setPersonaState((current) => updatePersona(current, active.id, (item) => updateGuest(item, guest.id, { apiChannelId: patch.apiChannelId || '', modelName: patch.apiChannelId ? patch.modelName || '' : '' })))} />}
            onChange={(transform) => setPersonaState((current) => updatePersona(current, active.id, transform))}
            onDismiss={(guestId) => {
              setPersonaState((current) => updatePersona(current, active.id, (item) => dismissGuest(item, threadId, guestId)))
              // 请出时顺手在后台按他的视角整理他在场的新消息（攒够 4 条才整理）。
              const deps = depsFor(active.characterId)
              if (deps) void extractGuestMemories(active.id, deps, { guestId, threadId, every: 4 })
            }}
            onExtract={(guestId) => { const deps = depsFor(active.characterId); if (deps) void extractGuestMemories(active.id, deps, { guestId, manual: true }) }}
            busy={(guestId) => Boolean(runtime.memoryBusy[`${active.id}:${guestId}`])} />}
          {drawerOpen && settingsPanel === 'gifts' && <PersonaGiftsPanel name={activeCharacter.name} gifts={active.customGifts || []} enabled={active.giftsEnabled !== false} tap={tap} onOpenCatalog={() => { setDrawerOpen(false); setGiftSheetOpen(true) }}
            onToggle={() => setPersonaState((current) => updatePersona(current, active.id, (item) => { const next = { ...item }; if (item.giftsEnabled === false) delete next.giftsEnabled; else next.giftsEnabled = false; return next }))}
            onRemove={removeGift} />}
          {drawerOpen && settingsPanel === 'agency' && thread && <PersonaAgencyPanel name={activeCharacter.name} flags={{ pause: active.pauseEnabled === true, room: active.privateRoomEnabled === true, body: active.bodyStateEnabled === true }} pause={thread.pause} room={active.privateRoom || []} album={active.album || []} diary={active.diary || []} albumCode={active.albumCode} body={active.bodyState} busy={generating} tap={tap}
            onAddPhotos={(files) => { void addAlbumFiles(files) }}
            onRemovePhoto={(id) => setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, album: (item.album || []).filter((photo) => photo.id !== id) })))}
            onToggle={(key) => setPersonaState((current) => updatePersona(current, active.id, (item) => {
              const field = key === 'pause' ? 'pauseEnabled' : key === 'room' ? 'privateRoomEnabled' : 'bodyStateEnabled'
              const next = { ...item }
              if (item[field]) { delete next[field]; if (key === 'pause') next.threads = item.threads.map((entry) => { if (!entry.pause) return entry; const copy = { ...entry }; delete copy.pause; return copy }) } else next[field] = true
              return next
            }))}
            onAsk={askRoomNote} />}
          {drawerOpen && settingsPanel === 'period' && <PersonaPeriodPanel name={activeCharacter.name} tap={tap} onFocus={scrollFieldIntoView} />}
          {drawerOpen && settingsPanel === 'lifePeople' && <PersonaPeoplePanel name={activeCharacter.name} tap={tap} onFocus={scrollFieldIntoView} />}
          {drawerOpen && settingsPanel === 'selfCard' && <PersonaSelfCardPanel key={active.id} name={activeCharacter.name} card={active.selfCard} history={active.selfCardHistory} enabled={active.selfCardEnabled !== false} onFocus={scrollFieldIntoView} tap={tap}
            onSave={(key, content) => setPersonaState((current) => updatePersona(current, active.id, (item) => setSelfCardSection(item, key, content, `她改了「${selfCardLabel(key)}」`)))}
            onRestore={(index) => setPersonaState((current) => updatePersona(current, active.id, (item) => restoreSelfCard(item, index)))}
            onToggle={() => setPersonaState((current) => updatePersona(current, active.id, (item) => { const next = { ...item }; if (item.selfCardEnabled === false) delete next.selfCardEnabled; else next.selfCardEnabled = false; return next }))} />}
          {sidebarOpen && <section className="drawer-compact-group persona-threads">
            <h3 className="persona-section-title">最近</h3>
            {active.threads.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).map((item) => {
              const last = [...item.messages].reverse().find((entry) => entry.text.trim() || entry.images?.length || entry.attachments?.length)
              const current = item.id === threadId
              if (renaming?.id === item.id) return <div key={item.id} className="persona-thread-row editing">
                <input value={renaming.title} autoFocus maxLength={40} onFocus={scrollFieldIntoView} onChange={(event) => setRenaming({ id: item.id, title: event.target.value })} onKeyDown={(event) => { if (event.key === 'Enter') { setPersonaState((state) => renamePersonaThread(state, active.id, item.id, renaming.title)); setRenaming(null) } }} />
                <button className="soft-button" {...tap(() => { setPersonaState((state) => renamePersonaThread(state, active.id, item.id, renaming.title)); setRenaming(null) })}>保存</button>
              </div>
              return <div key={item.id} className={`persona-thread-row${current ? ' active' : ''}`}>
                <button className="persona-thread-main" aria-current={current} {...tap(() => chooseThread(item.id))}><span><strong>{item.title}</strong><time>{timeLabel(item.updatedAt)}</time></span><small>{last ? `${last.role === 'user' ? '我：' : ''}${messagePreview(last)}` : '还没有对话'}{runtime.generating[item.id] ? ' · 回应中…' : ''}</small></button>
                <button className="persona-thread-action" aria-label={`重命名${item.title}`} {...tap(() => setRenaming({ id: item.id, title: item.title }))}>改名</button>
                <button className="persona-thread-action danger" aria-label={`删除${item.title}`} {...tap(() => { if (window.confirm(`删除「${item.title}」的聊天记录？长期记忆会保留（所有窗口共用）。此操作无法撤销。`)) { stopPersonaReply(item.id); setPersonaState((state) => deletePersonaThread(state, active.id, item.id)) } })}>删除</button>
              </div>
            })}
          </section>}
          {drawerOpen && settingsPanel === 'model' && <section className="drawer-compact-group persona-model-group">
            <div className="drawer-section-title"><strong>模型</strong><small className="persona-drawer-hint">当前：{(() => { const chosen = resolvePersonaApi(active, props.apiChannels, props.api); return `${chosen.name} · ${chosen.modelName || '未填写模型'}` })()}</small></div>
            <PersonaModelPicker persona={active} channels={props.apiChannels} mainApi={props.api} onFocus={scrollFieldIntoView} onChange={(patch) => setPersonaState((current) => updatePersona(current, active.id, (item) => {
              const next = { ...item }
              delete next.apiChannelId
              delete next.modelName
              return { ...next, ...(patch.apiChannelId ? { apiChannelId: patch.apiChannelId } : {}), ...(patch.apiChannelId && patch.modelName ? { modelName: patch.modelName } : {}) }
            }))} />
          </section>}
          {drawerOpen && settingsPanel === 'appearance' && <PersonaAppearanceSettings controls={props.appearanceControls} appearance={active.appearance} name={activeCharacter.name} avatar={activeCharacter.avatar} tap={tap} onChange={(appearance) => setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, appearance })))} />}
          {drawerOpen && settingsPanel === 'tasks' && <PersonaTaskPanel key={threadId} tasks={tasks} enabled={active.tasksEnabled !== false} busy={generating} tap={tap} onEnabled={() => setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, tasksEnabled: item.tasksEnabled === false })))} onCreate={(text, minutes) => setPersonaState((current) => updatePersonaThread(current, active.id, threadId, (item) => ({ ...item, tasks: [...(item.tasks || []), createPersonaTask(crypto.randomUUID(), text, minutes)] })))} onAction={taskAction} onReact={taskReact} />}
          {drawerOpen && settingsPanel === 'prompts' && <section className="persona-prompt-panel">
            <div className="persona-prompt-note"><strong>背景参考，自然相处</strong><p>角色卡提供性格、口吻与故事来历。这里不会自动扮演原卡身份，也不会把你当作原故事女主。</p></div>
            <label className="persona-prompt-label" htmlFor="persona-custom-prompt">给 {activeCharacter.name} 的补充提示词<span>{(active.systemPrompt || '').length.toLocaleString()} / 16,000</span></label>
            <textarea id="persona-custom-prompt" className="persona-prompt-editor" rows={9} maxLength={16000} value={active.systemPrompt || ''} onFocus={scrollFieldIntoView} onChange={(event) => { const systemPrompt = event.target.value; setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, systemPrompt }))) }} placeholder="例如：说话直接一点，可以主动表达自己的想法和情绪；多一点日常交流，少写大段场景。" />
            <small className="persona-prompt-save" role="status">自动保存 · 仅 {activeCharacter.name} 使用，所有窗口共用，下一次回复生效</small>
            <details className="persona-default-prompt"><summary>查看默认相处规则</summary><pre>{applyMacros(PERSONA_WINDOW_PRESET, activeCharacter, identity.name)}</pre></details>
            {active.systemPrompt?.trim() && <button className="danger-link" {...tap(() => { if (window.confirm(`清空给「${activeCharacter.name}」的补充提示词？默认相处规则、对话和记忆都会保留。`)) setPersonaState((current) => updatePersona(current, active.id, (item) => ({ ...item, systemPrompt: '' }))) })}>清空补充，使用默认规则</button>}
          </section>}
        </div>
        {sidebarOpen && <nav className="persona-history-footer" aria-label="人格窗口导航"><div className="persona-history-actions"><button type="button" className="persona-circle-btn" aria-label="TA 的主页" title="TA 的主页" {...tap(() => { setSidebarOpen(false); setHomeOpen(true) })}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></svg></button><button type="button" className="persona-circle-btn" aria-label="回到惟镜首页" title="回到惟镜首页" {...tap(onBack)}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></svg></button><button type="button" className="persona-circle-btn" aria-label="管理人格" title="管理人格" {...tap(() => { setSidebarOpen(false); setViewReturn(null); setView('manage') })}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" /></svg></button><button type="button" className="persona-circle-btn" aria-label="新聊天" title="新聊天" {...tap(() => { setPersonaState((current) => addPersonaThread(current, active.id)); setSidebarOpen(false); setPendingImages([]); setPendingAttachments([]); setMenuMessageId(null); setRenaming(null) })}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button></div></nav>}
      </aside>
    </div>}
    {mentionOpen && groupOn && <MentionPicker members={[{ id: active.id, name: activeCharacter.name, avatar: activeCharacter.avatar }, ...guestsHere.map((guest) => ({ id: guest.id, name: guest.name, avatar: isImageAvatar(guest.avatar) ? guest.avatar : undefined }))]} everyone onPick={(picked) => { setMentionOpen(false); setDraft((current) => insertMention(current, picked)); textareaRef.current?.focus({ preventScroll: true }) }} onClose={() => setMentionOpen(false)} />}
    {replyEditor && <div className="message-editor-layer persona-reply-editor-layer" role="dialog" aria-modal="true" aria-label="编辑模型消息"><button className="drawer-backdrop" aria-label="取消编辑" onClick={() => setReplyEditor(null)} /><form className="message-editor-sheet message-editor-tall" style={{ height: replyEditorHeight }} onSubmit={(event) => { event.preventDefault(); if (generating || !replyEditor.text.trim()) return; const edit = replyEditor; setPersonaState((current) => editPersonaMessage(current, edit.personaId, edit.threadId, edit.messageId, edit.text)); setReplyEditor(null) }}><header><div><small>模型消息</small><strong>编辑改写</strong></div><button type="button" aria-label="关闭编辑框" onClick={() => setReplyEditor(null)}>×</button></header><textarea autoFocus value={replyEditor.text} onChange={(event) => setReplyEditor({ ...replyEditor, text: event.target.value })} /><footer><button type="button" onClick={() => setReplyEditor(null)}>取消</button><button type="submit" className="primary" disabled={generating || !replyEditor.text.trim()}>保存修改</button></footer></form></div>}
    {viewerImage && <ChatImageViewer images={viewerImage.images} startIndex={viewerImage.index} onClose={() => setViewerImage(null)} />}
  </section>
}
