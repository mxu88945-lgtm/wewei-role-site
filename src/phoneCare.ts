/**
 * v503 小手机群「模板式嘱咐」拦截（她 2027-01-01 截图：兰凌霄 3 条 + 贺砚川 4 条，全是喝温水 / 吃益生菌 / 穿拖鞋 / 回床上 / 热水袋，
 * 她：「这一排模板看了就想发火」）。纯规则、不加请求：
 * - 一个人一条回复里命令式的照顾话最多留 1 句；
 * - 这一轮前面已经有人嘱咐过了 → 后面的人的嘱咐句一律去掉（第二个接话的人必须换角度）；
 * - 她在吐槽「模板 / 别催 / 唠叨」→ 这一轮谁的嘱咐句都去掉，提示词让大家接住吐槽本身。
 * 只动「说出口的那几行」，[心声:…]、【…】标签行和 <标签> 不动。
 */

/** 照顾话的几个话题（同一句可以沾好几个）。 */
export const CARE_TOPICS: ReadonlyArray<readonly [string, RegExp]> = [
  ['喝水', /温水|热水(?!袋)|喝水|喝点水|多喝|白开水|姜茶|红糖水|热饮|热牛奶|蜂蜜水|倒杯水|兑.{0,3}水/],
  ['吃药', /益生菌|吃药|吃了药|药片|胶囊|冲剂|布洛芬|肠胃药|止疼|止痛|药吃|把药|消炎/],
  ['保暖', /拖鞋|袜子|多穿|外套|盖好|盖被|被子|着凉|吹.{0,2}风|光着脚|光脚|热水袋|暖宝宝|暖水袋|捂(?:着|在|住|好)|穿(?:好|上|暖)|小腹/],
  ['休息', /回床|上床|躺(?:着|下|会|一会)|早点睡|早睡|去睡|睡觉|别熬夜|熬夜|休息|歇(?:着|会)/],
  ['吃饭', /吃饭|吃点|清淡|别吃|少吃|油腻|生冷|凉的|辛辣|刮油|按时吃/],
  ['手机', /(?:别|少|放下|放|收起).{0,4}手机|对着手机|玩手机|看手机/],
  ['看医生', /医院|看医生|挂号|就医|去诊所/],
]

/** 命令 / 嘱咐口气（没有这些的只是提到，不算嘱咐）。 */
const IMPERATIVE = /赶紧|赶快|快(?:去|点|把|给)|先(?:把|去|喝|吃)|别|不许|不准|记得|把|给我|听到没|听见没|乖乖|必须|立刻|马上|现在就|去(?:把|倒|兑|喝|吃|睡|躺|穿|换)|多(?:喝|穿|休息|睡)|少(?:吃|喝|玩|在)|该(?:去|吃|喝|睡)|要(?:多|记得|按时)|收拾|穿好|盖好|躺好|吃了|喝了|吞了|捂上|捂着|回去/

/** 这一行是不是嘱咐句；是的话沾了哪些话题（空 = 不是）。 */
export function careTopicsOf(line: string): string[] {
  const text = String(line || '').trim()
  if (!text || !IMPERATIVE.test(text)) return []
  return CARE_TOPICS.filter(([, pattern]) => pattern.test(text)).map(([topic]) => topic)
}

/** 她在吐槽大家模板式关心 / 催（这一轮谁都别再嘱咐）。 */
export function isCareComplaint(text: string) {
  return /模[版板]|别催|又催|一直催|催(?:我|着|个没完)?(?:吃药|喝水|睡觉)|催.{0,4}药|唠叨|念叨|碎碎念|复读|说教|老妈子|保姆|一个样|都一样|千篇一律|又来了|烦不烦|别管我|管好你自己/.test(String(text || ''))
}

/** 说出口的那一行（不是 [心声]、【标签】、<标签>、空行）。 */
function isSpeechLine(line: string) {
  const text = line.trim()
  // 系统自动补的行（📋 今日签到、⚖️ 金币、🎫 兑换…）也不算她看得见的一句话。
  return Boolean(text) && !/^[[［【<]/.test(text) && !/^(?:📋|⚖️|⚖|🎫)/u.test(text)
}

export type CareDedupe = {
  text: string
  /** 被去掉的嘱咐句 */
  dropped: string[]
  /** 留下来的嘱咐句沾的话题 */
  topics: string[]
  /** 去完之后一句说出口的话都没剩 */
  emptied: boolean
}

/**
 * 一条群回复去掉模板式嘱咐。used = 这一轮前面的人已经嘱咐过的话题（非空就说明已经有人关心过了）；
 * strict = 她在吐槽模板 / 别催（这一轮一句嘱咐都不留）。
 */
export function dedupePhoneCare(text: string, options: { used?: ReadonlySet<string> | readonly string[]; strict?: boolean } = {}): CareDedupe {
  const used = new Set(options.used || [])
  const lines = String(text || '').split('\n')
  const kept: string[] = []
  const dropped: string[] = []
  const topics: string[] = []
  let keptCare = 0
  for (const line of lines) {
    if (!isSpeechLine(line)) { kept.push(line); continue }
    const hit = careTopicsOf(line)
    if (!hit.length) { kept.push(line); continue }
    if (options.strict || used.size > 0 || keptCare >= 1) { dropped.push(line.trim()); continue }
    keptCare += 1
    hit.forEach((topic) => { if (!topics.includes(topic)) topics.push(topic) })
    kept.push(line)
  }
  if (!dropped.length) return { text: String(text || ''), dropped, topics, emptied: !lines.some(isSpeechLine) }
  const out = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return { text: out, dropped, topics, emptied: !kept.some(isSpeechLine) }
}

/** 这一串消息里（她最后一条之后）角色已经嘱咐过的话题。 */
export function careTopicsUsedSince<T extends { role: string; phoneNotice?: boolean; text?: string }>(messages: readonly T[], clean: (text: string) => string = (text) => text) {
  let start = 0
  for (let index = messages.length - 1; index >= 0; index -= 1) if (messages[index]?.role === 'user' && !messages[index]?.phoneNotice) { start = index + 1; break }
  const used = new Set<string>()
  for (const message of messages.slice(start)) {
    if (message.role !== 'assistant' || message.phoneNotice) continue
    for (const line of clean(message.text || '').split('\n')) careTopicsOf(line).forEach((topic) => used.add(topic))
  }
  return used
}

/** 挂在这次请求尾巴上的一句（不进开头 system、不存）。 */
export function phoneCareNudge(input: { userName: string; used: ReadonlySet<string> | readonly string[]; strict: boolean }) {
  const used = [...new Set(input.used || [])]
  if (input.strict) return `${input.userName}在吐槽你们刚才一窝蜂模板式地嘱咐她（喝水、吃药、穿拖鞋、回床上这类）。接住这句吐槽本身：认了、自嘲、顶嘴、打岔都行，这一轮一句嘱咐、命令都不许再说。`
  if (used.length) return `刚才已经有人嘱咐过她（${used.join('、')}），你别再嘱咐同类的话，换个角度：调侃、接梗、反驳、聊别的，或者就简短一句。`
  return ''
}
