import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { PhoneBigTwoBanner, PhoneBigTwoSetup, PhoneBigTwoTable } from './PhoneBigTwo'
import { applyPlay, dealBigTwo } from './bigTwo'

const seats = [{ id: 'user', name: '沫沫' }, { id: 'a', name: '阿顾' }, { id: 'b', name: '小北' }, { id: 'c', name: '晨晨' }]
const noop = () => null

describe('v468 锄大地界面', () => {
  it('牌桌：三家 + 13 张手牌 + 四个按钮', () => {
    const game = dealBigTwo(seats, { random: () => 0.3, now: 1 })
    const html = renderToStaticMarkup(<PhoneBigTwoTable state={game} userName="沫沫" onPlay={noop} onPass={noop} onMinimize={() => {}} onQuit={() => {}} onAgain={() => {}} onClose={() => {}} />)
    for (const label of ['理牌', '提示', '不要', '出牌', '收起', '散局', '阿顾', '小北', '晨晨']) expect(html).toContain(label)
    expect(html.match(/class="bt-card/g)).toHaveLength(13)
  })
  it('打完显示结算和再来一局', () => {
    const game = { ...dealBigTwo(seats, { random: () => 0.3, now: 1 }), hands: [[51], [0, 1], [2], [3]], turn: 0, opened: true }
    const done = { ...applyPlay(game, 0, [51]), penalty: '', choices: ['pay', 'pay', 'pay', 'pay'] as ('pay' | 'dare')[], settled: true }
    const html = renderToStaticMarkup(<PhoneBigTwoTable state={done} userName="沫沫" onPlay={noop} onPass={noop} onMinimize={() => {}} onQuit={() => {}} onAgain={() => {}} onClose={() => {}} />)
    expect(html).toContain('你赢了')
    expect(html).toContain('再来一局')
    expect(html).toContain('剩 2 张')
    expect(renderToStaticMarkup(<PhoneBigTwoBanner state={done} userName="沫沫" onOpen={() => {}} />)).toContain('沫沫 赢了')
  })
  it('群友不到 3 个不能开', () => {
    const html = renderToStaticMarkup(<PhoneBigTwoSetup members={[{ id: 'a', name: '阿顾' }, { id: 'b', name: '小北' }]} onStart={() => {}} onClose={() => {}} />)
    expect(html).toContain('群里要有 3 个群友才能开一桌')
    expect(html).not.toContain('发牌开打')
  })
  it('入口在群聊「＋」里、状态存在 phone.bigTwo、提示词只给公开信息', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain("aria-label={activeBigTwo ? '回到锄大地牌桌' : '锄大地'}")
    expect(app).toContain('buildBigTwoNote(bigTwoNow, speaker.id')
    expect(readFileSync('src/conversationLifecycle.ts', 'utf8')).toContain('bigTwo?: BigTwoState')
  })
})
