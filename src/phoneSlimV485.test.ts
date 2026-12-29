import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { recentlyMentionedIds, slimPhoneGroupBackground } from './phoneGroup'

const bg = '这是“小手机”群的综合世界观。\n\n【秦放｜纨绔】\n人物背景：\n' + '秦'.repeat(3000) + '\n性格：\n冷\n\n【虞山行】\n人物背景：\n' + '虞'.repeat(3000)

describe('v485 phone prompt slimming', () => {
  it('keeps full persona only for people just mentioned', () => {
    const out = slimPhoneGroupBackground(bg, ['秦放', '虞山行'], new Set(['虞山行']))
    expect(out).toContain('【秦放｜纨绔】\n简介：')
    expect(out.split('秦').length - 1).toBeLessThan(200)
    expect(out.split('虞').length - 1).toBeGreaterThan(2999)
    expect(out.length).toBeLessThan(bg.length / 1.8)
  })
  it('finds mentions by full name or given name', () => {
    const people = [{ id: 'a', name: '虞山行' }, { id: 'b', name: '秦放' }, { id: 'c', name: '顾荒' }]
    const ids = recentlyMentionedIds(people, ['@山行 你算什么', '没人'])
    expect([...ids]).toEqual(['a'])
  })
})

describe('v486 archive slimming is wired', () => {
  it('passes the mentioned set into buildPhoneArchive, not into the note list', () => {
    const src = readFileSync('src/App.tsx', 'utf8')
    expect(src).toContain('userName: identity.name }), phoneFullIds),')
    expect(src).not.toContain('userName: identity.name })), phoneFullIds')
  })
})
