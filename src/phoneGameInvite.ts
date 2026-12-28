/** v479 群友也能张罗开局：他在回复里写【开局：锄大地】或【开局：谁是卧底｜张三、李四】→ 群里一张邀请卡，她点「来！」就开。 */
export type GameInviteKind = 'bigtwo' | 'undercover'
export type GameInvite = { game: GameInviteKind; fromId: string; fromName: string; ids: string[]; at: number; status?: 'joined' | 'declined' | 'expired' }

/** 同一个群 3 小时内只认一张邀请。 */
export const GAME_INVITE_COOLDOWN_MS = 3 * 60 * 60 * 1000
export const GAME_INVITE_LABEL: Record<GameInviteKind, string> = { bigtwo: '锄大地', undercover: '谁是卧底' }

const TAG = /[【[]\s*开局\s*[:：]\s*(锄大地|谁是卧底|卧底)\s*(?:[|｜]\s*([^】\]]*))?[】\]]/

export function recentGameInvite(messages: Array<{ gameInvite?: GameInvite }>, now: number) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const invite = messages[index].gameInvite
    if (invite) return now - invite.at < GAME_INVITE_COOLDOWN_MS ? invite : null
  }
  return null
}

/** 拆出标签；冷却中、正在玩、或人不够时只删标签不开卡。 */
export function applyGameInviteTag(text: string, ctx: { speakerId: string; speakerName: string; members: Array<{ id: string; name: string }>; messages: Array<{ gameInvite?: GameInvite }>; busy: boolean; now: number }) {
  const match = text.match(TAG)
  if (!match) return { text, invite: null as GameInvite | null }
  const stripped = text.replace(new RegExp(TAG.source, 'g'), '').replace(/\n{3,}/g, '\n\n').trim()
  const game: GameInviteKind = match[1] === '锄大地' ? 'bigtwo' : 'undercover'
  const others = ctx.members.filter((member) => member.id !== ctx.speakerId)
  const enough = others.length >= 2
  if (ctx.busy || !enough || recentGameInvite(ctx.messages, ctx.now)) return { text: stripped, invite: null }
  const names = (match[2] || '').split(/[、，,\s]+/).map((name) => name.replace(/^[@＠]/, '').trim()).filter(Boolean)
  const ids = names.map((name) => others.find((member) => member.name === name)?.id).filter((id): id is string => Boolean(id))
  return { text: stripped, invite: { game, fromId: ctx.speakerId, fromName: ctx.speakerName, ids: [...new Set(ids)], at: ctx.now } }
}

/** 点「来！」时的阵容：发起人 + 他点名的人，不够再从群里随机补。锄大地 3 个群友；卧底 4 个起（最多 7 个），再加她。 */
export function inviteLineup(invite: GameInvite, available: string[], random = Math.random) {
  const pool = available.filter((id) => id !== invite.fromId && !invite.ids.includes(id))
  for (let index = pool.length - 1; index > 0; index -= 1) { const swap = Math.floor(random() * (index + 1)); [pool[index], pool[swap]] = [pool[swap], pool[index]] }
  const base = [invite.fromId, ...invite.ids].filter((id) => available.includes(id))
  const want = invite.game === 'bigtwo' ? 3 : Math.min(7, Math.max(4, base.length))
  return [...base, ...pool].slice(0, want)
}

export const gameInviteHistory = (invite: GameInvite, userName: string) => `【开局邀请】${invite.fromName} 提议开一局${GAME_INVITE_LABEL[invite.game]}${invite.status === 'joined' ? `，${userName} 答应了` : invite.status === 'declined' ? `，${userName} 说这把不玩` : ''}`

export function buildGameInviteNote(userName: string) {
  return `【张罗开局】群里闲聊、气氛轻松、大家没在玩的时候，你偶尔可以起哄拉大家玩一局：在回复最后单独一行写【开局：锄大地】或【开局：谁是卧底】，想拉谁就在后面加｜名字（顿号隔开），例如【开局：锄大地｜张三、李四】。${userName} 点了才会开。别每轮都提，正聊正事或她心情不好时别提。`
}

/** 流式时先藏掉标签（含没写完的半截）。 */
export const stripGameInviteForStreaming = (text: string) => text.replace(new RegExp(TAG.source, 'g'), '').replace(/[【[]\s*开局\s*[：:][^】\]\n]*$/, '')
