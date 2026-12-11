import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./theme-ember.css', import.meta.url), 'utf8')
const app = readFileSync(new URL('./App.tsx', import.meta.url), 'utf8')

describe('v374 焦糖暮色', () => {
  it('registered as a built-in theme and imported', () => {
    expect(app).toContain("{ id: 'ember', name: '焦糖暮色', mode: 'ember'")
    expect(readFileSync(new URL('./main.tsx', import.meta.url), 'utf8')).toContain("import './theme-ember.css'")
    expect(readFileSync(new URL('./personaAppearance.ts', import.meta.url), 'utf8')).toContain("'frostnote', 'ember'].includes")
  })
  it('only darkens the chat canvas and never sets a light colour on the whole canvas', () => {
    expect(css).toContain('.phone-canvas.theme-ember.chat-canvas {')
    expect(css).not.toMatch(/\.phone-canvas\.theme-ember\.chat-canvas\s*\{[^}]*[;{]\s*color:/)
  })
  it('frosts bubbles over a wallpaper on a ::before layer, not on the text box', () => {
    expect(css).toContain('.theme-ember.has-wallpaper :is(.message-content-bubble, .message-flat-body)::before')
    expect(css).toMatch(/::before \{[^}]*backdrop-filter: blur\(18px\)/)
  })
  it('v375: uses the pre-blurred wallpaper copy (frost-canvas) because backdrop-filter does not paint on her iPhone', () => {
    expect(css).toContain('.phone-canvas.theme-ember.frost-canvas :is(.message-content-bubble, .message-flat-body)::before')
    expect(css).toMatch(/frost-canvas[^{]*::before[^{]*\{[^}]*var\(--frost-img\)/)
    const app = readFileSync(new URL('./App.tsx', import.meta.url), 'utf8')
    expect(app).toContain("displayAppearance.theme.mode === 'ember'")
    expect(readFileSync(new URL('./frostBackdrop.ts', import.meta.url), 'utf8')).toContain('.theme-ember .chat-page:not(.phone-chat) .message-flat-body')
  })
})
