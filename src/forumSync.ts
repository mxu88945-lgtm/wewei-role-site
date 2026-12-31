/**
 * v497 论坛 → 小手机群聊 / 私聊打通。
 * - buildForumLiveNote：最近 24 小时的论坛动态（她的帖优先，最多 3 帖、每帖最多 4 条评论，约几百字），
 *   标出「你自己评论的」和「🆕 新帖（群里还没人接）」。超过 24 小时的一律不进这段。
 * - 她发新帖 → 对应群聊插一条灰字（phoneNotice + phoneForumPost），不额外请求模型；下一次群里正常回复时，
 *   forumFreshThreadIds 从灰字认出新帖，在动态段里标 🆕。
 * - forumMemoryChunks / renderForumRecall：超过 24 小时的帖子和评论交给现有语义召回（小段打分，复用召回预算和超时），
 *   聊到相关话题时把旧帖想起来。
 * 用身份发的帖一律显示身份名（forumOpName），不露出本人；她匿名发的只写「匿名」。
 */
import { FORUM_SYSTEM, FORUM_USER, forumOpName, type ForumFloor, type ForumThread } from './forum'

export const FORUM_LIVE_HOURS = 24
export const FORUM_LIVE_MS = FORUM_LIVE_HOURS * 3600000
export const FORUM_LIVE_THREADS = 3
export const FORUM_LIVE_FLOORS = 4
export const FORUM_LIVE_MAX_CHARS = 720
export const FORUM_MEMORY_THREADS = 120
export const FORUM_MEMORY_FLOORS = 20
export const FORUM_RECALL_THRESHOLD = 0.55
export const FORUM_RECALL_MAX = 2
export const FORUM_RECALL_MAX_CHARS = 520
export const FORUM_MEMORY_NAMESPACE = 'forum'

export type ForumPostRef = { threadId: string }
type NoticeMessage = { role: string; phoneNotice?: boolean; phoneForumPost?: ForumPostRef }
type AltLike = { id: string; name: string; avatar?: string; gender?: string; bio?: string }
type ConversationLike = { id: string; phone?: { dm?: boolean; alts?: AltLike[]; forumSyncOff?: boolean } }

const clip = (value: string | undefined, max: number) => {
  const text = (value || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  return text.length > max ? `${text.slice(0, max)}…` : text
}

/** 楼层署名：她匿名 / 角色匿名都只写匿名；她本人（含身份帖里她自己回的）写小手机名；说话人自己标（你）。 */
function floorName(floor: ForumFloor, nameOf: (id: string) => string, speakerId?: string) {
  if (floor.anonymous) return floor.authorId === speakerId ? '匿名（其实是你）' : '匿名'
  if (floor.authorId === FORUM_SYSTEM) return '管理处'
  return `${nameOf(floor.authorId)}${floor.authorId === speakerId ? '（你）' : ''}`
}

const isHers = (thread: ForumThread) => thread.authorId === FORUM_USER

/** 从群聊消息里认出「她发了新帖、群里还没人正经回过」的帖：最后一条真正的角色回复之后的论坛灰字。 */
export function forumFreshThreadIds(messages: NoticeMessage[]): Set<string> {
  const out = new Set<string>()
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message.phoneForumPost?.threadId) { out.add(message.phoneForumPost.threadId); continue }
    if (message.role === 'assistant' && !message.phoneNotice) break
  }
  return out
}

export type ForumLiveInput = {
  threads: ForumThread[]
  /** 本群成员（私聊就是 TA 一个）。 */
  memberIds: string[]
  speakerId: string
  nameOf: (id: string) => string
  now?: number
  fresh?: Set<string>
  maxThreads?: number
  maxFloors?: number
  maxChars?: number
}

/** 最近 24 小时的论坛动态段。没有就返回 ''。 */
export function buildForumLiveNote(input: ForumLiveInput): string {
  const now = input.now ?? Date.now()
  const fresh = input.fresh ?? new Set<string>()
  const maxThreads = input.maxThreads ?? FORUM_LIVE_THREADS
  const maxFloors = input.maxFloors ?? FORUM_LIVE_FLOORS
  const maxChars = input.maxChars ?? FORUM_LIVE_MAX_CHARS
  const live = (at: number) => now - at < FORUM_LIVE_MS && at <= now + 60000
  const recent = input.threads.filter((thread) => live(thread.createdAt))
  if (!recent.length) return ''
  const members = new Set(input.memberIds)
  const touched = (thread: ForumThread) => members.has(thread.authorId) || thread.floors.some((floor) => members.has(floor.authorId) || floor.authorId === input.speakerId)
  const rank = (thread: ForumThread) => (fresh.has(thread.id) ? 4 : 0) + (isHers(thread) ? 2 : 0) + (touched(thread) ? 1 : 0)
  const picked = [...recent].sort((a, b) => rank(b) - rank(a) || b.createdAt - a.createdAt).slice(0, maxThreads)
  const blocks = picked.map((thread) => {
    const floors = thread.floors.map((floor, index) => ({ floor, index })).filter(({ floor }) => live(floor.createdAt) && floor.authorId !== FORUM_SYSTEM)
    // 先留说话人自己的，再留本群成员的，再按新近补；最后按楼层顺序排回去。
    const score = ({ floor }: { floor: ForumFloor }) => (floor.authorId === input.speakerId ? 2 : 0) + (members.has(floor.authorId) || floor.authorId === FORUM_USER ? 1 : 0)
    const kept = [...floors].sort((a, b) => score(b) - score(a) || b.index - a.index).slice(0, maxFloors).sort((a, b) => a.index - b.index)
    const op = forumOpName(thread, input.nameOf)
    const opMark = thread.authorId === input.speakerId && !thread.anonymous ? '（你）' : ''
    const head = `· ${fresh.has(thread.id) ? '🆕新帖（刚发，群里还没人接） ' : ''}《${clip(thread.title, 20)}》楼主 ${op}${opMark}：${thread.images?.length ? '[图] ' : ''}${clip(thread.body, 50)}（${thread.floors.length}回复）`
    const lines = kept.map(({ floor }) => `  ${floorName(floor, input.nameOf, input.speakerId)}：${floor.images?.length ? '[图] ' : ''}${clip(floor.text, 36)}`)
    return [head, ...lines].join('\n')
  })
  const header = '【论坛最近 24 小时】大家都逛戏外论坛。标（你）的是你自己发的 / 评论过的，别装不知道；🆕 是刚发的新帖，可以自然提一句、接着楼里的话聊。别逐字复述，也别每句都扯论坛。'
  let text = [header, ...blocks].join('\n')
  while (text.length > maxChars && blocks.length > 1) { blocks.pop(); text = [header, ...blocks].join('\n') }
  return text.length > maxChars ? `${text.slice(0, maxChars)}…` : text
}

/** 她发新帖时群里那行灰字。 */
export function forumPostNoticeText(thread: ForumThread, userName: string) {
  const who = thread.anonymous ? '有人匿名' : forumOpName(thread, () => userName)
  return `📢 ${who} 在论坛发了新帖《${clip(thread.title, 24)}》`
}

/** 小手机里能用的「其他身份」：所有群的身份，按名字去重（论坛发帖时选）。 */
export function forumAltChoices(conversations: ConversationLike[]): AltLike[] {
  const seen = new Set<string>()
  const out: AltLike[] = []
  for (const conversation of conversations) {
    if (!conversation.phone || conversation.phone.dm) continue
    for (const alt of conversation.phone.alts || []) {
      const name = (alt?.name || '').trim()
      if (!alt?.id || !name || seen.has(name)) continue
      seen.add(name)
      out.push(alt)
    }
  }
  return out
}

/** 新帖提醒发到哪些群：本人发的 → 所有小手机群；身份发的 → 有这个身份（按 id 或名字）的群。关了「论坛动态同步」的群不发。 */
export function forumNoticeTargets(conversations: ConversationLike[], thread: Pick<ForumThread, 'authorId' | 'altId' | 'altName' | 'anonymous'>): string[] {
  if (thread.authorId !== FORUM_USER) return []
  return conversations.filter((conversation) => {
    const phone = conversation.phone
    if (!phone || phone.dm || phone.forumSyncOff) return false
    if (!thread.altName || thread.anonymous) return true
    return (phone.alts || []).some((alt) => alt.id === thread.altId || alt.name === thread.altName)
  }).map((conversation) => conversation.id)
}

/* ---------------- 语义召回：超过 24 小时的旧帖 ---------------- */

/** 旧帖的召回小段（第一行是标题头，不参与打分；下面每行一个楼层）。key 按帖 id 稳定，楼层加了只补嵌新行。 */
export function forumMemoryChunks(threads: ForumThread[], nameOf: (id: string) => string, now = Date.now()): Array<{ key: string; text: string }> {
  return threads
    .filter((thread) => now - thread.createdAt >= FORUM_LIVE_MS)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, FORUM_MEMORY_THREADS)
    .map((thread) => {
      const floors = thread.floors.filter((floor) => floor.authorId !== FORUM_SYSTEM).slice(-FORUM_MEMORY_FLOORS)
      const lines = [
        `《${clip(thread.title, 30)}》`,
        `${forumOpName(thread, nameOf)}发帖《${clip(thread.title, 30)}》：${clip(thread.body, 160)}`,
        ...floors.map((floor) => `${floorName(floor, nameOf)}：${clip(floor.text, 120)}`),
      ]
      return { key: `forum:${thread.id}`, text: lines.join('\n') }
    })
}

/** 把语义分够高的旧帖写成一小段（最多 2 帖、约 500 字）；说话人自己的楼层标（你）。 */
export function renderForumRecall(threads: ForumThread[], scores: ReadonlyMap<string, number>, input: { speakerId: string; nameOf: (id: string) => string; now?: number; threshold?: number; max?: number; maxChars?: number }): string {
  const now = input.now ?? Date.now()
  const threshold = input.threshold ?? FORUM_RECALL_THRESHOLD
  const byId = new Map(threads.map((thread) => [thread.id, thread]))
  const hits = [...scores.entries()]
    .filter(([key, score]) => key.startsWith('forum:') && score >= threshold)
    .sort((a, b) => b[1] - a[1])
    .map(([key]) => byId.get(key.slice('forum:'.length)))
    .filter((thread): thread is ForumThread => Boolean(thread) && now - thread!.createdAt >= FORUM_LIVE_MS)
    .slice(0, input.max ?? FORUM_RECALL_MAX)
  if (!hits.length) return ''
  const day = (at: number) => { const date = new Date(at); return `${date.getMonth() + 1}月${date.getDate()}日` }
  const blocks = hits.map((thread) => {
    const opMark = thread.authorId === input.speakerId && !thread.anonymous ? '（你）' : ''
    const floors = thread.floors.filter((floor) => floor.authorId !== FORUM_SYSTEM)
    const mine = floors.filter((floor) => floor.authorId === input.speakerId).slice(-1)
    const tail = floors.slice(-3).filter((floor) => !mine.includes(floor))
    const kept = [...mine, ...tail].sort((a, b) => floors.indexOf(a) - floors.indexOf(b)).slice(0, 4)
    return [`· ${day(thread.createdAt)}《${clip(thread.title, 20)}》楼主 ${forumOpName(thread, input.nameOf)}${opMark}：${clip(thread.body, 60)}（${thread.floors.length}回复）`, ...kept.map((floor) => `  ${floorName(floor, input.nameOf, input.speakerId)}：${clip(floor.text, 40)}`)].join('\n')
  })
  const header = '【想起来的旧论坛帖】跟现在聊的有关，是之前的事；用得上再提，别硬塞。'
  const maxChars = input.maxChars ?? FORUM_RECALL_MAX_CHARS
  let text = [header, ...blocks].join('\n')
  while (text.length > maxChars && blocks.length > 1) { blocks.pop(); text = [header, ...blocks].join('\n') }
  return text.length > maxChars ? `${text.slice(0, maxChars)}…` : text
}
