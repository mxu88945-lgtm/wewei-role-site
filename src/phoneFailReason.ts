/** v337：小手机群里「没连上」只说人话，不贴整段接口 JSON。 */
export function shortFailReason(message: string): string {
  const text = String(message || '')
  const codes = [...text.matchAll(/(?:upstream|HTTP|status|"code"\s*:)\s*(\d{3})/gi)].map((match) => Number(match[1]))
  const code = codes.find((value) => value >= 500) || codes.find((value) => value === 429) || codes[0]
  if (looksLikeImageReject(text)) return '这个模型不收图片（表情 / 图）'
  if (/timeout|超时|timed out/i.test(text)) return '等太久超时了'
  if (code === 429 || /rate.?limit|quota|exhausted/i.test(text)) return '模型限流了，过会儿再试'
  if (code && code >= 500) return `模型那边忙（${code}），过会儿再试`
  if (code === 401 || code === 403) return `密钥或权限不对（${code}）`
  if (code) return `接口返回 ${code}`
  if (/network|fetch|load failed|网络/i.test(text)) return '网络断了一下'
  return text.length > 40 ? `${text.slice(0, 40)}…` : text || '请求失败'
}

/**
 * v502 渠道 / 模型不收图：粘贴的表情（v498 起带一张静图给模型看）会让只认文字的模型整条请求报错。
 * 认的是各家常见的报错说法（image_url / vision / multimodal / 图片 / content type 等）。
 */
export function looksLikeImageReject(message: string) {
  const text = String(message || '')
  return /image[_ ]?url|image input|images? (?:are|is) not supported|does not support (?:image|vision)|not support(?:ed)? (?:image|vision|multimodal)|vision|multi-?modal|invalid content type|content(?:\[\d+\])?\.type|unknown variant|图片|图像|多模态|视觉/i.test(text)
}

/** v502 这一条请求失败是不是值得「去掉图再试一次」：像不收图的报错、4xx（除了密钥 / 限流）、空回复。 */
export function worthRetryWithoutImages(message: string) {
  const text = String(message || '')
  if (looksLikeImageReject(text)) return true
  if (/模型没有返回内容|empty|空内容/i.test(text)) return true
  const code = Number(text.match(/HTTP\s*(\d{3})/i)?.[1] || text.match(/(?:status|"code"\s*:)\s*(\d{3})/i)?.[1] || 0)
  return code >= 400 && code < 500 && ![401, 403, 408, 429].includes(code)
}

/** v502 一轮没人接上时那行灰字（点一下重试）。names = 没连上的人（按顺序，去重）。 */
export function phoneRoundFailText(names: readonly string[], reason: string) {
  const who = [...new Set(names.filter(Boolean))]
  const verb = /不接话|空内容/.test(reason) ? '没回出来' : '没连上'   // v503 连上了但只回 [不接话] / 空的，不说「没连上」
  const head = who.length === 0 ? '这轮没人接上' : who.length <= 2 ? `${who.join('、')}${verb}` : `${who.slice(0, 2).join('、')}等 ${who.length} 人${verb}`
  return `⚠️ ${head}（${reason || '请求失败'}）· 点一下重试`
}

type RetryMessage = { role: string; phoneNotice?: boolean; finishReason?: string | null; phoneMute?: unknown }

/** v502 一条「没连上」灰字（群里每人一行的 / 一轮没人接上的那行）。 */
export function isPhoneFailNotice(message: RetryMessage | undefined) {
  return Boolean(message?.phoneNotice && message.finishReason === 'request_failed')
}

/**
 * v502 点灰字重试前：把最后一条真正的角色回复之后的「没连上」灰字都拿掉（她那串和禁言灰字不动），
 * 这样「她还没人回的那串」又露出来，可以按它重跑一轮。也拿掉被点的那一条（哪怕在更早的位置）。
 */
export function dropPhoneFailNotices<T extends RetryMessage & { id: number }>(messages: readonly T[], tappedId?: number): T[] {
  let lastReply = -1
  messages.forEach((message, index) => { if (message.role === 'assistant' && !message.phoneNotice) lastReply = index })
  return messages.filter((message, index) => !(isPhoneFailNotice(message) && (index > lastReply || message.id === tappedId)))
}

/** v502 重跑时她那串里的 @ / @所有人 / 引用到的人（跟她当时发出去时一样叫人）。 */
export function phoneRetryCallers(
  unanswered: ReadonlyArray<{ text?: string; quote?: { author: string } }>,
  participants: ReadonlyArray<{ id: string; name: string }>,
  parse: (text: string, participants: Array<{ id: string; name: string }>) => { ids: string[]; everyone: boolean },
) {
  const ids: string[] = []
  const quoted: string[] = []
  let everyone = false
  for (const message of unanswered) {
    const hit = parse(message.text || '', [...participants])
    for (const id of hit.ids) if (!ids.includes(id)) ids.push(id)
    everyone = everyone || hit.everyone
    const author = message.quote?.author
    const quotedId = author ? participants.find((item) => item.name && item.name === author)?.id : undefined
    if (quotedId && !quoted.includes(quotedId)) quoted.push(quotedId)
  }
  return { mentionedIds: ids, quotedIds: quoted, everyone }
}

/**
 * v503 她说了话、这一轮却一个看得见的回复都没有：灰字括号里写什么。
 * 顺序：有人报错 → 报错原因；有人回了空内容（只有心声 / 格式）；回复全是重复的嘱咐被拦下；都回了 [不接话]；其余（没发出去）。
 */
export function phoneSilentReason(input: { failures: number; lastFailReason?: string; empties?: number; careDrops?: number; skips?: number }, short: (message: string) => string) {
  if (input.failures > 0) return short(input.lastFailReason || '') || '请求失败'
  if ((input.empties || 0) > 0) return '回复是空的（只写了心声 / 格式）'
  if ((input.careDrops || 0) > 0) return '回的全是重复的嘱咐，被拦下了'
  if ((input.skips || 0) > 0) return '大家这轮都没接话'
  return '没回出来'
}

/** v503 一轮结束该不该补那行可点重试的灰字：她说了话（或 @ 了人）、没被她自己打断、一条看得见的回复都没有、群里也还没有这一轮的「没连上」灰字。 */
export function phoneTurnNeedsRetryNotice(input: { userTurn: boolean; ordered?: boolean; stopped: boolean; replies: number; failShown: boolean }) {
  return input.userTurn && !input.ordered && !input.stopped && input.replies === 0 && !input.failShown
}
