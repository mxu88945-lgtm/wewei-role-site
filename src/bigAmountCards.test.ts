import { describe, expect, it } from 'vitest'
import { parseRedPacketLine, parseTransferLine, transferText } from './phoneFun'

describe('v443 大额红包/转账也显示成卡片', () => {
  it('52000 积分转账认得出', () => {
    const info = parseTransferLine(transferText('周惟惟', '谢聿衡', 52000, '来吧，谢老公。'))
    expect(info?.amount).toBe(52000)
    expect(info?.toName).toBe('谢聿衡')
  })
  it('100000 积分红包认得出', () => {
    expect(parseRedPacketLine('🧧 周惟惟 发了一个积分红包：100000 积分 · 5 个｜恭喜')?.total).toBe(100000)
  })
})
