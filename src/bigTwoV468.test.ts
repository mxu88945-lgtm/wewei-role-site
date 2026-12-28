import { describe, expect, it } from 'vitest'
import { DIAMOND_THREE, applyPass, applyPlay, beats, bigTwoMoment, bigTwoSpeakers, bigTwoTexts, botMove, buildBigTwoNote, checkPass, checkPlay, classifyCards, dealBigTwo, playableCombos, readBigTwo, sortHand, type BigTwoState } from './bigTwo'

const FACES = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2']
const SUITS = ['♦', '♣', '♥', '♠']
/** c('♠A') → 牌编号 */
const c = (label: string) => FACES.indexOf(label.slice(1)) * 4 + SUITS.indexOf(label[0])
const cs = (labels: string) => labels.split(' ').map(c)
const kind = (labels: string) => classifyCards(cs(labels))?.type
const power = (labels: string) => classifyCards(cs(labels))!
const seats = [{ id: 'user', name: '沫沫' }, { id: 'a', name: '阿顾' }, { id: 'b', name: '小北' }, { id: 'c', name: '晨晨' }]
function seeded(seed: number) { let s = seed; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 } }
const state = (hands: string[], extra: Partial<BigTwoState> = {}): BigTwoState => ({ id: 't', startedAt: 0, seats, hands: hands.map(cs), turn: 0, table: null, passes: 0, opened: true, log: [], plays: 0, talkAt: 0, ones: [], ...extra })

describe('牌型识别', () => {
  it('单张 对子 三条', () => {
    expect(kind('♦3')).toBe('single')
    expect(kind('♦8 ♠8')).toBe('pair')
    expect(kind('♦8 ♠9')).toBeUndefined()
    expect(kind('♦K ♣K ♥K')).toBe('triple')
    expect(kind('♦K ♣K ♥K ♠K')).toBeUndefined()
  })
  it('五张牌型', () => {
    expect(kind('♦3 ♣4 ♥5 ♠6 ♦7')).toBe('straight')
    expect(kind('♦10 ♣J ♥Q ♠K ♦A')).toBe('straight')
    expect(kind('♦A ♣2 ♥3 ♠4 ♦5')).toBe('straight')
    expect(kind('♦2 ♣3 ♥4 ♠5 ♦6')).toBe('straight')
    expect(kind('♦J ♣Q ♥K ♠A ♦2')).toBeUndefined()
    expect(kind('♦K ♣A ♥2 ♠3 ♦4')).toBeUndefined()
    expect(kind('♥3 ♥7 ♥9 ♥J ♥K')).toBe('flush')
    expect(kind('♦9 ♣9 ♥9 ♠4 ♦4')).toBe('fullhouse')
    expect(kind('♦9 ♣9 ♥9 ♠9 ♦4')).toBe('four')
    expect(kind('♠5 ♠6 ♠7 ♠8 ♠9')).toBe('straightflush')
    expect(kind('♦3 ♣5 ♥7 ♠9 ♦J')).toBeUndefined()
    expect(classifyCards([0, 0, 1, 2, 3])).toBeNull()
  })
})

describe('比较大小', () => {
  it('单张先比点数再比花色，2 最大', () => {
    expect(beats(power('♠2'), power('♦2'))).toBe(true)
    expect(beats(power('♦2'), power('♠A'))).toBe(true)
    expect(beats(power('♣5'), power('♦5'))).toBe(true)
    expect(beats(power('♥4'), power('♠4'))).toBe(false)
  })
  it('对子比大那张花色，不同张数不能压', () => {
    expect(beats(power('♦8 ♠8'), power('♣8 ♥8'))).toBe(true)
    expect(beats(power('♦9 ♣9'), power('♥8 ♠8'))).toBe(true)
    expect(beats(power('♦9 ♣9'), power('♠8'))).toBe(false)
  })
  it('五张：顺子<同花<葫芦<铁支<同花顺', () => {
    const order = ['♦10 ♣J ♥Q ♠K ♦A', '♥3 ♥5 ♥7 ♥9 ♥J', '♦3 ♣3 ♥3 ♠4 ♦4', '♦3 ♣3 ♥3 ♠3 ♦4', '♣3 ♣4 ♣5 ♣6 ♣7']
    for (let i = 1; i < order.length; i += 1) expect(beats(power(order[i]), power(order[i - 1]))).toBe(true)
  })
  it('顺子：A2345 < 23456 < 34567 < 10JQKA，同位置比顶张花色', () => {
    expect(beats(power('♦2 ♣3 ♥4 ♠5 ♦6'), power('♠A ♠2 ♥3 ♠4 ♠5'.replace('♠5', '♣5')))).toBe(true)
    expect(beats(power('♦3 ♣4 ♥5 ♠6 ♦7'), power('♠2 ♠3 ♥4 ♠5 ♥6'))).toBe(true)
    expect(beats(power('♦10 ♣J ♥Q ♠K ♦A'), power('♦9 ♣10 ♥J ♠Q ♠K'))).toBe(true)
    expect(beats(power('♦3 ♣4 ♥5 ♠6 ♠7'), power('♠3 ♠4 ♠5 ♥6 ♥7'))).toBe(true)
  })
  it('同花先比最大点数，葫芦比三张', () => {
    expect(beats(power('♦3 ♦4 ♦5 ♦6 ♦K'), power('♠3 ♠4 ♠5 ♠6 ♠Q'))).toBe(true)
    expect(beats(power('♠3 ♠4 ♠5 ♠6 ♠K'), power('♦3 ♦4 ♦5 ♦6 ♦K'))).toBe(true)
    expect(beats(power('♦4 ♣4 ♥4 ♠3 ♦3'), power('♦3 ♣3 ♥3 ♠2 ♦2'))).toBe(true)
  })
})

describe('出牌规则', () => {
  it('发牌：每人 13 张不重复，拿方块 3 的人先出', () => {
    const game = dealBigTwo(seats, { random: seeded(7), now: 1 })
    expect(game.hands.every((hand) => hand.length === 13)).toBe(true)
    expect(new Set(game.hands.flat()).size).toBe(52)
    expect(game.hands[game.turn]).toContain(DIAMOND_THREE)
  })
  it('第一手必须带方块 3', () => {
    const game = state(['♦3 ♣3 ♥9', '♠4', '♠5', '♠6'], { opened: false })
    expect(checkPlay(game, 0, cs('♥9'))).toBe('第一手要带方块 3')
    expect(checkPlay(game, 0, cs('♦3 ♣3'))).toBeNull()
    expect(checkPlay(game, 1, cs('♠4'))).toBe('还没轮到你')
  })
  it('跟牌要同张数、要压得住；自由出不能不要', () => {
    const game = state(['♦4 ♣4 ♥9 ♠9', '♠K', '♠5', '♠6'], { table: { seat: 3, cards: cs('♦8 ♣8') }, passes: 0 })
    expect(checkPlay(game, 0, cs('♥9'))).toBe('要出 2 张')
    expect(checkPlay(game, 0, cs('♦4 ♣4'))).toBe('压不过桌上的牌')
    expect(checkPlay(game, 0, cs('♥9 ♠9'))).toBeNull()
    expect(checkPass(game, 0)).toBeNull()
    expect(checkPass({ ...game, table: null }, 0)).toBe('这轮你先出，不能不要')
  })
  it('三家都不要，最后出牌的人重新自由出', () => {
    let game = state(['♦4 ♠K', '♣4 ♦5', '♥4 ♣5', '♠4 ♥5'], { turn: 0 })
    game = applyPlay(game, 0, cs('♠K'))
    game = applyPass(game, 1); game = applyPass(game, 2)
    expect(game.table).not.toBeNull()
    game = applyPass(game, 3)
    expect(game.table).toBeNull()
    expect(game.turn).toBe(0)
  })
  it('出完就赢', () => {
    const game = applyPlay(state(['♠2', '♣4 ♦5', '♥4', '♠4']), 0, cs('♠2'), 99)
    expect(game.winner).toBe(0)
    expect(game.finishedAt).toBe(99)
    expect(bigTwoTexts('end', game, '沫沫').text).toBe('🃏 锄大地：沫沫 先出完，赢了！剩牌：阿顾 2 张 · 小北 1 张 · 晨晨 1 张\n⚖️ 积分：沫沫 +4 · 阿顾 -2 · 小北 -1 · 晨晨 -1')
  })
  it('提示只给能压的牌', () => {
    const game = state(['♦4 ♥9 ♠9 ♠2', '♠K', '♠5', '♠6'], { table: { seat: 1, cards: cs('♦8') } })
    expect(playableCombos(game, 0).every((item) => item.cards.length === 1 && item.cards[0] > c('♦8'))).toBe(true)
  })
  it('理牌按花色', () => {
    expect(sortHand(cs('♠3 ♦4 ♣3'), 'suit')).toEqual(cs('♦4 ♣3 ♠3'))
  })
})

describe('群友 bot', () => {
  it('第一手带方块 3，且一定合法', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const game = dealBigTwo(seats, { random: seeded(seed) })
      const move = botMove(game, game.turn, seeded(seed + 100))
      expect(move).not.toBeNull()
      expect(move).toContain(DIAMOND_THREE)
      expect(checkPlay(game, game.turn, move!)).toBeNull()
    }
  })
  it('下家报单时用最大单张顶', () => {
    const game = state(['♦3', '♦5 ♣9 ♠2', '♥K', '♠6'], { turn: 1, table: { seat: 0, cards: cs('♦4') } })
    expect(botMove(game, 1, () => 0.9)).toEqual(cs('♠2'))
  })
  it('整局能打完（四家都是 bot），每一步都合法', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const random = seeded(seed)
      let game = dealBigTwo(seats, { random })
      let steps = 0
      while (game.winner === undefined && steps < 400) {
        const move = botMove(game, game.turn, random)
        if (move) { expect(checkPlay(game, game.turn, move)).toBeNull(); game = applyPlay(game, game.turn, move) }
        else { expect(checkPass(game, game.turn)).toBeNull(); game = applyPass(game, game.turn) }
        steps += 1
      }
      expect(game.winner).toBeDefined()
      expect(game.hands[game.winner!]).toHaveLength(0)
      expect(game.hands.flat().length + game.log.length).toBeGreaterThan(0)
    }
  })
})

describe('边打边聊', () => {
  it('报单 / 铁支 / 结束会叫人，普通出牌不叫', () => {
    const base = state(['♦3 ♦4', '♦9 ♣9 ♥9 ♠9 ♦5 ♣6 ♣7', '♥K ♠K', '♠6'], { turn: 0 })
    const one = applyPlay(base, 0, cs('♦3'))
    expect(bigTwoMoment(base, one)).toEqual({ kind: 'one', seat: 0 })
    const bombed = applyPlay({ ...one, table: { seat: 0, cards: cs('♦3 ♣4 ♥5 ♠6 ♦7') } }, 1, cs('♦9 ♣9 ♥9 ♠9 ♦5'))
    expect(bigTwoMoment({ ...one, table: { seat: 0, cards: cs('♦3 ♣4 ♥5 ♠6 ♦7') } }, bombed)?.kind).toBe('bomb')
    const quiet = state(['♦3 ♦4 ♦5', '♠9 ♦8', '♥K ♠K', '♠6 ♠7'])
    expect(bigTwoMoment(quiet, applyPlay(quiet, 0, cs('♦3')))).toBeNull()
    const end = state(['♠2', '♠9', '♥K', '♠6'])
    expect(bigTwoMoment(end, applyPlay(end, 0, cs('♠2')))?.kind).toBe('end')
  })
  it('说话的人最多两个，不含她；围观的看不到手牌', () => {
    const game = state(['♦3 ♦4', '♦9 ♣9', '♥K ♠K', '♠6'], { table: { seat: 1, cards: cs('♦9') } })
    const ids = bigTwoSpeakers(game, { kind: 'end', seat: 1 }, ['a', 'b', 'c', 'w'], seeded(3))
    expect(ids.length).toBeGreaterThan(0)
    expect(ids.length).toBeLessThanOrEqual(2)
    expect(ids).not.toContain('user')
    const watcher = buildBigTwoNote(game, 'w', '沫沫')
    expect(watcher).toContain('围观')
    expect(watcher).not.toContain('♥K ♠K')
    const seated = buildBigTwoNote(game, 'b', '沫沫', { kind: 'chatter', seat: 0 })
    expect(seated).toContain('♥K ♠K')
    expect(seated).not.toContain('♦3 ♦4')
  })
  it('旧存档 / 坏数据当没在打', () => {
    expect(readBigTwo(undefined)).toBeUndefined()
    expect(readBigTwo({ seats: [] })).toBeUndefined()
    expect(readBigTwo(state(['♦3', '♠9', '♥K', '♠6']))?.seats).toHaveLength(4)
  })
})
