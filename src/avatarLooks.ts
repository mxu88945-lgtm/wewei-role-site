import { completeChat, type ApiConfig } from './chatApi'
import { isImageAvatar } from './personaGroup'

/**
 * v482 小手机里大家看得到彼此的头像长啥样。
 * - 每张头像只给模型看一次（低清），写成一句 ≤40 字的样貌描述，按「人 + 头像指纹」存在本机。
 * - 群聊 / 私聊每轮只带这几行文字，不再带图，所以不会每条都多花钱。
 * - 换了头像：重新看一次，旧描述留 3 天，让大家能自然聊到「又换头像了？」。
 * - emoji 头像不用看，直接写「一个 emoji：😺」；没头像就不写这个人。
 * - 看图失败（渠道不支持识图等）1 小时内不再试，不影响聊天。
 */
export const AVATAR_LOOKS_KEY = 'weijing.avatarLooks'
export const AVATAR_LOOK_MAX_CHARS = 40
export const AVATAR_CHANGE_MEMORY_MS = 3 * 24 * 60 * 60 * 1000
export const AVATAR_RETRY_MS = 60 * 60 * 1000

export type AvatarLook = { sig: string; text: string; at: number; prev?: string; changedAt?: number; failedAt?: number }
export type AvatarLooks = Record<string, AvatarLook>
export type AvatarPerson = { id: string; name: string; avatar?: string }

/** 头像指纹：长度 + 简单哈希，够分辨换没换。 */
export function avatarSig(avatar: string | undefined) {
  const text = String(avatar || '')
  if (!text) return ''
  let hash = 0
  const step = Math.max(1, Math.floor(text.length / 4000))
  for (let index = 0; index < text.length; index += step) hash = (hash * 31 + text.charCodeAt(index)) | 0
  return `${text.length}:${(hash >>> 0).toString(36)}`
}

export function clipAvatarLook(text: string) {
  const clean = String(text || '').replace(/^[\s"'“”「」【】]+|[\s"'“”「」【】]+$/g, '').replace(/\s+/g, ' ').trim()
  return Array.from(clean).slice(0, AVATAR_LOOK_MAX_CHARS).join('')
}

export function readAvatarLooks(storage: Pick<Storage, 'getItem'> = localStorage): AvatarLooks {
  try { const raw = JSON.parse(storage.getItem(AVATAR_LOOKS_KEY) || '{}'); return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as AvatarLooks : {} } catch { return {} }
}

export function writeAvatarLooks(looks: AvatarLooks, storage: Pick<Storage, 'setItem'> = localStorage) {
  try { storage.setItem(AVATAR_LOOKS_KEY, JSON.stringify(looks)) } catch { /* 存不下就算了 */ }
}

/** 这个人现在头像对应的描述（emoji 直接写；还没看过的图返回空）。 */
export function lookFor(person: AvatarPerson, looks: AvatarLooks): string {
  const avatar = String(person.avatar || '').trim()
  if (!avatar) return ''
  if (!isImageAvatar(avatar)) return `一个 emoji：${Array.from(avatar).slice(0, 4).join('')}`
  const look = looks[person.id]
  return look && look.sig === avatarSig(avatar) ? look.text : ''
}

/** 需要去看一眼的人：有图片头像，但没描述 / 头像换了；失败的 1 小时内不重试。 */
export function avatarsToDescribe(people: AvatarPerson[], looks: AvatarLooks, now = Date.now()): AvatarPerson[] {
  return people.filter((person) => {
    if (!isImageAvatar(person.avatar)) return false
    const look = looks[person.id]
    const sig = avatarSig(person.avatar)
    if (look && look.sig === sig) return !look.text && (typeof look.failedAt !== 'number' || now - look.failedAt > AVATAR_RETRY_MS)
    return true
  })
}

/** 记下新描述；头像换过的话把旧描述留作 prev。 */
export function rememberAvatarLook(looks: AvatarLooks, person: AvatarPerson, text: string, now = Date.now()): AvatarLooks {
  const sig = avatarSig(person.avatar)
  const old = looks[person.id]
  const clipped = clipAvatarLook(text)
  if (!clipped) return { ...looks, [person.id]: { ...(old && old.sig === sig ? old : { sig, text: '', at: now }), failedAt: now } }
  const changed = old && old.sig !== sig && old.text
  return { ...looks, [person.id]: { sig, text: clipped, at: now, ...(changed ? { prev: old.text, changedAt: now } : old?.prev && old.sig === sig ? { prev: old.prev, changedAt: old.changedAt } : {}) } }
}

export function buildAvatarLooksNote(people: AvatarPerson[], looks: AvatarLooks, userId = 'user', now = Date.now()) {
  const lines = people.map((person) => {
    const text = lookFor(person, looks)
    if (!text) return ''
    const look = looks[person.id]
    const recent = look?.prev && look.changedAt && now - look.changedAt < AVATAR_CHANGE_MEMORY_MS && look.sig === avatarSig(person.avatar) ? `（最近刚换的，之前是：${look.prev}）` : ''
    return `· ${person.name}${person.id === userId ? '（她）' : ''}：${text}${recent}`
  }).filter(Boolean)
  if (!lines.length) return ''
  return `【大家的头像】大家在手机上都看得到彼此的头像，这是每个人头像的样子：\n${lines.join('\n')}\n知道就好，聊到了再自然提一句（夸一下、吐槽、发现谁换了头像），别每条都说。`
}

export const AVATAR_LOOK_PROMPT = `这是一张聊天软件里的头像。用一句中文描述它的样子，${AVATAR_LOOK_MAX_CHARS} 字以内：画面里是谁或什么、长相/发型/穿着/表情，或画风与氛围。只写这句描述，不要别的。`

export async function describeAvatar(api: ApiConfig, avatar: string, signal: AbortSignal = AbortSignal.timeout(40_000)) {
  let output = ''
  await completeChat({
    api, temperature: 0.3, topP: 1, maxTokens: 300, streaming: false, timeoutMs: 40_000, signal,
    onDelta: (delta) => { output += delta },
    messages: [{ role: 'user', content: [{ type: 'text', text: AVATAR_LOOK_PROMPT }, { type: 'image_url', image_url: { url: avatar, detail: 'low' } }] }],
  })
  return clipAvatarLook(output.replace(/<think>[\s\S]*?<\/think>/g, ''))
}

const inFlight = new Set<string>()

/** 后台把还没看过的头像看一遍（一次最多 4 张），不阻塞聊天。 */
export async function refreshAvatarLooks(people: AvatarPerson[], api: ApiConfig, prepare: (avatar: string) => Promise<string> = async (avatar) => avatar) {
  const todo = avatarsToDescribe(people, readAvatarLooks()).filter((person) => !inFlight.has(`${person.id}|${avatarSig(person.avatar)}`)).slice(0, 4)
  for (const person of todo) {
    const key = `${person.id}|${avatarSig(person.avatar)}`
    inFlight.add(key)
    let text = ''
    try { text = await describeAvatar(api, await prepare(person.avatar!)) } catch { text = '' }
    finally { inFlight.delete(key) }
    writeAvatarLooks(rememberAvatarLook(readAvatarLooks(), person, text))
  }
}
