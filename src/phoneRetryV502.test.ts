import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { dropPhoneFailNotices, isPhoneFailNotice, looksLikeImageReject, phoneRetryCallers, phoneRoundFailText, shortFailReason, worthRetryWithoutImages } from './phoneFailReason'
import { PHONE_BURST_STUCK_MS, parsePhoneUserMentions, phoneUnanswered } from './phoneGroupTurn'

// v502 回归：v498 起粘贴表情带一张静图给模型，渠道不收图 → 整轮报错且静默（首人失败即停、关了提示的群不插灰字）。
const app = readFileSync('src/App.tsx', 'utf8')
const turn = app.slice(app.indexOf('const runPhoneTurnInner'), app.indexOf('/** 小手机：用户不说话'))
const people = [{ id: 'lan', name: '兰凌霄' }, { id: 'liu', name: '刘要' }, { id: 'qin', name: '秦放' }]
type M = { id: number; role: string; text: string; phoneNotice?: boolean; finishReason?: string | null; characterId?: string; phoneRetry?: boolean; quote?: { author: string } }

describe('v502 渠道不收图：自动去掉图再试', () => {
  it('各家「不收图」的报错都认得，灰字说人话', () => {
    for (const text of ['HTTP 400 Invalid content type. image_url is only supported by certain models.', 'model does not support image input', 'Unknown variant `image_url`', 'Error: this model is not multimodal', '该模型不支持图片输入']) {
      expect(looksLikeImageReject(text)).toBe(true)
      expect(worthRetryWithoutImages(text)).toBe(true)
    }
    expect(shortFailReason('HTTP 400 image_url is not supported')).toBe('这个模型不收图片（表情 / 图）')
    expect(looksLikeImageReject('HTTP 503 upstream busy')).toBe(false)
  })
  it('限流 / 密钥错 / 超时不去图重试（去图也没用）；其他 4xx、空回复值得再试一次', () => {
    expect(worthRetryWithoutImages('HTTP 429 rate limit')).toBe(false)
    expect(worthRetryWithoutImages('HTTP 401 invalid key')).toBe(false)
    expect(worthRetryWithoutImages('HTTP 503 busy')).toBe(false)
    expect(worthRetryWithoutImages('HTTP 400 bad request')).toBe(true)
    expect(worthRetryWithoutImages('模型没有返回内容')).toBe(true)
  })
  it('App：带图这串先发图，失败像不收图就记住渠道、去掉图重发同一个人', () => {
    expect(turn).toContain('worthRetryWithoutImages(failed.reason)')
    expect(turn).toContain('noVisionChannelsRef.current.add(visionKey)')
    expect(turn).toContain('{ ...requestExtras, noLiveImages: true }')
    expect(app).toContain('noLiveImages: Boolean(requestOptions.continueWithoutUser || requestOptions.noLiveImages)')
  })
})

describe('v502 一个人没连上，后面的人继续回', () => {
  it('失败不再 break 整轮：记下、换人；连着 2 个（@所有人 4 个）才收', () => {
    expect(turn).toContain('failStreak >= (everyone ? 4 : 2)')
    const failBlock = turn.slice(turn.indexOf('if (failed && next[next.length - 1]'), turn.indexOf('if (next.length === groupMessages.length)'))
    expect(failBlock).toContain('continue')
    expect(failBlock).toContain('declined.push(speakerId)')
    expect(turn).toContain('failStreak = 0')   // 有人回上就重新数
  })
  it('@所有人：前面一人失败，后面至少还有 2–3 人能回（连续 4 人失败才停）', () => {
    // 按 App 的规则模拟：5 人里第 1 个失败，其余成功
    const outcomes = [false, true, true, true, true]
    let streak = 0; let replies = 0
    for (const ok of outcomes) { if (!ok) { streak += 1; if (streak >= 4) break; continue } streak = 0; replies += 1 }
    expect(replies).toBeGreaterThanOrEqual(3)
    // 连着 3 个都不收图（同一个渠道）：去图重发后也都能回上，第 4 个之后照样回
    expect(turn).toContain('imageTurn && noVisionChannelsRef.current.has(visionKey) ? { noLiveImages: true }')
  })
})

describe('v502 一轮没人接上：留一行可点的重试灰字（静音群 / 私聊也有）', () => {
  it('文案', () => {
    expect(phoneRoundFailText(['刘要'], '这个模型不收图片（表情 / 图）')).toBe('⚠️ 刘要没连上（这个模型不收图片（表情 / 图）） · 点一下重试'.replace(' · ', '· '))
    expect(phoneRoundFailText(['刘要', '秦放', '刘要', '兰凌霄'], '超时')).toBe('⚠️ 刘要、秦放等 3 人没连上（超时）· 点一下重试')
    expect(phoneRoundFailText([], '')).toBe('⚠️ 这轮没人接上（请求失败）· 点一下重试')
  })
  it('静音群（muteFailNotice）失败也记下；一轮 0 回复且没灰字时补 phoneRetry 灰字', () => {
    const generate = app.slice(app.indexOf("if (conversation.phone) phoneFailRef.current = { conversationId, speakerId: speaker.id, reason: message }"), app.indexOf('!latestPhone?.muteFailNotice || castFailed'))
    expect(generate.length).toBeGreaterThan(0)   // 记失败在判断静音之前
    expect(turn).toContain('phoneTurnNeedsRetryNotice({ userTurn')   // v503 起不只报错，任何 0 回复都补
    expect(turn).toContain('phoneRetry: true')
  })
  it('灰字画成按钮，点一下走 retryPhoneRound', () => {
    expect(app).toContain('className="phone-notice-retry"')
    expect(app).toContain('onClick={() => retryPhoneRound(message)}')
    expect(isPhoneFailNotice({ role: 'assistant', phoneNotice: true, finishReason: 'request_failed' })).toBe(true)
    expect(isPhoneFailNotice({ role: 'assistant', phoneNotice: true })).toBe(false)
  })
})

describe('v502 点灰字重试：删失败灰字，按她没人回的那串重跑', () => {
  const history: M[] = [
    { id: 1, role: 'assistant', text: '在吗', characterId: 'lan' },
    { id: 2, role: 'user', text: '[表情]' },
    { id: 3, role: 'user', text: '@刘要 @所有人 出来玩' },
    { id: 4, role: 'assistant', text: '⚠️ 刘要没连上（超时）· 点一下重试', phoneNotice: true, finishReason: 'request_failed', characterId: 'liu' },
    { id: 5, role: 'assistant', text: '⚠️ 刘要、秦放没连上（超时）· 点一下重试', phoneNotice: true, finishReason: 'request_failed', phoneRetry: true },
  ]
  it('删掉串尾的失败灰字后，她那两条又是「没人回的那串」', () => {
    expect(phoneUnanswered(history)).toEqual([])
    const cleaned = dropPhoneFailNotices(history, 5)
    expect(cleaned.map((m) => m.id)).toEqual([1, 2, 3])
    expect(phoneUnanswered(cleaned).map((m) => m.id)).toEqual([2, 3])
  })
  it('更早、已经有人回过之后的灰字不动（除非点的就是它）', () => {
    const older: M[] = [{ id: 1, role: 'user', text: 'a' }, { id: 2, role: 'assistant', text: '⚠️ x', phoneNotice: true, finishReason: 'request_failed' }, { id: 3, role: 'assistant', text: '回了', characterId: 'qin' }]
    expect(dropPhoneFailNotices(older).map((m) => m.id)).toEqual([1, 2, 3])
    expect(dropPhoneFailNotices(older, 2).map((m) => m.id)).toEqual([1, 3])
  })
  it('重跑带上 @、@所有人、引用到的人', () => {
    const callers = phoneRetryCallers([{ text: '[表情]' }, { text: '@刘要 @所有人 出来玩', quote: { author: '秦放' } }], people, parsePhoneUserMentions)
    expect(callers).toEqual({ mentionedIds: ['liu'], quotedIds: ['qin'], everyone: true })
  })
  it('App：retryPhoneRound 收住正在跑的、清掉等着的连发，再 runPhoneTurn', () => {
    const retry = app.slice(app.indexOf('const retryPhoneRound'), app.indexOf('const deletePhoneNotice'))
    expect(retry).toContain('abortConversation(id)')
    expect(retry).toContain('dropPhoneFailNotices(live.messages, message.id)')
    expect(retry).toContain('phoneRetryCallers(unanswered, participants, parsePhoneUserMentions)')
    expect(retry).toContain('runPhoneTurn(next, cleaned, callers)')
  })
})

describe('v502 连发等上一轮 / 粘贴表情走最新的发送', () => {
  it('等上一轮收完超过约 25 秒就强行收掉再回', () => {
    expect(PHONE_BURST_STUCK_MS).toBe(25000)
    const fire = app.slice(app.indexOf('const firePhoneBurst = async'), app.indexOf('firePhoneBurstRef.current = firePhoneBurst'))
    expect(fire).toContain('Date.now() - since < PHONE_BURST_STUCK_MS')
    expect(fire).toContain('waitSince: since')
    expect(fire).toContain('abortConversation(convId)')
  })
  it('sendPastedStickers 存完图再用 sendPhoneStickerRef（每次渲染更新）发', () => {
    expect(app).toContain('sendPhoneStickerRef.current = sendPhoneSticker')
    const paste = app.slice(app.indexOf('const sendPastedStickers'), app.indexOf('const filesFromPastedSources'))
    expect(paste).toContain('sendPhoneStickerRef.current(')
    expect(paste).not.toMatch(/\bsendPhoneSticker\(/)
  })
})
