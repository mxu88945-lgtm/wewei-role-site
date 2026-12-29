import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { PhoneUndercoverBanner, PhoneUndercoverSetup, PhoneUndercoverTable } from './PhoneUndercover'
import { UNDERCOVER_WORDS, addClue, buildUndercoverNote, buildUndercoverVotePrompt, castVote, dealUndercover, describingSeat, parseVote, readUndercover, undercoverScores, undercoverSpeakers, undercoverTexts, undercoverWinner, voteCandidates, type UndercoverState } from './undercover'

const people = (n: number, withMe = true) => [...(withMe ? [{ id: 'user', name: '周惟惟' }] : []), ...['阿顾', '小北', '晨晨', '秦放', '阿遥', '小满', '老周'].slice(0, n - (withMe ? 1 : 0)).map((name, i) => ({ id: `c${i}`, name }))]
/** 固定：5 人，卧底是座位 2（小北），牛奶 / 豆浆。 */
const fixed = (n = 5, spies = [2], withMe = true): UndercoverState => {
  const game = dealUndercover(people(n, withMe), { random: () => 0.1, now: 1, pairs: [['牛奶', '豆浆']] })
  const civilianWord = '牛奶', spyWord = '豆浆'
  return { ...game, civilianWord, spyWord, spies, words: game.seats.map((_, i) => spies.includes(i) ? spyWord : civilianWord) }
}
const describeAll = (game: UndercoverState) => { let g = game; while (g.phase === 'describe') g = addClue(g, describingSeat(g), `第${g.round}轮${g.seats[describingSeat(g)].name}的描述`); return g }
const voteAll = (game: UndercoverState, target: (from: number) => number) => { let g = game; [...g.seats.keys()].filter((i) => !g.out.includes(i)).forEach((from) => { g = castVote(g, from, target(from), '', 2) }); return g }

describe('v473 谁是卧底：发词', () => {
  it('词库够 60 对，没有一对两个词一样', () => {
    expect(UNDERCOVER_WORDS.length).toBeGreaterThanOrEqual(500)
    expect(UNDERCOVER_WORDS.every(([a, b]) => a && b && a !== b)).toBe(true)
  })
  it('卧底数：6 人 1 个、7 人 2 个；每人只拿自己的词，卧底词不同', () => {
    for (const n of [4, 5, 6, 7, 8]) {
      const game = dealUndercover(people(n), { random: Math.random })
      expect(game.spies.length).toBe(n >= 7 ? 2 : 1)
      game.seats.forEach((_, i) => expect(game.words[i]).toBe(game.spies.includes(i) ? game.spyWord : game.civilianWord))
      expect(game.civilianWord).not.toBe(game.spyWord)
    }
  })
  it('给模型的说明只有自己的词：别人的词、卧底是谁都不出现', () => {
    const game = fixed()
    const civ = buildUndercoverNote(game, 'c0', '周惟惟', { kind: 'describe', seat: 1 })
    expect(civ).toContain('你的词是「牛奶」')
    expect(civ).not.toContain('豆浆')
    expect(civ).toContain('这次轮到你描述')
    const spy = buildUndercoverNote(game, 'c1', '周惟惟')
    expect(spy).toContain('你的词是「豆浆」')
    expect(spy).not.toContain('牛奶')
    expect(spy).not.toContain('这次轮到你描述')
    const watcher = buildUndercoverNote(game, 'zz', '周惟惟')
    expect(watcher).not.toContain('牛奶')
    expect(watcher).not.toContain('豆浆')
    expect(watcher).toContain('你没上桌')
    // 她的词也不能给任何群友
    const vote = buildUndercoverVotePrompt(describeAll(game), 3, '周惟惟')
    expect(vote.system).toContain('牛奶')
    expect(vote.system).not.toContain('豆浆')
    expect(undercoverTexts('start', game, '周惟惟').text).not.toMatch(/牛奶|豆浆/)
  })
  it('结束后才公布双方的词', () => {
    const over = { ...fixed(), phase: 'over' as const, winner: 'civilian' as const, out: [2], finishedAt: 2 }
    const note = buildUndercoverNote(over, 'zz', '周惟惟')
    expect(note).toContain('牛奶')
    expect(note).toContain('豆浆')
    expect(undercoverTexts('end', over, '周惟惟').text).toContain('卧底：小北')
  })
})

describe('v473 谁是卧底：流程与胜负', () => {
  it('按顺序描述，不是他的回合不记；描述完进投票', () => {
    let game = fixed()
    expect(describingSeat(game)).toBe(0)
    expect(addClue(game, 1, 'x')).toBe(game)
    game = describeAll(game)
    expect(game.phase).toBe('vote')
    expect(game.clues).toHaveLength(5)
  })
  it('不能投自己；投出卧底 → 平民赢，金币赢家 +5 输家 −5', () => {
    let game = describeAll(fixed())
    expect(voteCandidates(game, 0)).not.toContain(0)
    expect(castVote(game, 0, 0)).toBe(game)
    game = voteAll(game, (from) => from === 2 ? 0 : 2)
    expect(game.phase).toBe('over')
    expect(game.winner).toBe('civilian')
    expect(undercoverScores(game)).toEqual([5, 5, -5, 5, 5])
  })
  it('投错人 → 下一轮；剩 3 人卧底还在 → 卧底赢', () => {
    let game = voteAll(describeAll(fixed()), (from) => from === 0 ? 1 : 0)   // 她被投出
    expect(game.out).toEqual([0])
    expect(game.phase).toBe('describe')
    expect(game.round).toBe(2)
    expect(game.queue).toEqual([1, 2, 3, 4])
    game = voteAll(describeAll(game), (from) => from === 1 ? 3 : 1)
    expect(game.winner).toBe('spy')
    expect(undercoverScores(game)[2]).toBe(5)
    expect(undercoverWinner({ seats: game.seats, spies: [1, 2], out: [0, 3, 4] })).toBe('spy')
  })
  it('平票：平票的人再描述一句后重投；还平就这轮没人出局', () => {
    let game = describeAll(fixed(4, [1]))
    // 0→1, 1→0, 2→1, 3→0  → 0 和 1 各 2 票
    game = voteAll(game, (from) => [1, 0, 1, 0][from])
    expect(game.retry).toBe(true)
    expect(game.phase).toBe('describe')
    expect(game.queue).toEqual([0, 1])
    expect(game.events[0].kind).toBe('tie')
    game = describeAll(game)
    expect(game.clues.filter((clue) => clue.retry)).toHaveLength(2)
    expect(voteCandidates(game, 2)).toEqual([0, 1])
    expect(voteCandidates(game, 0)).toEqual([1])
    game = voteAll(game, (from) => [1, 0, 1, 0][from])
    expect(game.events[1].kind).toBe('none')
    expect(game.out).toEqual([])
    expect(game.round).toBe(2)
    expect(game.retry).toBe(false)
  })
  it('投票解析：【投票：名字】+ 理由；没格式就找第一个名字；认不出 = null', () => {
    const candidates = [{ seat: 1, name: '阿顾' }, { seat: 2, name: '小北' }]
    expect(parseVote('【投票：小北】他说得太含糊了', candidates)).toEqual({ seat: 2, reason: '他说得太含糊了' })
    expect(parseVote('<think>阿顾?</think>投票：阿顾', candidates)?.seat).toBe(1)
    expect(parseVote('我觉得小北怪怪的', candidates)?.seat).toBe(2)
    expect(parseVote('不知道', candidates)).toBeNull()
  })
  it('存档校验：结构不对当没在玩', () => {
    expect(readUndercover(null)).toBeUndefined()
    expect(readUndercover({ id: 'x', seats: [] })).toBeUndefined()
    const game = fixed()
    expect(readUndercover(JSON.parse(JSON.stringify(game)))?.id).toBe(game.id)
  })
  it('主持模式：座位里没有她；结束叫 1–2 个上桌的群友', () => {
    const game = { ...fixed(5, [1], false), phase: 'over' as const, winner: 'spy' as const, out: [0, 2], finishedAt: 2 }
    expect(game.seats.some((seat) => seat.id === 'user')).toBe(false)
    const order = undercoverSpeakers(game, 'end', game.seats.map((seat) => seat.id), () => 0.1)
    expect(order.length).toBeGreaterThanOrEqual(1)
    expect(order.length).toBeLessThanOrEqual(2)
    expect(order).not.toContain('user')
  })
})

describe('v473 谁是卧底：界面', () => {
  const noop = () => {}
  it('开局：默认她上桌、挑人、群友不够不能开', () => {
    const html = renderToStaticMarkup(<PhoneUndercoverSetup members={people(6, false)} onStart={noop} onClose={noop} />)
    expect(html).toContain('我也上桌')
    expect(html).toContain('发词开局')
    expect(renderToStaticMarkup(<PhoneUndercoverSetup members={people(2, false)} onStart={noop} onClose={noop} />)).toContain('群里要有 3 个群友')
  })
  it('面板：词默认藏着、玩家名单、轮到她描述', () => {
    const html = renderToStaticMarkup(<PhoneUndercoverTable state={fixed()} userName="周惟惟" onVote={noop} onDescribe={noop} onMinimize={noop} onQuit={noop} onAgain={noop} onClose={noop} />)
    expect(html).toContain('点一下看我的词')
    expect(html).not.toContain('牛奶')
    expect(html).not.toContain('豆浆')
    for (const label of ['阿顾', '小北', '晨晨', '秦放', '轮到你描述', '散局', '收起']) expect(html).toContain(label)
  })
  it('投票阶段有「投他」，结束显示结算和再来一局；横幅', () => {
    const voting = describeAll(fixed())
    const html = renderToStaticMarkup(<PhoneUndercoverTable state={voting} userName="周惟惟" onVote={noop} onDescribe={noop} onMinimize={noop} onQuit={noop} onAgain={noop} onClose={noop} />)
    expect(html.match(/投他/g)).toHaveLength(4)
    expect(renderToStaticMarkup(<PhoneUndercoverBanner state={voting} userName="周惟惟" onOpen={noop} />)).toContain('投票了')
    const over = voteAll(voting, (from) => from === 2 ? 0 : 2)
    const done = renderToStaticMarkup(<PhoneUndercoverTable state={over} userName="周惟惟" onVote={noop} onDescribe={noop} onMinimize={noop} onQuit={noop} onAgain={noop} onClose={noop} />)
    expect(done).toContain('平民赢了')
    expect(done).toContain('再来一局')
    expect(done).toContain('豆浆')
  })
  it('入口在「＋」里、状态存在 phone.undercover、提示词只给说话的人', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain("aria-label={activeUndercover ? '回到谁是卧底' : '谁是卧底'}")
    expect(app).toContain('buildUndercoverNote(undercoverNow, speaker.id')
    expect(readFileSync('src/conversationLifecycle.ts', 'utf8')).toContain('undercover?: UndercoverState')
  })
})
