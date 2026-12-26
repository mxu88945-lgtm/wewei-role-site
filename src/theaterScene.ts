/**
 * v454 小剧场的场景标签：演员在回复末尾写【场景：时间｜地点】更新顶上的状态栏。
 * 不进显示、不进历史（cleanPhoneOutput 剥掉）。phoneGroup 也能用（只 import 一个正则）。
 *
 * v455 认得更宽：【场景:…|…】（全/半角冒号、竖线、多余空格都行）、[场景：…]、〔场景：…〕，
 * 还有分开写的【时间：…】【地点：…】；标签里写成「时间：X，地点：Y」也认。
 *
 * v456 场景卡：跟正文剧情模式的场景栏同一个写法——回复开头连着几行
 *   时间：…
 *   地点：…
 *   环境：…（一句氛围）
 * （行格式沿用 nakedScene.ts 的 SCENE_LINE；外面包了 <scene>…</scene> 也认）。
 * 【场景：时间｜地点｜环境】第三项、分开写的【环境：…】也认。
 */
import { SCENE_LINE } from './nakedScene'

export type TheaterScene = { time?: string; place?: string; env?: string }

export const THEATER_SCENE_FIELD_MAX = 24
export const THEATER_SCENE_ENV_MAX = 80
const OPEN = '[【\\[〔［]'
const CLOSE = '[】\\]〕］]'
const BODY = '[^】\\]〕］\\n]'
const SCENE_TAG = new RegExp(`${OPEN}\\s*场\\s*景\\s*[：:]\\s*(${BODY}{0,160})${CLOSE}`, 'g')
const TIME_TAG = new RegExp(`${OPEN}\\s*时\\s*间\\s*[：:]\\s*(${BODY}{0,40})${CLOSE}`, 'g')
const PLACE_TAG = new RegExp(`${OPEN}\\s*地\\s*点\\s*[：:]\\s*(${BODY}{0,40})${CLOSE}`, 'g')
const ENV_TAG = new RegExp(`${OPEN}\\s*环\\s*境\\s*[：:]\\s*(${BODY}{0,120})${CLOSE}`, 'g')
const STRIP = new RegExp(`[ \\t]*${OPEN}\\s*(?:场\\s*景|时\\s*间|地\\s*点|环\\s*境)\\s*[：:]${BODY}{0,160}${CLOSE}[ \\t]*`, 'g')
const EMPTY = /^(?:[-—–_·.。…]+|无|未知|未定|不变|同上|没变|照旧|空|none|null|时间|地点|环境)$/i
/** 场景栏的一行：「时间：…」（可带 🕰 ⏰ 之类前缀），抓字段名和内容。 */
const HEADER_LINE = /^[ \t]*(?:[^\s\p{L}\p{N}：:]{1,4}[ \t]*)?(时间|地点|环境)[ \t]*[：:][ \t]*(\S.*)$/u

const field = (raw: string | undefined, label: RegExp, max = THEATER_SCENE_FIELD_MAX) => {
  const text = Array.from(String(raw || '').replace(label, '').replace(/^[\s，,、；;]+|[\s，,、；;。]+$/g, '').replace(/\s+/g, ' ').trim()).slice(0, max).join('')
  return text && !EMPTY.test(text) ? text : ''
}
const envField = (raw: string | undefined) => {
  const text = field(raw, /^\s*(?:环\s*境\s*[：:]?\s*)?/, THEATER_SCENE_ENV_MAX)
  // 环境是一句话：句末的句号留着（像正文剧情的场景卡）。
  return text ? `${text}${/[。！？!?…」”]$/.test(text) ? '' : '。'}` : ''
}
const TIME_LABEL = /^\s*(?:🕰\s*)?时\s*间\s*[：:]?\s*/
const PLACE_LABEL = /^\s*(?:📍\s*)?地\s*点\s*[：:]?\s*/

/** 一个【场景：…】里面的内容拆成时间 / 地点（/ 环境）。 */
function splitSceneBody(body: string): TheaterScene {
  const labelled = body.match(/时\s*间\s*[：:]\s*([^｜|│/／，,；;]*)[｜|│/／，,；;\s]*地\s*点\s*[：:]\s*([^｜|│]*?)(?:[｜|│；;\s]*环\s*境\s*[：:]\s*(.*))?$/)
  if (labelled) return pack({ time: field(labelled[1], /^/), place: field(labelled[2], /^/), env: envField(labelled[3]) })
  const onlyPlace = body.match(/^\s*地\s*点\s*[：:]\s*(.*)$/)
  if (onlyPlace) return { place: field(onlyPlace[1], /^/) }
  const [rawTime, rawPlace, ...rest] = body.split(/\s*[｜|│]\s*/)
  // 没写竖线、只用 / 分隔的旧写法：时间/地点
  if (rawPlace === undefined && /[/／]/.test(rawTime)) {
    const [t, ...p] = rawTime.split(/\s*[/／]\s*/)
    return pack({ time: field(t, TIME_LABEL), place: field(p.join(' '), PLACE_LABEL) })
  }
  return pack({ time: field(rawTime, TIME_LABEL), place: field(rawPlace, PLACE_LABEL), env: envField(rest.join('，')) })
}

const pack = (scene: TheaterScene): TheaterScene => ({ ...(scene.time ? { time: scene.time } : {}), ...(scene.place ? { place: scene.place } : {}), ...(scene.env ? { env: scene.env } : {}) })

/**
 * v456 正文剧情那种开头场景栏：第一个非空行起（可先有 <scene>）连着的「时间/地点/环境：…」行。
 * 要有时间或地点、每项只算一次、至少两行（一句「时间：明天」那种闲聊不算）。返回场景和它占到第几个字符。
 */
function readHeader(text: string): { scene: TheaterScene; end: number } | null {
  const source = String(text || '').replace(/\r\n?/g, '\n')
  const lead = /^\s*(?:<\s*scene\b[^>]*>\s*)?/i.exec(source)![0]
  let cursor = lead.length
  const seen: Record<string, string> = {}
  let count = 0
  while (cursor < source.length) {
    const nl = source.indexOf('\n', cursor)
    const line = source.slice(cursor, nl < 0 ? source.length : nl)
    const bare = line.replace(/<\s*\/\s*scene\s*>\s*$/i, '')
    if (!SCENE_LINE.test(bare)) break
    const match = HEADER_LINE.exec(bare)
    if (!match || match[1] in seen) break
    seen[match[1]] = match[2]
    count += 1
    cursor = nl < 0 ? source.length : nl + 1
    if (bare !== line) break
  }
  if (count < 2 || (!seen['时间'] && !seen['地点'])) return null
  const close = /^\s*<\s*\/\s*scene\s*>/i.exec(source.slice(cursor))
  if (close) cursor += close[0].length
  const scene = pack({ time: field(seen['时间'], /^/), place: field(seen['地点'], /^/), env: envField(seen['环境']) })
  if (!scene.time && !scene.place) return null
  return { scene, end: cursor }
}

/** 正文剧情里那种 <scene>时间：…\n地点：…</scene>（不一定在开头）。 */
function readSceneBlock(text: string): TheaterScene | null {
  const blocks = [...String(text || '').matchAll(/<\s*scene\b[^>]*>([\s\S]*?)<\s*\/\s*scene\s*>/gi)]
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    const found = readHeader(blocks[i][1].trim())
    if (found) return found.scene
  }
  return null
}

/**
 * 读场景：开头的场景栏（v456，跟正文剧情同一个写法）、<scene> 块，再加最后一个【场景：…】，
 * 没有就看分开写的【时间：…】【地点：…】【环境：…】（各取最后一个）。后写的标签盖过开头那几行。时间地点都空 → null。
 */
export function parseTheaterScene(text: string): TheaterScene | null {
  const source = String(text || '')
  const header = readHeader(source)?.scene || readSceneBlock(source) || {}
  const scenes = [...source.matchAll(SCENE_TAG)]
  const fromScene = scenes.length ? splitSceneBody(scenes[scenes.length - 1][1]) : {}
  const last = (re: RegExp) => { const all = [...source.matchAll(re)]; return all.length ? all[all.length - 1][1] : '' }
  const time = fromScene.time || field(last(TIME_TAG), /^/) || header.time || ''
  const place = fromScene.place || field(last(PLACE_TAG), /^/) || header.place || ''
  const env = fromScene.env || envField(last(ENV_TAG)) || (fromScene.time || fromScene.place ? '' : header.env) || ''
  if (!time && !place) return null
  return pack({ time, place, env })
}

/**
 * 去掉所有【场景：…】【时间：…】【地点：…】【环境：…】（连同它占的那一行），以及开头那几行场景栏（v456）。
 * 平时群聊里有人约「时间：周六\n地点：老地方」不能吞：默认只剥带「环境：」或包着 <scene> 的场景栏；
 * 小剧场窗口里传 anyHeader，两行时间 / 地点也剥。
 */
export function stripTheaterSceneTag(text: string, options: { anyHeader?: boolean } = {}) {
  if (!/(?:场\s*景|时\s*间|地\s*点|环\s*境)\s*[：:]/.test(text)) return text
  const header = readHeader(text)
  const strip = header && (options.anyHeader || header.scene.env || /^\s*<\s*scene\b/i.test(text))
  const body = strip ? text.slice(header.end) : text
  return body.replace(STRIP, '').replace(/\n{3,}/g, '\n\n').trim()
}

/** v456 流式时藏住开头正在写的场景栏行（「时间：…」「地点：…」还没写完那几行）。 */
export function hideStreamingSceneHeader(text: string) {
  const source = String(text || '')
  const lines = source.replace(/^\s*(?:<\s*scene\b[^>]*>\s*)?/i, '').split('\n')
  let index = 0
  while (index < lines.length && SCENE_LINE.test(lines[index].replace(/<\s*\/\s*scene\s*>\s*$/i, ''))) index += 1
  if (!index) return source
  return lines.slice(index).join('\n').replace(/^\s*<\s*\/\s*scene\s*>/i, '').replace(/^\s+/, '')
}

/** 两个场景算不算同一处（时间、地点都一样；环境不算）。 */
export function sameTheaterScene(a: TheaterScene | null | undefined, b: TheaterScene | null | undefined) {
  const norm = (value?: string) => (value || '').replace(/\s+/g, '')
  return norm(a?.time) === norm(b?.time) && norm(a?.place) === norm(b?.place)
}
