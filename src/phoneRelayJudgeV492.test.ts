import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RELAY_DEFAULT_MAX, RELAY_PINGPONG_MAX, clampRelayMax, isRelayQuestion, isRelayTease, judgeNextSpeaker, namedIn, pingpongLength, readRelaySettings, relayHistoryFrom, topicOverlap, type RelayLine } from './phoneRelayJudge'
import { phoneTurnNudge } from './phoneGroupTurn'

const speakers = [
  { id: 'shen', name: '沈衍' },
  { id: 'xie', name: '谢聿衡' },
  { id: 'qin', name: '秦放' },
]
const always = () => 0
const never = () => 0.999
const base = { speakers, userName: '周惟惟', max: RELAY_DEFAULT_MAX }

describe('v492 接力裁判：设置', () => {
  it('默认开、上限 6；relayOff 关；上限夹在 2–12', () => {
    expect(readRelaySettings(undefined)).toEqual({ enabled: true, max: 6 })
    expect(readRelaySettings({ relayOff: true })).toEqual({ enabled: false, max: 6 })
    expect(readRelaySettings({ relayMax: 30 }).max).toBe(12)
    expect(clampRelayMax(1)).toBe(2)
    expect(clampRelayMax('x')).toBe(RELAY_DEFAULT_MAX)
  })
  it('关掉 → off；到上限 → cap', () => {
    const history: RelayLine[] = [{ who: 'user', text: '在吗' }, { who: 'shen', text: '谢聿衡你说呢？' }]
    expect(judgeNextSpeaker({ ...base, enabled: false, history, replies: 1, random: always })).toEqual({ id: null, reason: 'off' })
    expect(judgeNextSpeaker({ ...base, history, replies: 6, random: always })).toEqual({ id: null, reason: 'cap' })
    expect(judgeNextSpeaker({ ...base, max: 3, history, replies: 3, random: always }).id).toBeNull()
  })
})

describe('v492 接力裁判：信号', () => {
  it('识别问句 / 怼人 / 点名（三字名后两字也算）', () => {
    expect(isRelayQuestion('你吃了吗')).toBe(true)
    expect(isRelayQuestion('谁去？')).toBe(true)
    expect(isRelayQuestion('今天好热')).toBe(false)
    expect(isRelayTease('切，就你？')).toBe(true)
    expect(namedIn('聿衡和秦放都来', speakers)).toEqual(['xie', 'qin'])
    expect(namedIn('沈衍自己说', speakers, 'shen')).toEqual([])
  })
  it('点名问 → 被点的人 answer，背景说明为什么轮到他', () => {
    const pick = judgeNextSpeaker({ ...base, history: [{ who: 'user', text: '周末去哪' }, { who: 'shen', text: '聿衡你周末有空吗？' }], replies: 1, random: always })
    expect(pick).toMatchObject({ id: 'xie', style: 'answer', reason: 'named_question' })
    if (pick.id) expect(pick.note).toContain('沈衍刚点名问你')
  })
  it('点名怼 → banter，背景「沈衍刚怼了你」', () => {
    const pick = judgeNextSpeaker({ ...base, history: [{ who: 'shen', text: '秦放你就是嘴硬' }], replies: 1, random: always })
    expect(pick).toMatchObject({ id: 'qin', style: 'banter', reason: 'named_tease' })
    if (pick.id) expect(pick.note).toContain('沈衍刚怼了你')
  })
  it('A→B→A：B 对着「你」回 A，A 可以回嘴', () => {
    const history: RelayLine[] = [{ who: 'user', text: '哈哈' }, { who: 'shen', text: '我做饭最好吃' }, { who: 'xie', text: '你做饭？少来' }]
    const pick = judgeNextSpeaker({ ...base, history, replies: 2, random: always })
    expect(pick).toMatchObject({ id: 'shen', reason: 'retort', style: 'banter' })
  })
  it('拌嘴到 RELAY_PINGPONG_MAX 条就不让这两人再接，第三条起背景提示收住', () => {
    const four: RelayLine[] = [{ who: 'shen', text: '切' }, { who: 'xie', text: '你才切' }, { who: 'shen', text: '你行你上' }, { who: 'xie', text: '你懂什么' }]
    expect(pingpongLength(four)).toBe(RELAY_PINGPONG_MAX)
    const stop = judgeNextSpeaker({ ...base, speakers: speakers.slice(0, 2), history: four, replies: 4, random: always })
    expect(stop.id).toBeNull()
    const three = four.slice(0, 3)
    const pick = judgeNextSpeaker({ ...base, speakers: speakers.slice(0, 2), history: three, replies: 3, random: always })
    expect(pick).toMatchObject({ id: 'xie' })
    if (pick.id) expect(pick.note).toContain('收住')
  })
  it('拌嘴越往后越不容易接（同一个骰子：第 2 条接得上，第 3 条接不上）', () => {
    const dice = () => 0.5
    const two: RelayLine[] = [{ who: 'user', text: '嗯' }, { who: 'shen', text: '我最帅' }, { who: 'xie', text: '你？切' }]
    expect(judgeNextSpeaker({ ...base, history: two, replies: 2, random: dice }).id).toBe('shen')
    const three: RelayLine[] = [...two, { who: 'shen', text: '你嫉妒，切' }]
    expect(judgeNextSpeaker({ ...base, history: three, replies: 3, random: dice }).id).toBeNull()
  })
  it('她插话就断开拌嘴计数', () => {
    expect(pingpongLength([{ who: 'shen', text: 'a' }, { who: 'xie', text: 'b' }, { who: 'user', text: 'c' }, { who: 'shen', text: 'd' }])).toBe(1)
  })
  it('问她的 → 话筒交还给她（停）', () => {
    const pick = judgeNextSpeaker({ ...base, history: [{ who: 'user', text: '好累' }, { who: 'shen', text: '周惟惟你今天几点下班？' }], replies: 1, random: always })
    expect(pick).toEqual({ id: null, reason: 'ask_user' })
  })
  it('马甲名也算在问她', () => {
    const pick = judgeNextSpeaker({ ...base, userNames: ['阿凯'], history: [{ who: 'user', text: '好' }, { who: 'shen', text: '阿凯你是哪里人？' }], replies: 1, random: always })
    expect(pick.id).toBeNull()
  })
  it('问大家 → 挑一个人 answer', () => {
    const pick = judgeNextSpeaker({ ...base, history: [{ who: 'shen', text: '你们晚上吃啥？' }], replies: 1, random: always })
    expect(pick).toMatchObject({ style: 'answer', reason: 'group_question' })
    expect(pick.id).not.toBe('shen')
  })
  it('她叫到还没开口的人 → answer', () => {
    const pick = judgeNextSpeaker({ ...base, history: [{ who: 'user', text: '秦放呢' }, { who: 'shen', text: '他还在睡' }], replies: 1, userNamedIds: ['qin'], spoken: { shen: 1 }, random: always })
    expect(pick).toMatchObject({ id: 'qin', reason: 'user_named' })
  })
  it('话题跟谁自己刚说的有关 → add_on', () => {
    expect(topicOverlap('我昨天去爬山累死了', '爬山累不累')).toBeGreaterThanOrEqual(2)
    const history: RelayLine[] = [{ who: 'qin', text: '我昨天去爬山累死了腿酸' }, { who: 'user', text: '哈哈' }, { who: 'shen', text: '爬山累腿酸正常' }]
    const pick = judgeNextSpeaker({ ...base, history, replies: 1, random: always })
    expect(pick).toMatchObject({ id: 'qin', style: 'add_on', reason: 'topic' })
  })
  it('没人该接 → 停（骰子没中）；不会挑刚说完的人', () => {
    const history: RelayLine[] = [{ who: 'user', text: '嗯' }, { who: 'shen', text: '今天天气不错' }]
    expect(judgeNextSpeaker({ ...base, history, replies: 1, random: never })).toEqual({ id: null, reason: 'no_trigger' })
    for (let i = 0; i < 20; i += 1) expect(judgeNextSpeaker({ ...base, history, replies: 1 }).id).not.toBe('shen')
  })
  it('刚 [不接话] 的人不再问；没人可选 → no_candidate', () => {
    const history: RelayLine[] = [{ who: 'shen', text: '谢聿衡你说呢？' }]
    expect(judgeNextSpeaker({ ...base, history, replies: 1, declinedIds: ['xie', 'qin'], random: always })).toEqual({ id: null, reason: 'no_candidate' })
  })
  it('越聊越少：补一句的概率随条数下降', () => {
    const history: RelayLine[] = [{ who: 'user', text: '嗯' }, { who: 'shen', text: '今天天气不错' }]
    // v500：兜底概率调高（她刚说完才一个人接 0.75；之后 0.62×0.72^(n-1)），仍然越聊越少
    const dice = () => 0.35
    expect(judgeNextSpeaker({ ...base, history, replies: 1, random: dice }).id).not.toBeNull()
    const later: RelayLine[] = [...history, { who: 'xie', text: '是啊晒被子' }, { who: 'shen', text: '下午去公园' }]
    expect(judgeNextSpeaker({ ...base, history: later, replies: 3, random: dice }).id).toBeNull()
  })
})

describe('v492 接力裁判：接线', () => {
  it('relayHistoryFrom 跳过灰字 / 禁言行，群友的先清洗', () => {
    const lines = relayHistoryFrom([
      { role: 'user', text: '在吗' },
      { role: 'assistant', text: '灰字', phoneNotice: true },
      { role: 'assistant', characterId: 'shen', text: '[心声:烦] 在' },
      { role: 'assistant', text: 'x', phoneMute: { kind: 'mute' } },
    ], (text) => text.replace(/\[心声:[^\]]*\]\s*/, ''))
    expect(lines).toEqual([{ who: 'user', text: '在吗' }, { who: 'shen', text: '在' }])
  })
  it('本轮背景走 phoneTurnNudge（每次请求的尾巴），替换通用的「接着聊」', () => {
    const nudge = phoneTurnNudge({ userName: '周惟惟', allowSkip: true, banter: true, relay: '本轮背景：沈衍刚怼了你。' })
    expect(nudge).toContain('本轮背景：沈衍刚怼了你。')
    expect(nudge).not.toContain('接着群里别人刚说的话')
    expect(nudge).toContain('[不接话]')
  })
  it('App：只在接着聊那一步用裁判，小剧场照旧；读群设置；没多发请求', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('relaySettings.enabled && !liveTheater(conversation.id)')
    expect(app).toContain('judgeNextSpeaker({ speakers: stillHere')
    expect(app).toContain('relay: free && !caller ? relayNotes.get(speakerId) : undefined')
    expect(app).toContain('aria-label="接力裁判"')
    expect(app).toContain('aria-label="接力上限加一"')
    // 裁判是纯函数：不碰网络
    const judge = readFileSync('src/phoneRelayJudge.ts', 'utf8')
    expect(judge).not.toMatch(/fetch\(|completeChat|import /)
  })
  it('她发表情也算发言，会打断这一轮', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('(textOverride === undefined || stickerSend) && (text || images.length)')
  })
})
