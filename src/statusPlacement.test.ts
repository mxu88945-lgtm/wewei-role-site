import { describe, expect, it } from 'vitest'
import { placeStatusBlock, statusPlacementFromRules } from './outputSanitizer'

describe('v377 status placement', () => {
  it('keeps status at the start when the card says so', () => {
    const rule = '在正文叙事与人物对话描写前，于整条消息最开头输出一组完整的 <status> 标签，严禁输出在末尾。'
    expect(statusPlacementFromRules(rule)).toBe('start')
    const out = placeStatusBlock('正文一段。\n\n<status>\n【时间】08:30\n</status>', 'status', 'start')
    expect(out.startsWith('<status>')).toBe(true)
    expect(out.endsWith('正文一段。')).toBe(true)
  })
  it('defaults to the end', () => {
    expect(statusPlacementFromRules('每轮回复末尾附上 <status>')).toBe('end')
    expect(placeStatusBlock('<status>x</status>\n\n正文', 'status', 'end').endsWith('</status>')).toBe(true)
  })
  it('v393 does not mistake a scene-bar-at-start rule for status-at-start', () => {
    const rule = '【排版与状态栏顺序】 每次回复开头输出场景栏，正文居中，内心状态栏必须严格放在整条回复的最末尾，格式必须严格如下：'
    const protocol = '1. 【场景栏】（必须置于每条回复的最开头） <scene> 时间：具体时间 </scene>'
    expect(statusPlacementFromRules(protocol, rule)).toBe('end')
    expect(statusPlacementFromRules('状态栏严禁放在末尾')).toBe('start')
  })
})
