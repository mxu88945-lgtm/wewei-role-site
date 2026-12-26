import type { ChatApiMessage } from './chatApi'
import { stripUiOnlyStatusBlocks } from './modelContext'
import type { Character } from './characterCard'
import { applyMacros } from './regexEngine'

// v378：帮答要读完整角色卡和世界书，不然只看最近几十条像个外人。
export const REPLY_HELPER_CARD_BUDGET = 60_000

export function buildReplyHelperCardBrief(character: Character | undefined, userName: string) {
  if (!character) return ''
  const part = (label: string, value?: string) => value?.trim() ? `【${label}】\n${value.trim()}` : ''
  const book = (character.characterBook?.entries || [])
    .filter((entry) => entry.enabled !== false && entry.content?.trim())
    .sort((a, b) => (a.insertion_order || 0) - (b.insertion_order || 0))
    .map((entry) => `◆ ${entry.comment || entry.keys?.[0] || '条目'}\n${entry.content.trim()}`)
    .join('\n\n')
  const brief = [
    part('角色名', character.name),
    part('角色描述', character.description),
    part('性格', character.personality),
    part('场景', character.scenario),
    part('角色扮演规则（写给角色的，帮答只用来理解人物）', character.systemPrompt),
    part('对话示例', character.mesExample),
    part('世界书 / 世界观', book),
  ].filter(Boolean).join('\n\n')
  const text = applyMacros(brief, character, userName)
  return text.length > REPLY_HELPER_CARD_BUDGET ? `${text.slice(0, REPLY_HELPER_CARD_BUDGET)}\n……（角色卡过长，后面略）` : text
}

export type ReplyHelperContext = {
  userName: string
  userDescription: string
  conversationTitle: string
  currentDraft?: string
  contextSummary?: string
  recentMessages: Array<{ author: string; text: string }>
  /** v378：完整角色卡 + 世界书，作为背景资料。 */
  characterCard?: string
  project?: {
    title: string
    worldBackground: string
    currentTime: string
    currentLocation: string
    relationshipStage: string
    presentCharacters: string[]
    publicEvidence: Array<{ title: string; detail: string }>
  }
  /** v457 小剧场窗口里的帮答：照搬同一套，只多给番外背景和此刻场景，草稿写成她这一段戏（小说写法）。 */
  theater?: {
    background: string
    time?: string
    place?: string
    env?: string
    castNames: string[]
  }
}

// AI 帮答是独立的草稿功能，不应继承旧版本保存在本机的全局低令牌上限。
export const REPLY_HELPER_MAX_TOKENS = 1800

export function buildReplyHelperMessages(context: ReplyHelperContext): ChatApiMessage[] {
  const project = context.project
  const scene = project ? `
【当前剧本安全切片】
项目：${project.title || '未命名剧本'}
公开背景：${project.worldBackground || '无额外公开背景'}
当前时间：${project.currentTime || '以最近对话为准'}
当前地点：${project.currentLocation || '以最近对话为准'}
当前在场：${project.presentCharacters.join('、') || '以最近对话为准'}
当前关系阶段：${project.relationshipStage || '沿用对话中已经形成的阶段'}
用户当前可使用的公开证据：${project.publicEvidence.length ? project.publicEvidence.map((item) => `${item.title}：${item.detail}`).join('；') : '仅使用对话中已经明确获知的信息'}` : ''
  const theater = context.theater
  const name = context.userName || '用户'
  const stage = theater ? `

【小剧场番外｜此刻在演】
番外背景：${theater.background}
此刻场景：时间 ${theater.time || '以最近戏文为准'}｜地点 ${theater.place || '以最近戏文为准'}${theater.env ? `｜环境 ${theater.env}` : ''}
上场的：${name}${theater.castNames.length ? `、${theater.castNames.join('、')}` : ''}
这是一段番外小剧场，会像小说一样排版。草稿就是${name}接下来的这一段戏：用第三人称写${name}的动作、神态（旁白段落，不用括号），她说的话用引号“”单独成段；一到三段、一两百字左右，接住最后一段戏，留口子给对方。不写场景栏、不写 [心声]、不加名字前缀。` : ''

  return [
    {
      role: 'system',
      content: `你是“AI 帮答”，只替用户起草一条可编辑的下一句回复，不是剧情角色、旁白或导演。

【用户身份】
姓名：${context.userName || '用户'}
设定：${context.userDescription || '言行、心理与关键选择由用户本人决定。'}

硬性规则：
1. 只写${context.userName || '用户'}这一方可以发送的草稿；可以包含她本人的台词与轻量动作，但不得替其他角色、旁白或 NPC 新增台词、动作、心理、决定或反应。
2. 严格承接最后一条消息和当前场景，不重演旧场景，不跳时间地点，不续写对方收到草稿后的结果。
3. 下面附的角色卡和世界书是背景资料：用来吃透对方是谁、你们什么关系、这个世界的人和事，让草稿贴合人设与世界观，不出戏、不说外行话。用户本人的身份、经历和她自己的秘密可以用；但对方角色的内心、只有对方或旁人知道而用户尚未得知的事，不能让用户“未卜先知”，也不得凭空补线索。
4. 不擅自替用户确认恋爱、原谅、复合、离开、赴约、相信某人、公开证据或作出其他重大决定。除非用户当前输入已经明确表达该决定，否则停在可继续选择的位置。
5. 保留人物拉扯与用户人设，避免客服腔、总结腔、解释规则和替用户变得过度温顺。不要写“你可以这样回复”等引导语。
6. 只输出一版可直接放入输入框的中文草稿，不加标题、代码块或前后说明。
7. 输出完整、自然收束的回复；不要为了简短只写半句，也不要在句子、动作或标点中间截断。内容需要展开时可以写成 2—4 个自然段。${scene}${stage}${context.characterCard ? `\n\n【角色卡与世界观｜背景资料】\n${context.characterCard}` : ''}`,
    },
    {
      role: 'user',
      content: `【对话】${context.conversationTitle}
${context.contextSummary ? `【此前上下文摘要｜历史补充，低于最近对话】\n${stripUiOnlyStatusBlocks(context.contextSummary)}\n与最近对话、当前用户输入或剧本项目冲突时忽略摘要中的旧内容；不要重新开启已完成、已离场或已撤销事项。\n\n` : ''}【最近对话】
${context.recentMessages.map((message) => `${message.author}：${stripUiOnlyStatusBlocks(message.text)}`).join('\n\n') || '暂无可参考消息'}
${context.currentDraft?.trim() ? `\n【用户已经写下的方向】\n${context.currentDraft.trim()}\n请保留这个意图并润色补全，不要擅自改成相反决定。` : '\n用户此刻没有思路，请根据最后一条消息起草一版留有选择余地的自然回应。'}`,
    },
  ]
}

export function cleanReplyHelperDraft(value: string) {
  return value
    .trim()
    .replace(/^```(?:text|markdown|md)?\s*/i, '')
    .replace(/\s*```$/, '')
    .replace(/^(?:AI\s*帮答|回复草稿|建议回复|可以这样回复)\s*[：:]\s*/i, '')
    .trim()
}
