import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { applyMessagePoints, buildPointsNote } from './phonePoints'

describe('v483 积分 → 金币', () => {
  it('UI and prompts say 金币; only legacy regexes still mention 积分', () => {
    for (const file of ['src/RedPacket.tsx', 'src/PhonePointsCard.tsx', 'src/PhoneShop.tsx', 'src/PhoneTakeout.tsx', 'src/PhoneDiary.tsx']) expect(readFileSync(file, 'utf8')).not.toContain('积分')
    expect(readFileSync('src/PhonePointsCard.tsx', 'utf8')).toContain('🪙 金币榜')
    expect(buildPointsNote({ balances: {}, log: [], lastCheckin: {} } as never, [{ id: 'a', name: '秦放' }], '周惟惟')).toContain('【金币 +N：理由】')
  })
  it('old 【积分 +N】 tags still count', () => {
    const state = { balances: {}, log: [], lastCheckin: { a: '1970-01-01' } } as never
    const out = applyMessagePoints(state, 'a', '好\n【积分 +3：认错】', 1)
    expect(out.state.balances.a).toBeGreaterThanOrEqual(3)
  })
})
