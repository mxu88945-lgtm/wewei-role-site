import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./theme-rosearcana.css', import.meta.url), 'utf8')
const app = readFileSync(new URL('./App.tsx', import.meta.url), 'utf8')

describe('v380 玫瑰塔罗', () => {
  it('registered, imported and accepted for persona windows', () => {
    expect(app).toContain("{ id: 'rosearcana', name: '玫瑰塔罗', mode: 'rosearcana'")
    expect(app).toContain("displayAppearance.theme.mode === 'rosearcana'")
    expect(readFileSync(new URL('./main.tsx', import.meta.url), 'utf8')).toContain("import './theme-rosearcana.css'")
    expect(readFileSync(new URL('./personaAppearance.ts', import.meta.url), 'utf8')).toContain("'ember', 'rosearcana'].includes")
  })
  it('her bubble is lavender, his dialogue soft rose, bubbles never clip with overflow', () => {
    expect(css).toContain('#f4eefa 0%, #e9def4 100%')
    expect(css).toContain('color: #cc7488')
    expect(css).not.toContain('overflow: hidden')
  })
  it('frosts on a ::before layer', () => {
    expect(css).toContain('.phone-canvas.theme-rosearcana.frost-canvas :is(.message-content-bubble, .message-flat-body)::before')
  })
})

describe('v382 聊天里选主题不改首页大主题', () => {
  it('only sets the default theme when not inside a chat', () => {
    expect(app).toContain('if (bind && !scopedConversation) {')
  })
})
