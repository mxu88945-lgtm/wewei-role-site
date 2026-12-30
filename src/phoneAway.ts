/**
 * v472 活人感：她离开一阵再回来，群里/私聊先弹一条灰字说离开了多久（进聊天记录）；
 * 这段时间她去过谁的独立窗口，只给那个人一条私下提示（别人不知道）。
 */
import type { Message } from './conversationLifecycle'
import { messageTime } from './phoneTime'

export const PHONE_AWAY_MIN = 20 * 60_000

export function awayLabel(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60_000))
  if (minutes < 60) return `${minutes} 分钟`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) { const rest = minutes % 60; return rest >= 5 ? `${hours} 小时 ${rest} 分钟` : `${hours} 小时` }
  const days = Math.floor(hours / 24)
  const restHours = hours % 24
  return restHours ? `${days} 天 ${restHours} 小时` : `${days} 天`
}

/** 她在这里最后一次说话的时间（灰字、撤回不算）。 */
export function lastUserTime(messages: Array<Pick<Message, 'id' | 'role' | 'phoneNotice'> & { asAlt?: string }>, now = Date.now()) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message.role !== 'user' || message.phoneNotice || message.asAlt) continue   // v489 她用别的身份说的话不算她本人来过
    const at = messageTime(message, now)
    if (at !== undefined) return at
  }
  return undefined
}

/** 隔够 20 分钟就给一条灰字（text 给她看，history 进模型）。 */
export function phoneAwayNotice(messages: Pick<Message, 'id' | 'role' | 'phoneNotice'>[], userName: string, now = Date.now()) {
  const last = lastUserTime(messages, now)
  if (last === undefined || now - last < PHONE_AWAY_MIN) return null
  const label = awayLabel(now - last)
  return { text: `⏳ ${userName} 离开了 ${label}，回来了`, history: `${userName}离开了${label}没在这里说话，现在刚回来。她不一定看过这中间的消息；接下来的话是她回来后说的，按现在的时间接着聊，别把很久以前的话当成刚刚。` }
}

type VisitMessage = { role: 'user' | 'assistant'; text: string; createdAt: number }

/** 她两次在这里说话之间，有没有去过这个人的独立窗口；有就给他一条私下提示。 */
export function personaVisitNote(windowMessages: VisitMessage[], since: number | undefined, until: number, names: { char: string; user: string }, isDm: boolean, now = Date.now()) {
  if (since === undefined) return ''
  const inside = windowMessages.filter((item) => item.createdAt > since && item.createdAt <= until && item.text.trim()).sort((a, b) => a.createdAt - b.createdAt)
  const hers = inside.filter((item) => item.role === 'user')
  if (!hers.length) return ''
  const lastAt = inside[inside.length - 1].createdAt
  const lines = inside.slice(-6).map((item) => `${item.role === 'user' ? names.user : names.char}：${item.text.replace(/\s+/g, ' ').trim().slice(0, 100)}`)
  const ago = now - lastAt < 60_000 ? '刚刚' : `${awayLabel(now - lastAt)}前`
  const guidance = isDm
    ? '这是你们俩的私聊，可以自然地接上窗口里的话，像同一个人刚刚聊过。'
    : `可以带着这份连续感（你知道她刚才去找过你），但群里其他人不知道窗口里的事，别当众说破，最多一点只有她懂的默契。`
  return `【私下提示｜只有${names.char}知道】${names.user}上次在这里说话之后，去了你们俩的独立窗口找你，说了 ${hers.length} 句，最后一次是${ago}。那边最后聊到：\n${lines.join('\n')}\n${guidance}`
}

/** v472 长剧情「戏里也记得戏外」：窗口记忆 + 最近几句 + 小手机里属于他的记忆，只当情感底色。 */
export function buildOffstageStoryNote(input: { charName: string; userName: string; heroineName?: string; window?: { memories: string[]; recent: string[] }; digest?: string }, maxChars = 2400) {
  const memories = (input.window?.memories || []).slice(0, 12).map((line) => `· ${line}`)
  const recent = (input.window?.recent || []).map((line) => line.replace(/^你：/, `${input.charName}：`))
  const parts = [
    memories.length ? `独立窗口里记得的事：\n${memories.join('\n')}` : '',
    recent.length ? `窗口里最近聊到：\n${recent.join('\n')}` : '',
    input.digest?.trim() || '',
  ].filter(Boolean)
  if (!parts.length) return ''
  const body = parts.join('\n').slice(0, maxChars)
  const who = input.heroineName ? `戏外的${input.userName}（戏里她是${input.heroineName}）` : `戏外的${input.userName}`
  return `【戏外记忆｜只读，不是剧本里发生的事】
你和${who}在戏外（独立窗口、小手机）也相处过。下面是你在戏外记得的。可以让它悄悄成为你们的默契和情感底色（熟悉她的小习惯、语气、在意的事），但不要在剧情里提到手机、群聊、窗口这些戏外的东西，不改写剧本的世界设定和已发生的剧情，也不要把戏外的事当成剧中人物的经历说出来。
${body}`
}
