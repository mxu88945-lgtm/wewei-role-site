import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { phonePromptHistory } from './phoneGroup'
import { phoneUnanswered } from './phoneGroupTurn'
import type { Message } from './conversationLifecycle'
import type { PhoneWish } from './phoneWish'
import {
  DANMAKU_MAX_CHARS, DANMAKU_MAX_ITEMS, THEATER_LOG_MAX, buildDanmakuMessages, buildPhoneTheaterAfterNote, buildPhoneTheaterBlock, createPhoneTheater,
  danmakuEnabled, endPhoneTheater, onlyCast, parseDanmaku, phoneTheaterFinalGuard, phoneTheaterMessage, phoneTheaterNudge, readPhoneTheater,
  shouldRequestDanmaku, theaterAllows, theaterAudience, theaterDraftFromWish, theaterOfMessage, type PhoneTheater, type PhoneTheaterRecord,
} from './phoneTheater'

const members = [{ id: 'a', name: '秦放' }, { id: 'b', name: '顾荒' }, { id: 'c', name: '谢聿衡' }, { id: 'd', name: '苏苒' }]
const theater = (over: Partial<PhoneTheater> = {}): PhoneTheater => ({ id: 't1', castIds: ['a', 'b'], background: '雪夜，客栈只剩一间房。', startedAt: 1_000, startMsgId: 10, ...over })
const wish = (over: Partial<PhoneWish> = {}): PhoneWish => ({ id: 'w1', memberId: 'a', memberName: '秦放', text: '想和她演一场雪夜客栈', byAdminId: 'c', at: 500, status: 'todo', ...over })
const app = readFileSync('src/App.tsx', 'utf8')

describe('v453 开演', () => {
  it('演员 1–3 个、要在群里、背景必填', () => {
    const ok = createPhoneTheater({ castIds: ['a', 'b', 'a', 'x'], background: '  雪夜  ', title: '雪夜客栈', memberIds: ['a', 'b', 'c'], startMsgId: 5, now: 9, makeId: () => 'id' })
    expect(ok).toEqual({ id: 'id', castIds: ['a', 'b'], background: '雪夜', title: '雪夜客栈', startedAt: 9, startMsgId: 5 })
    expect(createPhoneTheater({ castIds: [], background: 'x', memberIds: ['a'], startMsgId: 1 })).toEqual({ error: '先挑至少一个上场的人' })
    expect(createPhoneTheater({ castIds: ['a', 'b', 'c', 'd'], background: 'x', memberIds: ['a', 'b', 'c', 'd'], startMsgId: 1 })).toHaveProperty('error')
    expect(createPhoneTheater({ castIds: ['a'], background: '   ', memberIds: ['a'], startMsgId: 1 })).toEqual({ error: '写一句番外背景' })
  })
  it('从愿望预填：演员 = 许愿的人（还在群里才算），背景 = 愿望，记下 wishId', () => {
    expect(theaterDraftFromWish(wish(), ['a', 'b'])).toEqual({ castIds: ['a'], background: '想和她演一场雪夜客栈', wishId: 'w1' })
    expect(theaterDraftFromWish(wish(), ['b']).castIds).toEqual([])
  })
  it('读旧数据：没有 / 坏的 = 没在演', () => {
    expect(readPhoneTheater(undefined)).toBeNull()
    expect(readPhoneTheater({ id: 't', castIds: [], background: 'x' })).toBeNull()
    expect(readPhoneTheater(theater())?.id).toBe('t1')
  })
})

describe('v453 谁能开口', () => {
  it('没有小剧场谁都能；有就只有演员', () => {
    expect(theaterAllows(null, 'c')).toBe(true)
    expect(theaterAllows(theater(), 'a')).toBe(true)
    expect(theaterAllows(theater(), 'c')).toBe(false)
    expect(onlyCast(members, theater()).map((item) => item.id)).toEqual(['a', 'b'])
    expect(onlyCast(['a', 'c', 'd'], theater())).toEqual(['a'])
    expect(onlyCast(['c'], null)).toEqual(['c'])
    expect(theaterAudience(members, theater()).map((item) => item.id)).toEqual(['c', 'd'])
  })
  it('接线：不在戏里的人进 mutedNow（不出禁言提示），@ 台下的人等于没 @', () => {
    expect(app).toContain('const offStage = (id: string) => !dm && !theaterAllows(liveTheater(conversation.id), id)')
    expect(app).toContain('const mutedNow = (id: string) => !dm && (offStage(id) ||')
    expect(app).toContain("const atIds = (options.mentionedIds || []).filter((id) => !offStage(id))")
    // 自动活跃不在戏里叫人聊
    expect(app).toContain('!readPhoneTheater(group.phone?.theater)')
  })
})

describe('v453 提示词', () => {
  it('【小剧场】说明：背景、谁上场、台下的人、可以动作 + 对白、待在戏里', () => {
    const block = buildPhoneTheaterBlock({ theater: theater({ title: '雪夜客栈' }), speakerName: '秦放', castNames: ['秦放', '顾荒'], audienceNames: ['谢聿衡', '苏苒'], userName: '周惟惟' })
    expect(block).toContain('【小剧场｜正在演】「雪夜客栈」')
    expect(block).toContain('番外背景：雪夜，客栈只剩一间房。')
    expect(block).toContain('周惟惟、顾荒和你（「秦放」）')
    expect(block).toContain('谢聿衡、苏苒在台下看')
    expect(block).toContain('对白用引号“”单独成段')   // v454 改成小说番外写法
    expect(block).toContain('不写【踢出】【禁言】【记下】')
    expect(phoneTheaterFinalGuard('秦放', '周惟惟')).toContain('用小说番外的写法')
    expect(phoneTheaterNudge({ userName: '周惟惟', open: true })).toContain('你先开场')
    expect(phoneTheaterNudge({ userName: '周惟惟', allowSkip: true })).toContain('[不接话]')
  })
  it('接线：只给演员说明 + 换最后检查；戏里不给管理员说明', () => {
    expect(app).toContain('theater && theater.castIds.includes(speaker.id) ? buildPhoneTheaterBlock(')
    expect(app).toContain('castNow?.castIds.includes(speaker.id) ? phoneTheaterFinalGuard(speaker.name, identity.name, castNow) : phoneFinalGuard(speaker.name, identity.name)')
    expect(app).toContain('const groupAdmins = conversation.phone?.dm || theater ? [] : phoneAdminIds(')
  })
  it('落幕后 3 小时内给大家一句', () => {
    const log = [{ ...theater(), endedAt: 10_000, endMsgId: 30 }]
    const note = buildPhoneTheaterAfterNote(log, 20_000, { nameOf: (id) => members.find((item) => item.id === id)?.name || '', userName: '周惟惟' })
    expect(note).toContain('秦放、顾荒和周惟惟演的番外')
    expect(buildPhoneTheaterAfterNote(log, 10_000 + 4 * 3_600_000, { nameOf: () => '', userName: '周惟惟' })).toBe('')
  })
})

describe('v453 灰字和聊天记录', () => {
  it('开演 / 落幕灰字以一行群消息进所有人的记录，不打断她那串', () => {
    const start = phoneTheaterMessage(11, 'start', { castNames: ['秦放', '顾荒'], background: '雪夜', title: '雪夜客栈', userName: '周惟惟' }) as Message
    const end = phoneTheaterMessage(20, 'end', { castNames: ['秦放', '顾荒'], background: '雪夜', userName: '周惟惟' }) as Message
    expect(start.text).toBe('小剧场开演「雪夜客栈」：秦放、顾荒 · 番外：雪夜')
    expect(end.text).toBe('小剧场落幕')
    const history = phonePromptHistory([{ id: 1, role: 'user', text: '来吧' }, start, { id: 12, role: 'assistant', text: '（推门）有人吗？', characterId: 'a' }, end], 24, 0)
    expect(history.map((item) => item.text)).toEqual(['来吧', '〔群消息〕群主周惟惟在群里开了一场小剧场「雪夜客栈」：秦放、顾荒上场演一段番外（背景：雪夜），其他人在台下看。', '（推门）有人吗？', '〔群消息〕小剧场落幕：刚才秦放、顾荒在群里演了一段番外（背景：雪夜），现在回到戏外日常。'])
    expect(phoneUnanswered([{ id: 1, role: 'user', text: '来吧' }, start] as Message[]).map((item) => item.text)).toEqual(['来吧'])
  })
  it('哪几条是戏里的：进行中 / 落幕的范围', () => {
    const phone = { theater: theater({ startMsgId: 40 }), theaters: [{ ...theater({ id: 'old', startMsgId: 10 }), endedAt: 2, endMsgId: 20 }] }
    expect(theaterOfMessage(phone, 15)?.id).toBe('old')
    expect(theaterOfMessage(phone, 25)).toBeNull()
    expect(theaterOfMessage(phone, 41)?.id).toBe('t1')
    expect(theaterOfMessage(undefined, 41)).toBeNull()
  })
})

describe('v453 落幕', () => {
  it('收进 theaters、连着的愿望标完成、theater 拿掉', () => {
    const phone: { theater?: PhoneTheater; theaters?: PhoneTheaterRecord[]; wishes?: PhoneWish[] } = { theater: theater({ wishId: 'w1' }), wishes: [wish(), wish({ id: 'w2' })] }
    const out = endPhoneTheater(phone, 25, 99)
    expect(out.theater).toBeUndefined()
    expect(out.theaters?.[0]).toMatchObject({ id: 't1', endMsgId: 25, endedAt: 99 })
    expect(out.wishes?.find((item) => item.id === 'w1')).toMatchObject({ status: 'done', doneAt: 99 })
    expect(out.wishes?.find((item) => item.id === 'w2')?.status).toBe('todo')
  })
  it('没连愿望 / 没在演 → 愿望不动；记录最多 8 场', () => {
    const phone = { theater: theater(), wishes: [wish()] }
    expect(endPhoneTheater(phone, 25, 99).wishes?.[0].status).toBe('todo')
    const idle = { wishes: [wish()] }
    expect(endPhoneTheater(idle, 25)).toBe(idle)
    const many = { theater: theater(), theaters: Array.from({ length: 9 }, (_, index) => ({ ...theater({ id: `o${index}` }), endedAt: index, endMsgId: index })) }
    expect(endPhoneTheater(many, 30).theaters).toHaveLength(THEATER_LOG_MAX)
  })
})

describe('v453 戏里不执行群操作', () => {
  it('管理员【踢出】【禁言】【记下】、踢人投票、退群在戏里都跳过', () => {
    expect(app).toContain('!isDirector && !liveTheater(conversationId)) {\n        const adminTag = takePhoneAdminTag(cleanOutput || output).tag')
    expect(app).toContain("conversation.phone.allowKick === false || liveTheater(conversationId)")
    expect(app).toContain('if (phoneKickRef.current && liveTheater(conversation.id)) phoneKickRef.current = null')
    expect(app).toContain('conversation.phone.allowQuit !== false && !theaterNow ? parsePhoneQuit(')
  })
  it('重新整理愿望板不读戏里的消息', () => {
    expect(app).toContain('message.phoneKickApply || theaterOfMessage(live.phone, message.id)) })), now)')
  })
})

describe('v453 弹幕', () => {
  const audience = [{ id: 'c', name: '谢聿衡' }, { id: 'd', name: '苏苒' }]
  it('解析：去 think、名字对得上观众、≤15 字、最多 4 条、去重；读不出 = null', () => {
    const raw = '<think>想想</think>```json\n[{"name":"聿衡","text":"这也太会了吧"},{"name":"秦放","text":"演员不能发"},{"name":"苏苒","text":"一二三四五六七八九十一二三四五六七"},{"name":"苏苒","text":"这也太会了吧"},{"name":"谢聿衡","text":"嗑到了"},{"name":"苏苒","text":"啊啊啊"},{"name":"谢聿衡","text":"第五条"}]```'
    const out = parseDanmaku(raw, audience)!
    expect(out).toHaveLength(DANMAKU_MAX_ITEMS)
    expect(out[0]).toEqual({ name: '谢聿衡', text: '这也太会了吧' })
    expect(out.every((item) => Array.from(item.text).length <= DANMAKU_MAX_CHARS)).toBe(true)
    expect(out.some((item) => item.name === '秦放')).toBe(false)
    expect(out.filter((item) => item.text === '这也太会了吧')).toHaveLength(1)
    expect(parseDanmaku('不好意思', audience)).toBeNull()
    expect(parseDanmaku('[]', audience)).toEqual([])
  })
  it('节奏（v459 起）：开着、没在请、演员回了 ≥1 段、隔 ≥20 秒、台下有人', () => {
    const base = { enabled: true, inFlight: false, repliesSince: 1, lastAt: 0, now: 20_000, audience: 2 }
    expect(shouldRequestDanmaku(base)).toBe(true)
    expect(shouldRequestDanmaku({ ...base, enabled: false })).toBe(false)
    expect(shouldRequestDanmaku({ ...base, inFlight: true })).toBe(false)
    expect(shouldRequestDanmaku({ ...base, repliesSince: 0 })).toBe(false)
    expect(shouldRequestDanmaku({ ...base, now: 19_999 })).toBe(false)
    expect(shouldRequestDanmaku({ ...base, audience: 0 })).toBe(false)
    expect(danmakuEnabled({})).toBe(true)
    expect(danmakuEnabled({ theaterDanmakuOff: true })).toBe(false)
  })
  it('请求：只一条 system + 一条 user，要 JSON、≤15 字', () => {
    const messages = buildDanmakuMessages({ theater: theater(), castNames: ['秦放', '顾荒'], audience: [{ name: '谢聿衡', brief: '冷' }], userName: '周惟惟', sceneLines: ['秦放：（推门）有人吗？'] })
    expect(messages.map((item) => item.role)).toEqual(['system', 'user'])
    expect(messages[1].content).toContain('15 字以内')
    expect(messages[1].content).toContain('秦放：（推门）有人吗？')
  })
  it('弹幕不进聊天记录：只放在内存状态里，样式不拦点按、有 reduced-motion', () => {
    expect(app).not.toMatch(/messages: \[\.\.\.item\.messages, [^\]]*danmaku/i)
    const css = readFileSync('src/phone-wechat.css', 'utf8')
    expect(css).toContain('.pwx-danmaku-layer { position: absolute; z-index: 34;')
    expect(css).toContain('pointer-events: none')
    expect(css).toContain('@media (prefers-reduced-motion: reduce)')
    expect(css.slice(css.indexOf('/* v453')).includes('backdrop-filter:')).toBe(false)
  })
})

describe('v453 入口', () => {
  it('「＋」里有小剧场；愿望板有「演这个」；开演面板在键盘列表里', () => {
    expect(app).toContain("{activeConversation.phone.theater ? '演出中' : '小剧场'}")
    expect(readFileSync('src/PhoneWishBoard.tsx', 'utf8')).toContain('🎭 演这个')
    expect(readFileSync('index.html', 'utf8')).toContain('.pwx-theater-layer')
    expect(readFileSync('src/phone-wechat.css', 'utf8')).toContain('html[data-standalone] .pwx-theater-layer { bottom: auto; }')
  })
})
