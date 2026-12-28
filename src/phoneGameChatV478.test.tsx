import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { PhoneGameChat } from './PhoneGameChat'
import { PhoneBigTwoTable } from './PhoneBigTwo'
import { dealBigTwo } from './bigTwo'

describe('v478 面板群聊小窗', () => {
  it('显示最近几句，没有就不显示', () => {
    expect(renderToStaticMarkup(<PhoneGameChat lines={[]} />)).toBe('')
    const html = renderToStaticMarkup(<PhoneGameChat lines={[{ id: 1, name: '秦放', text: '你宁愿赊账' }, { id: 2, name: '周惟惟', text: '哈哈', mine: true }]} />)
    expect(html).toContain('秦放')
    expect(html).toContain('你宁愿赊账')
    expect(html).toContain('class="mine"')
  })
  it('牌桌里带着群聊', () => {
    const game = dealBigTwo([{ id: 'user', name: '沫沫' }, { id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }], { random: () => 0.3, now: 1 })
    const html = renderToStaticMarkup(<PhoneBigTwoTable state={game} userName="沫沫" chat={[{ id: 1, name: 'A', text: '这把我赢定了' }]} onPlay={() => null} onPass={() => null} onMinimize={() => {}} onQuit={() => {}} onAgain={() => {}} onClose={() => {}} />)
    expect(html).toContain('这把我赢定了')
  })
})
