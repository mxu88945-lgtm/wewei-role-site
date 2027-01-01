import { hasMediaElement, observeLazyFrame } from './lazyFrames'
import type { PlotImage } from './chatImages'
import { PLOT_IMAGE_TAG, plotTagsToHtml, splitPlotImages } from './plotImages'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { stripTurnContext } from './promptTail'
import DOMPurify from 'dompurify'
import type { Character } from './characterCard'
import { applyMacros, applyRegexScripts } from './regexEngine'
import { completeStatusBlock, containsHiddenReasoning, detectStatusTag, normalizeDirectorStatusOutput, placeStatusBlock, statusPlacementFromRules, sanitizeAssistantOutput, stripStatusBlocksForStreaming } from './outputSanitizer'
import { buildStatusFallback, getStatusProtocol } from './statusProtocol'
import { extractFilmCard } from './filmBlock'
import { wrapNakedSceneHeader } from './nakedScene'
import FilmCard from './FilmCard'
import KoiStatusCard from './KoiStatusCard'
import { extractKoiStatus, type KoiStatusData, type StatusThemeId } from './koiStatus'
import { autoPlayFilmSong } from './filmAutoplay'
import { openingTemplateHtmlFor } from './openingTemplates'
import { loadAvatarPreview, peekAvatarPreview } from './avatarThumbnail'
import ErrorBoundary from './ErrorBoundary'
import { isSafeMode } from './safeMode'

function unwrapCodeFence(value: string) {
  return value
    .replace(/^```(?:html|xml)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
}

export type MessageSegment = { kind: 'html' | 'text'; value: string }

/**
 * Tavo / SillyTavern "Code Block" mode: every ```html fence is its own isolated
 * page, and the story text around it renders normally. Cards often ship several
 * full HTML documents in one message (a home page, a music player, a "back to
 * home" button), which must never be merged into one document.
 */
export function splitHtmlFences(value: string): MessageSegment[] | null {
  const fence = /```[ \t]*html[ \t]*\r?\n([\s\S]*?)```/gi
  const segments: MessageSegment[] = []
  let last = 0
  for (let match = fence.exec(value); match; match = fence.exec(value)) {
    if (!/<[a-z!][^>]*>/i.test(match[1])) continue
    const before = value.slice(last, match.index)
    if (before.trim()) segments.push({ kind: 'text', value: before.trim() })
    segments.push({ kind: 'html', value: match[1].trim() })
    last = match.index + match[0].length
  }
  if (!segments.some((segment) => segment.kind === 'html')) return null
  const rest = value.slice(last)
  if (rest.trim()) segments.push({ kind: 'text', value: rest.trim() })
  return segments
}

function looksLikeHtml(value: string) {
  return /<!doctype\s+html|<html[\s>]|<(?:div|section|article|style|audio|details|table|p|span|plot)\b/i.test(value)
}

export function isFullHtmlDocument(value: string) {
  return /<!doctype\s+html|<html[\s>]|<head[\s>]|<body[\s>]|<style[\s>]|<script[\s>]/i.test(unwrapCodeFence(value))
}

function hasExecutableScript(value: string) {
  return /<script\b/i.test(unwrapCodeFence(value))
}

function renderInlineMarkdown(value: string) {
  const code: string[] = []
  const protectedValue = value.replace(/```[ \t]*\n?([\s\S]*?)```|`([^`\n]+)`/g, (_match, block: string | undefined, inline: string | undefined) => {
    const index = code.push(block !== undefined ? `<div class="message-code-block">${block}</div>` : `<span class="message-inline-code">${inline}</span>`) - 1
    return `\uE000CODE_${index}\uE001`
  })
  return protectedValue
    .replace(/(“[^”\n]+”|「[^」\n]+」|『[^』\n]+』|"[^"\n]+"|＂[^＂\n]+＂)/g, (quote: string) => /^[「『]/.test(quote) ? `<span class="message-quote" data-quote="corner">${quote}</span>` : `<span class="message-quote">${quote}</span>`)
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/(^|[^_])_([^_\n]+)_/g, '$1<em>$2</em>')
    .replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
    .replace(/\uE000CODE_(\d+)\uE001/g, (_match, index: string) => code[Number(index)] || '')
}

function styledPlainText(value: string) {
  const pattern = /(`[^`\n]+`|\*[^*\n]+\*|（[^）\n]+）|\([^\n)]+\)|“[^”\n]+”|「[^」\n]+」|『[^』\n]+』|"[^"\n]+"|＂[^＂\n]+＂)/g
  const parts = value.split(pattern)
  return parts.map((part, index) => {
    if (/^\*[^*\n]+\*$/.test(part)) return <span className="message-narration" key={index}>{part.slice(1, -1)}</span>
    if (/^(?:（[^）\n]+）|\([^\n)]+\))$/.test(part)) return <span className="message-narration" key={index}>{part}</span>
    if (/^(?:“[^”\n]+”|「[^」\n]+」|『[^』\n]+』|"[^"\n]+"|＂[^＂\n]+＂)$/.test(part)) return <span className="message-quote" data-quote={/^[「『]/.test(part) ? 'corner' : undefined} key={index}>{part}</span>
    return part
  })
}

// v431：整段只有一句完整的“对白”（「心声」不算）标成 p.message-quote-solo，山河主题做成块感玻璃框；没写样式的主题看起来不变。
const SOLO_QUOTE_RE = /^(?:“[^”\n]+”|"[^"\n]+"|＂[^＂\n]+＂)$/
const SENTENCE_RE = /[^。！？!?…]+(?:[。！？!?]+[”」』】）)]*|…+[”」』】）)]*|$)/g
const COMPACT_MARKUP_TAG = /^(?:scene|status|[a-z][\w-]*_status)$/i

const PENDING_ASSISTANT_PLACEHOLDER = /^正在回应(?:…|\.{3}|。)?$/

export function isPendingAssistantText(value: string) {
  return PENDING_ASSISTANT_PLACEHOLDER.test(value.trim())
}

function segmentLongChineseParagraph(value: string) {
  if (value.length < 100) return [value]
  // Keep a long utterance intact so visual paragraphing cannot separate its
  // opening and closing quotes before dialogue styling runs.
  const quotes: string[] = []
  const protectedValue = value.replace(/“[^”\n]+”|「[^」\n]+」|『[^』\n]+』|"[^"\n]+"|＂[^＂\n]+＂/g, (quote) => `\uE000QUOTE_${quotes.push(quote) - 1}\uE001`)
  const sentences = protectedValue.match(SENTENCE_RE)?.map((sentence) => sentence.trim()
    .replace(/\uE000QUOTE_(\d+)\uE001/g, (_match, index: string) => quotes[Number(index)] || '')).filter(Boolean) || [value]
  if (sentences.length < 2) return [value]

  const paragraphs: string[] = []
  let current = ''
  const flush = () => {
    if (current) paragraphs.push(current)
    current = ''
  }

  for (const sentence of sentences) {
    const standaloneDialogue = /^(?:“[^”]+”|「[^」]+」|『[^』]+』|"[^"]+"|＂[^＂]+＂)$/.test(sentence)
    if (standaloneDialogue) {
      flush()
      paragraphs.push(sentence)
    } else if (current && current.length + sentence.length > 112) {
      flush()
      current = sentence
    } else {
      current += sentence
    }
  }
  flush()
  return paragraphs
}

/** Visual-only paragraphing for long plain-text roleplay; stored message text stays untouched. */
export function plainTextParagraphs(value: string) {
  const blocks = value.replace(/\r\n?/g, '\n').split(/\n+/).map((block) => block.trim()).filter(Boolean)
  if (!blocks.length) return ['']
  return blocks.flatMap(segmentLongChineseParagraph)
}

/** Keep the user's own message intact; only their explicit blank lines start a new paragraph. */
export function userTextParagraphs(value: string) {
  const blocks = value.replace(/\r\n?/g, '\n').split(/\n{2,}/).map((block) => block.trim()).filter(Boolean)
  return blocks.length ? blocks : ['']
}

/**
 * Character cards commonly mix raw HTML, Markdown and plain-text line breaks.
 * Preserve existing HTML while converting only the text between tags.
 */
export function normalizeMixedMarkup(value: string) {
  const source = unwrapCodeFence(value)
  const protectedBlocks: string[] = []
  const protectedSource = source.replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, (block) => {
    const index = protectedBlocks.push(block) - 1
    return `\uE000PROTECTED_${index}\uE001`
  })

  const parts = protectedSource.split(/(<[^>]+>|\uE000PROTECTED_\d+\uE001)/g)
  let compactDepth = 0
  return parts.map((part, index) => {
    const protectedMatch = part.match(/^\uE000PROTECTED_(\d+)\uE001$/)
    if (protectedMatch) return protectedBlocks[Number(protectedMatch[1])] || ''
    if (part.startsWith('<') && part.endsWith('>')) {
      const tag = part.match(/^<\s*(\/?)\s*([a-z][\w-]*)\b[^>]*>/i)
      if (tag && COMPACT_MARKUP_TAG.test(tag[2])) {
        if (tag[1]) compactDepth = Math.max(0, compactDepth - 1)
        else if (!/\/\s*>$/.test(part)) compactDepth += 1
      }
      return part
    }
    // Pretty-printed card HTML contains indentation-only text nodes between
    // tags. Turning those source-code newlines into <br> elements inflates a
    // compact inline phone card into several screens of blank space.
    if (!part.trim() && part.includes('\n')) {
      const previous = parts[index - 1] || ''
      const next = parts[index + 1] || ''
      if (previous.startsWith('<') && previous.endsWith('>') && next.startsWith('<') && next.endsWith('>')) return ''
    }
    const compactPanel = compactDepth > 0
    const autoParagraph = !compactPanel && !part.includes('```') && part.trim().length >= 100
    const visualParagraphs = autoParagraph ? plainTextParagraphs(part) : [part]
    if (autoParagraph && visualParagraphs.length > 1) {
      return visualParagraphs.map((paragraph) => `<p class="message-story-paragraph${SOLO_QUOTE_RE.test(paragraph.trim()) ? ' message-quote-solo' : ''}">${renderInlineMarkdown(paragraph)}</p>`).join('')
    }
    const renderedPart = visualParagraphs.map(renderInlineMarkdown).join('')
    return renderedPart
      .replace(/\r\n?/g, '\n')
      .replace(/\n{2,}/g, compactPanel ? '<br>' : '<span class="message-paragraph-break"></span>')
      .replace(/\n/g, '<br>')
  }).join('')
}

function SafeInlineHtml({ html }: { html: string }) {
  const clean = useMemo(() => DOMPurify.sanitize(normalizeMixedMarkup(html), {
    ADD_TAGS: ['audio', 'source', 'details', 'summary'],
    ADD_ATTR: ['style', 'controls', 'loop', 'preload', 'playsinline', 'target', 'open'],
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta', 'form', 'input', 'button'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick'],
  }), [html])
  return <div className="message-safe-html" dangerouslySetInnerHTML={{ __html: clean }} />
}

export function richRenderFallback(value: string) {
  return unwrapCodeFence(value)
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

type SceneHooks = { greetings?: string[]; onSelectGreeting?: (index: number, text: string) => void }

type MessageTheme = boolean | 'scrapbook' | 'academy' | 'vinyl' | 'mobile' | 'letter' | 'mistnote' | 'nightglow' | 'pudding' | 'greynote' | 'frostnote' | 'creamink' | 'shanhe'
function SandboxHtml({ html, raw = false, paper = false, greetings, onSelectGreeting }: { html: string; raw?: boolean; paper?: MessageTheme } & SceneHooks) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const tokenRef = useRef(`render-${crypto.randomUUID()}`)
  const failTimeoutRef = useRef<number | null>(null)
  const fullDocument = useMemo(() => /<!doctype\s+html|<html[\s>]/i.test(unwrapCodeFence(html)), [html])
  // A fenced page is sized to its own content, like Tavo, instead of a fixed 620px box.
  const autoSize = raw || !fullDocument
  const [height, setHeight] = useState(raw ? 120 : fullDocument ? 620 : 220)
  const [frameKey, setFrameKey] = useState(0)
  const [frameLoaded, setFrameLoaded] = useState(false)
  const [frameFailed, setFrameFailed] = useState(false)
  const greetingsKey = greetings ? JSON.stringify(greetings) : ''
  // v246：只有靠近屏幕的卡片才挂 srcdoc，远处的卸载成同高占位（带音视频的不卸载）。
  const shellRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(() => typeof IntersectionObserver === 'undefined')
  const keepAlive = useMemo(() => hasMediaElement(html), [html])
  useLayoutEffect(() => {
    const element = shellRef.current
    if (!element) return
    return observeLazyFrame(element, keepAlive, (next) => {
      setActive(next)
      if (!next) setFrameLoaded(false)
    })
  }, [keepAlive])
  const source = useMemo(() => {
    if (!active) return ''
    // Rich character cards containing their own <style> are rendered in an iframe.
    // Run the same mixed-markup paragraphing used by safe inline HTML first, so a
    // long model-authored story does not collapse into one dense block just because
    // the card ships custom CSS.
    // A fenced page is the card author's own document: parse it untouched (no <br>
    // between tags, which used to push stray line breaks into <head> and break layouts).
    const document = new DOMParser().parseFromString(raw ? html : normalizeMixedMarkup(html), 'text/html')
    const policy = document.createElement('meta')
    policy.httpEquiv = 'Content-Security-Policy'
    policy.content = "default-src 'none'; img-src data: https:; media-src data: https:; font-src data: https:; style-src 'unsafe-inline' https://fontsapi.zeoseven.com; script-src 'unsafe-inline'; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'"
    document.head.prepend(policy)
    const baseStyle = document.createElement('style')
    baseStyle.textContent = (raw ? 'html,body{margin:0!important;' : 'html,body{margin:0!important;padding:0!important;') + 'min-height:0!important;overflow-x:hidden;box-sizing:border-box}*,*:before,*:after{box-sizing:border-box;max-width:100%}.message-paragraph-break{display:block;height:.62em}.message-auto-paragraph-break{height:.82em}'
    document.head.append(baseStyle)
    if ((paper === 'academy' || paper === 'vinyl') && !raw) {
      const archiveStyle = document.createElement('style')
      const vinyl = paper === 'vinyl'
      archiveStyle.textContent = `html,body{background:transparent!important;color:${vinyl ? '#315868' : '#272a29'}!important;font-family:-apple-system,'PingFang SC',sans-serif;line-height:1.95;text-align:left}p,.message-story-paragraph{text-align:left!important;font-family:inherit!important;line-height:1.95!important}section,[class*="status-card"],[class*="scene-card"]{background:${vinyl ? '#f7f9fb' : '#f9f9f5'}!important;color:inherit!important;border-color:#d9dedf!important;box-shadow:none!important}header,[class*="title"]{font-family:Georgia,'Songti SC',serif;letter-spacing:.12em}.message-quote{display:inline!important;line-height:inherit!important;color:${vinyl ? '#b46b43' : '#a14148'}!important;background:${vinyl ? 'linear-gradient(100deg,#cfe4e9,#f6d6c7)' : 'linear-gradient(transparent 65%,#fff17d 65%)'}!important;box-decoration-break:clone;-webkit-box-decoration-break:clone}`
      document.head.append(archiveStyle)
    }
    if (paper === 'mobile' && !raw) {
      const style = document.createElement('style')
      style.textContent = `html,body{background:transparent!important;color:#242429!important;font-family:-apple-system,'PingFang SC',sans-serif;line-height:1.95;text-align:left}.message-quote{display:table!important;width:fit-content;max-width:100%;margin:10px 0;padding:8px 13px;border:1px solid #dddde3;border-radius:17px;background:linear-gradient(120deg,#f2f2f5,#e5e5ea);color:#34343b;line-height:1.7;text-align:left}section,[class*=status-card],[class*=scene-card]{background:#fafafc!important;color:#45454d!important;border-color:#e8e8ed!important;border-radius:18px!important;box-shadow:none!important}`
      document.head.append(style)
    }
    if (paper === 'letter' && !raw) {
      const style = document.createElement('style')
      style.textContent = `html,body{background:transparent!important;color:#34383d!important;font-family:-apple-system,'PingFang SC',sans-serif;line-height:1.95;text-align:left}.message-quote{display:inline!important;padding:.16em .62em;border:1px solid rgba(94,112,124,.22);border-radius:12px;background:linear-gradient(135deg,rgba(219,227,231,.86),rgba(235,229,223,.9));color:#4f6170;line-height:inherit;box-decoration-break:clone;-webkit-box-decoration-break:clone}section,[class*=status-card],[class*=scene-card]{background:#eeefed!important;color:#4e555a!important;border-color:#d9dde0!important;border-radius:18px!important;box-shadow:none!important}`
      document.head.append(style)
    }
    if (paper === 'nightglow' && !raw) {
      const style = document.createElement('style')
      style.textContent = `@import url('https://fontsapi.zeoseven.com/256/main/result.css');html,body{background:transparent!important;color:#2b2522!important;font-family:'Huiwen-mincho','Songti SC','STSong','Noto Serif SC',serif;line-height:2;text-align:left}p,.message-story-paragraph{margin:0 0 1.15em!important;line-height:2!important;text-align:left!important}p:last-child,.message-story-paragraph:last-child{margin-bottom:0!important}.message-quote,.chat-quote{display:inline!important;margin:0!important;padding:0 1px!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:none!important;color:#a8383c!important;-webkit-text-fill-color:#a8383c!important;font-weight:500!important;filter:none!important;box-decoration-break:clone;-webkit-box-decoration-break:clone}section,[class*="status-card"],[class*="scene-card"],[class*="private"],details{margin:18px 0!important;padding:16px 18px!important;background:rgba(255,255,255,.82)!important;color:#4a3f3a!important;border:1px solid #e8dfd8!important;border-left:3px solid #c9a69c!important;border-radius:14px!important;box-shadow:none!important}`
      document.head.append(style)
    }
    if (paper === 'greynote' && !raw) {
      const style = document.createElement('style')
      style.textContent = `html,body{background:transparent!important;color:#3a3836!important;font-family:-apple-system,'PingFang SC',sans-serif;line-height:2;text-align:left}p,.message-story-paragraph{margin:0 0 1.1em!important;line-height:2!important;text-align:left!important}p:last-child,.message-story-paragraph:last-child{margin-bottom:0!important}.message-quote,.chat-quote{display:inline!important;margin:0 .06em!important;padding:.12em .5em!important;border:0!important;border-radius:10px!important;background:linear-gradient(100deg,rgba(218,233,242,.5),rgba(248,228,235,.5))!important;-webkit-box-decoration-break:clone!important;box-decoration-break:clone!important;box-shadow:none!important;color:#3a6482!important;font-weight:600!important;line-height:inherit!important}section,[class*=status-card],[class*=scene-card],[class*=private],details{margin:18px 0!important;padding:14px 16px!important;background:#f6f5f4!important;color:#55524f!important;border:0!important;border-radius:14px!important;box-shadow:none!important}`
      document.head.append(style)
    }
    if (paper === 'frostnote' && !raw) {
      const style = document.createElement('style')
      style.textContent = `html,body{background:transparent!important;color:#33312f!important;font-family:-apple-system,'PingFang SC',sans-serif;line-height:2;text-align:left}p,.message-story-paragraph{margin:0 0 1.1em!important;line-height:2!important;text-align:left!important}p:last-child,.message-story-paragraph:last-child{margin-bottom:0!important}.message-quote,.chat-quote{display:inline!important;margin:0 .06em!important;padding:.1em .5em!important;border:1px solid rgba(255,255,255,.55)!important;border-radius:10px!important;background:rgba(225,232,245,.45)!important;-webkit-box-decoration-break:clone!important;box-decoration-break:clone!important;box-shadow:0 1px 2px rgba(60,80,110,.08)!important;color:#3a6482!important;font-weight:600!important;line-height:inherit!important}section,[class*=status-card],[class*=scene-card],[class*=private],details{margin:18px 0!important;padding:14px 16px!important;background:rgba(255,255,255,.45)!important;color:#4a4744!important;border:1px solid rgba(255,255,255,.55)!important;border-radius:14px!important;box-shadow:none!important}`
      document.head.append(style)
    }
    if (paper === 'creamink' && !raw) {
      const style = document.createElement('style')
      style.textContent = `html,body{background:transparent!important;color:#3a3631!important;font-family:-apple-system,'PingFang SC',sans-serif;line-height:2;text-align:left}p,.message-story-paragraph{margin:0 0 1.1em!important;line-height:2!important;text-align:left!important}p:last-child,.message-story-paragraph:last-child{margin-bottom:0!important}.message-quote,.chat-quote{display:inline!important;margin:0!important;padding:0 1px!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:#2d5640!important;font-weight:600!important;line-height:inherit!important}section,[class*=status-card],[class*=scene-card],[class*=private],details{margin:18px 0!important;padding:14px 16px!important;background:#f1ecdf!important;color:#4a463f!important;border:1px solid rgba(47,74,58,.12)!important;border-radius:14px!important;box-shadow:none!important}`
      document.head.append(style)
    }
    if (paper === 'shanhe' && !raw) {
      const style = document.createElement('style')
      style.textContent = `html,body{background:transparent!important;color:#1f3f4d!important;font-family:'Noto Serif SC','Songti SC','STSong',serif;letter-spacing:.03em;line-height:1.9;text-align:left}p,.message-story-paragraph{margin:0 0 .9em!important;line-height:1.9!important;text-align:left!important}p:last-child,.message-story-paragraph:last-child{margin-bottom:0!important}.message-quote,.chat-quote{display:inline!important;margin:0 .08em!important;padding:.2em .7em!important;border:1px solid rgba(0,112,159,.22)!important;border-radius:10px!important;background:rgba(240,244,246,.7)!important;box-shadow:none!important;color:#00709f!important;font-weight:500!important;line-height:inherit!important;-webkit-box-decoration-break:clone!important;box-decoration-break:clone!important}section,[class*=status-card],[class*=scene-card],[class*=private],details{margin:16px 0!important;padding:14px 16px!important;background:rgba(238,243,245,.92)!important;color:#1f3f4d!important;border:1px solid rgba(31,63,77,.16)!important;border-radius:14px!important;box-shadow:none!important}`
      document.head.append(style)
    }
    if (paper === 'mistnote' && !raw) {
      const style = document.createElement('style')
      style.textContent = `html,body{background:transparent!important;color:#35424b!important;font-family:-apple-system,'PingFang SC',sans-serif;line-height:2;text-align:left}p,.message-story-paragraph{margin:0 0 1.18em!important;line-height:2!important;text-align:left!important}p:last-child,.message-story-paragraph:last-child{margin-bottom:0!important}.message-quote{display:table!important;width:fit-content;max-width:100%;margin:12px 0!important;padding:9px 14px!important;border:1px solid #ced9df!important;border-radius:17px!important;background:linear-gradient(135deg,#f1f5f7,#e3ebef)!important;color:#486274!important;line-height:1.75!important;text-align:left!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.82),0 4px 12px rgba(70,91,104,.07)!important;box-decoration-break:clone;-webkit-box-decoration-break:clone}section,[class*=status-card],[class*=scene-card],[class*=private]{margin:18px 0!important;padding:16px!important;background:rgba(232,239,243,.9)!important;color:#45545e!important;border:1px solid #cbd7de!important;border-radius:20px!important;box-shadow:none!important}`
      document.head.append(style)
    }
    if (paper === 'pudding' && !raw) {
      const style = document.createElement('style')
      style.textContent = `html,body{background:transparent!important;color:#5b4330!important;font-family:-apple-system,'PingFang SC',sans-serif;line-height:2;text-align:left}p,.message-story-paragraph{margin:0 0 1.15em!important;line-height:2!important;text-align:left!important}p:last-child,.message-story-paragraph:last-child{margin-bottom:0!important}.message-quote,.chat-quote{display:inline!important;margin:0 .08em!important;padding:.14em .58em!important;border:1px solid #ead7bf!important;border-radius:12px!important;background:#f4e7da!important;color:#7c5842!important;line-height:1.8!important;box-decoration-break:clone;-webkit-box-decoration-break:clone}section,[class*=status-card],[class*=scene-card],[class*=private],details{margin:18px 0!important;padding:16px!important;background:rgba(255,253,247,.9)!important;color:#5b4330!important;border:1px solid #ead8b7!important;border-radius:20px!important;box-shadow:none!important}`
      document.head.append(style)
    }
    if (paper === 'scrapbook' && !raw) {
      const scrapbookStyle = document.createElement('style')
      scrapbookStyle.textContent = `html,body{background:transparent!important;color:#503b37!important;font-family:-apple-system,'PingFang SC',sans-serif;line-height:1.9;text-align:left}body>div,body>section,body>article{margin-left:auto!important;margin-right:auto!important;max-width:100%!important}p,.message-story-paragraph{text-align:left!important;line-height:1.9!important}section,[class*="status-card"],[class*="scene-card"]{background:#f8f1e6!important;color:#503b37!important;border-color:#dfd2c3!important;box-shadow:none!important}section p,[class*="status"] p,[class*="scene"] p{color:inherit!important}.message-quote{background:#f6e1d4;color:#9d4947;border:1px solid #dab1a5;border-radius:4px;padding:2px 4px}`
      document.head.append(scrapbookStyle)
    }
    if (paper === true && !raw) {
      const paperStyle = document.createElement('style')
      paperStyle.textContent = `html,body{background:transparent!important;color:#3e4c57!important;font-family:-apple-system,'PingFang SC',sans-serif;line-height:1.95;text-align:center}body>div,body>section,body>article{margin-left:auto!important;margin-right:auto!important;max-width:100%!important}p,.message-story-paragraph{text-align:center!important;margin:0 0 1.3em!important}section,article,[class*="status"],[class*="scene"],[class*="private"]{margin-left:auto!important;margin-right:auto!important;text-align:left!important}section,[class*="status-card"],[class*="scene-card"]{max-width:580px!important;background:#f0f4f6!important;color:#3e4c57!important;border-color:#dce5ea!important}section p,[class*="status"] p,[class*="scene"] p,[class*="private"] p{text-align:left!important}.message-story-paragraph{background:repeating-linear-gradient(to bottom,transparent 0 calc(1.95em - 1px),rgba(111,140,159,.13) calc(1.95em - 1px) 1.95em)}`
      document.head.append(paperStyle)
    }
    if (raw) {
      // Size a fenced page to its content: html/body must not stretch to the iframe's own
      // height (height:100% / 100vh), or the measured height feeds back and leaves a huge blank.
      const fitStyle = document.createElement('style')
      fitStyle.textContent = 'html,body{height:auto!important;min-height:0!important;max-height:none!important;overflow:hidden!important}'
      document.head.append(fitStyle)
      const vh = Math.max(4, Math.round((window.innerHeight || 800) / 100 * 100) / 100)
      const fixVh = (css: string) => css.replace(/(-?\d*\.?\d+)(?:d|s|l)?vh\b/gi, (_m, n) => `${Math.round(Number(n) * vh)}px`)
      document.querySelectorAll('style').forEach((node) => { if (node !== baseStyle && node !== fitStyle) node.textContent = fixVh(node.textContent || '') })
      document.querySelectorAll<HTMLElement>('[style]').forEach((node) => node.setAttribute('style', fixVh(node.getAttribute('style') || '')))
    }
    if (greetingsKey) {
      // Minimal SillyTavern / TavernHelper bridge so card home pages can jump to an opening.
      const bridge = document.createElement('script')
      bridge.textContent = `(()=>{const token=${JSON.stringify(tokenRef.current)};const swipes=${greetingsKey.replace(/</g, '\\u003c')};const pick=(i)=>parent.postMessage({type:'weijing-select-greeting',token,index:Number(i)||0},'*');window.getChatMessages=async()=>[{message_id:0,role:'assistant',message:swipes[0],swipes}];window.setChatMessage=async(_m,_id,opts)=>{pick(opts&&opts.swipe_id!=null?opts.swipe_id:0)};window.jumpToSwipe=pick;addEventListener('DOMContentLoaded',()=>{const home=document.getElementById('returnHomeText');if(home)home.addEventListener('click',()=>pick(0))})})();`
      document.head.prepend(bridge)
    }
    if (autoSize) {
      const reporter = document.createElement('script')
      reporter.textContent = `(()=>{const token=${JSON.stringify(tokenRef.current)};let last=0,queued=false;const report=()=>{queued=false;const b=document.body;const next=Math.ceil(${raw ? "b?Math.max(b.scrollHeight,b.getBoundingClientRect().height):0" : "Math.max(document.body?.scrollHeight||0,document.documentElement?.scrollHeight||0)"});if(next!==last){last=next;parent.postMessage({type:'weijing-render-size',token,height:next},'*')}};const queue=()=>{if(!queued){queued=true;requestAnimationFrame(report)}};addEventListener('load',queue);new ResizeObserver(queue).observe(document.documentElement);setTimeout(queue,80);setTimeout(queue,500);setTimeout(queue,1500)})();`
      document.body.append(reporter)
    }
    return `<!doctype html>${document.documentElement.outerHTML}`
  }, [html, raw, autoSize, greetingsKey, paper, active])

  const greetingsRef = useRef(greetings)
  const onSelectRef = useRef(onSelectGreeting)
  greetingsRef.current = greetings
  onSelectRef.current = onSelectGreeting
  useLayoutEffect(() => {
    setFrameLoaded(false)
    setFrameFailed(false)
    if (!source) return
    const timeout = window.setTimeout(() => setFrameFailed(true), 8000)
    failTimeoutRef.current = timeout
    const receive = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow || event.data?.token !== tokenRef.current) return
      if (event.data?.type === 'weijing-select-greeting') {
        const index = Number(event.data.index) || 0
        const text = greetingsRef.current?.[index]
        if (text) onSelectRef.current?.(index, text)
        return
      }
      if (event.data?.type !== 'weijing-render-size') return
      const next = Math.max(40, Math.min(raw ? 4000 : 1200, Number(event.data.height) || 220))
      setHeight((current) => Math.abs(current - next) > 1 ? next : current)
    }
    window.addEventListener('message', receive)
    return () => {
      window.clearTimeout(timeout)
      if (failTimeoutRef.current === timeout) failTimeoutRef.current = null
      window.removeEventListener('message', receive)
    }
  }, [source, raw, frameKey])

  const retry = () => {
    setFrameLoaded(false)
    setFrameFailed(false)
    setFrameKey((current) => current + 1)
  }
  return <div ref={shellRef} className={`message-script-shell${frameFailed ? ' is-failed' : ''}`}>
    {!frameLoaded && !frameFailed && <div className="message-script-state" role="status">正在加载卡片…</div>}
    {!source ? <div className={`message-script-frame message-script-placeholder ${fullDocument && !raw ? 'full-document' : 'inline-script'}${raw ? ' fenced-page' : ''}`} aria-hidden="true" style={{ height }} /> : <iframe key={frameKey} ref={frameRef} className={`message-script-frame ${fullDocument && !raw ? 'full-document' : 'inline-script'}${raw ? ' fenced-page' : ''}`} title="角色卡互动内容" sandbox="allow-scripts" srcDoc={source} style={{ height }} onLoad={() => { if (failTimeoutRef.current !== null) window.clearTimeout(failTimeoutRef.current); failTimeoutRef.current = null; setFrameLoaded(true); setFrameFailed(false) }} onError={() => { if (failTimeoutRef.current !== null) window.clearTimeout(failTimeoutRef.current); failTimeoutRef.current = null; setFrameLoaded(false); setFrameFailed(true) }} />}
    {frameFailed && <div className="message-script-fallback" role="alert">
      <strong>这张卡片暂时没有正常渲染</strong>
      <span>你可以重试，或先查看未执行脚本的纯文本内容。</span>
      <div className="message-script-fallback-actions">
        <button type="button" onClick={retry}>重新加载</button>
        <details><summary>查看纯文本</summary><pre>{richRenderFallback(html) || '（没有可显示的文本内容）'}</pre></details>
      </div>
    </div>}
  </div>
}

function MessageContent({ text: storedText, role, character, userName, layout = 'bubble', streaming = false, greetings, onSelectGreeting, noStatus = false, paper = false, messageId, filmAutoplay = false, filmLatest = false, opening = false, plotImages, onOpenImage, statusTheme = 'card' }: { text: string; statusTheme?: StatusThemeId; opening?: boolean; plotImages?: PlotImage[]; onOpenImage?: (image: PlotImage) => void; role: 'user' | 'assistant'; character: Character; userName: string; layout?: 'bubble' | 'flat'; streaming?: boolean; noStatus?: boolean; paper?: MessageTheme; messageId?: string | number; filmAutoplay?: boolean; filmLatest?: boolean } & SceneHooks) {
  // v210：请求专用的【本轮背景】标记永远不显示（只在发出的请求里加，这里兜底）。
  const text = stripTurnContext(storedText)
  // v204：同一个挂着的消息从「流式中」变成「流式结束」那一刻，补一次剧情卡自动切歌（autoPlayFilmSong 自己去重）。
  // 一开始就不是流式的历史消息永远不会触发。
  const wasStreamingRef = useRef(streaming)
  useEffect(() => {
    const was = wasStreamingRef.current
    wasStreamingRef.current = streaming
    if (was && !streaming && filmAutoplay && role === 'assistant' && messageId !== undefined) autoPlayFilmSong(messageId, text)
  }, [streaming, text, filmAutoplay, role, messageId])
  // v198 剧情美化卡：先把 <film> 块从正文拿出来（流式时没闭合的部分直接藏起来）。
  const film = useMemo(() => role === 'assistant' ? extractFilmCard(text, { streaming }) : null, [text, role, streaming])
  const bodyText = film ? film.body : text
  const renderedPack = useMemo((): { html: string; koi: KoiStatusData | null } => {
    const director = character.tags.includes('共演导演') || character.tags.includes('旁白导演')
    const text = bodyText
    const cleanText = role === 'assistant' ? sanitizeAssistantOutput(text, { director }) : text
    const sanitizedText = role === 'assistant' && streaming
      ? stripStatusBlocksForStreaming(cleanText)
      : role === 'assistant' && director
        ? normalizeDirectorStatusOutput(cleanText)
        : cleanText
    const visibleText = role === 'assistant' && !sanitizedText && containsHiddenReasoning(text, director)
      ? '（已拦截模型内部分析；未计入正式剧情。）'
      : sanitizedText
    const pendingAssistant = role === 'assistant' && isPendingAssistantText(visibleText)
    const statusProtocol = role === 'assistant' && !director && !noStatus ? getStatusProtocol(character) : { tag: '', fields: [] }
    const statusTag = role === 'assistant' && !noStatus ? statusProtocol.tag || detectStatusTag(
      character.beautificationProtocol || '',
      character.systemPrompt || '',
      character.postHistoryInstructions || '',
      ...character.regexScripts.map((script) => script.findRegex || ''),
      visibleText,
    ) : ''
    const statusFallback = role === 'assistant' && !streaming && !director && statusTag && !pendingAssistant
      ? buildStatusFallback(character, userName, { output: visibleText })
      : null
    const normalizedText = statusFallback
      ? completeStatusBlock(visibleText, statusTag, statusFallback.content, statusFallback.fields)
      : visibleText
    const orderedText = statusTag
      ? placeStatusBlock(normalizedText, statusTag, statusPlacementFromRules(character.beautificationProtocol || '', character.postHistoryInstructions || '', character.systemPrompt || ''))
      : normalizedText
    if (role !== 'assistant') return { html: applyMacros(visibleText, character, userName), koi: null }
    const scripts = noStatus ? [] : character.regexScripts
    // v501「睡莲游鲤」状态栏主题：选了它时把状态块拿出来自己画，剩下的正文照旧交给角色卡正则；读不出字段就还是角色卡原样。
    const koiPick = statusTheme === 'koi' && statusTag && !streaming && !noStatus && !director ? extractKoiStatus(orderedText, statusTag) : null
    const koi = koiPick?.data || null
    const storyText = koi && koiPick ? koiPick.body : orderedText
    // v434：模型漏写 <scene>、开头直接写「时间：/地点：」裸行时补上包裹；补了正则却没吃掉就退回原文。
    const sceneWrapped = wrapNakedSceneHeader(storyText, scripts)
    if (sceneWrapped) {
      const wrappedOutput = applyRegexScripts(sceneWrapped, scripts, character, userName, 2, 'display')
      if (!/<\s*\/?\s*scene\b/i.test(wrappedOutput)) return { html: wrappedOutput, koi }
    }
    return { html: applyRegexScripts(storyText, scripts, character, userName, 2, 'display'), koi }
  }, [bodyText, role, character, userName, streaming, noStatus, statusTheme])
  const rendered = renderedPack.html
  const koiCard = renderedPack.koi ? <ErrorBoundary name="睡莲游鲤状态栏"><KoiStatusCard data={renderedPack.koi} title={character.name} /></ErrorBoundary> : null

  const filmCard = film?.card ? <FilmCard card={film.card} avatar={character.avatar} characterId={character.id} speakerName={character.name} seed={`${character.id}|${film.card.sceneTitle}|${film.card.heart}|${film.card.zh}`} cardKey={messageId !== undefined ? `${character.id}|${messageId}` : undefined} isLatest={filmLatest} /> : null
  const body = renderMessageBody(rendered, role, layout, paper, streaming, greetings, onSelectGreeting, plotImages, onOpenImage)
  const content = koiCard ? <>{koiCard}{body}</> : body
  // v244：开场美化模板只挂在主聊天第一条开场白上方；正文仍是原样可读的纯文本。
  // v245：大头像先缩成预览图再放进模板（模板里头像出现 4 次，原图几 MB 会把 iOS 撑爆）；安全模式不加载模板。
  const wantTemplate = opening && role === 'assistant' && Boolean(character.openingTemplate) && !isSafeMode()
  const [avatarPreview, setAvatarPreview] = useState<string | undefined>(() => wantTemplate ? peekAvatarPreview(character.avatar) : '')
  useEffect(() => {
    if (!wantTemplate) return
    const ready = peekAvatarPreview(character.avatar)
    if (ready !== undefined) { setAvatarPreview(ready); return }
    setAvatarPreview(undefined)
    let alive = true
    void loadAvatarPreview(character.avatar || '').then((url) => { if (alive) setAvatarPreview(url) })
    return () => { alive = false }
  }, [wantTemplate, character.avatar])
  const templateHtml = useMemo(() => wantTemplate && avatarPreview !== undefined
    ? openingTemplateHtmlFor({ name: character.name, avatar: avatarPreview, openingTemplate: character.openingTemplate }, userName, { opening, role })
    : '', [wantTemplate, avatarPreview, character.name, character.openingTemplate, userName, opening, role])
  const withTemplate = templateHtml ? <><ErrorBoundary name="开场模板"><div className="message-opening-template"><SandboxHtml html={templateHtml} raw /></div></ErrorBoundary>{content}</> : content
  return filmCard ? <>{withTemplate}{filmCard}</> : withTemplate
}

function renderMessageBody(rendered: string, role: 'user' | 'assistant', layout: 'bubble' | 'flat', paper: MessageTheme, streaming: boolean, greetings: SceneHooks['greetings'], onSelectGreeting: SceneHooks['onSelectGreeting'], plotImages?: PlotImage[], onOpenImage?: (image: PlotImage) => void) {
  const segments = streaming ? null : splitHtmlFences(rendered)
  if (segments) {
    return <div className="message-content message-content-rich message-content-segments">{segments.map((segment, index) => segment.kind === 'html'
      ? <SandboxHtml key={`h${index}`} html={segment.value} raw greetings={greetings} onSelectGreeting={onSelectGreeting} />
      : <RenderedBlock key={`t${index}`} rendered={segment.value} role={role} layout={layout} paper={paper} plotImages={plotImages} onOpenImage={onOpenImage} />)}</div>
  }
  return <RenderedBlock rendered={rendered} role={role} layout={layout} paper={paper} plotImages={plotImages} onOpenImage={onOpenImage} />
}

function RenderedBlock({ rendered: raw, role, layout, paper = false, plotImages, onOpenImage }: { rendered: string; role: 'user' | 'assistant'; layout: 'bubble' | 'flat'; paper?: MessageTheme; plotImages?: PlotImage[]; onOpenImage?: (image: PlotImage) => void }) {
  // v284 幕后配图：[配图:名字] 那一行换成图片；没有对应图（或还在流式中）就把标签藏起来。
  const hasPlotTag = role === 'assistant' && /\[配图[:：]/.test(raw)
  const rendered = hasPlotTag && (hasExecutableScript(raw) || isFullHtmlDocument(raw)) ? raw.replace(PLOT_IMAGE_TAG, '') : hasPlotTag && looksLikeHtml(raw) ? plotTagsToHtml(raw, plotImages) : raw
  if (hasExecutableScript(rendered) || isFullHtmlDocument(rendered)) return <div className="message-content message-content-rich"><SandboxHtml html={rendered} paper={paper} /></div>
  if (looksLikeHtml(rendered)) return <div className="message-content message-content-rich"><SafeInlineHtml html={rendered} /></div>
  const paragraphs = role === 'user' ? userTextParagraphs(rendered) : plainTextParagraphs(rendered)
  return <div className={`message-content message-content-plain ${layout === 'bubble' ? 'message-content-bubble' : 'message-content-flat'}`}><div className={`message-plain-text ${role === 'user' ? 'message-plain-text-user' : ''}`}>{paragraphs.map((paragraph, index) => hasPlotTag && /\[配图[:：]/.test(paragraph)
    ? splitPlotImages(paragraph, plotImages).map((piece, part) => piece.kind === 'image'
      ? <figure key={`${index}-img-${part}`} className="message-plot-image"><button type="button" aria-label={`查看图片：${piece.image.name}`} onClick={() => onOpenImage?.(piece.image)}><img src={piece.image.dataUrl} alt={piece.image.name} loading="lazy" decoding="async" style={{ aspectRatio: `${piece.image.width} / ${piece.image.height}` }} /></button></figure>
      : piece.text ? <p key={`${index}-t-${part}`}>{styledPlainText(piece.text)}</p> : null)
    : <p key={`${index}-${paragraph.slice(0, 12)}`} className={SOLO_QUOTE_RE.test(paragraph.trim()) ? 'message-quote-solo' : undefined}>{styledPlainText(paragraph)}</p>)}</div></div>
}

export default memo(MessageContent)
