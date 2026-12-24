import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from 'react'
import { ChatApiError, completeChat, type ChatApiContentPart } from './chatApi'
import type { ApiChannel } from './apiChannels'
import { createCharacterCardPng, importCharacterCard, type Character, type RegexScript } from './characterCard'
import {
  applyWorkshopCopilotPatch, buildCharacterWorkshopPrompt, buildWorkshopLibraryCatalog, searchWorkshopLibrary, matchLibraryCardByName, buildWorkshopCopilotCompressionPrompt, buildWorkshopCopilotMemoryDistillPrompt, buildWorkshopReferenceCards,
  buildWorkshopCopilotPrompt, characterFromWorkshopDraft, createEmptyCharacterWorkshopDraft,
  describeWorkshopCopilotPatch, normalizeWorkshopRegexScript, workshopDraftFromCharacter, buildCardEnhancePrompt, parseCardEnhanceResponse, applyCardEnhancement, enhancedCopyFromDraft, updatedCharacterFromDraft, parseCharacterWorkshopDraft, parseWorkshopCopilotResponse,
  type CharacterWorkshopBrief, type CharacterWorkshopDraft, type WorkshopCopilotMessage, type WorkshopCopilotPatch,
} from './characterWorkshop'
import './character-workshop.css'
import WorkshopApiPicker from './WorkshopApiPicker'
import WorkshopCopilotComposer, { type WorkshopCopilotComposerHandle } from './WorkshopCopilotComposer'
import { useCopilotFullViewport } from './useCopilotFullViewport'
import { shouldAutoExpandCopilot } from './workshopCopilotLayout'
import { initialWorkshopChannelId, readWorkshopModel, saveWorkshopChannelId, saveWorkshopModel, workshopEffectiveChannel } from './workshopApiChoice'
import OpeningTemplateEditor from './OpeningTemplateEditor'
import WorkshopPreview from './WorkshopPreview'
import { buildOpeningTemplateFillPrompt, createOpeningTemplate, parseOpeningTemplateFill } from './openingTemplates'
import WorkshopMemoryPanel from './WorkshopMemoryPanel'
import { attachmentPromptText, attachmentSizeLabel, isReadableAttachment, prepareChatAttachment, type ChatAttachment } from './chatAttachments'
import { dataUrlToFile, generateWorkshopImage, loadWorkshopImageGen, saveWorkshopImageGen, workshopImageGenLabel, type WorkshopImageGenConfig } from './workshopImageGen'
import { durableGet, durableSet } from './persistentStore'
import ChatImageViewer, { type ViewerImage } from './ChatImageViewer'
import WorkshopCopilotDrawer, { type WorkshopDrawerPanel } from './WorkshopCopilotDrawer'
import { copilotDisplayName, loadCopilotIdentity, saveCopilotIdentity, withCopilotName, type CopilotIdentity } from './workshopCopilotIdentity'
import { COPILOT_SEMANTIC_KEY, recallReadCardsHint, applyDistilledMemory, listMemoriesForDistill, loadCopilotMemories, parseDistilledMemory, recallQueries, recallOldTranscript, loadCopilotPersona, withCopilotPersona, renderCopilotRecall, saveCopilotMemories, selectCopilotRecall, semanticMemoryScores, syncMemoryVectors, type CopilotMemoryEntry } from './workshopCopilotMemory'
import { DEFAULT_EMBED_MODEL, getSemanticState, semanticChannel, subscribeSemantic } from './semanticRuntime'
import { embedTexts } from './semanticEmbeddings'
import { tlAbsDate, tlHistoryDayMarkers } from './timeLabels'
import { SEMANTIC_QUERY_TIMEOUT_MS, SEMANTIC_TIMEOUT_SKIP_MS, SemanticTimeoutError, withTimeout } from './semanticRecall'

// Long briefs: collapsed boxes stay a comfortable fixed height and scroll inside;
// expanded boxes grow to show the whole text (v180).
function autoGrow(el: HTMLTextAreaElement | null) {
  if (!el) return
  const expanded = el.dataset.expanded === '1'
  if (!expanded) { el.style.height = ''; el.style.overflowY = 'auto'; return }
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight + 2}px`
  el.style.overflowY = 'hidden'
}
const autoGrowRef = (el: HTMLTextAreaElement | null) => { if (el) requestAnimationFrame(() => autoGrow(el)) }

type SavedWorkshop = {
  brief: CharacterWorkshopBrief
  result: CharacterWorkshopDraft | null
  avatar?: string
  copilotMessages?: WorkshopCopilotMessage[]
  copilotMemory?: string
  /** v383：助手的参考卡（角色库 id） */
  copilotRefIds?: string[]
  pendingCopilotPatch?: WorkshopCopilotPatch | null
  copilotUndoSnapshot?: CharacterWorkshopDraft | null
  baseCharacter?: Character | null
  enhanceNote?: string
}

const initialBrief: CharacterWorkshopBrief = {
  concept: '', name: '', relationship: '', tone: '细腻、自然、剧情向', pace: '慢热，靠事件逐步递进',
  boundaries: '不替用户决定言行、心理与关键选择',
  beautificationHint: '结构化场景栏 + 剧情正文 + 状态栏；每轮回复沿用同一套标签，原始文本也必须可读',
}
const WORKSHOP_STORAGE_KEY = 'weijing.characterWorkshop'
// v383：「助手记得的你」——跨卡长期记忆，清空草稿 / 清空会话都不删，只能在面板里手动改或清除。
// v386：拆成一条条记忆的「记忆库」（weijing.workshop.copilotMemories）；这个旧整段键只在第一次读取时迁移，永远不写不删。
const COPILOT_PROFILE_KEY = 'weijing.workshop.copilotProfile'
void COPILOT_PROFILE_KEY
const DISTILLED_THROUGH_KEY = 'weijing.workshop.copilotDistilledThrough'
const readDistilledThrough = () => { try { return localStorage.getItem(DISTILLED_THROUGH_KEY) || '' } catch { return '' } }
const writeDistilledThrough = (id: string) => { try { localStorage.setItem(DISTILLED_THROUGH_KEY, id) } catch { /* best effort */ } }
/** 上次记到之后她又说了这么多句，就自动记一次 */
const AUTO_DISTILL_USER_TURNS = 8
const AUTO_COMPRESS_AT = 30
/** 同一时间只跑一个提炼（离开页面后还在跑的也算） */
let distillInFlight = false
const loadCopilotSemantic = () => { try { return localStorage.getItem(COPILOT_SEMANTIC_KEY) !== '0' } catch { return true } }
const MAX_PERSISTED_COPILOT_MESSAGES = 200
/** v394：助手聊天记录单独存一份，不跟草稿（头像/整张卡）挤同一个存储额度；换卡、保存、生成新卡都不再清掉，只有「清空会话」才清。 */
const COPILOT_LOG_KEY = 'weijing.workshopCopilotLog'
const loadCopilotLog = (): { messages: WorkshopCopilotMessage[]; memory: string; compressedThrough?: string } | null => {
  try {
    const parsed = JSON.parse(localStorage.getItem(COPILOT_LOG_KEY) || 'null') as { messages?: WorkshopCopilotMessage[]; memory?: string; compressedThrough?: string } | null
    if (!parsed || !Array.isArray(parsed.messages)) return null
    return { messages: parsed.messages, memory: typeof parsed.memory === 'string' ? parsed.memory : '', compressedThrough: typeof parsed.compressedThrough === 'string' ? parsed.compressedThrough : '' }
  } catch { return null }
}
/** v403：聊天里的图（她发的截图、画出来的形象图）存进 IndexedDB，刷新/隔天再打开还在。只留最近 24 条带图的消息。 */
const COPILOT_IMAGES_KEY = 'weijing.workshopCopilotImages'
const MAX_PERSISTED_IMAGE_MESSAGES = 24
type CopilotImageMap = Record<string, NonNullable<WorkshopCopilotMessage['images']>>
const MAX_COPILOT_UNDO = 12
/** v363：助手分步建卡时自己接着做的最多步数（防止模型一直 next 停不下来） */
const MAX_COPILOT_AUTO_STEPS = 6
const COPILOT_AUTO_APPLY_KEY = 'weijing.workshop.copilotAutoApply'
const loadAutoApply = () => { try { return localStorage.getItem(COPILOT_AUTO_APPLY_KEY) !== '0' } catch { return true } }
const blankWorldEntry = () => ({ title: '新世界书条目', keywords: [] as string[], content: '', constant: false })
const blankRegex = (): RegexScript => ({
  id: crypto.randomUUID(), scriptName: '新 UI 美化', findRegex: '', replaceString: '', trimStrings: [],
  placement: [2], disabled: false, markdownOnly: false, promptOnly: false, runOnEdit: true,
  substituteRegex: 0, minDepth: null, maxDepth: null,
})

function workshopRequestError(cause: unknown, channel: ApiChannel, fallback: string) {
  const detail = cause instanceof Error ? cause.message : fallback
  if (!(cause instanceof ChatApiError)) return detail
  let host = channel.baseUrl
  try { host = new URL(channel.baseUrl).host } catch {
    // Use the configured address when it is not a valid absolute URL.
  }
  return `${detail}（请求：${channel.name} · ${host} · ${channel.modelName}）`
}

type PendingCopilotImage = { id: string; name: string; dataUrl: string; thumbnailUrl: string }

const readImage = (file: File) => new Promise<HTMLImageElement>((resolve, reject) => {
  const reader = new FileReader()
  reader.onerror = () => reject(new Error(`读取“${file.name}”失败。`))
  reader.onload = () => {
    const image = new Image()
    image.onerror = () => reject(new Error(`“${file.name}”不是可识别的图片。`))
    image.onload = () => resolve(image)
    image.src = String(reader.result || '')
  }
  reader.readAsDataURL(file)
})

const renderImage = (image: HTMLImageElement, maxSide: number, quality: number) => {
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('浏览器暂时无法处理这张图片。')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

const prepareCopilotImage = async (file: File): Promise<PendingCopilotImage> => {
  if (!file.type.startsWith('image/')) throw new Error(`“${file.name}”不是图片。`)
  if (file.size > 15 * 1024 * 1024) throw new Error(`“${file.name}”超过 15MB，请先裁小一点。`)
  const image = await readImage(file)
  return {
    id: crypto.randomUUID(), name: file.name,
    dataUrl: renderImage(image, 1600, .86),
    thumbnailUrl: renderImage(image, 420, .78),
  }
}
const loadSaved = (): SavedWorkshop => {
  try {
    const raw = localStorage.getItem(WORKSHOP_STORAGE_KEY)
    if (!raw) return { brief: initialBrief, result: null }
    const parsed = JSON.parse(raw) as Partial<SavedWorkshop> | null
    if (!parsed || typeof parsed !== 'object') return { brief: initialBrief, result: null }
    return { brief: parsed.brief || initialBrief, result: parsed.result || null, avatar: parsed.avatar, copilotMessages: parsed.copilotMessages || [], copilotMemory: parsed.copilotMemory || '', pendingCopilotPatch: parsed.pendingCopilotPatch || null, copilotUndoSnapshot: parsed.copilotUndoSnapshot || null, baseCharacter: parsed.baseCharacter || null, enhanceNote: parsed.enhanceNote || '', copilotRefIds: Array.isArray(parsed.copilotRefIds) ? parsed.copilotRefIds : [] }
  } catch { return { brief: initialBrief, result: null } }
}

const normalizeSavedBrief = (brief?: CharacterWorkshopBrief): CharacterWorkshopBrief => ({
  ...initialBrief,
  ...(brief || {}),
  beautificationHint: brief?.beautificationHint ?? initialBrief.beautificationHint,
})

function TextArea({ label, value, rows = 5, onChange }: { label: string; value: string; rows?: number; onChange: (value: string) => void }) {
  return <label><span>{label}</span><textarea rows={rows} value={value} onChange={(event) => onChange(event.target.value)} /></label>
}

export default function CharacterWorkshop({ channels, characters = [], defaultChannelId, onBack, onSave, onUpdate, onExport, onAvatar, loadCharacterId, onLoadedCharacter, userName, mode = 'page', onOpenDraft, referenceMemory }: {
  /** v432：参考卡角色以往剧本、群聊、独立窗口的记忆（摘要 + 和她这句相关的片段）；App 给，工坊只读。 */
  referenceMemory?: (cards: Character[], request: string, history: { role: string; content: string }[]) => string
  /** v386：'window' = 主页进来的整屏聊天窗口（只有助手）；默认 'page' = 原来的工坊页 */
  mode?: 'page' | 'window'
  /** v386：窗口里点「草稿」回原工坊页 */
  onOpenDraft?: () => void
  /** v363：从角色详情页“在 AI 工坊里改”打开时，自动把这张卡读进草稿 */
  loadCharacterId?: string
  onLoadedCharacter?: () => void
  userName?: string
  channels: ApiChannel[]
  characters?: Character[]
  defaultChannelId: string
  onBack: () => void
  onSave: (character: Character) => void
  /** v363：把草稿写回原卡（同 id） */
  onUpdate?: (character: Character) => void
  onExport: (character: Character) => void
  onAvatar: (file: File) => Promise<string>
}) {
  const saved = useRef((() => {
    const draft = loadSaved()
    const log = loadCopilotLog()
    return log ? { ...draft, copilotMessages: log.messages, copilotMemory: log.memory || draft.copilotMemory || '', compressedThrough: log.compressedThrough || '' } : { ...draft, compressedThrough: '' }
  })()).current
  const [brief, setBrief] = useState(normalizeSavedBrief(saved.brief))
  const [result, setResult] = useState<CharacterWorkshopDraft | null>(saved.result ? {
    ...saved.result,
    beautificationProtocol: saved.result.beautificationProtocol || '',
    worldbook: saved.result.worldbook || [],
    regexScripts: (saved.result.regexScripts || []).map(normalizeWorkshopRegexScript),
  } : null)
  const [avatar, setAvatar] = useState(saved.avatar || '')
  const [baseCharacter, setBaseCharacter] = useState<Character | null>(saved.baseCharacter || null)
  const [enhanceNote, setEnhanceNote] = useState(saved.enhanceNote || '')
  // v387：草稿没绑原卡但名字跟角色库里唯一一张卡相同 → 也能「更新原卡」
  const nameMatchedBase = useMemo(() => baseCharacter ? null : matchLibraryCardByName(characters, result?.name), [baseCharacter, characters, result?.name])
  const updateTarget = baseCharacter ? (characters.find((card) => card.id === baseCharacter.id) || baseCharacter) : nameMatchedBase
  const updateOriginalCard = () => {
    if (!result || !updateTarget || !onUpdate) return
    if (!window.confirm(`用工坊草稿覆盖角色库里的「${updateTarget.name}」？聊天记录和记忆不受影响。`)) return
    localStorage.removeItem(WORKSHOP_STORAGE_KEY)
    onUpdate(updatedCharacterFromDraft(updateTarget, result, avatar || updateTarget.avatar, { merge: !baseCharacter }))
  }
  const [enhanceState, setEnhanceState] = useState<'idle' | 'loading' | 'enhancing'>('idle')
  const [pickCharacterId, setPickCharacterId] = useState('')
  const enhanceControllerRef = useRef<AbortController | null>(null)
  const [foldOpen, setFoldOpen] = useState({ concept: false, greeting: false })
  const [cardImage, setCardImage] = useState('')
  // v366：渠道 + 工坊单独选的模型（表单「生成所用渠道」和顶部助手共用这一份）
  const [channelId, setChannelIdState] = useState(() => initialWorkshopChannelId(channels, defaultChannelId))
  const [pickedModel, setPickedModelState] = useState(() => readWorkshopModel(initialWorkshopChannelId(channels, defaultChannelId)))
  const setChannelId = useCallback((id: string) => { setChannelIdState(id); saveWorkshopChannelId(id); setPickedModelState(readWorkshopModel(id)) }, [])
  const [apiPickerOpen, setApiPickerOpen] = useState(false)
  const [state, setState] = useState<'idle' | 'generating' | 'error'>('idle')
  const [error, setError] = useState('')
  const [pngExporting, setPngExporting] = useState(false)
  const [exportNotice, setExportNotice] = useState('')
  const [copilotMessages, setCopilotMessages] = useState<WorkshopCopilotMessage[]>(saved.copilotMessages || [])
  const [copilotMemory, setCopilotMemory] = useState(saved.copilotMemory || '')
  /** v394：压缩只记到哪一条为止，聊天记录本身不删；助手只看这条之后的原话 + 压缩摘要 + 记忆库 + 翻旧聊天 */
  const compressingRef = useRef(false)
  const [compressedThrough, setCompressedThrough] = useState<string>(saved.compressedThrough || '')
  // v386：记忆库（一条条记忆）+ 语义召回
  const [copilotMemories, setCopilotMemories] = useState<CopilotMemoryEntry[]>(() => loadCopilotMemories().entries)
  const [copilotProfileBusy, setCopilotProfileBusy] = useState(false)
  const [memoryPanelOpen, setMemoryPanelOpen] = useState(false)
  const [copilotSemanticOn, setCopilotSemanticOn] = useState(loadCopilotSemantic)
  const semanticState = useSyncExternalStore(subscribeSemantic, getSemanticState, getSemanticState)
  const embedChannel = semanticChannel(semanticState.config, channels)
  const embedModel = semanticState.config.model.trim() || DEFAULT_EMBED_MODEL
  const semanticAvailable = Boolean(semanticState.config.enabled && embedChannel?.apiKey.trim() && embedChannel.protocol !== 'anthropic')
  const semanticUse = semanticAvailable && copilotSemanticOn
  const memoryVectorsRef = useRef<Map<string, Float32Array>>(new Map())
  const mountedRef = useRef(true)
  const refCardsRef = useRef<string[]>([])
  const semanticSkipUntilRef = useRef(0)
  // v383：参考卡——从角色库选几张卡给助手读，捏副卡/同世界 NPC 时延续世界观
  const [copilotRefIds, setCopilotRefIds] = useState<string[]>(saved.copilotRefIds || [])
  const [refPickerOpen, setRefPickerOpen] = useState(false)
  const [refQuery, setRefQuery] = useState('')
  const refCards = useMemo(() => copilotRefIds.map((id) => characters.find((character) => character.id === id)).filter((character): character is Character => Boolean(character)), [copilotRefIds, characters])
  const copilotReferences = useMemo(() => buildWorkshopReferenceCards(refCards), [refCards])
  refCardsRef.current = refCards.map((card) => card.name)
  // v385：角色库目录给助手看，它需要哪张卡就自己用 readCards 翻进参考卡（不改原卡）
  const copilotLibrary = useMemo(() => buildWorkshopLibraryCatalog(characters), [characters])
  const [copilotLookup, setCopilotLookup] = useState<{ request: string; note: string } | null>(null)
  const copilotLookupRef = useRef(0)
  const toggleRefCard = (id: string) => setCopilotRefIds((current) => current.includes(id) ? current.filter((item) => item !== id) : current.length >= 3 ? current : [...current, id])
  const refCandidates = useMemo(() => {
    const query = refQuery.trim().toLowerCase()
    return characters.filter((character) => !query || `${character.name} ${character.libraryGroup || ''} ${character.tagline}`.toLowerCase().includes(query))
      .sort((a, b) => (a.libraryGroup || '~').localeCompare(b.libraryGroup || '~', 'zh') || a.name.localeCompare(b.name, 'zh'))
  }, [characters, refQuery])
  useEffect(() => { saveCopilotMemories(copilotMemories) }, [copilotMemories])
  useEffect(() => { try { localStorage.setItem(COPILOT_SEMANTIC_KEY, copilotSemanticOn ? '1' : '0') } catch { /* best effort */ } }, [copilotSemanticOn])
  // v386：记忆变了才（后台、防抖）补嵌入变了的条目；失败就下次再说，召回退回关键词。
  useEffect(() => {
    if (!semanticUse || !embedChannel) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void withTimeout((signal) => syncMemoryVectors(copilotMemories, embedModel, (texts, inner) => embedTexts(embedChannel, embedModel, texts, inner || signal), undefined, signal), 60_000).then((vectors) => { if (!controller.signal.aborted) memoryVectorsRef.current = vectors }).catch(() => { /* 向量没补上：这轮用关键词 */ })
    }, 1500)
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [copilotMemories, semanticUse, embedChannel, embedModel])
  const memoriesRef = useRef(copilotMemories)
  memoriesRef.current = copilotMemories
  /** v386：这一轮要带的记忆：置顶全带 + 语义/关键词 top K，限 3000 字。嵌入查询最多等 SEMANTIC_QUERY_TIMEOUT_MS。 */
  const recallMemoryBlock = async (request: string, history: WorkshopCopilotMessage[]) => {
    const entries = memoriesRef.current
    if (!entries.length) return ''
    const queries = recallQueries(request, history.filter((message) => message.role === 'user').map((message) => message.content))
    let semanticScores: Map<string, number> | undefined
    const vectors = memoryVectorsRef.current
    if (semanticUse && embedChannel && vectors.size && Date.now() >= semanticSkipUntilRef.current) {
      try {
        const queryVecs = await withTimeout((signal) => embedTexts(embedChannel, embedModel, queries, signal), SEMANTIC_QUERY_TIMEOUT_MS)
        semanticScores = semanticMemoryScores(queryVecs, vectors)
      } catch (cause) {
        if (cause instanceof SemanticTimeoutError) semanticSkipUntilRef.current = Date.now() + SEMANTIC_TIMEOUT_SKIP_MS
      }
    }
    const libraryNames = characters.map((card) => card.name).filter(Boolean)
    const draftName = (resultRef.current || result)?.name?.trim() || ''
    const activeCards = [draftName, ...refCardsRef.current].filter(Boolean)
    const now = Date.now()
    const picks = selectCopilotRecall({ entries, queries, semanticScores, cardNames: [...libraryNames, ...activeCards, ...entries.flatMap((entry) => entry.cards || [])], activeCards })
    const block = renderCopilotRecall(picks, undefined, now)
    const hint = recallReadCardsHint(picks, libraryNames, activeCards)
    return [block, hint].filter(Boolean).join('\n')
  }
  const [pendingCopilotPatch, setPendingCopilotPatch] = useState<WorkshopCopilotPatch | null>(saved.pendingCopilotPatch || null)
  // v363：多步撤销。只把最近一步持久化（localStorage 装不下整串草稿）。
  const [copilotUndoStack, setCopilotUndoStack] = useState<CharacterWorkshopDraft[]>(saved.copilotUndoSnapshot ? [saved.copilotUndoSnapshot] : [])
  const copilotUndoSnapshot = copilotUndoStack[copilotUndoStack.length - 1] || null
  const pushCopilotUndo = (draft: CharacterWorkshopDraft) => setCopilotUndoStack((current) => [...current, draft].slice(-MAX_COPILOT_UNDO))
  const [copilotAutoApply, setCopilotAutoApply] = useState(loadAutoApply)
  const [copilotNext, setCopilotNext] = useState('')
  const [copilotContinue, setCopilotContinue] = useState('')
  const copilotAutoStepRef = useRef(0)
  const resultRef = useRef<CharacterWorkshopDraft | null>(null)
  // v366：输入框文字住在 WorkshopCopilotComposer 里（打字不再重绘整个工坊），这里只通过 ref 读写。
  const composerRef = useRef<WorkshopCopilotComposerHandle | null>(null)
  const setCopilotInput = (text: string) => composerRef.current?.setText(text)
  const [copilotFull, setCopilotFull] = useState(false)
  // v386：主页窗口模式一直贴着 visualViewport（输入框留在 iOS 键盘上方）
  const copilotFullBox = useCopilotFullViewport(copilotFull || mode === 'window')
  const copilotChatRef = useRef<HTMLDivElement | null>(null)
  const copilotCardRef = useRef<HTMLDivElement | null>(null)
  const pageScrollRef = useRef(0)
  const [copilotImages, setCopilotImages] = useState<PendingCopilotImage[]>([])
  // v397：「＋ → 文件」：txt / md / json 角色卡等文字文件，最多 3 个，只在发出的那一轮把内容给模型
  const [copilotFiles, setCopilotFiles] = useState<ChatAttachment[]>([])
  const copilotFileInputRef = useRef<HTMLInputElement | null>(null)
  const [copilotImageBusy, setCopilotImageBusy] = useState(false)
  const [copilotState, setCopilotState] = useState<'idle' | 'thinking' | 'compressing'>('idle')
  // v399：生图（给卡画形象图）
  const [imageGen, setImageGen] = useState<WorkshopImageGenConfig>(loadWorkshopImageGen)
  const [drawing, setDrawing] = useState(false)
  const drawControllerRef = useRef<AbortController | null>(null)
  const [coverNotice, setCoverNotice] = useState('')
  const [viewer, setViewer] = useState<{ images: ViewerImage[]; index: number } | null>(null)
  const [copilotError, setCopilotError] = useState('')
  const controllerRef = useRef<AbortController | null>(null)
  const [generateActivity, setGenerateActivity] = useState<'' | 'retrying'>('')
  const copilotControllerRef = useRef<AbortController | null>(null)
  const generationRevisionRef = useRef(0)
  const copilotEndRef = useRef<HTMLDivElement | null>(null)
  const copilotImageInputRef = useRef<HTMLInputElement | null>(null)
  const baseChannel = channels.find((item) => item.id === channelId) || channels[0]
  const setPickedModel = useCallback((model: string) => { setPickedModelState(model); saveWorkshopModel(baseChannel?.id, model) }, [baseChannel?.id])
  const channel = useMemo(() => workshopEffectiveChannel(baseChannel, pickedModel), [baseChannel, pickedModel])
  const [openingFillState, setOpeningFillState] = useState<'idle' | 'filling'>('idle')
  const [openingFillError, setOpeningFillError] = useState('')
  const openingFillControllerRef = useRef<AbortController | null>(null)

  const fillOpeningTemplate = async () => {
    if (!result || openingFillState !== 'idle') return
    if (!channel?.apiKey.trim() || !channel.modelName.trim()) { setOpeningFillError('当前 API 渠道还没有可用的密钥或模型，请先去 API 设置。'); return }
    openingFillControllerRef.current?.abort()
    const controller = new AbortController()
    openingFillControllerRef.current = controller
    const revision = generationRevisionRef.current
    setOpeningFillState('filling'); setOpeningFillError('')
    let raw = ''
    try {
      await completeChat({
        api: channel,
        messages: [
          { role: 'system', content: '你只输出严格有效的 JSON，不使用 Markdown，不添加解释。' },
          { role: 'user', content: buildOpeningTemplateFillPrompt(result) },
        ],
        temperature: .8, topP: .9, maxTokens: 2500, streaming: false, signal: controller.signal,
        onDelta: (delta) => { raw += delta },
      })
      if (revision !== generationRevisionRef.current || controller.signal.aborted) return
      const data = parseOpeningTemplateFill(raw)
      pushCopilotUndo(result)
      setResult((current) => current ? { ...current, openingTemplate: { ...(current.openingTemplate || createOpeningTemplate()), data } } : current)
      setOpeningFillState('idle')
    } catch (cause) {
      setOpeningFillState('idle')
      if (controller.signal.aborted) return
      setOpeningFillError(workshopRequestError(cause, channel, '填写模板内容失败，请重试。'))
    }
  }

  const copilotImagesHydratedRef = useRef(false)
  useEffect(() => {
    let cancelled = false
    durableGet<CopilotImageMap>(COPILOT_IMAGES_KEY).then((map) => {
      if (cancelled) return
      copilotImagesHydratedRef.current = true
      if (map && typeof map === 'object') setCopilotMessages((current) => current.map((message) => (!message.images?.length && map[message.id]?.length) ? { ...message, images: map[message.id] } : message))
    }).catch(() => { if (!cancelled) copilotImagesHydratedRef.current = true })
    return () => { cancelled = true }
  }, [])
  useEffect(() => {
    if (!copilotImagesHydratedRef.current) return
    const map: CopilotImageMap = {}
    for (const message of copilotMessages.filter((item) => item.images?.length).slice(-MAX_PERSISTED_IMAGE_MESSAGES)) map[message.id] = message.images!
    void Promise.resolve(durableSet(COPILOT_IMAGES_KEY, map)).catch(() => { /* 存不下就只丢图 */ })
  }, [copilotMessages])
  useEffect(() => {
    const persistedMessages = copilotMessages.slice(-MAX_PERSISTED_COPILOT_MESSAGES).map(({ images: _images, ...message }) => message)
    for (const keep of [persistedMessages.length, 80, 30, 10]) {
      try {
        localStorage.setItem(COPILOT_LOG_KEY, JSON.stringify({ messages: persistedMessages.slice(-keep), memory: copilotMemory.slice(-12000), compressedThrough }))
        break
      } catch { /* 额度不够就少存几条 */ }
    }
  }, [copilotMessages, copilotMemory, compressedThrough])
  const splitCopilotHistory = (messages: WorkshopCopilotMessage[]) => {
    const index = compressedThrough ? messages.findIndex((message) => message.id === compressedThrough) : -1
    return { older: index >= 0 ? messages.slice(0, index + 1) : [], live: index >= 0 ? messages.slice(index + 1) : messages }
  }

  useEffect(() => {
    const persistedBase = baseCharacter ? { ...baseCharacter, rawCard: undefined, characterMemory: undefined } : null
    const payload = { brief, result, avatar, copilotRefIds, pendingCopilotPatch, copilotUndoSnapshot, baseCharacter: persistedBase, enhanceNote }
    try {
      localStorage.setItem(WORKSHOP_STORAGE_KEY, JSON.stringify(payload))
    } catch {
      try {
        localStorage.setItem(WORKSHOP_STORAGE_KEY, JSON.stringify({ ...payload, copilotUndoSnapshot: null, baseCharacter: null }))
      } catch {
        // The workshop remains usable when storage is unavailable; this draft is best-effort.
      }
    }
  }, [brief, result, avatar, copilotRefIds, pendingCopilotPatch, copilotUndoSnapshot, baseCharacter, enhanceNote])

  const previewDraft = useMemo(() => pendingCopilotPatch ? applyWorkshopCopilotPatch(result || createEmptyCharacterWorkshopDraft(), pendingCopilotPatch) : result, [result, pendingCopilotPatch])
  useEffect(() => { resultRef.current = result }, [result])
  useEffect(() => { try { localStorage.setItem(COPILOT_AUTO_APPLY_KEY, copilotAutoApply ? '1' : '0') } catch { /* best effort */ } }, [copilotAutoApply])
  useEffect(() => {
    // 助手说了 next 且“直接改”开着：等这一轮收尾（idle）后自己接着做下一步。
    if (!copilotContinue || copilotState !== 'idle') return
    const step = copilotContinue
    setCopilotContinue('')
    void askCopilot(step, { autoStep: copilotAutoStepRef.current })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [copilotContinue, copilotState])
  useEffect(() => {
    // v385：助手翻完卡（参考卡已更新）后，带着新卡接着回答她刚才那句。
    if (!copilotLookup || copilotState !== 'idle') return
    const { request, note } = copilotLookup
    setCopilotLookup(null)
    void askCopilot(request, { lookupNote: note })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [copilotLookup, copilotState])

  // v366：只滚消息列表自己，不再 scrollIntoView（那会连整页一起平滑滚动，键盘开着时尤其卡、还会把输入框挤走）。
  useLayoutEffect(() => {
    const list = copilotChatRef.current
    if (!list) return
    const frame = window.requestAnimationFrame(() => { list.scrollTop = list.scrollHeight })
    return () => window.cancelAnimationFrame(frame)
  }, [copilotMessages, copilotState, copilotFull, copilotFullBox?.height])

  const openCopilotFull = useCallback(() => {
    if (copilotFull) return
    const canvas = copilotCardRef.current?.closest<HTMLElement>('.phone-canvas')
    pageScrollRef.current = canvas?.scrollTop || 0
    setCopilotFull(true)
  }, [copilotFull])
  const closeCopilotFull = useCallback(() => {
    const active = document.activeElement as HTMLElement | null
    if (active && copilotCardRef.current?.contains(active)) active.blur()
    setCopilotFull(false)
    setApiPickerOpen(false)
    window.requestAnimationFrame(() => {
      const canvas = copilotCardRef.current?.closest<HTMLElement>('.phone-canvas')
      if (canvas) canvas.scrollTop = pageScrollRef.current
      ;(window as Window & { __weijingSyncViewport?: () => void }).__weijingSyncViewport?.()
    })
  }, [])
  // v386：窗口模式本来就是整屏，点输入框不再进「大窗口」
  const onComposerFocus = useCallback(() => { if (mode !== 'window' && shouldAutoExpandCopilot()) openCopilotFull() }, [openCopilotFull, mode])
  // 键盘开着时点按钮，iOS 第一下常被收键盘吃掉：触屏用 pointerup 直接执行（同 App 里 taskToastTap 的做法）。
  const tapGuardRef = useRef(0)
  const tap = (action: () => void) => ({
    onPointerUp: (event: ReactPointerEvent) => { if (event.pointerType !== 'touch') return; event.preventDefault(); tapGuardRef.current = Date.now() + 500; action() },
    onClick: () => { if (Date.now() >= tapGuardRef.current) action() },
  })

  const patchBrief = (patch: Partial<CharacterWorkshopBrief>) => setBrief((current) => ({ ...current, ...patch }))
  const patchResult = (patch: Partial<CharacterWorkshopDraft>) => setResult((current) => current ? { ...current, ...patch } : current)
  const patchRegexScript = (id: string, patch: Partial<RegexScript>) => setResult((current) => current ? {
    ...current,
    regexScripts: current.regexScripts.map((script) => script.id === id ? { ...script, ...patch } : script),
  } : current)
  const toggleRegexPlacement = (script: RegexScript, placement: 1 | 2, checked: boolean) => {
    const next = checked
      ? [...new Set([...script.placement, placement])]
      : script.placement.filter((item) => item !== placement)
    patchRegexScript(script.id, { placement: next.length ? next : [2] })
  }

  const generate = async () => {
    if (!brief.concept.trim()) { setError('先告诉我你想做一个什么样的角色。'); setState('error'); return }
    if (!channel?.apiKey.trim() || !channel.modelName.trim()) { setError('当前 API 渠道还没有可用的密钥或模型，请先去 API 设置。'); setState('error'); return }
    const revision = ++generationRevisionRef.current
    copilotControllerRef.current?.abort()
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setState('generating'); setError(''); setGenerateActivity('')
    let raw = ''
    try {
      const completion = await completeChat({
        api: channel,
        messages: [
          { role: 'system', content: '你只输出严格有效的 JSON，不使用 Markdown，不添加解释。' },
          { role: 'user', content: buildCharacterWorkshopPrompt(brief) },
        ],
        temperature: .82,
        topP: .9,
        // A full V3 card is verbose, but 12k makes credit-capped relays and
        // models with lower per-request ceilings reject before generation.
        // The prompt now asks for a compact usable card, so 8k is ample and
        // materially more compatible across the user's mixed channels.
        maxTokens: 8000,
        // v334：整卡生成改走流式。非流式要让中转站一口气憋 1–3 分钟不出声，
        // 中转/CDN 常在约 100 秒时掐断（524/502），于是反复“接口不稳，正在重新连接”。
        // 流式边写边传，连接一直有数据，不会被当成空闲掐掉。
        streaming: true,
        firstActivityTimeoutMs: 120_000,
        signal: controller.signal,
        onDelta: (delta) => { raw += delta },
        onActivity: (activity) => {
          // 重连会从头再写一遍，丢掉上一次写了一半的内容，避免拼出坏 JSON。
          if (activity === 'retrying') raw = ''
          if (revision === generationRevisionRef.current) setGenerateActivity(activity === 'retrying' ? 'retrying' : '')
        },
      })
      if (revision !== generationRevisionRef.current) return
      if (completion.finishReason === 'length' || completion.finishReason === 'max_tokens') {
        throw new Error('角色卡输出达到当前模型的长度上限，未写入半张卡。请换输出上限更高的模型，或把设定再精简一点后重试。')
      }
      const generated = parseCharacterWorkshopDraft(raw)
      setResult(generated)
      setBaseCharacter(null); setEnhanceNote('')
      setPendingCopilotPatch(null); setCopilotUndoStack([]); setCopilotNext(''); setCopilotContinue(''); setCopilotError(''); setCopilotState('idle')
      markCopilotSwitch(`生成了新卡「${generated.name || '未命名'}」`)
      setState('idle')
    } catch (cause) {
      if (controller.signal.aborted) { setState('idle'); return }
      setError(workshopRequestError(cause, channel, '生成失败，请重试。'))
      setState('error')
    }
  }

  const appendCopilotMessage = (role: WorkshopCopilotMessage['role'], content: string, images?: WorkshopCopilotMessage['images'], files?: WorkshopCopilotMessage['files']) => {
    const message = { id: crypto.randomUUID(), role, content, createdAt: Date.now(), ...(images?.length ? { images } : {}), ...(files?.length ? { files } : {}) }
    setCopilotMessages((current) => [...current, message])
    return message
  }

  const askCopilot = async (quickRequest?: string, options: { autoStep?: number; lookupNote?: string } = {}) => {
    const autoStep = options.autoStep || 0
    const lookupNote = options.lookupNote || ''
    if (!lookupNote) copilotLookupRef.current = 0
    const typedRequest = (quickRequest ?? composerRef.current?.getText() ?? '').trim()
    const request = typedRequest || (copilotImages.length ? '请查看我附上的截图，结合当前工坊草稿和已有正则，指出画面里不对的地方，并给出可以写入工坊的修正方案。' : copilotFiles.length ? '我发了文件给你，先读一下，说说里面是什么、可以怎么用到这张卡上。' : '')
    if (!request || copilotState !== 'idle' || copilotImageBusy) return
    if (!channel?.apiKey.trim() || !channel.modelName.trim()) { setCopilotError('当前 API 渠道还没有可用的密钥或模型，请先去 API 设置。'); return }
    if (!autoStep) copilotAutoStepRef.current = 0
    setCopilotNext('')
    const draft = resultRef.current || result || createEmptyCharacterWorkshopDraft()
    const revision = generationRevisionRef.current
    copilotControllerRef.current?.abort()
    const controller = new AbortController()
    copilotControllerRef.current = controller
    const { older: olderHistory, live: history } = splitCopilotHistory(copilotMessages)
    const images = copilotImages
    const files = lookupNote || autoStep ? [] : copilotFiles
    const fileBlock = files.length ? attachmentPromptText(files, true, 24_000) : ''
    const displayImages = images.map(({ id, name, thumbnailUrl }) => ({ id, name, dataUrl: thumbnailUrl }))
    // 翻卡后的接续轮不再重复显示她的话
    const userMessage = lookupNote ? null : appendCopilotMessage('user', autoStep ? `▸ 接着做：${request}` : request, displayImages, files.map(({ name, size }) => ({ name, size })))
    setCopilotInput(''); setCopilotImages([]); if (files.length) setCopilotFiles([]); setCopilotError(''); setCopilotState('thinking')
    let raw = ''
    try {
      const recalled = [await recallMemoryBlock(request, history), recallOldTranscript(request, olderHistory)].filter(Boolean).join('\n')
      if (controller.signal.aborted) throw new DOMException('aborted', 'AbortError')
      const prompt = buildWorkshopCopilotPrompt({ draft, request: lookupNote ? `${request}\n\n（系统：${lookupNote}现在直接回答她上面这句，不要再说“去翻一下”。）` : fileBlock ? `${request}\n\n${fileBlock}` : request, messages: history, memory: copilotMemory, profile: recalled, now: Date.now(), references: [copilotReferences, (() => { try { return referenceMemory && refCards.length ? referenceMemory(refCards, request, history.map((message) => ({ role: message.role, content: message.content }))) : '' } catch { return '' } })()].filter(Boolean).join('\n\n'), library: copilotLibrary, pendingPatch: copilotAutoApply ? null : pendingCopilotPatch, autoApply: copilotAutoApply, autoStep, boundCard: (baseCharacter || nameMatchedBase)?.name })
      const content: ChatApiContentPart[] = [
        { type: 'text', text: prompt },
        ...images.map((image): ChatApiContentPart => ({ type: 'image_url', image_url: { url: image.dataUrl, detail: 'high' } })),
      ]
      const completion = await completeChat({
        api: channel,
        messages: [
          { role: 'system', content: withCopilotName(withCopilotPersona('你是惟境 AI 角色卡工坊助手，用户长期合作的角色卡搭档：可以自由聊天、给意见，也能用 patch 工具亲手做卡改卡。严格按用户提示输出单个 JSON 对象，不要 Markdown。', loadCopilotPersona()), loadCopilotIdentity()) },
          { role: 'user', content },
        ],
        // Copilot replies are a compact JSON patch, not a full card. Keeping
        // the ceiling aligned with card generation avoids credit-gated relays
        // rejecting the request before they generate anything.
        temperature: .66, topP: .9, maxTokens: 8000, streaming: true, firstActivityTimeoutMs: 120_000, signal: controller.signal,
        onDelta: (delta) => { raw += delta },
        onActivity: (activity) => { if (activity === 'retrying') raw = '' },
      })
      if (revision !== generationRevisionRef.current || controller.signal.aborted) return
      if (completion.finishReason === 'length' || completion.finishReason === 'max_tokens') {
        throw new Error('这次要写进去的原文太长，助手的回复被模型长度上限截断了，未写入半截内容。可以分几次发：例如先让它写人设，再单独发世界观。')
      }
      const response = parseWorkshopCopilotResponse(raw)
      if (response.readCards?.length && !response.patch && copilotLookupRef.current < 1) {
        copilotLookupRef.current += 1
        const { ids, missing } = searchWorkshopLibrary(characters, response.readCards)
        const fresh = ids.filter((id) => !copilotRefIds.includes(id))
        const names = ids.map((id) => characters.find((card) => card.id === id)?.name || '').filter(Boolean)
        if (fresh.length) setCopilotRefIds((current) => [...fresh, ...current.filter((id) => !fresh.includes(id))].slice(0, 3))
        appendCopilotMessage('assistant', `${response.reply}\n\n📖 ${names.length ? `翻了：${names.join('、')}（已放进参考卡，只读）` : '角色库里没找到'}${missing.length && names.length ? `；没找到：${missing.join('、')}` : ''}`)
        const note = `${names.length ? `已把「${names.join('、')}」的完整卡读进参考卡。` : ''}${missing.length ? `角色库里没找到：${missing.join('、')}（别编，问她是哪张或让她导入）。` : ''}`
        setCopilotState('idle')
        setCopilotLookup({ request, note })
        return
      }
      // v387：她要改的是角色库里那张卡本身 → 整张载入草稿并绑定原卡，接着改（之后「更新原卡」覆盖）
      let editLoadedNote = ''
      if (response.editCard) {
        const { ids, missing } = searchWorkshopLibrary(characters, [response.editCard], 1)
        const target = ids.length ? characters.find((card) => card.id === ids[0]) : undefined
        if (target && baseCharacter?.id !== target.id) {
          const loaded = workshopDraftFromCharacter(target)
          if (resultRef.current) pushCopilotUndo(resultRef.current)
          resultRef.current = loaded
          setResult(loaded); setBaseCharacter(target); setAvatar(target.avatar || ''); setCardImage(''); setPendingCopilotPatch(null); setEnhanceNote('')
          editLoadedNote = `\n\n📝 已把「${target.name}」整张调进草稿，绑定原卡——改完点「更新原卡」就覆盖角色库里那张。`
          if (!response.patch && copilotLookupRef.current < 1) {
            copilotLookupRef.current += 1
            appendCopilotMessage('assistant', `${response.reply}${editLoadedNote}`)
            setCopilotState('idle')
            setCopilotLookup({ request, note: `已把「${target.name}」整张载入当前草稿并绑定原卡，现在直接按她的话改草稿（patch），改完提醒她点「更新原卡」。` })
            return
          }
        } else if (!target) {
          editLoadedNote = `\n\n（角色库里没找到「${missing[0] || response.editCard}」，草稿没换）`
        }
      }
      if (response.patch && copilotAutoApply) {
        const before = resultRef.current || createEmptyCharacterWorkshopDraft()
        const after = applyWorkshopCopilotPatch(before, response.patch)
        pushCopilotUndo(before)
        resultRef.current = after
        setResult(after)
        setPendingCopilotPatch(null)
        appendCopilotMessage('assistant', `${response.reply}${editLoadedNote}\n\n✓ 已写入：${describeWorkshopCopilotPatch(response.patch).join('、') || response.patch.summary}`)
      } else {
        appendCopilotMessage('assistant', `${response.reply}${editLoadedNote}`)
        if (response.patch) setPendingCopilotPatch(response.patch)
      }
      if (response.drawImage) void drawCopilotImage(response.drawImage)
      if (response.next) {
        const canChain = copilotAutoApply && copilotAutoStepRef.current < MAX_COPILOT_AUTO_STEPS
        if (canChain) { copilotAutoStepRef.current += 1; setCopilotContinue(response.next) }
        else setCopilotNext(response.next)
      }
      setCopilotState('idle')
    } catch (cause) {
      if (userMessage) setCopilotMessages((current) => current.filter((message) => message.id !== userMessage.id))
      setCopilotInput(typedRequest)
      setCopilotImages(images)
      if (files.length) setCopilotFiles(files)
      if (autoStep) { setCopilotInput(''); setCopilotNext(typedRequest) }
      if (controller.signal.aborted) { setCopilotState('idle'); return }
      setCopilotError(workshopRequestError(cause, channel, '工坊助手暂时没接住，请重试。'))
      setCopilotState('idle')
    }
  }

  const drawCopilotImage = async (prompt: string) => {
    drawControllerRef.current?.abort()
    const controller = new AbortController()
    drawControllerRef.current = controller
    setDrawing(true); setCopilotError('')
    try {
      const dataUrl = await generateWorkshopImage(imageGen, prompt, controller.signal)
      if (controller.signal.aborted) return
      setCopilotMessages((current) => [...current, { id: crypto.randomUUID(), role: 'assistant', content: `画好了（用的 ${imageGen.model.trim() || '生图模型'}），喜欢就点「设为卡面」～`, createdAt: Date.now(), generated: true, images: [{ id: crypto.randomUUID(), name: '形象图', dataUrl }] }])
    } catch (cause) {
      if (!controller.signal.aborted) setCopilotError(cause instanceof Error ? cause.message : '这张没画出来，再说一次试试。')
    } finally {
      if (drawControllerRef.current === controller) { drawControllerRef.current = null; setDrawing(false) }
    }
  }
  const setAsCover = async (dataUrl: string) => {
    setCardImage(dataUrl)
    try { setAvatar(await onAvatar(await dataUrlToFile(dataUrl, currentDraftName() || '形象图'))) } catch { setAvatar(dataUrl) }
    setCoverNotice('已设为卡面，进工坊页保存或更新原卡就会带上。')
    window.setTimeout(() => setCoverNotice(''), 5000)
  }

  // v383：把这次会话记进跨卡长期记忆。后台跑，不挡界面；失败就保留旧记忆。
  // v386：记进记忆库（卡片档案 / 经过 / 偏好…，带日期）。只提炼上次记到之后的新对话（distilled-through 标记）；
  // 自动触发：聊长了、压缩、清空会话、离开窗口/页面、切到后台；也能在记忆库里手动点。离开后才回来的结果直接写进存储。
  const distillCopilotProfile = async (input: { messages: WorkshopCopilotMessage[]; sessionMemory: string; draftName: string }, manual = false) => {
    if (!channel?.apiKey.trim() || !channel.modelName.trim()) { if (manual) setCopilotError('当前 API 渠道还没有可用的密钥或模型。'); return }
    if (distillInFlight) return
    const through = readDistilledThrough()
    const index = through ? input.messages.findIndex((message) => message.id === through) : -1
    let pending = index >= 0 ? input.messages.slice(index + 1) : input.messages
    if (manual && !pending.some((message) => message.role === 'user')) pending = input.messages.slice(-24)
    const userCount = pending.filter((message) => message.role === 'user').length
    if (userCount < (manual ? 1 : 2) && !input.sessionMemory.trim()) { if (manual) setCopilotError('这次聊得还太少，多聊几句再记。'); return }
    distillInFlight = true
    if (mountedRef.current) setCopilotProfileBusy(true)
    const stamps = pending.map((message) => message.createdAt || 0).filter((ts) => ts > 0)
    const now = Date.now()
    const window = { minTs: stamps.length ? Math.min(...stamps) : now, maxTs: stamps.length ? Math.max(...stamps) : now }
    const api = channel
    let raw = ''
    try {
      await completeChat({
        api,
        messages: [
          { role: 'system', content: '你只输出严格有效的 JSON（add / update / remove），不使用 Markdown，不添加解释。' },
          { role: 'user', content: buildWorkshopCopilotMemoryDistillPrompt({ existing: listMemoriesForDistill(memoriesRef.current), sessionMemory: input.sessionMemory, messages: pending.map(({ images: _images, ...message }) => message), draftName: input.draftName, referenceNames: refCardsRef.current, now }) },
        ],
        temperature: .2, topP: .8, maxTokens: 3200, streaming: false, signal: new AbortController().signal,
        onDelta: (delta) => { raw += delta },
      })
      const ops = parseDistilledMemory(raw, { ...window, anchor: window.maxTs })
      if (ops.add.length || ops.update.length || ops.remove.length) {
        if (mountedRef.current) setCopilotMemories((current) => applyDistilledMemory(current, ops))
        else saveCopilotMemories(applyDistilledMemory(loadCopilotMemories().entries, ops))
      }
      const last = pending[pending.length - 1]
      if (last) writeDistilledThrough(last.id)
    } catch (cause) {
      if (manual && mountedRef.current) setCopilotError(workshopRequestError(cause, api, '记忆没写进去，请重试。'))
    } finally {
      distillInFlight = false
      if (mountedRef.current) setCopilotProfileBusy(false)
    }
  }
  const distillRef = useRef(distillCopilotProfile)
  distillRef.current = distillCopilotProfile
  const autoDistillRef = useRef({ messages: copilotMessages, sessionMemory: copilotMemory, draftName: '' })
  autoDistillRef.current = { messages: copilotMessages, sessionMemory: copilotMemory, draftName: (resultRef.current || result)?.name || '' }
  // 聊长了：上次记到之后又攒了 AUTO_DISTILL_USER_TURNS 句，就在后台记一次
  useEffect(() => {
    if (copilotState !== 'idle' || distillInFlight) return
    const through = readDistilledThrough()
    const index = through ? copilotMessages.findIndex((message) => message.id === through) : -1
    const pendingUsers = (index >= 0 ? copilotMessages.slice(index + 1) : copilotMessages).filter((message) => message.role === 'user').length
    if (pendingUsers >= AUTO_DISTILL_USER_TURNS) void distillRef.current(autoDistillRef.current)
  }, [copilotMessages, copilotState])
  // 离开窗口/页面、切到后台：把还没记的记一下（至少 2 句）
  useEffect(() => {
    mountedRef.current = true
    const onHidden = () => { if (document.visibilityState === 'hidden') void distillRef.current(autoDistillRef.current) }
    document.addEventListener('visibilitychange', onHidden)
    return () => {
      document.removeEventListener('visibilitychange', onHidden)
      void distillRef.current(autoDistillRef.current)
      mountedRef.current = false
    }
  }, [])
  const currentDraftName = () => (resultRef.current || result)?.name || ''

  const compressCopilotContext = async (auto = false) => {
    const { live } = splitCopilotHistory(copilotMessages)
    const keepCount = auto ? 10 : 4
    if (copilotState !== 'idle' || live.length < keepCount + 2) { if (!auto) setCopilotError('至少聊满 6 条消息后再压缩，短对话不用压。'); return }
    if (!channel?.apiKey.trim() || !channel.modelName.trim()) { if (!auto) setCopilotError('当前 API 渠道还没有可用的密钥或模型。'); return }
    const keep = live.slice(-keepCount)
    const compress = live.slice(0, -keepCount)
    const controller = new AbortController()
    if (!auto) copilotControllerRef.current = controller
    if (!auto) { setCopilotError(''); setCopilotState('compressing') }
    compressingRef.current = true
    let raw = ''
    try {
      await completeChat({
        api: channel,
        messages: [
          { role: 'system', content: '你只输出忠实、精简的中文长期记忆摘要，不添加解释。' },
          { role: 'user', content: buildWorkshopCopilotCompressionPrompt(compress, copilotMemory) },
        ],
        temperature: .2, topP: .8, maxTokens: 3000, streaming: false, signal: controller.signal,
        onDelta: (delta) => { raw += delta },
      })
      const memory = raw.trim().replace(/^```\w*\s*/i, '').replace(/\s*```$/i, '')
      if (!memory) throw new Error('模型没有返回摘要。')
      setCopilotMemory(memory)
      setCompressedThrough(compress[compress.length - 1].id)
      if (!auto) setCopilotState('idle')
      void distillCopilotProfile({ messages: [...compress, ...keep], sessionMemory: memory, draftName: currentDraftName() })
    } catch (cause) {
      if (auto) return
      if (controller.signal.aborted) { setCopilotState('idle'); return }
      setCopilotError(workshopRequestError(cause, channel, '压缩失败，请重试。'))
      setCopilotState('idle')
    } finally {
      compressingRef.current = false
    }
  }
  // v394：没压缩的原话攒到 AUTO_COMPRESS_AT 条，后台自动压一次（保留最近 10 条原话，聊天记录不删）
  const compressRef = useRef(compressCopilotContext)
  compressRef.current = compressCopilotContext
  useEffect(() => {
    if (copilotState !== 'idle' || compressingRef.current) return
    if (splitCopilotHistory(copilotMessages).live.length >= AUTO_COMPRESS_AT) void compressRef.current(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [copilotMessages, copilotState])

  const applyCopilotProposal = () => {
    if (!pendingCopilotPatch) return
    const before = result || createEmptyCharacterWorkshopDraft()
    pushCopilotUndo(before)
    const after = applyWorkshopCopilotPatch(before, pendingCopilotPatch)
    resultRef.current = after
    setResult(after)
    setPendingCopilotPatch(null)
    appendCopilotMessage('assistant', copilotNext ? `已经写进草稿了。下一步打算：${copilotNext}，点“继续”我就接着做。` : '已经按你确认的方案写进工坊草稿了。之后还想换颜色、改气泡或调整规则，继续在这里告诉我就行。')
  }

  const undoCopilotApply = () => {
    if (!copilotUndoSnapshot) return
    resultRef.current = copilotUndoSnapshot
    setResult(copilotUndoSnapshot)
    setCopilotUndoStack((current) => current.slice(0, -1))
    setCopilotContinue('')
    appendCopilotMessage('assistant', copilotUndoStack.length > 1 ? `已经退回上一步（还能再退 ${copilotUndoStack.length - 1} 步）。` : '刚才那次写入已经撤销，工坊恢复到修改前。')
  }

  const clearCopilotConversation = () => {
    void distillCopilotProfile({ messages: copilotMessages, sessionMemory: copilotMemory, draftName: currentDraftName() })
    copilotControllerRef.current?.abort()
    setCopilotMessages([]); setCopilotMemory(''); setPendingCopilotPatch(null); setCopilotUndoStack([]); setCopilotNext(''); setCopilotContinue('')
    setCopilotInput(''); setCopilotImages([]); setCopilotFiles([]); setCopilotError(''); setCopilotState('idle')
  }

  const addCopilotImages = async (files: FileList | File[] | null) => {
    if (!files?.length || copilotImageBusy) return
    const room = 3 - copilotImages.length
    if (room <= 0) { setCopilotError('一次最多附 3 张截图，先删掉一张再选。'); return }
    setCopilotImageBusy(true); setCopilotError('')
    try {
      const selected = Array.from(files).slice(0, room)
      const prepared = await Promise.all(selected.map(prepareCopilotImage))
      setCopilotImages((current) => [...current, ...prepared].slice(0, 3))
      if (files.length > room) setCopilotError(`一次最多附 3 张截图，已保留前 ${room} 张。`)
    } catch (cause) {
      setCopilotError(cause instanceof Error ? cause.message : '图片处理失败，请换一张再试。')
    } finally {
      setCopilotImageBusy(false)
      if (copilotImageInputRef.current) copilotImageInputRef.current.value = ''
    }
  }

  const addCopilotFiles = async (list: FileList | File[] | null) => {
    if (!list?.length) return
    const room = 3 - copilotFiles.length
    if (room <= 0) { setCopilotError('一次最多附 3 个文件，先删掉一个再选。'); return }
    setCopilotError('')
    const picked = Array.from(list)
    const readable = picked.filter(isReadableAttachment)
    try {
      const prepared = await Promise.all(readable.slice(0, room).map(prepareChatAttachment))
      setCopilotFiles((current) => [...current, ...prepared].slice(0, 3))
      if (readable.length < picked.length) setCopilotError('有的文件读不了，只能发 TXT、Markdown、JSON、CSV、XML、YAML 这类文字文件；图片请点「图片」。')
      else if (readable.length > room) setCopilotError(`一次最多附 3 个文件，已保留前 ${room} 个。`)
    } catch (cause) {
      setCopilotError(cause instanceof Error ? cause.message : '文件没读进来，换一个试试。')
    } finally {
      if (copilotFileInputRef.current) copilotFileInputRef.current.value = ''
    }
  }

  const routeCopilotPicks = async (picked: File[]) => {
    if (!picked.length) return
    const isImage = (file: File) => file.type.startsWith('image/') || /\.(jpe?g|png|gif|webp|heic|heif|avif)$/i.test(file.name)
    const images = picked.filter(isImage)
    const others = picked.filter((file) => !isImage(file))
    if (images.length) await addCopilotImages(images)
    if (others.length) await addCopilotFiles(others)
  }

  /** v394：换卡/生成新卡只清这张卡的待写入和撤销，聊天记录留着，并记一行分隔，助手也知道换卡了。 */
  const resetCopilot = () => {
    copilotControllerRef.current?.abort()
    setPendingCopilotPatch(null); setCopilotUndoStack([]); setCopilotNext(''); setCopilotContinue(''); setCopilotError(''); setCopilotState('idle')
  }
  function markCopilotSwitch(what: string) {
    setCopilotMessages((current) => current.length ? [...current, { id: crypto.randomUUID(), role: 'assistant', content: `—— ${what}，前面的聊天都还在，可以接着说 ——`, createdAt: Date.now() }] : current)
  }

  const loadExistingCharacter = (character: Character) => {
    generationRevisionRef.current += 1
    controllerRef.current?.abort()
    enhanceControllerRef.current?.abort()
    resetCopilot()
    markCopilotSwitch(`已把「${character.name}」读进工坊`)
    setBaseCharacter(character)
    setResult(workshopDraftFromCharacter(character))
    setAvatar(character.avatar || ''); setCardImage('')
    setEnhanceNote(''); setError(''); setExportNotice(''); setState('idle'); setEnhanceState('idle')
  }

  useEffect(() => {
    if (!loadCharacterId) return
    const character = characters.find((item) => item.id === loadCharacterId)
    onLoadedCharacter?.()
    if (!character || baseCharacter?.id === character.id) return
    if (result && !window.confirm(`工坊里还有没保存的草稿，要换成「${character.name}」吗？`)) return
    loadExistingCharacter(character)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadCharacterId])

  const loadFromLibrary = () => {
    const character = characters.find((item) => item.id === pickCharacterId)
    if (!character) { setError('先在下拉里选一张角色卡。'); setState('error'); return }
    loadExistingCharacter(character)
  }

  const loadFromFile = async (file?: File) => {
    if (!file) return
    setEnhanceState('loading'); setError('')
    try {
      const character = await importCharacterCard(file)
      loadExistingCharacter(character)
      if (file.type === 'image/png' || /\.png$/i.test(file.name)) {
        setCardImage(await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result || '')); reader.onerror = () => reject(new Error('读取立绘失败')); reader.readAsDataURL(file) }))
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '读取角色卡失败。'); setState('error'); setEnhanceState('idle')
    }
  }

  const enhanceExistingCard = async () => {
    if (!result) return
    if (!channel?.apiKey.trim() || !channel.modelName.trim()) { setError('当前 API 渠道还没有可用的密钥或模型，请先去 API 设置。'); setState('error'); return }
    enhanceControllerRef.current?.abort()
    const controller = new AbortController()
    enhanceControllerRef.current = controller
    const revision = generationRevisionRef.current
    const draft = result
    setEnhanceState('enhancing'); setError('')
    let raw = ''
    try {
      await completeChat({
        api: channel,
        messages: [
          { role: 'system', content: '你只输出严格有效的 JSON，不使用 Markdown，不添加解释。' },
          { role: 'user', content: buildCardEnhancePrompt(draft) },
        ],
        temperature: .7, topP: .9, maxTokens: 3000, streaming: false, signal: controller.signal,
        onDelta: (delta) => { raw += delta },
      })
      if (revision !== generationRevisionRef.current || controller.signal.aborted) return
      const enhancement = parseCardEnhanceResponse(raw, 1 + draft.alternateGreetings.length)
      pushCopilotUndo(draft)
      setResult(applyCardEnhancement(draft, enhancement))
      setEnhanceNote(`状态栏：${enhancement.statusFields.map((field) => field.name).join(' · ')}${enhancement.note ? `｜${enhancement.note}` : ''}`)
      setEnhanceState('idle')
    } catch (cause) {
      setEnhanceState('idle')
      if (controller.signal.aborted) return
      setError(workshopRequestError(cause, channel, '补状态栏失败，请重试。')); setState('error')
    }
  }

  const makeCharacter = () => result ? (baseCharacter ? enhancedCopyFromDraft(baseCharacter, result, avatar) : characterFromWorkshopDraft(result, avatar)) : null
  const exportPng = async (imageOverride?: string) => {
    const character = makeCharacter()
    const imageSource = imageOverride || cardImage || avatar
    if (!character || !imageSource) { setError('先点右侧头像位置，上传一张角色立绘。'); return }
    setPngExporting(true); setError(''); setExportNotice('')
    try {
      const blob = await createCharacterCardPng(character, imageSource)
      const filename = `${character.name || '角色卡'}-CardV3.png`.replace(/[\\/:*?"<>|]/g, '_')
      const file = new File([blob], filename, { type: 'image/png' })
      const verified = await importCharacterCard(file)
      if (verified.name !== character.name || (verified.characterBook?.entries.length || 0) !== (character.characterBook?.entries.length || 0)) throw new Error('导出自检未通过，请不要使用这张 PNG')
      const shareData = { files: [file], title: `${character.name} · Card V3` }
      if (navigator.share && (!navigator.canShare || navigator.canShare(shareData))) {
        try {
          await navigator.share(shareData)
          setExportNotice('角色卡已通过自检。iPhone 请在分享面板选择“存储到文件”，不要“存储图像”到相册。')
          return
        } catch (cause) {
          if (cause instanceof DOMException && cause.name === 'AbortError') { setExportNotice('已取消分享，角色卡没有损坏。再次点击即可重新导出。'); return }
        }
      }
      const url = URL.createObjectURL(file)
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename
      document.body.append(anchor); anchor.click(); anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 4000)
      setExportNotice('角色卡已通过自检并下载。请从“文件/下载项”导入，不要转存到照片 App。')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '带元数据 PNG 导出失败。')
    } finally { setPngExporting(false) }
  }
  const clear = () => {
    generationRevisionRef.current += 1
    controllerRef.current?.abort()
    copilotControllerRef.current?.abort()
    enhanceControllerRef.current?.abort()
    setBaseCharacter(null); setEnhanceNote(''); setEnhanceState('idle')
    setBrief(initialBrief); setResult(null); setAvatar(''); setCardImage(''); setError(''); setExportNotice(''); setState('idle')
    setPendingCopilotPatch(null); setCopilotUndoStack([]); setCopilotNext(''); setCopilotContinue(''); setCopilotError(''); setCopilotState('idle')
    markCopilotSwitch('草稿已清空')
    localStorage.removeItem(WORKSHOP_STORAGE_KEY)
  }

  const askCopilotRef = useRef(askCopilot)
  askCopilotRef.current = askCopilot
  const sendFromComposer = useCallback((text: string) => { void askCopilotRef.current(text) }, [])
  const stopCopilot = useCallback(() => { setCopilotContinue(''); copilotControllerRef.current?.abort() }, [])
  const pickCopilotImage = useCallback(() => copilotImageInputRef.current?.click(), [])
  const pickCopilotFile = useCallback(() => copilotFileInputRef.current?.click(), [])
  const isWindow = mode === 'window'
  const [windowSheetOpen, setWindowSheetOpen] = useState(false)
  // v395：右侧抽屉 + 助手的头像/名字
  const [drawerPanel, setDrawerPanel] = useState<WorkshopDrawerPanel>('home')
  const [copilotIdentity, setCopilotIdentity] = useState<CopilotIdentity>(loadCopilotIdentity)
  const copilotName = copilotDisplayName(copilotIdentity)
  const patchCopilotIdentity = (patch: Partial<CopilotIdentity>) => setCopilotIdentity((current) => saveCopilotIdentity({ ...current, ...patch }))
  const closeDrawer = useCallback(() => { setWindowSheetOpen(false); setDrawerPanel('home'); setRefPickerOpen(false) }, [])
  const openDrawer = (panel: WorkshopDrawerPanel = 'home') => { setApiPickerOpen(false); setDrawerPanel(panel); setWindowSheetOpen(true) }
  const fullStyle = copilotFull && copilotFullBox ? { top: `${copilotFullBox.top}px`, height: `${copilotFullBox.height}px` } : undefined
  const windowStyle = isWindow && copilotFullBox ? { top: `${copilotFullBox.top}px`, height: `${copilotFullBox.height}px` } : undefined
  const copilotIdle = copilotState === 'idle'

  // ── v386：助手的各个部件，工坊页卡片和主页整屏窗口共用同一份（同一套 state / 逻辑）──
  const modelChip = <button type="button" className="copilot-live" aria-expanded={apiPickerOpen} title="点开换渠道 / 模型" {...tap(() => setApiPickerOpen((open) => !open))}><i />{channel?.modelName || '未选择模型'} ▾</button>
  const apiPopover = apiPickerOpen && <div className="copilot-api-popover"><WorkshopApiPicker compact channels={channels} channelId={baseChannel?.id || ''} pickedModel={pickedModel} onChannelChange={setChannelId} onModelChange={setPickedModel} /><small>{isWindow ? '和工坊页「生成所用渠道」是同一个设置。' : '和页面下方「生成所用渠道」是同一个设置。'}</small></div>
  const toolbarButtons = <>
    <button className={copilotAutoApply ? 'active' : ''} aria-pressed={copilotAutoApply} onClick={() => setCopilotAutoApply((value) => !value)}>{copilotAutoApply ? '直接改：开' : '直接改：关（先确认）'}</button>
    <button disabled={copilotState !== 'idle' || copilotMessages.length < 6} onClick={() => void compressCopilotContext()}>{copilotState === 'compressing' ? '压缩中…' : '压缩上下文'}</button>
    <button disabled={!copilotMessages.length && !copilotMemory && !pendingCopilotPatch} onClick={clearCopilotConversation}>清空会话</button>
    <button className={copilotRefIds.length ? 'active' : ''} aria-expanded={refPickerOpen} onClick={() => setRefPickerOpen((open) => !open)}>{copilotRefIds.length ? `参考卡 · ${refCards.map((card) => card.name).join('、')}` : '＋参考卡'}</button>
  </>
  const refPickerBody = <div className="copilot-ref-picker">
    <small>从角色库选 1–3 张卡给助手读（只读，不会改它们）。比如选主角卡，再说“按这张卡捏 XX 的副卡”，它会延续那张卡的世界观和世界书。</small>
    <input type="search" value={refQuery} placeholder="搜卡名或故事名" onChange={(event) => setRefQuery(event.target.value)} />
    <div className="copilot-ref-list">
      {refCandidates.length === 0 && <p>角色库里没有匹配的卡。</p>}
      {refCandidates.map((character) => {
        const picked = copilotRefIds.includes(character.id)
        return <button type="button" key={character.id} className={picked ? 'picked' : ''} disabled={!picked && copilotRefIds.length >= 3} onClick={() => toggleRefCard(character.id)}>
          <b>{picked ? '✓ ' : ''}{character.name || '未命名'}</b>
          <span>{[character.libraryGroup, character.libraryRole, character.characterBook?.entries?.length ? `世界书 ${character.characterBook.entries.length} 条` : ''].filter(Boolean).join(' · ') || character.tagline?.slice(0, 24)}</span>
        </button>
      })}
    </div>
    <div className="copilot-profile-actions">
      <button type="button" disabled={!copilotRefIds.length} onClick={() => setCopilotRefIds([])}>不用参考卡</button>
      <button type="button" onClick={() => { setRefPickerOpen(false); setDrawerPanel('home') }}>好了</button>
    </div>
  </div>
  const refPicker = refPickerOpen && refPickerBody
  const memoryEntry = <button type="button" className="copilot-memory copilot-memory-entry" onClick={() => setMemoryPanelOpen(true)}>
    <span><b>助手记得的你 · 记忆库 · {copilotMemories.length} 条</b><small>{copilotProfileBusy ? '正在记…' : semanticUse ? '每轮按意思挑相关的几条（语义召回）' : '每轮按关键词挑相关的几条'}</small></span><i>›</i>
  </button>
  const memoryPanel = memoryPanelOpen && <WorkshopMemoryPanel entries={copilotMemories} onChange={setCopilotMemories} semanticOn={copilotSemanticOn} semanticAvailable={semanticAvailable} onToggleSemantic={() => setCopilotSemanticOn((value) => !value)} distillBusy={copilotProfileBusy} distillDisabled={!copilotIdle} onDistill={() => void distillCopilotProfile({ messages: copilotMessages, sessionMemory: copilotMemory, draftName: currentDraftName() }, true)} onClose={() => setMemoryPanelOpen(false)} />
  const sessionMemoryEl = copilotMemory && <details className="copilot-memory"><summary>本张卡已压缩的会话记忆</summary><p>{copilotMemory}</p></details>
  const renderQuickPrompts = (after?: () => void) => <div className="copilot-quick">
    {(refCards.length && !result ? [`按${refCards[0].name}的世界观，捏一张里面某个 NPC 的副卡（先问我是谁）`, '先给我列一下参考卡里有哪些 NPC'] : result ? ['修改开场白与气泡', '状态栏按这个角色重新设计', '检查并修好现有正则', '把角色消息气泡换一种风格'] : ['我有个新人设，陪我从零做一张卡', '先问我几个问题再动手']).map((request) => <button key={request} disabled={copilotState !== 'idle'} onClick={() => { after?.(); void askCopilot(request) }}>{request}</button>)}
  </div>
  const quickPrompts = renderQuickPrompts()
  const previewEl = previewDraft && <WorkshopPreview draft={previewDraft} avatar={avatar} userName={userName} pending={Boolean(pendingCopilotPatch)} />
  const welcomeEl = <div className="copilot-welcome"><strong>你可以像聊天一样慢慢说。</strong><p>{result ? '比如“状态栏不要了”“状态栏改成三栏：心情、伤势、对你”“把开场白和气泡一起改成紫灰色”“只改开场，不动正文剧情”。' : '把人设、脑洞或一段原文直接丢给我。我会先问清关键的地方，再按人物档案 → 开场白 → 世界书 → 状态栏与美化，一步步把整张卡做出来；状态栏要不要、长什么样，跟你商量着定。'}</p></div>
  // v386：每天她的第一句上面标日期（同人格窗口的〔日期〕标记；请求里也带）
  const dayMarkers = tlHistoryDayMarkers(copilotMessages)
  const renderMessages = (withAvatar: boolean) => <>
    {copilotMessages.map((message) => <Fragment key={message.id}>{dayMarkers.has(message) && <div className="copilot-day-marker" role="separator">{tlAbsDate(message.createdAt, { time: true })}</div>}<div className={`copilot-message ${message.role}`}>
      {withAvatar && message.role === 'assistant' && <i className="ww-bubble-avatar" aria-hidden="true">{copilotIdentity.avatar ? <img src={copilotIdentity.avatar} alt="" /> : '✦'}</i>}
      <span>{message.role === 'user' ? '你' : '工坊助手'}</span>
      {!!message.files?.length && <div className="copilot-message-files">{message.files.map((file, index) => <span key={`${file.name}-${index}`}>📄 {file.name}</span>)}</div>}
      {!!message.images?.length && <div className={`copilot-message-images${message.generated ? ' generated' : ''}`}>{message.images.map((image, index) => <button type="button" key={image.id} className="copilot-image-open" aria-label="看大图" onClick={() => setViewer({ images: message.images!.map((item) => ({ id: item.id, dataUrl: item.dataUrl })), index })}><img src={image.dataUrl} alt={image.name || '用户截图'} /></button>)}</div>}
      <p>{message.content}</p>
      {message.generated && message.images?.[0] && <div className="copilot-image-actions">
        <button type="button" onClick={() => void setAsCover(message.images![0].dataUrl)}>{(cardImage || avatar) === message.images[0].dataUrl || cardImage === message.images[0].dataUrl ? '✓ 已是卡面' : '设为卡面'}</button>
        <button type="button" className={result ? '' : 'soft'} disabled={pngExporting} onClick={() => { if (!result) { setCopilotError('还没有草稿：先让它把卡建出来，或者把要用的卡调进草稿，再下载带元数据的 PNG。'); return } void setAsCover(message.images![0].dataUrl); void exportPng(message.images![0].dataUrl) }}>{pngExporting ? '导出中…' : '下载角色卡 PNG'}</button>
      </div>}
    </div></Fragment>)}
    {drawing && <div className="copilot-message assistant thinking">{withAvatar && <i className="ww-bubble-avatar" aria-hidden="true">{copilotIdentity.avatar ? <img src={copilotIdentity.avatar} alt="" /> : '✦'}</i>}<span>{copilotName}</span><p>正在画<span className="copilot-dots">•••</span> <button type="button" className="copilot-draw-stop" onClick={() => drawControllerRef.current?.abort()}>停止</button></p></div>}
    {viewer && <ChatImageViewer images={viewer.images} startIndex={viewer.index} onClose={() => setViewer(null)} />}
    {(coverNotice || exportNotice) && <p className="copilot-cover-notice" role="status">{exportNotice || coverNotice}</p>}
    {copilotState === 'thinking' && <div className="copilot-message assistant thinking">{withAvatar && <i className="ww-bubble-avatar" aria-hidden="true">{copilotIdentity.avatar ? <img src={copilotIdentity.avatar} alt="" /> : '✦'}</i>}<span>{copilotName}</span><p>{copilotAutoStepRef.current ? `正在做第 ${copilotAutoStepRef.current + 1} 步` : '正在想'}<span className="copilot-dots">•••</span></p></div>}
  </>
  const proposalEl = pendingCopilotPatch && <div className="copilot-proposal">
    <div><small>待确认改动</small><strong>{pendingCopilotPatch.summary}</strong></div>
    <ul>{describeWorkshopCopilotPatch(pendingCopilotPatch).map((item) => <li key={item}>{item}</li>)}</ul>
    <p>你可以继续聊天让它调整这份方案，满意后再写入。</p>
    <div><button onClick={() => setPendingCopilotPatch(null)}>放弃</button><button className="primary" onClick={applyCopilotProposal}>写入整个工坊</button></div>
  </div>
  const nextEl = copilotNext && copilotState === 'idle' && <div className="copilot-undo copilot-next"><span>下一步：{copilotNext}</span><button disabled={Boolean(pendingCopilotPatch)} onClick={() => { const step = copilotNext; copilotAutoStepRef.current += 1; setCopilotNext(''); void askCopilot(step, { autoStep: copilotAutoStepRef.current }) }}>{pendingCopilotPatch ? '先写入再继续' : '继续'}</button></div>
  const undoEl = copilotUndoSnapshot && <div className="copilot-undo"><span>{copilotUndoStack.length > 1 ? `改动已写入草稿 · 可退 ${copilotUndoStack.length} 步` : '上一次改动已写入草稿'}</span><button disabled={copilotState !== 'idle'} onClick={undoCopilotApply}>撤销上一步</button></div>
  const errorEl = copilotError && <div className="workshop-error">{copilotError}</div>
  const filePreviewEl = !!copilotFiles.length && <div className="copilot-file-preview">
    {copilotFiles.map((file) => <div key={file.id}><span aria-hidden="true">📄</span><span><b>{file.name}</b><small>{attachmentSizeLabel(file.size)}{file.truncated ? ' · 太长，只读前 20 万字' : ''}</small></span><button type="button" aria-label={`移除 ${file.name}`} onClick={() => setCopilotFiles((current) => current.filter((item) => item.id !== file.id))}>×</button></div>)}
  </div>
  const imagePreviewEl = !!copilotImages.length && <div className="copilot-image-preview">
    {copilotImages.map((image) => <div key={image.id}><img src={image.thumbnailUrl} alt={image.name} /><button type="button" aria-label={`移除 ${image.name}`} onClick={() => setCopilotImages((current) => current.filter((item) => item.id !== image.id))}>×</button></div>)}
  </div>
  // v398：「＋」只用这一个不带 accept 的选择框：iOS 会弹「照片图库 / 拍照 / 选取文件」，图片走截图、文字文件走附件。
  // 不加 accept：iOS 遇到不认识的扩展名会把文件全变灰，改在代码里按名字/类型筛。
  const imageInputEl = <><input ref={copilotImageInputRef} className="copilot-image-input" type="file" accept="image/*" multiple onChange={(event) => void addCopilotImages(event.currentTarget.files)} /><input ref={copilotFileInputRef} className="copilot-image-input" type="file" multiple onChange={(event) => { const picked = Array.from(event.currentTarget.files || []); event.currentTarget.value = ''; void routeCopilotPicks(picked) }} /></>
  const composerEl = <WorkshopCopilotComposer ref={composerRef} placeholder={result ? '说说哪里不满意，也可以附截图让它直接看…' : '先聊角色构想，或附参考图从零开始建立草稿…'} disabled={copilotState !== 'idle'} thinking={copilotState === 'thinking'} imageBusy={copilotImageBusy} imageCount={copilotImages.length} fileCount={copilotFiles.length} onSend={sendFromComposer} onStop={stopCopilot} onPickImage={pickCopilotImage} onPickFile={pickCopilotFile} onFocus={onComposerFocus} />

  if (isWindow) {
    const showUpdateOriginal = Boolean(updateTarget && onUpdate && result && copilotUndoStack.length)
    const hasStatus = Boolean(refCards.length || pendingCopilotPatch || (copilotNext && copilotIdle) || copilotUndoSnapshot || showUpdateOriginal)
    return <div className="workshop-window-page">
      <div className={`workshop-window${copilotFullBox?.keyboard ? ' kb-open' : ''}`} style={windowStyle}>
        <header className="ww-header">
          <button type="button" className="ww-icon ww-back" aria-label="返回" {...tap(onBack)}>‹</button>
          <button type="button" className="ww-avatar" aria-label="改头像和名字" {...tap(() => openDrawer('identity'))}>{copilotIdentity.avatar ? <img src={copilotIdentity.avatar} alt="" /> : '✦'}</button>
          <div className="ww-title"><strong>{copilotIdentity.name || 'AI 工坊助手'}</strong>{modelChip}</div>
          <button type="button" className="ww-draft" title="打开工坊页看/改整张草稿" {...tap(() => onOpenDraft?.())}>{result ? `草稿·${result.name || '未命名'}` : '草稿'}</button>
          <button type="button" className="ww-icon ww-more" aria-label="更多设置" aria-expanded={windowSheetOpen} {...tap(() => openDrawer())}>⋯</button>
        </header>
        {apiPopover}
        {hasStatus && <div className="ww-status">
          {!!refCards.length && <button type="button" className="ww-ref-chip" onClick={() => openDrawer('refs')}>参考卡 · {refCards.map((card) => card.name).join('、')}</button>}
          {proposalEl}
          {nextEl}
          {undoEl}
          {showUpdateOriginal && updateTarget && <div className="copilot-undo ww-update-original"><span>草稿改的是「{updateTarget.name}」</span><button disabled={copilotState !== 'idle'} onClick={updateOriginalCard}>更新原卡</button></div>}
        </div>}
        <div ref={copilotChatRef} className="copilot-chat ww-chat" aria-live="polite">
          {copilotMessages.length === 0 && copilotState !== 'thinking' && <>{welcomeEl}{quickPrompts}</>}
          {renderMessages(true)}
          <div ref={copilotEndRef} />
        </div>
        {errorEl}
        {filePreviewEl}
        {imagePreviewEl}
        {imageInputEl}
        <div className="ww-composer">{composerEl}</div>
      </div>
      <WorkshopCopilotDrawer open={windowSheetOpen} panel={drawerPanel} onPanel={(panel) => { setDrawerPanel(panel); setRefPickerOpen(panel === 'refs') }} onClose={closeDrawer} tap={tap}
        name={copilotIdentity.name || 'AI 工坊助手'} avatar={copilotIdentity.avatar} customName={copilotIdentity.name} onRename={(name) => patchCopilotIdentity({ name })}
        onAvatarFile={(file) => { void onAvatar(file).then((avatar) => patchCopilotIdentity({ avatar })).catch(() => setCopilotError('头像没读进来，换一张试试。')) }} onResetAvatar={() => patchCopilotIdentity({ avatar: '' })}
        autoApply={copilotAutoApply} onToggleAutoApply={() => setCopilotAutoApply((value) => !value)}
        memoryCount={copilotMemories.length} memoryHint={copilotProfileBusy ? '正在记…' : semanticUse ? '它记得的你 · 每轮按意思挑相关的几条' : '它记得的你 · 每轮按关键词挑相关的几条'} onMemory={() => { closeDrawer(); setMemoryPanelOpen(true) }}
        refLabel={refCards.map((card) => card.name).join('、')} refPicker={refPickerBody} quickPrompts={renderQuickPrompts(closeDrawer)}
        compressing={copilotState === 'compressing'} canCompress={copilotState === 'idle' && copilotMessages.length >= 6} onCompress={() => { closeDrawer(); void compressCopilotContext() }}
        sessionMemory={copilotMemory} preview={previewEl || null}
        imageGen={imageGen} imageGenLabel={workshopImageGenLabel(imageGen)} onImageGen={(next) => { setImageGen(next); saveWorkshopImageGen(next) }}
        modelLabel={channel?.modelName || '未选择'} apiPicker={<WorkshopApiPicker compact channels={channels} channelId={baseChannel?.id || ''} pickedModel={pickedModel} onChannelChange={setChannelId} onModelChange={setPickedModel} />}
        canClear={Boolean(copilotMessages.length || copilotMemory || pendingCopilotPatch)} onClear={() => { closeDrawer(); clearCopilotConversation() }}
        hint={`可同时发送文字、最多 3 张截图和 3 个文字文件。草稿做好后点右上角「草稿」进工坊页加入角色库${updateTarget ? '或更新原卡' : ''}。`} />
      {memoryPanel}
    </div>
  }

  return <div className={`workshop-page${copilotFull ? ' copilot-full-open' : ''}`}>
    {memoryPanel}
    <header className="page-header"><button className="icon-button" onClick={onBack}>‹</button><h1>AI 角色卡工坊</h1><div className="header-action"><button className="text-button" onClick={clear}>清空</button></div></header>
    <section className="workshop-stack">
      <div className="workshop-intro"><span>✦</span><div><strong>把脑洞交给我</strong><p>两种做法：跟下面的工坊助手聊着做（它会问、会建议、会自己一步步把整张卡写出来）；或者往下翻填表一键生成。结果都先进草稿，不会覆盖角色库里的任何卡。</p></div></div>
      <div ref={copilotCardRef} className={`workshop-card workshop-copilot${copilotFull ? ' copilot-full' : ''}${copilotFull && copilotFullBox?.keyboard ? ' kb-open' : ''}`} style={fullStyle}>
        <div className="copilot-heading">
          <div className="copilot-avatar">{copilotIdentity.avatar ? <img src={copilotIdentity.avatar} alt="" /> : '✦'}</div>
          <div><strong>{copilotIdentity.name || 'AI 工坊助手'}</strong><small>自由聊 · 从零建卡 · 改人设和美化</small></div>
          {modelChip}
          <button type="button" className="copilot-full-toggle" aria-label={copilotFull ? '收起大窗口' : '放大成全屏聊天'} {...tap(() => copilotFull ? closeCopilotFull() : openCopilotFull())}>{copilotFull ? '收起' : '⤢ 放大'}</button>
        </div>
        {apiPopover}
        <div className="copilot-toolbar">{toolbarButtons}</div>
        {refPicker}
        {memoryEntry}
        {sessionMemoryEl}
        {quickPrompts}
        {previewEl}
        <div ref={copilotChatRef} className="copilot-chat" aria-live="polite">
          {copilotMessages.length === 0 && welcomeEl}
          {renderMessages(false)}
          <div ref={copilotEndRef} />
        </div>
        {proposalEl}
        {nextEl}
        {undoEl}
        {errorEl}
        {filePreviewEl}
        {imagePreviewEl}
        {imageInputEl}
        {composerEl}
        <div className="copilot-hint">可同时发送文字、最多 3 张截图和 3 个文字文件。“直接改”开着时助手改完立刻写进草稿，不满意点“撤销上一步”；关掉则每次都要你点“写入整个工坊”。草稿做好后在页面最下面加入角色库{updateTarget ? '或更新原卡' : ''}。压缩上下文后仅保留截图结论，不保留旧图片。</div>
      </div>

      <div className="workshop-card enhance-card">
        <div className="workshop-section-heading"><div><strong>读取已有角色卡</strong><small>读进草稿后可以跟上面的助手聊着改，改完“更新原卡”或另存；也可以一键给别人做的卡补场景栏、状态栏和正则（开场白正文一字不改）</small></div></div>
        <div className="enhance-pick">
          <select value={pickCharacterId} onChange={(event) => setPickCharacterId(event.target.value)}>
            <option value="">从角色库选一张…</option>
            {characters.map((item) => <option key={item.id} value={item.id}>{item.name}{item.tagline?.startsWith('【美化版】') ? '（美化版）' : ''}</option>)}
          </select>
          <button type="button" disabled={!pickCharacterId || enhanceState !== 'idle'} onClick={loadFromLibrary}>读取</button>
        </div>
        <label className="enhance-file"><span>{enhanceState === 'loading' ? '正在读取…' : '或导入 PNG / JSON 角色卡'}</span><input type="file" accept=".png,.json,image/png,application/json" onChange={async (event) => { const file = event.target.files?.[0]; event.currentTarget.value = ''; await loadFromFile(file) }} /></label>
        {baseCharacter && result && <div className="enhance-loaded">
          <div>已读取：<strong>{baseCharacter.name}</strong> · {1 + result.alternateGreetings.length} 条开场白 · {result.regexScripts.length} 条正则</div>
          {enhanceNote && <small>✓ {enhanceNote}</small>}
          {enhanceState === 'enhancing'
            ? <button type="button" className="workshop-stop" onClick={() => enhanceControllerRef.current?.abort()}>停止</button>
            : <button type="button" className="workshop-generate" onClick={enhanceExistingCard}>{enhanceNote ? '换一版状态栏' : '✦ 读懂人设，补状态栏与正则'}</button>}
          {enhanceState === 'enhancing' && <small>正在读人设、设计状态栏…</small>}
        </div>}
      </div>

      <div className="workshop-card brief-card">
        <div className="workshop-fold-field"><span className="workshop-fold-head">一句话讲讲这个角色 *<button type="button" className="workshop-fold-toggle" onClick={(event) => { event.preventDefault(); setFoldOpen((prev) => ({ ...prev, concept: !prev.concept })) }}>{foldOpen.concept ? '收起 ▴' : '展开全文 ▾'}</button></span><textarea className="workshop-big-text" data-expanded={foldOpen.concept ? '1' : '0'} key={foldOpen.concept ? 'concept-open' : 'concept-fold'} ref={autoGrowRef} rows={10} value={brief.concept} onChange={(event) => { patchBrief({ concept: event.target.value }); autoGrow(event.currentTarget) }} placeholder="例如：国外认识的年下珠宝设计师，表面小奶狗，实际很会以退为进；有自己的品牌和人生目标……" /></div>
        <div className="workshop-two"><label><span>指定姓名</span><input value={brief.name} onChange={(event) => patchBrief({ name: event.target.value })} placeholder="留空让 AI 取名" /></label><label><span>与用户的关系</span><input value={brief.relationship} onChange={(event) => patchBrief({ relationship: event.target.value })} placeholder="旧识、宿敌、契约婚姻…" /></label></div><div className="workshop-fold-field"><span className="workshop-fold-head">想要的开场白（选填）<button type="button" className="workshop-fold-toggle" onClick={(event) => { event.preventDefault(); setFoldOpen((prev) => ({ ...prev, greeting: !prev.greeting })) }}>{foldOpen.greeting ? '收起 ▴' : '展开全文 ▾'}</button></span><textarea className="workshop-big-text" data-expanded={foldOpen.greeting ? '1' : '0'} key={foldOpen.greeting ? 'greeting-open' : 'greeting-fold'} ref={autoGrowRef} rows={8} value={brief.greetingIdea || ''} onChange={(event) => { patchBrief({ greetingIdea: event.target.value }); autoGrow(event.currentTarget) }} placeholder="直接贴一段写好的开场白，会原样保留，只补场景栏和状态栏；也可以只写构想，例如：雨夜医院走廊重逢，他刚做完手术……" /></div>
        <details><summary>细化风格、边界与开场美化</summary><TextArea label="文风与气质" rows={3} value={brief.tone} onChange={(tone) => patchBrief({ tone })} /><TextArea label="感情节奏" rows={3} value={brief.pace} onChange={(pace) => patchBrief({ pace })} /><TextArea label="绝对边界" rows={3} value={brief.boundaries} onChange={(boundaries) => patchBrief({ boundaries })} /><TextArea label="开场白美化偏好" rows={4} value={brief.beautificationHint || ''} onChange={(beautificationHint) => patchBrief({ beautificationHint })} /><div className="workshop-beautification-preview" aria-label="开场白美化结构预览"><div className="workshop-preview-heading"><div><strong>开场白结构预览</strong><small>只展示排版逻辑，不消耗模型额度</small></div><span>✦</span></div><div className="workshop-preview-block scene"><code>&lt;scene&gt;</code><p>时间、地点和环境：先把这一轮的场景交代清楚。</p></div><div className="workshop-preview-block body"><code>剧情正文</code><p>角色的动作、语气和外部事件自然展开，但不替用户决定台词、动作或心理。</p></div><div className="workshop-preview-block status"><code>&lt;gts_status&gt;</code><p>关系：{brief.relationship.trim() || '按当前设定推进'} · 状态：等待用户回应</p></div><div className="workshop-field-hint">生成后，模型会用角色自己的内容替换这三段；关闭正则时，原始标签仍然可读。</div></div></details>
        <WorkshopApiPicker channels={channels} channelId={baseChannel?.id || ''} pickedModel={pickedModel} onChannelChange={setChannelId} onModelChange={setPickedModel} />
        {error && <div className="workshop-error">{error}</div>}
        <button className="workshop-generate" disabled={state === 'generating'} onClick={generate}>{state === 'generating' ? (generateActivity === 'retrying' ? '接口不稳，正在重新连接…' : '正在认真捏人…（长设定约 1–3 分钟）') : result ? '重新生成整张卡' : '✦ 生成角色卡'}</button>
        {state === 'generating' && <button className="workshop-stop" onClick={() => controllerRef.current?.abort()}>停止生成</button>}
      </div>

      {result && <>
        <div className="workshop-result-heading"><div><small>CHARACTER CARD 3.0</small><h2>{result.name}</h2><p>{result.tagline}</p></div><label className="workshop-avatar">{avatar ? <img src={avatar} alt="" /> : <span>＋立绘</span>}<input type="file" accept="image/*" onChange={async (event) => { const file = event.target.files?.[0]; if (file) { setCardImage(await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result || '')); reader.onerror = () => reject(new Error('读取立绘失败')); reader.readAsDataURL(file) })); setAvatar(await onAvatar(file)) } event.currentTarget.value = '' }} /></label></div>
        <div className="workshop-card result-card">
          <div className="workshop-two"><label><span>姓名</span><input value={result.name} onChange={(event) => patchResult({ name: event.target.value })} /></label><label><span>标签</span><input value={result.tags.join('，')} onChange={(event) => patchResult({ tags: event.target.value.split(/[,，]/).map((item) => item.trim()).filter(Boolean) })} /></label></div>
          <label><span>一句话简介</span><input value={result.tagline} onChange={(event) => patchResult({ tagline: event.target.value })} /></label>
          <TextArea label="角色描述（详细人物档案）" rows={14} value={result.description} onChange={(description) => patchResult({ description })} />
          <TextArea label="性格成因与行为逻辑" rows={11} value={result.personality} onChange={(personality) => patchResult({ personality })} />
          <TextArea label="故事背景与初始关系" rows={9} value={result.scenario} onChange={(scenario) => patchResult({ scenario })} />
          <TextArea label="开场白" rows={10} value={result.greeting} onChange={(greeting) => patchResult({ greeting })} />
          <TextArea label="开场白美化协议（每轮回复都要遵守）" rows={12} value={result.beautificationProtocol} onChange={(beautificationProtocol) => patchResult({ beautificationProtocol })} />
          <div className="workshop-field-hint">这是给模型的原始文本规则，不是正则模板。默认顺序是 &lt;scene&gt; 场景栏 → 剧情正文 → &lt;gts_status&gt; 状态栏；即使关闭正则，标签也应该保持可读。</div>
          <OpeningTemplateEditor value={result.openingTemplate} onChange={(openingTemplate) => setResult((current) => {
            if (!current) return current
            const next = { ...current, openingTemplate }
            if (!openingTemplate) delete next.openingTemplate
            return next
          })} onAiFill={fillOpeningTemplate} onStopAi={() => openingFillControllerRef.current?.abort()} aiBusy={openingFillState === 'filling'} aiError={openingFillError} />
          <button
            type="button"
            className="workshop-inline-assistant"
            disabled={copilotState !== 'idle'}
            onClick={() => askCopilot('请同时检查当前开场白正文和负责开场显示的正则：保持剧情正文可编辑，修复角色回复 placement 为 [2]，并让开场气泡在实际聊天页生效。只修改开场白与相关正则，先给我可确认的方案。')}
          >✦ 让工坊助手一起修改开场白与气泡</button>
          <details><summary>高级提示词与示例对话</summary><TextArea label="系统提示词" rows={10} value={result.systemPrompt} onChange={(systemPrompt) => patchResult({ systemPrompt })} /><TextArea label="历史后置指令" rows={8} value={result.postHistoryInstructions} onChange={(postHistoryInstructions) => patchResult({ postHistoryInstructions })} /><TextArea label="示例对话" rows={8} value={result.mesExample} onChange={(mesExample) => patchResult({ mesExample })} /><TextArea label="作者说明" rows={6} value={result.creatorNotes} onChange={(creatorNotes) => patchResult({ creatorNotes })} /></details>
        </div>
        <div className="workshop-card worldbook-preview">
          <div className="workshop-section-heading"><div><strong>世界书小项目</strong><small>{result.worldbook.length} 条 · 可自行添加、删除和逐条编辑</small></div><button onClick={() => patchResult({ worldbook: [...result.worldbook, blankWorldEntry()] })}>＋ 添加</button></div>
          {result.worldbook.length === 0 && <div className="workshop-empty">还没有世界书，点右上角添加一条。</div>}
          {result.worldbook.map((entry, index) => <details key={index}><summary>{entry.title || `条目 ${index + 1}`}</summary><label><span>标题</span><input value={entry.title} onChange={(event) => patchResult({ worldbook: result.worldbook.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item) })} /></label><label><span>关键词</span><input value={entry.keywords.join('，')} onChange={(event) => patchResult({ worldbook: result.worldbook.map((item, itemIndex) => itemIndex === index ? { ...item, keywords: event.target.value.split(/[,，]/).map((value) => value.trim()).filter(Boolean) } : item) })} /></label><TextArea label="正文" value={entry.content} onChange={(content) => patchResult({ worldbook: result.worldbook.map((item, itemIndex) => itemIndex === index ? { ...item, content } : item) })} /><label className="workshop-check"><input type="checkbox" checked={entry.constant === true} onChange={(event) => patchResult({ worldbook: result.worldbook.map((item, itemIndex) => itemIndex === index ? { ...item, constant: event.target.checked } : item) })} /><span>常驻（无需关键词也会发送给模型）</span></label><button className="workshop-delete" onClick={() => patchResult({ worldbook: result.worldbook.filter((_, itemIndex) => itemIndex !== index) })}>删除这条世界书</button></details>)}
        </div>
        <div className="workshop-card worldbook-preview">
          <div className="workshop-section-heading"><div><strong>正则与 UI 美化</strong><small>{result.regexScripts.length} 条 · 可粘贴 HTML/CSS 替换模板</small></div><button onClick={() => patchResult({ regexScripts: [...result.regexScripts, blankRegex()] })}>＋ 添加</button></div>
          {result.regexScripts.length === 0 && <div className="workshop-empty">普通角色卡不必填写；需要状态栏、消息框等美化时再添加。</div>}
          {result.regexScripts.map((script, index) => <details key={script.id}>
            <summary>{script.scriptName || `UI 美化 ${index + 1}`}</summary>
            <label><span>名称</span><input value={script.scriptName} onChange={(event) => patchRegexScript(script.id, { scriptName: event.target.value })} /></label>
            <TextArea label="查找正则" rows={4} value={script.findRegex} onChange={(findRegex) => patchRegexScript(script.id, { findRegex })} />
            <TextArea label="替换内容（支持 HTML/CSS）" rows={8} value={script.replaceString} onChange={(replaceString) => patchRegexScript(script.id, { replaceString })} />
            <div className="workshop-regex-options">
              <strong>作用位置</strong>
              <p>开场白和角色回复请选择“角色回复与开场（2）”。位置 3 在惟境聊天中不会运行。</p>
              <label className="workshop-check"><input type="checkbox" checked={script.placement.includes(1)} onChange={(event) => toggleRegexPlacement(script, 1, event.target.checked)} /><span>用户消息（1）</span></label>
              <label className="workshop-check"><input type="checkbox" checked={script.placement.includes(2)} onChange={(event) => toggleRegexPlacement(script, 2, event.target.checked)} /><span>角色回复与开场（2）</span></label>
              <strong>运行开关</strong>
              <label className="workshop-check"><input type="checkbox" checked={!script.disabled} onChange={(event) => patchRegexScript(script.id, { disabled: !event.target.checked })} /><span>启用这条美化</span></label>
              <label className="workshop-check"><input type="checkbox" checked={script.markdownOnly} onChange={(event) => patchRegexScript(script.id, { markdownOnly: event.target.checked })} /><span>仅 Markdown</span></label>
              <label className="workshop-check"><input type="checkbox" checked={script.promptOnly} onChange={(event) => patchRegexScript(script.id, { promptOnly: event.target.checked })} /><span>仅提示词</span></label>
              <label className="workshop-check"><input type="checkbox" checked={script.runOnEdit} onChange={(event) => patchRegexScript(script.id, { runOnEdit: event.target.checked })} /><span>编辑时运行</span></label>
            </div>
            <button className="workshop-delete" onClick={() => patchResult({ regexScripts: result.regexScripts.filter((item) => item.id !== script.id) })}>删除这条美化</button>
          </details>)}
        </div>
        <div className="workshop-export-block"><div className="workshop-actions"><button onClick={() => { const character = makeCharacter(); if (character) onExport(character) }}>导出 V3 JSON</button><button disabled={!avatar || pngExporting} onClick={() => void exportPng()}>{pngExporting ? '正在生成并自检…' : avatar ? '导出／分享元数据 PNG' : '上传立绘后导出 PNG'}</button>{updateTarget && onUpdate && <button className="primary" onClick={updateOriginalCard}>更新原卡{baseCharacter ? '' : `「${updateTarget.name}」`}</button>}<button className={updateTarget && onUpdate ? '' : 'primary'} onClick={() => { const character = makeCharacter(); if (character) onSave(character) }}>{updateTarget ? '另存为新卡' : '加入角色库'}</button></div>{exportNotice && <div className="workshop-export-notice">✓ {exportNotice}</div>}<div className="workshop-export-tip">iPhone：请选择“存储到文件”，再从文件 App 导入。存进相册会被系统洗掉角色卡元数据。</div></div>
      </>}
    </section>
  </div>
}
