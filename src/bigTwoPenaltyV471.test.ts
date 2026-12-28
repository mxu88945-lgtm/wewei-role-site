import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { PhoneBigTwoTable } from './PhoneBigTwo'
import { bigTwoChoose, bigTwoReady, bigTwoSetPenalty, bigTwoSettleScores, bigTwoTexts, buildBigTwoNote, botBigTwoChoice, type BigTwoState } from './bigTwo'

const cards = (n: number, from = 0) => Array.from({ length: n }, (_, i) => from + i)
const base = (hands: number[][], winner: number): BigTwoState => ({ id: 'g', startedAt: 1, seats: [{ id: 'user', name: '沫沫' }, { id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }], hands, turn: 0, table: null, passes: 0, opened: true, log: [], plays: 10, talkAt: 0, ones: [], winner, finishedAt: 1 })

describe('v471 锄大地输家二选一', () => {
  it('她赢了出惩罚：群友当场选，认罚的不扣分', () => {
    const game = base([[], cards(2), cards(3), cards(4)], 0)
    const next = bigTwoSetPenalty(game, '叫我姐姐', () => 0)   // random 0 → 全认罚
    expect(next.choices).toEqual([null, 'dare', 'dare', 'dare'])
    expect(bigTwoReady(next)).toBe(true)
    expect(bigTwoSettleScores(next)).toEqual([0, 0, 0, 0])
    const paid = bigTwoSetPenalty(game, '叫我姐姐', () => 0.99)
    expect(bigTwoSettleScores(paid)).toEqual([9, -2, -3, -4])
  })
  it('不罚 = 全部扣分', () => {
    const next = bigTwoSetPenalty(base([[], cards(2), cards(3), cards(4)], 0), '  ')
    expect(next.penalty).toBe('')
    expect(bigTwoSettleScores(next)).toEqual([9, -2, -3, -4])
    expect(bigTwoTexts('settle', next, '沫沫').text).toContain('不罚')
  })
  it('群友赢了：她要自己选，选完才结算', () => {
    const game = bigTwoSetPenalty(base([cards(5), [], cards(1), cards(2)], 1), '发语音唱歌', () => 0.99)
    expect(game.choices?.[0]).toBeNull()
    expect(bigTwoReady(game)).toBe(false)
    const html = renderToStaticMarkup(createElement(PhoneBigTwoTable, { state: game, userName: '沫沫', onPlay: () => null, onPass: () => null, onMinimize: () => {}, onQuit: () => {}, onAgain: () => {}, onClose: () => {} }))
    expect(html).toContain('扣 5 分')
    expect(html).toContain('认罚照做')
    expect(html).not.toContain('再来一局')
    const chosen = bigTwoChoose(game, 'dare')
    expect(bigTwoReady(chosen)).toBe(true)
    expect(bigTwoSettleScores(chosen)).toEqual([0, 3, -1, -2])
    expect(bigTwoTexts('settle', chosen, '沫沫').text).toContain('沫沫认罚')
    expect(buildBigTwoNote({ ...chosen, settled: true }, 'a', '沫沫')).toContain('等她自己照做')
  })
  it('群友扣得越多越愿意认罚', () => {
    expect(botBigTwoChoice(1, () => 0.5)).toBe('pay')
    expect(botBigTwoChoice(30, () => 0.5)).toBe('dare')
  })
})
