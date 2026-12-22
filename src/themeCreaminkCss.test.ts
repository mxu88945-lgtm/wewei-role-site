import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { messageThemeLayout } from './chatThemeLayout'

const css = readFileSync(new URL('./theme-creamink.css', import.meta.url), 'utf8')
const app = readFileSync(new URL('./App.tsx', import.meta.url), 'utf8')

describe('v427 奶油墨绿', () => {
  it('registered for 长剧情 and accepted for persona windows', () => {
    expect(app).toContain("{ id: 'creamink', name: '奶油墨绿', mode: 'creamink'")
    expect(app).toContain("chatTheme === 'creamink' || chatTheme === 'greynote' || chatTheme === 'frostnote') ? chatTheme : null")
    expect(readFileSync(new URL('./main.tsx', import.meta.url), 'utf8')).toContain("import './theme-creamink.css'")
    expect(readFileSync(new URL('./personaAppearance.ts', import.meta.url), 'utf8')).toContain("'rosearcana', 'creamink'].includes")
  })
  it('persona window uses the same archive layout as 长剧情', () => {
    const look = messageThemeLayout('creamink', 'bubble', 'assistant')
    expect(look.archive).toBe('creamink')
    expect(look.layout).toBe('flat')
    expect(look.rowClass).toContain('archive-row archive-creamink')
  })
  it('cream paper, ink-green dialogue, 23px name, no backdrop-filter, no overflow clipping', () => {
    expect(css).toContain('background: #f6f1e7')
    expect(css).toContain('color: var(--chat-quote-color,#2d5640)')
    expect(css).toContain('calc(23px * var(--ui-font-scale, 1))')
    expect(css).not.toMatch(/backdrop-filter\s*:/)
    expect(css).not.toContain('overflow: hidden;\n')
  })
})
