/**
 * v501「睡莲游鲤」状态栏主题（可选，默认仍是角色卡原样）。
 * 参考 Tavo 美化作者「吱吱不知」的「睡莲游鲤 2.0」动态状态栏的气质，湖面版：素材全部自己画（SVG/CSS）。
 * 这里只放纯函数：从角色卡状态块（<xxx_status>…）和场景块里读出字段，按标签归类。
 * 字段缺哪块就不显示哪块，不写死任何示例里的名字或文字。
 */
import { extractStatusFields, isStatusPlaceholder } from './outputSanitizer'

export type StatusThemeId = 'card' | 'koi'

export const STATUS_THEMES: Array<{ id: StatusThemeId; name: string }> = [
  { id: 'card', name: '角色卡原样' },
  { id: 'koi', name: '睡莲游鲤' },
]

export function normalizeStatusTheme(value: unknown): StatusThemeId {
  return value === 'koi' ? 'koi' : 'card'
}

export type KoiMetric = { label: string; value: number; percent: boolean; note: string }
export type KoiField = { label: string; value: string }

export interface KoiStatusData {
  time: string
  date: string
  weekday: string
  timeNote: string
  weather: string
  location: string
  metric: KoiMetric | null
  desc: KoiField[]
  people: string[]
  inner: string
  innerLabel: string
}

const WEEK_EN: Record<string, string> = { 一: 'MONDAY', 二: 'TUESDAY', 三: 'WEDNESDAY', 四: 'THURSDAY', 五: 'FRIDAY', 六: 'SATURDAY', 日: 'SUNDAY', 天: 'SUNDAY', 七: 'SUNDAY' }
const WEEK_EN_SHORT = /\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?\b/i
const WEEK_FROM_SHORT: Record<string, string> = { mon: 'MONDAY', tue: 'TUESDAY', wed: 'WEDNESDAY', thu: 'THURSDAY', fri: 'FRIDAY', sat: 'SATURDAY', sun: 'SUNDAY' }

function clean(value: string) {
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\*\*/g, '')
    .replace(/[ \t\u3000]+/g, ' ')
    .replace(/\s*\n\s*/g, ' ')
    .trim()
}

/** 标签去 emoji / 符号，只留文字。 */
function bareLabel(label: string) {
  return label.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '')
}

const TIME_LABEL = /时间|时刻|日期|钟点|时辰/
const WEATHER_LABEL = /天气|气温|温度|气候/
const LOCATION_LABEL = /地点|位置|所在|场所|地址|场景|方位/
const METRIC_LABEL = /好感|心动|爱意|亲密|信任|羁绊|依恋|占有|黑化|欲望|攻略|进度|喜欢|爱慕|情感值|关系值/
const PEOPLE_LABEL = /在场|人物|同行|身边|周围|npc|同场|出场/i
const INNER_LABEL = /心声|内心|心理|想法|独白|^os$|没说出口|小心思|念头/i

/** 「2025年10月24日 周五 20:14 夜」→ 20:14 / 2025.10.24 / FRIDAY / 夜 */
export function splitTimeValue(raw: string) {
  let rest = clean(raw)
  let time = ''
  let date = ''
  let weekday = ''
  const hm = /(\d{1,2})\s*[:：]\s*(\d{2})/.exec(rest)
  if (hm) { time = `${hm[1].padStart(2, '0')}:${hm[2]}`; rest = rest.replace(hm[0], ' ') }
  const ymd = /(\d{4})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})\s*[日号]?/.exec(rest)
  if (ymd) { date = `${ymd[1]}.${ymd[2].padStart(2, '0')}.${ymd[3].padStart(2, '0')}`; rest = rest.replace(ymd[0], ' ') }
  else {
    const md = /(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/.exec(rest)
    if (md) { date = `${md[1].padStart(2, '0')}.${md[2].padStart(2, '0')}`; rest = rest.replace(md[0], ' ') }
  }
  const wk = /(?:星期|周|礼拜)([一二三四五六日天七])/.exec(rest)
  if (wk) { weekday = WEEK_EN[wk[1]] || ''; rest = rest.replace(wk[0], ' ') }
  else {
    const en = WEEK_EN_SHORT.exec(rest)
    if (en) { weekday = WEEK_FROM_SHORT[en[1].toLowerCase()] || ''; rest = rest.replace(en[0], ' ') }
  }
  const timeNote = rest.replace(/^[\s,，、·|｜/-]+|[\s,，、·|｜/-]+$/g, '').replace(/\s{2,}/g, ' ').slice(0, 24)
  return { time, date, weekday, timeNote }
}

/** 「65/100（心动）」「+3 → 35%」「初眠 5%」→ 数值 + 小字 */
export function parseMetric(label: string, raw: string): KoiMetric | null {
  const value = clean(raw)
  const pct = /(-?\d{1,3}(?:\.\d+)?)\s*[%％]/.exec(value)
  const slash = /(-?\d{1,4}(?:\.\d+)?)\s*\/\s*(\d{1,4})/.exec(value)
  // 「+3 → 35」这种取箭头后面的；否则取第一个数。
  const arrow = /[→➝>]\s*(-?\d{1,4}(?:\.\d+)?)/.exec(value)
  const first = /(-?\d{1,4}(?:\.\d+)?)/.exec(value)
  let num: number
  let percent = false
  let used = ''
  if (pct) { num = Number(pct[1]); percent = true; used = pct[0] }
  else if (slash && Number(slash[2]) > 0) { num = Math.round((Number(slash[1]) / Number(slash[2])) * 100); percent = true; used = slash[0] }
  else if (arrow) { num = Number(arrow[1]); used = arrow[0]; percent = num >= 0 && num <= 100 }
  else if (first) { num = Number(first[1]); used = first[0]; percent = num >= 0 && num <= 100 }
  else return null
  if (!Number.isFinite(num)) return null
  const note = value
    .replace(used, ' ')
    .replace(/[+＋-]\s*\d+(?:\.\d+)?/g, ' ')
    .replace(/[()（）【】[\]→➝>]/g, ' ')
    .replace(/^[\s,，、·|｜/:：-]+|[\s,，、·|｜/:：-]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, 10)
  return { label: bareLabel(label).slice(0, 6) || label.slice(0, 6), value: Math.round(num), percent, note }
}

/** 「甲（站在窗边）、乙 / 丙」→ 甲 / 乙 / 丙 */
export function splitPeople(raw: string) {
  const value = clean(raw)
  if (!value || /^(?:无|没有|暂无|none|-|—|仅?二人|只有.{0,6})$/i.test(value)) return []
  const seen = new Set<string>()
  return value
    .split(/[、，,;；/／|｜]|\s{2,}|\s+和\s+|\s+与\s+/)
    .map((item) => item.replace(/[（(【[].*?[）)】\]]/g, '').replace(/[：:].*$/, '').trim())
    .map((item) => item.replace(/^(?:与|和|及)/, '').trim())
    .filter((item) => item && item.length <= 12 && !seen.has(item) && (seen.add(item), true))
    .slice(0, 6)
}

function sceneTimeLocation(text: string) {
  const scene = /<(?:scene|plot)\b[^>]*>([\s\S]*?)<\/(?:scene|plot)\s*>/i.exec(text)?.[1] || ''
  const plain = clean(scene.replace(/<br\s*\/?>/gi, '\n')).replace(/\s*([|｜])\s*/g, '\n')
  const lines = scene ? scene.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').split(/[\n|｜]/) : plain.split('\n')
  let time = ''
  let location = ''
  let weather = ''
  for (const line of lines) {
    const m = /^\s*[^\p{L}]*\s*([\p{L}]{1,4})\s*[：:]\s*(.+)$/u.exec(line)
    if (!m) continue
    if (!time && TIME_LABEL.test(m[1])) time = m[2].trim()
    else if (!location && LOCATION_LABEL.test(m[1])) location = m[2].trim()
    else if (!weather && WEATHER_LABEL.test(m[1])) weather = m[2].trim()
  }
  return { time, location, weather }
}

function findStatusBlocks(text: string, tag: string) {
  if (!tag) return []
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return Array.from(text.matchAll(new RegExp(`<${escaped}\\b[^>]*>([\\s\\S]*?)<\\/${escaped}\\s*>`, 'gi')))
}

/**
 * 把状态块从正文里拿出来：返回去掉状态块的正文（交给角色卡正则画场景 / 正文）和解析好的数据。
 * 没有状态块或块里读不出任何字段时 data 为 null，正文原样返回（继续走角色卡原样）。
 */
export function extractKoiStatus(text: string, tag: string): { body: string; data: KoiStatusData | null } {
  const blocks = findStatusBlocks(text, tag)
  if (!blocks.length) return { body: text, data: null }
  const content = blocks[blocks.length - 1][1] || ''
  const data = parseKoiStatus(content, sceneTimeLocation(text))
  if (!data) return { body: text, data: null }
  let body = text
  for (const block of blocks) body = body.replace(block[0], '')
  body = body.replace(/\n{3,}/g, '\n\n').trim()
  return { body, data }
}

export function parseKoiStatus(content: string, scene: { time: string; location: string; weather: string } = { time: '', location: '', weather: '' }): KoiStatusData | null {
  const fields = extractStatusFields(content)
    .map((field) => ({ label: field.label.trim(), value: clean(field.value) }))
    .filter((field) => field.label && field.value && !isStatusPlaceholder(field.value))
  const data: KoiStatusData = { time: '', date: '', weekday: '', timeNote: '', weather: '', location: '', metric: null, desc: [], people: [], inner: '', innerLabel: '' }
  let timeRaw = ''
  for (const field of fields) {
    const label = bareLabel(field.label)
    if (!timeRaw && TIME_LABEL.test(label)) timeRaw = field.value
    else if (!data.weather && WEATHER_LABEL.test(label)) data.weather = field.value.slice(0, 20)
    else if (!data.location && LOCATION_LABEL.test(label)) data.location = field.value.slice(0, 28)
    else if (!data.people.length && PEOPLE_LABEL.test(label) && splitPeople(field.value).length) data.people = splitPeople(field.value)
    else if (!data.inner && INNER_LABEL.test(label)) { data.inner = field.value.replace(/^[「“"]|[」”"]$/g, '').slice(0, 160); data.innerLabel = label.slice(0, 6) }
    else if (!data.metric && METRIC_LABEL.test(label) && parseMetric(field.label, field.value)) data.metric = parseMetric(field.label, field.value)
    else if (data.desc.length < 5) data.desc.push({ label: label.slice(0, 8) || field.label.slice(0, 8), value: field.value.slice(0, 140) })
  }
  if (!timeRaw && scene.time) timeRaw = scene.time
  if (!data.location && scene.location) data.location = clean(scene.location).slice(0, 28)
  if (!data.weather && scene.weather) data.weather = clean(scene.weather).slice(0, 20)
  if (timeRaw) Object.assign(data, splitTimeValue(timeRaw))
  if (!data.time && !data.date && timeRaw && !data.timeNote) data.timeNote = clean(timeRaw).slice(0, 24)
  const empty = !data.time && !data.date && !data.timeNote && !data.weather && !data.location && !data.metric && !data.desc.length && !data.people.length && !data.inner
  return empty ? null : data
}
