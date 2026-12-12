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
})
