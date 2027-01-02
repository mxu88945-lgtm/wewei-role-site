import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const app = readFileSync('src/App.tsx', 'utf8')

describe('v512 小手机键盘回车 = 发送 / 冒泡', () => {
  it('小手机输入框：回车键显示「发送」，按下走 sendMessage（空着就是冒泡）', () => {
    expect(app).toContain("enterKeyHint={activeConversation?.phone ? 'send' : undefined}")
    expect(app).toMatch(/onKeyDown=\{\(event\) => \{ if \(!activeConversation\?\.phone \|\| event\.key !== 'Enter'/)
  })
  it('拼音还在输入（isComposing / 229）时不发；Shift+回车照旧换行', () => {
    expect(app).toContain('event.nativeEvent.isComposing || event.keyCode === 229')
    expect(app).toContain('event.shiftKey')
  })
  it('空发送仍然触发大家自己聊（phoneChatterRound）', () => {
    expect(app).toContain('await phoneChatterRound(activeConversation); return')
  })
})
