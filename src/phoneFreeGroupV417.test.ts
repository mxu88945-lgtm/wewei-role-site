import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PHONE_GROUP_CEILING, PHONE_GROUP_DECLINES_TO_END, phoneReplyGap, phoneTurnNudge, pickNextPhoneSpeaker, planPhoneGroupTurn } from './phoneGroupTurn'
import * as turn from './phoneGroupTurn'

const people = [{ id: 'xie', name: '谢聿衡' }, { id: 'fu', name: '傅承砚' }, { id: 'shen', name: '沈衍' }, { id: 'gu', name: '顾荒' }, { id: 'qin', name: '秦放' }]
const seq = (...values: number[]) => { let i = 0; return () => values[i++ % values.length] }
const said = (id: string) => ({ role: 'assistant', characterId: id })

describe('v417 谁想回谁接（像真人微信群）', () => {
  it('没有 3 人上限和固定 45% / 30%', () => {
    expect('PHONE_GROUP_CALLS' in turn).toBe(false)
    expect('PHONE_GROUP_BANTER_P' in turn).toBe(false)
    expect(PHONE_GROUP_CEILING).toBe(12)
    expect(PHONE_GROUP_DECLINES_TO_END).toBe(2)
    const nine = Array.from({ length: 9 }, (_, i) => ({ id: `c${i}`, name: `人${i}` }))
    expect(planPhoneGroupTurn({ speakers: nine, everyone: true }).order).toHaveLength(9)
    expect(planPhoneGroupTurn({ speakers: nine, mentionedIds: nine.slice(0, 6).map((p) => p.id) }).order).toHaveLength(6)
  })
  it('下一个不会是刚说完的人，也不问已经 [不接话] 的人', () => {
    for (let k = 0; k < 50; k += 1) {
      const pick = pickNextPhoneSpeaker({ speakers: people, messages: [{ role: 'user' }, said('xie')], lastSpeakerId: 'xie', replies: 1, declinedIds: ['fu', 'shen'], random: () => 0.01 })
      expect(pick && ['gu', 'qin']).toContain(pick?.id)
    }
    expect(pickNextPhoneSpeaker({ speakers: people, messages: [said('xie')], lastSpeakerId: 'xie', replies: 1, declinedIds: ['fu', 'shen', 'gu', 'qin'], random: () => 0.01 })).toBeNull()
  })
  it('被上一条点到名的人最先接，而且几乎总会接', () => {
    const pick = pickNextPhoneSpeaker({ speakers: people, messages: [said('xie')], lastSpeakerId: 'xie', replies: 3, lastNamedIds: ['qin'], random: seq(0.5, 0.5, 0.5, 0.5, 0.8, 0.3) })
    expect(pick?.id).toBe('qin')
    expect(pick?.banter).toBe(true)
  })
  it('她叫到还没开口的人优先；说过好几条的人分低', () => {
    const pick = pickNextPhoneSpeaker({ speakers: people, messages: [said('xie')], lastSpeakerId: 'xie', replies: 1, userNamedIds: ['gu'], spoken: { xie: 1, fu: 3 }, random: () => 0.4 })
    expect(pick?.id).toBe('gu')
  })
  it('有时没人接；越聊越不容易有人接', () => {
    expect(pickNextPhoneSpeaker({ speakers: people, messages: [said('xie')], lastSpeakerId: 'xie', replies: 1, random: () => 0.8 })).toBeNull()
    const rate = (replies: number) => {
      let rng = 7
      const random = () => { rng = (rng * 16807) % 2147483647; return rng / 2147483647 }
      let hits = 0
      for (let k = 0; k < 4000; k += 1) if (pickNextPhoneSpeaker({ speakers: people, messages: [said('xie')], lastSpeakerId: 'xie', replies, random })) hits += 1
      return hits / 4000
    }
    const first = rate(1)
    expect(first).toBeGreaterThan(0.5)
    expect(first).toBeLessThan(0.9)
    expect(rate(6)).toBeLessThan(first / 2)
  })
  it('一轮模拟：会结束、不超过隐藏上限，有长有短', () => {
    let rng = 11
    const random = () => { rng = (rng * 16807) % 2147483647; return rng / 2147483647 }
    const lengths: number[] = []
    for (let round = 0; round < 500; round += 1) {
      let calls = 1, replies = 1, declines = 0, last = 'xie'
      const declined: string[] = []
      const spoken: Record<string, number> = { xie: 1 }
      while (calls < PHONE_GROUP_CEILING && declines < PHONE_GROUP_DECLINES_TO_END) {
        const pick = pickNextPhoneSpeaker({ speakers: people, messages: [said(last)], lastSpeakerId: last, replies, declinedIds: declined, spoken, random })
        if (!pick) break
        calls += 1
        if (random() < 0.3) { declines += 1; declined.push(pick.id); continue }
        declines = 0; declined.length = 0; replies += 1; last = pick.id; spoken[pick.id] = (spoken[pick.id] || 0) + 1
      }
      expect(calls).toBeLessThanOrEqual(PHONE_GROUP_CEILING)
      lengths.push(replies)
    }
    expect(lengths.filter((n) => n === 1).length).toBeGreaterThan(50)
    expect(lengths.filter((n) => n >= 4).length).toBeGreaterThan(20)
  })
  it('人和人之间停一小会儿：有时紧跟着，一般不到 2 秒', () => {
    expect(phoneReplyGap(() => 0.1)).toBeLessThan(600)
    expect(phoneReplyGap(seq(0.9, 0.5))).toBe(1000)
    for (let k = 0; k < 200; k += 1) { const gap = phoneReplyGap(); expect(gap).toBeGreaterThanOrEqual(150); expect(gap).toBeLessThanOrEqual(1600) }
  })
  it('提示词不加调度说明', () => {
    const nudge = phoneTurnNudge({ userName: '惟惟', allowSkip: true, banter: true })
    expect(nudge).not.toMatch(/决定是否|规则|是否发言|调度|轮到/)
  })
})

describe('v417 接线', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  it('排好的人说完后接着挑人；连着两个人不接就停；隐藏上限', () => {
    expect(app).toContain('const cap = order ? order.length : PHONE_GROUP_CEILING')   // v418：游戏顺序先去掉禁言中的人
    expect(app).toContain('if (!freeFlow || declines >= PHONE_GROUP_DECLINES_TO_END) break')
    expect(app).toContain('const pick = pickNextPhoneSpeaker(')
    expect(app).toContain('if (!pick) break')
    expect(app).toContain('await new Promise((resolve) => window.setTimeout(resolve, phoneReplyGap()))')
    expect(app).not.toContain('PHONE_GROUP_CALLS')
  })
  it('接着聊挑出来的人可以 [不接话]，被 @ 的照旧必须回', () => {
    expect(app).toContain('const allowSkip = freeFlow && !caller && free')
    expect(app).toContain("explicitlyMentioned: (!free && plan.mode === 'mention')")
  })
})
