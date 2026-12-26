import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { danmakuFailReason } from './phoneTheater'

describe('v460 弹幕没请到的原因', () => {
  it('限流 / 报错 / 空回 / 截断 / 读不出 都写成一句', () => {
    expect(danmakuFailReason({ error: new Error('HTTP 429 Too Many Requests') })).toContain('限流')
    expect(danmakuFailReason({ error: new Error('API Key 无效') })).toContain('API Key 无效')
    expect(danmakuFailReason({ output: '', finishReason: 'length' })).toContain('思考')
    expect(danmakuFailReason({ output: '<think>嗯</think>', finishReason: 'stop' })).toContain('空的')
    expect(danmakuFailReason({ output: '好的我来写', finishReason: 'stop' })).toContain('好的我来写')
  })
  it('接线：详情传进窗口、可点展开、换渠道重试', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('danmakuDetail={')
    expect(app).toContain('channels[Math.min(attempt, channels.length - 1)]')
    expect(app).toContain('maxTokens: 2000 * (attempt ? 2 : 1)')
    const stage = readFileSync('src/PhoneTheater.tsx', 'utf8')
    expect(stage).toContain('pwx-stage-dm-detail')
    expect(stage).toContain('pwx-stage-audience-btn')
  })
})
