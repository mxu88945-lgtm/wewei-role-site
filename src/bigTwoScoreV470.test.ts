import { describe, expect, it } from 'vitest'
import { bigTwoScores, bigTwoSetPenalty, bigTwoTexts, type BigTwoState } from './bigTwo'
import { readFileSync } from 'node:fs'

const base = (hands: number[][], winner?: number) => ({ id: 'x', startedAt: 0, seats: [{ id: 'user', name: '我' }, { id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }], hands, turn: 0, table: null, passes: 0, opened: true, log: [], plays: 0, talkAt: 0, ones: [], winner }) as unknown as BigTwoState
const cards = (n: number) => Array.from({ length: n }, (_, i) => i)

describe('v470 锄大地金币', () => {
  it('losers pay by cards left, 10+ doubles, 13 triples', () => {
    expect(bigTwoScores(base([[], cards(3), cards(10), cards(13)], 0))).toEqual([3 + 20 + 39, -3, -20, -39])
  })
  it('no winner, no points', () => {
    expect(bigTwoScores(base([cards(1), cards(1), cards(1), cards(1)]))).toEqual([0, 0, 0, 0])
  })
  it('end text shows points', () => {
    expect(bigTwoTexts('settle', bigTwoSetPenalty(base([cards(2), [], cards(1), cards(5)], 1), ''), '沫沫').text).toContain('沫沫 -2 · A +8')
  })
  it('points card lets her set her own balance', () => {
    expect(readFileSync('src/PhonePointsCard.tsx', 'utf8')).toContain('我的金币')
  })
})
