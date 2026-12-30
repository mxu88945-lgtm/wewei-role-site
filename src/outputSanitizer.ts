import { stripFilmBlocks } from './filmBlock'
import { stripTurnContext } from './promptTail'
import { stripImageMemo } from './imageMemo'

const STATUS_INSTRUCTION_MARKER = /(?:#\s*)?注意[:：]?\s*(?:非常重要[！!]?|请严格按照以上格式输出)|必须在每次输出后回复的末尾|参考状态栏输出状态栏|状态栏格式要求如上|请严格遵守以上格式|禁止缺少任何符号\s*[（(]包括空格与换行|(?:获得|倒扣)\s*\d+w?\s*美元.*赛博小费/i
const STORY_START = /(?:<plot>\s*)?(?:```\s*)?(?:⏰|🕰️)\s*时间/i
const STRONG_DIRECTOR_REASONING_MARKER = /controlled by the user|narrator\s*\/\s*director|side characters? and (?:the )?environment|(?:current|character|situation) analysis|internal (?:analysis|reasoning)|chain of thought|(?:we need|let(?:'s| us)) (?:to )?(?:analy[sz]e|reason|plan)/i
const WEAK_DIRECTOR_REASONING_MARKERS = [
  /(?:desperate|calm|angry|conflicted|calculating) but (?:calculating|controlled|determined|cautious)/i,
  /is likely (?:monitoring|planning|trying)/i,
  /has just (?:finished|received|left|arrived)/i,
]
const HIDDEN_BLOCK = /<(think(?:ing)?|analysis|reasoning)\b[^>]*>[\s\S]*?<\/\1\s*>/gi
const OPEN_HIDDEN_BLOCK = /<(?:think(?:ing)?|analysis|reasoning)\b[^>]*>[\s\S]*$/i
const STATUS_TAG_PATTERN = '(?:status|[a-z][\\w-]*_status)'
const STATUS_TAG_NAME = new RegExp(`^${STATUS_TAG_PATTERN}$`, 'i')
const STATUS_OPENING = new RegExp(`<(${STATUS_TAG_PATTERN})\\b[^>]*>`, 'i')
// Cards use both `label: value` and the common SillyTavern-style
// `【label】value` syntax. Treat both as first-class status fields so the
// deterministic completion pass can repair partially emitted panels.
const STATUS_FIELD_MARKER = /(?:^|[\n｜|；;])\s*(?:【([^】\n]{1,40})】\s*|([^：:\n｜|；;<>{}]{1,40}?)\s*[：:]\s*)/g
const STATUS_WRAPPER = new RegExp(`<\\/?${STATUS_TAG_PATTERN}\\b[^>]*>`, 'gi')
const COMPLETE_STATUS_BLOCK = new RegExp(`<(${STATUS_TAG_PATTERN})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`, 'gi')
const OPEN_OR_PARTIAL_STATUS_BLOCK = new RegExp(`<(${STATUS_TAG_PATTERN})\\b[^>]*>[\\s\\S]*?(?:<\\/\\1\\s*>|$)`, 'gi')
const STATUS_BLOCK_WITH_CONTENT = new RegExp(`<(${STATUS_TAG_PATTERN})\\b([^>]*)>([\\s\\S]*?)<\\/\\1\\s*>`, 'gi')
const USER_FACING_STATUS_LABEL = /(^|[\n｜|；;]\s*)(【\s*)?对待用户(\s*】)?\s*([：:])/g

export type StatusFieldValue = { label: string; value: string }

function normalizeStatusLabel(label: string) {
  return label.normalize('NFKC').replace(/\s+/g, '') === '对待用户' ? '对待你' : label
}

/**
 * Status panels address the person reading the chat directly. Older cards and
 * occasional model replies used the product-facing label “对待用户”, which
 * reads like backstage metadata. Rewrite only that exact field label inside a
 * status tag; ordinary story dialogue containing the same words is untouched.
 */
export function normalizeSecondPersonStatusLabels(value: string) {
  STATUS_BLOCK_WITH_CONTENT.lastIndex = 0
  const normalized = value.replace(STATUS_BLOCK_WITH_CONTENT, (_block, tag: string, attributes: string, content: string) => {
    const status = content.replace(USER_FACING_STATUS_LABEL, '$1$2对待你$3$4')
    return `<${tag}${attributes}>${status}</${tag}>`
  })
  STATUS_BLOCK_WITH_CONTENT.lastIndex = 0
  return normalized
}

/** Compare visually different spellings of the same status field as one key. */
export function statusFieldKey(label: string) {
  return normalizeStatusLabel(label)
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .replace(/好感度/g, '好感')
    .replace(/占有欲/g, '占有')
    .toLowerCase()
}

/** Values that look complete but communicate no state are treated as omissions. */
export function isStatusPlaceholder(value: string) {
  return /^(?:本轮未更新|以(?:本轮)?正文明确内容为准|延续当前剧情|当前剧情(?:继续|延续)?|暂无(?:更新|变化)?|未更新|待定)$/u.test(value.trim())
}

function stripTaggedReasoning(value: string) {
  return value
    .replace(HIDDEN_BLOCK, '')
    .replace(/```(?:analysis|reasoning|thinking)\s*[\s\S]*?```/gi, '')
    .replace(OPEN_HIDDEN_BLOCK, '')
    .trimStart()
}

function directorStoryStart(value: string) {
  const scene = /<(?:scene|plot)\b/i.exec(value)
  if (scene) return scene.index
  const labelledFinal = /(?:^|\n)\s*(?:最终(?:正文|输出)|正文|final(?: answer| response)?|response)\s*[:：]\s*/i.exec(value)
  if (labelledFinal) return labelledFinal.index + labelledFinal[0].length

  let offset = 0
  for (const line of value.split('\n')) {
    const cjkCount = (line.match(/[\u3400-\u9fff]/g) || []).length
    if (cjkCount >= 4) return offset + line.search(/\S|$/)
    offset += line.length + 1
  }
  return -1
}

function looksLikeDirectorReasoning(value: string) {
  const opening = value.slice(0, 2600)
  if (STRONG_DIRECTOR_REASONING_MARKER.test(opening)) return true
  return WEAK_DIRECTOR_REASONING_MARKERS.filter((marker) => marker.test(opening)).length >= 2
}

export function containsHiddenReasoning(value: string, director = false) {
  return /<(?:think(?:ing)?|analysis|reasoning)\b|```(?:analysis|reasoning|thinking)/i.test(value)
    || (director && looksLikeDirectorReasoning(value))
}

export function sanitizeAssistantOutput(value: string, options: { director?: boolean } = {}) {
  // v250：[图记:…] 只给应用看（存到那张图上），界面、历史、记忆都不显示；流式时半截也藏。
  let output = stripTaggedReasoning(stripTurnContext(stripImageMemo(value)))
  const opening = output.slice(0, 2600)
  if (options.director && looksLikeDirectorReasoning(opening)) {
    const start = directorStoryStart(output)
    output = start >= 0 ? output.slice(start).trimStart() : ''
  }
  if (!STATUS_INSTRUCTION_MARKER.test(output.slice(0, 1600))) return normalizeSecondPersonStatusLabels(output)
  const match = STORY_START.exec(output)
  if (!match) return ''
  const storyIndex = match.index
  const plotIndex = output.lastIndexOf('<plot>', storyIndex)
  const fenceIndex = output.lastIndexOf('```', storyIndex)
  const start = plotIndex >= 0 ? plotIndex : fenceIndex >= 0 ? fenceIndex : storyIndex
  return normalizeSecondPersonStatusLabels(output.slice(start).trimStart())
}

/**
 * A status panel is useful UI metadata, never a complete roleplay reply. Keep
 * the check deliberately small: short in-character answers remain valid, but
 * an empty body can no longer be persisted as a finished message.
 */
export function hasVisibleStoryBody(value: string) {
  const body = stripFilmBlocks(value)
    .replace(OPEN_OR_PARTIAL_STATUS_BLOCK, '')
    .replace(/<(?:scene|plot)\b[^>]*>[\s\S]*?<\/(?:scene|plot)\s*>/gi, '')
    .replace(/<\/?[A-Za-z][^>]*>/g, '')
    .replace(/\s+/g, '')
  return Boolean(body)
}

/** Directors also need their scene header; otherwise the next turn has no stable handoff point. */
export function hasCompleteRoleplayBody(value: string, director = false) {
  if (!hasVisibleStoryBody(value)) return false
  return !director || /<(?:scene|plot)\b[^>]*>[\s\S]*?<\/(?:scene|plot)\s*>/i.test(value)
}

/** Find the card-specific status tag used by a character's output protocol. */
export function detectStatusTag(...sources: string[]) {
  for (const source of sources) {
    const match = STATUS_OPENING.exec(source || '')
    if (match?.[1]) return match[1]
  }
  return ''
}

/** Keep a card's visual status block stable even when a model omits or forgets to close it. */
export function ensureStatusBlock(value: string, tag: string, fallbackContent: string) {
  const output = value.trimEnd()
  if (!output) return output
  if (!STATUS_TAG_NAME.test(tag)) return output
  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const complete = new RegExp(`<${escapedTag}\\b[^>]*>[\\s\\S]*?<\\/${escapedTag}\\s*>`, 'i')
  if (complete.test(output)) return output

  const opening = new RegExp(`<${escapedTag}\\b[^>]*>`, 'ig')
  const matches = Array.from(output.matchAll(opening))
  if (matches.length) return `${output}</${tag}>`

  return `${output}\n\n<${tag}>${fallbackContent.trim()}</${tag}>`
}

/** Read labelled fields from the plain-text contents of a status block. */
export function extractStatusFields(value: string): StatusFieldValue[] {
  const fields: StatusFieldValue[] = []
  const plainValue = value.replace(STATUS_WRAPPER, '')
  STATUS_FIELD_MARKER.lastIndex = 0
  const markers = Array.from(plainValue.matchAll(STATUS_FIELD_MARKER))
  STATUS_FIELD_MARKER.lastIndex = 0
  for (let index = 0; index < markers.length; index += 1) {
    const marker = markers[index]
    const next = markers[index + 1]
    const label = normalizeStatusLabel((marker[1] || marker[2])?.trim() || '')
    const start = (marker.index || 0) + marker[0].length
    const end = next?.index ?? plainValue.length
    const fieldValue = plainValue.slice(start, end).trim().replace(/[｜|；;]+$/, '').trim()
    if (label && fieldValue) fields.push({ label, value: fieldValue })
  }
  return fields
}

/**
 * Keep a status panel useful when the model emits the tag but drops some of
 * the card's required fields. Concrete model text wins; absent or placeholder
 * values are replaced from the deterministic fallback values.
 */
export function completeStatusBlock(value: string, tag: string, fallbackContent: string, fallbackFields: StatusFieldValue[] = []) {
  const ensured = ensureStatusBlock(value, tag, fallbackContent)
  if (!ensured || !STATUS_TAG_NAME.test(tag) || !fallbackFields.length) return ensured

  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const complete = new RegExp(`<${escapedTag}\\b[^>]*>[\\s\\S]*?<\\/${escapedTag}\\s*>`, 'ig')
  const matches = Array.from(ensured.matchAll(complete))
  const last = matches[matches.length - 1]
  if (!last || last.index === undefined) return ensured

  const block = last[0]
  const contentStart = block.indexOf('>') + 1
  const closingStart = block.toLowerCase().lastIndexOf(`</${tag.toLowerCase()}`)
  if (contentStart <= 0 || closingStart < contentStart) return ensured

  let content = block.slice(contentStart, closingStart).trim()
  const originalContent = content
  const existingFields = extractStatusFields(content)
  for (const fallback of fallbackFields) {
    const existing = existingFields.find((field) => statusFieldKey(field.label) === statusFieldKey(fallback.label))
    if (!existing || !isStatusPlaceholder(existing.value)) continue
    const label = fallback.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const field = new RegExp(`(${label}\\s*[：:]\\s*)[^\\n｜|；;<>{}]+`, 'u')
    content = content.replace(field, `$1${fallback.value}`)
  }
  // Preserve the first (current/model-authored) occurrence and discard stale
  // aliases such as `好感/占有` + `好感 / 占有` that older templates appended.
  STATUS_FIELD_MARKER.lastIndex = 0
  const contentMarkers = Array.from(content.matchAll(STATUS_FIELD_MARKER))
  STATUS_FIELD_MARKER.lastIndex = 0
  const seenKeys = new Set<string>()
  const duplicateRanges: Array<[number, number]> = []
  for (let index = 0; index < contentMarkers.length; index += 1) {
    const marker = contentMarkers[index]
    const label = (marker[1] || marker[2] || '').trim()
    const key = statusFieldKey(label)
    if (key && seenKeys.has(key)) duplicateRanges.push([marker.index || 0, contentMarkers[index + 1]?.index ?? content.length])
    else if (key) seenKeys.add(key)
  }
  for (const [start, end] of duplicateRanges.reverse()) content = `${content.slice(0, start)}${content.slice(end)}`
  content = content.trim()

  const existingLabels = new Set(extractStatusFields(content).map((field) => statusFieldKey(field.label)))
  const missing = fallbackFields.filter((field) => field.label && !existingLabels.has(statusFieldKey(field.label)))
  if (!missing.length && content === originalContent) return ensured

  const separator = content ? (content.includes('\n') ? '\n' : '｜') : ''
  const additions = missing.map((field) => `${field.label}：${field.value}`).join(separator || '｜')
  const requiredOrder = new Map(fallbackFields.map((field, index) => [statusFieldKey(field.label), index]))
  const existingRequiredIndexes = extractStatusFields(content)
    .map((field) => requiredOrder.get(statusFieldKey(field.label)))
    .filter((index): index is number => index !== undefined)
  const missingIndexes = missing
    .map((field) => requiredOrder.get(statusFieldKey(field.label)))
    .filter((index): index is number => index !== undefined)
  // The frequent failure mode is a model returning only the generic tail of
  // a richer panel. Put the repaired card-specific head back in front instead
  // of tacking it onto the end, preserving the card's intended reading order.
  const prepend = existingRequiredIndexes.length > 0
    && missingIndexes.length > 0
    && Math.max(...missingIndexes) < Math.min(...existingRequiredIndexes)
  const mergedContent = !additions
    ? content
    : !content
      ? additions
      : prepend
        ? `${additions}${separator}${content}`
        : `${content}${separator}${additions}`
  const mergedBlock = `${block.slice(0, contentStart)}${mergedContent}${block.slice(closingStart)}`
  return `${ensured.slice(0, last.index)}${mergedBlock}${ensured.slice(last.index + block.length)}`
}

/**
 * Some models emit their backstage block before the scene/body despite the
 * character protocol. Keep the persisted reply and the rendered old history in
 * the same canonical order: story first, one final status block last.
 */
export function moveStatusBlockToEnd(value: string, tag: string) {
  const output = value.trim()
  if (!output || !STATUS_TAG_NAME.test(tag)) return output
  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const complete = new RegExp(`<${escapedTag}\\b[^>]*>[\\s\\S]*?<\\/${escapedTag}\\s*>`, 'ig')
  const blocks = Array.from(output.matchAll(complete)).map((match) => match[0].trim())
  if (!blocks.length) return output

  // Keep the newest complete block if a relay/model duplicated it, then append
  // it after the visible story. This keeps historical messages stable too.
  const body = output.replace(complete, '').replace(/\n{3,}/g, '\n\n').trim()
  const finalBlock = blocks[blocks.length - 1]
  return body ? `${body}\n\n${finalBlock}` : finalBlock
}

/**
 * v377：卡里写明状态栏放「正文开头/最开头/叙事前」时，就放开头；其余照旧放尾部。
 * 只看规则文字，不看模型这一轮写在哪，避免模型乱放导致历史消息忽上忽下。
 */
const STATUS_AT_START = /(?:最开头|正文开头|消息开头|回复开头|开头位置|开头输出|开篇|最前面|正文前|叙事前|正文之前|叙事之前|首行|顶部)/
const STATUS_AT_END = /(?:末尾|结尾|最后|尾部|最末|收尾|文末|之后)/
const STATUS_WORD = /(?:状态|status)/i
const SCENE_WORD = /(?:场景|scene|时间栏|地点栏)/i
/**
 * v393：按分句看——“开头输出场景栏，内心状态栏放末尾”这种写法以前因为出现了“开头”被误判成状态栏放开头。
 * 先看提到状态栏的分句：写了末尾就放末尾，写了开头才放开头；都没写时，忽略讲场景栏的分句再按旧规则判断。
 */
export function statusPlacementFromRules(...sources: string[]): 'start' | 'end' {
  const clauses = sources.flatMap((source) => (source || '').split(/[。；;！!\n，,]/)).map((clause) => clause.trim()).filter(Boolean)
  const statusClauses = clauses.filter((clause) => STATUS_WORD.test(clause) && !SCENE_WORD.test(clause))
  const NEG = /(?:严禁|不得|不要|禁止|不能|不许|别)/
  const wantsEnd = statusClauses.some((clause) => (STATUS_AT_END.test(clause) && !NEG.test(clause)) || (STATUS_AT_START.test(clause) && NEG.test(clause)))
  const wantsStart = statusClauses.some((clause) => (STATUS_AT_START.test(clause) && !NEG.test(clause)) || (STATUS_AT_END.test(clause) && NEG.test(clause)))
  if (wantsEnd && !wantsStart) return 'end'
  if (wantsStart && !wantsEnd) return 'start'
  return clauses.some((clause) => !SCENE_WORD.test(clause) && STATUS_AT_START.test(clause)) ? 'start' : 'end'
}

export function placeStatusBlock(value: string, tag: string, placement: 'start' | 'end') {
  if (placement === 'end') return moveStatusBlockToEnd(value, tag)
  const output = value.trim()
  if (!output || !STATUS_TAG_NAME.test(tag)) return output
  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const complete = new RegExp(`<${escapedTag}\\b[^>]*>[\\s\\S]*?<\\/${escapedTag}\\s*>`, 'ig')
  const blocks = Array.from(output.matchAll(complete)).map((match) => match[0].trim())
  if (!blocks.length) return output
  const body = output.replace(complete, '').replace(/\n{3,}/g, '\n\n').trim()
  const finalBlock = blocks[blocks.length - 1]
  return body ? `${finalBlock}\n\n${body}` : finalBlock
}

/** Streaming replies must not show a half-written or synthesized status panel. */
export function stripStatusBlocksForStreaming(value: string) {
  OPEN_OR_PARTIAL_STATUS_BLOCK.lastIndex = 0
  return value.replace(OPEN_OR_PARTIAL_STATUS_BLOCK, '').replace(/\n{3,}/g, '\n\n').trimEnd()
}

/** Directors own one final director_status panel; discard accidental character-status tags. */
export function normalizeDirectorStatusOutput(value: string) {
  COMPLETE_STATUS_BLOCK.lastIndex = 0
  const directorOnly = value.replace(COMPLETE_STATUS_BLOCK, (block, tag: string) => tag.toLowerCase() === 'director_status' ? block : '')
  const withoutPartialForeignStatus = directorOnly.replace(new RegExp(`<(?!(?:director_status)\\b)${STATUS_TAG_PATTERN}\\b[^>]*>[\\s\\S]*$`, 'i'), '')
  const fallback = '当前外部事件：本轮剧情已推进｜待回应钩子：等待用户或独立角色回应'
  return moveStatusBlockToEnd(ensureStatusBlock(withoutPartialForeignStatus, 'director_status', fallback), 'director_status')
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Reject an out-of-character group reply that has adopted another card. */
export function hasGroupIdentityLeak(value: string, speakerName: string, otherNames: string[]) {
  const opening = value.slice(0, 1800)
  // Do not reject ordinary fiction merely because a sci-fi card talks about
  // systems, data, formats or logic.  Only treat those words as a leak when
  // the model explicitly describes backstage instructions being mixed into
  // the reply, or admits that it is roleplaying/controlling the wrong person.
  if (/(?:系统(?:设置|内置|提示|规则)|固定输出|后台(?:规则|提示))[^\n]{0,120}(?:混进|串入|错乱|串位|代演|越界|不该输出)/i.test(opening)) return true
  if (/(?:暂停|停止)角色扮演|(?:替|代)演(?:了)?(?:用户|你|{{user}})|替你(?:说话|行动|决定)/i.test(opening)) return true
  return otherNames.some((name) => {
    const trimmed = name.trim()
    if (!trimmed || trimmed === speakerName) return false
    const escaped = escapeRegex(trimmed)
    return new RegExp(`(?:我(?:是|现在(?:在)?演|扮演(?:的)?是)|(?:当前|本轮)(?:角色|身份)(?:是|为))\\s*[【[（(]?\\s*${escaped}`, 'i').test(opening)
  })
}

// v488 小手机每条消息都要按同一批名字剥一次，正则按名字缓存，不再每条现拼一个。
const speakerHeadingCache = new Map<string, RegExp>()
function speakerHeadingRegex(alternatives: string) {
  let heading = speakerHeadingCache.get(alternatives)
  if (!heading) {
    heading = new RegExp(`^\\s*(?:【\\s*(?:${alternatives})\\s*】|\\[\\s*(?:${alternatives})\\s*\\]|［\\s*(?:${alternatives})\\s*］)\\s*(?:[·•・:：—-]\\s*)?`, 'i')
    if (speakerHeadingCache.size > 64) speakerHeadingCache.clear()
    speakerHeadingCache.set(alternatives, heading)
  }
  return heading
}

/** Remove repeated model-authored speaker headings when the UI already shows an author. */
export function stripLeadingSpeakerLabels(value: string, speakerNames: string[]) {
  const names = Array.from(new Set(speakerNames.map((name) => name.trim()).filter(Boolean)))
  if (!names.length) return value
  const alternatives = names.map(escapeRegex).join('|')
  const heading = speakerHeadingRegex(alternatives)
  let output = value
  for (let index = 0; index < 6; index += 1) {
    const next = output.replace(heading, '')
    if (next === output) break
    output = next
  }
  return output.trimStart()
}
