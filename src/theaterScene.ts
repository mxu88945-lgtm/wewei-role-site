/**
 * v454 小剧场的场景标签：演员在回复末尾写【场景：时间｜地点】更新顶上的状态栏。
 * 不进显示、不进历史（cleanPhoneOutput 剥掉）。单独一个文件、没有 import，phoneGroup 也能用。
 *
 * v455 认得更宽：【场景:…|…】（全/半角冒号、竖线、多余空格都行）、[场景：…]、〔场景：…〕，
 * 还有分开写的【时间：…】【地点：…】；标签里写成「时间：X，地点：Y」也认。
 */
export type TheaterScene = { time?: string; place?: string }

export const THEATER_SCENE_FIELD_MAX = 24
const OPEN = '[【\\[〔［]'
const CLOSE = '[】\\]〕］]'
const SCENE_TAG = new RegExp(`${OPEN}\\s*场\\s*景\\s*[：:]\\s*([^】\\]〕］\\n]{0,80})${CLOSE}`, 'g')
const TIME_TAG = new RegExp(`${OPEN}\\s*时\\s*间\\s*[：:]\\s*([^】\\]〕］\\n]{0,40})${CLOSE}`, 'g')
const PLACE_TAG = new RegExp(`${OPEN}\\s*地\\s*点\\s*[：:]\\s*([^】\\]〕］\\n]{0,40})${CLOSE}`, 'g')
const STRIP = new RegExp(`[ \\t]*${OPEN}\\s*(?:场\\s*景|时\\s*间|地\\s*点)\\s*[：:][^】\\]〕］\\n]{0,80}${CLOSE}[ \\t]*`, 'g')
const EMPTY = /^(?:[-—–_·.。…]+|无|未知|未定|不变|同上|没变|照旧|空|none|null|时间|地点)$/i

const field = (raw: string | undefined, label: RegExp) => {
  const text = Array.from(String(raw || '').replace(label, '').replace(/^[\s，,、；;]+|[\s，,、；;。]+$/g, '').replace(/\s+/g, ' ').trim()).slice(0, THEATER_SCENE_FIELD_MAX).join('')
  return text && !EMPTY.test(text) ? text : ''
}
const TIME_LABEL = /^\s*(?:🕰\s*)?时\s*间\s*[：:]?\s*/
const PLACE_LABEL = /^\s*(?:📍\s*)?地\s*点\s*[：:]?\s*/

/** 一个【场景：…】里面的内容拆成时间 / 地点。 */
function splitSceneBody(body: string): TheaterScene {
  const labelled = body.match(/时\s*间\s*[：:]\s*([^｜|│/／，,；;]*)[｜|│/／，,；;\s]*地\s*点\s*[：:]\s*(.*)$/)
  if (labelled) return { time: field(labelled[1], /^/), place: field(labelled[2], /^/) }
  const onlyPlace = body.match(/^\s*地\s*点\s*[：:]\s*(.*)$/)
  if (onlyPlace) return { place: field(onlyPlace[1], /^/) }
  const [rawTime, ...rest] = body.split(/\s*[｜|│/／]\s*/)
  return { time: field(rawTime, TIME_LABEL), place: field(rest.join(' '), PLACE_LABEL) }
}

/** 取最后一个【场景：时间｜地点】；没有就看分开写的【时间：…】【地点：…】（各取最后一个）。两项都空 → null。 */
export function parseTheaterScene(text: string): TheaterScene | null {
  const source = String(text || '')
  const scenes = [...source.matchAll(SCENE_TAG)]
  const fromScene = scenes.length ? splitSceneBody(scenes[scenes.length - 1][1]) : {}
  const times = [...source.matchAll(TIME_TAG)]
  const places = [...source.matchAll(PLACE_TAG)]
  const time = fromScene.time || (times.length ? field(times[times.length - 1][1], /^/) : '')
  const place = fromScene.place || (places.length ? field(places[places.length - 1][1], /^/) : '')
  if (!time && !place) return null
  return { ...(time ? { time } : {}), ...(place ? { place } : {}) }
}

/** 去掉所有【场景：…】【时间：…】【地点：…】（连同它占的那一行）。 */
export function stripTheaterSceneTag(text: string) {
  if (!/(?:场\s*景|时\s*间|地\s*点)\s*[：:]/.test(text)) return text
  return text.replace(STRIP, '').replace(/\n{3,}/g, '\n\n').trim()
}
