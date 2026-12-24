import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { messageThemeLayout } from './chatThemeLayout'
import { normalizePersonaAppearance } from './personaAppearance'

const css = readFileSync(new URL('./theme-shanhe.css', import.meta.url), 'utf8')
const app = readFileSync(new URL('./App.tsx', import.meta.url), 'utf8')
const content = readFileSync(new URL('./MessageContent.tsx', import.meta.url), 'utf8')
const rules = css.replace(/\/\*[\s\S]*?\*\//g, '')

describe('v431 山河（照顾祁砚，只有浅色）', () => {
  it('registered for 长剧情 and accepted for persona windows', () => {
    expect(app).toContain("{ id: 'shanhe', name: '山河', mode: 'shanhe', baseColor: '#e6ebed'")
    expect(app).toContain("chatTheme === 'shanhe' ||")
    expect(app).not.toContain("'shanhe-dark'")
    expect(readFileSync(new URL('./main.tsx', import.meta.url), 'utf8')).toContain("import './theme-shanhe.css'")
    const stored = normalizePersonaAppearance({ theme: { id: 'shanhe', name: '山河', mode: 'shanhe', baseColor: '#e6ebed', textColor: '#1f3f4d', narrationColor: '#46636f', quoteColor: '#00709f' } })
    expect(stored?.theme?.mode).toBe('shanhe')
    expect(readFileSync(new URL('./PersonaAppearanceSettings.tsx', import.meta.url), 'utf8')).toContain('data-theme-mode={theme.mode}')
  })
  it('persona window uses the same archive layout as 长剧情', () => {
    const look = messageThemeLayout('shanhe', 'bubble', 'assistant')
    expect(look.archive).toBe('shanhe')
    expect(look.layout).toBe('flat')
    expect(look.rowClass).toContain('archive-row archive-shanhe')
  })
  it('faint dead-tree background with veil, serif font, glass-frame dialogue, dashed 心声', () => {
    expect(css).toContain('url("./theme-shanhe-bg.webp")')
    expect(css).toContain('rgba(230,235,237,.42) 0%')
    expect(css).toContain('"Noto Serif SC", "Songti SC", "STSong", serif')
    expect(css).toContain('--sh-quote-img: url("./theme-shanhe-quote.webp")')
    expect(css).toMatch(/border-image-slice: 60 fill/)
    expect(css).toContain('color: var(--chat-quote-color,#00709f)')
    expect(css).toMatch(/\[data-quote="corner"\] \{[^}]*border: 1px dashed/)
    expect(css).toContain('p.message-quote-solo > .message-quote:not([data-quote="corner"]) { display: inline-block')
    expect(content).toContain("'message-quote-solo'")
  })
  it('theme card preview shows 山河 over the pale branch image', () => {
    expect(css).toContain('url("./theme-shanhe-drawer.webp")')
    expect(css).toContain('content: "山河"')
  })
  it('no backdrop-filter anywhere, 小手机 untouched, wallpaper takes over the background', () => {
    expect(rules).not.toMatch(/backdrop-filter\s*:/)
    expect(rules).toContain(':not(:has(> .chat-page.phone-chat))')
    expect(rules).toContain(':not(.has-wallpaper)')
    expect(rules).toContain('.composer:not(.pwx-composer)')
    expect(rules).not.toContain('overflow: hidden;\n')
  })
})
