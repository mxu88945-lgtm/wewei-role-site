/**
 * v454 小剧场的场景标签：演员在回复末尾写【场景：时间｜地点】更新顶上的状态栏。
 * 不进显示、不进历史（cleanPhoneOutput 剥掉）。单独一个文件、没有 import，phoneGroup 也能用。
 */
export type TheaterScene = { time?: string; place?: string }

export const THEATER_SCENE_FIELD_MAX = 24
const TAG = /[【[]\s*场景\s*[：:]([^】\]\n]{0,80})[】\]]/g
const EMPTY = /^(?:[-—–_·.。…]+|无|未知|未定|不变|同上|没变|照旧|空|none|null)$/i

const field = (raw: string | undefined, label: RegExp) => {
  const text = Array.from(String(raw || '').replace(label, '').replace(/\s+/g, ' ').trim()).slice(0, THEATER_SCENE_FIELD_MAX).join('')
  return text && !EMPTY.test(text) ? text : ''
}

/** 取最后一个【场景：时间｜地点】。两项都空 → null。 */
export function parseTheaterScene(text: string): TheaterScene | null {
  const matches = [...String(text || '').matchAll(TAG)]
  const last = matches[matches.length - 1]
  if (!last) return null
  const [rawTime, ...rest] = last[1].split(/[｜|]/)
  const time = field(rawTime, /^\s*时间\s*[：:]?/)
  const place = field(rest.join(' '), /^\s*地点\s*[：:]?/)
  if (!time && !place) return null
  return { ...(time ? { time } : {}), ...(place ? { place } : {}) }
}

/** 去掉所有【场景：…】（连同它占的那一行）。 */
export function stripTheaterSceneTag(text: string) {
  if (!/场景\s*[：:]/.test(text)) return text
  return text.replace(/[ \t]*[【[]\s*场景\s*[：:][^】\]\n]{0,80}[】\]][ \t]*/g, '').replace(/\n{3,}/g, '\n\n').trim()
}
