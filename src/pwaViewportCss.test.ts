import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Vitest strips CSS imports (even ?raw), so read the stylesheets and index.html from disk.
const dir = new URL('./', import.meta.url)
const stylesheets = readdirSync(dir).filter((file) => file.endsWith('.css')).map((file) => readFileSync(new URL(file, dir), 'utf8'))
const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const appSource = readFileSync(new URL('./App.tsx', import.meta.url), 'utf8')
const personaSource = readFileSync(new URL('./PersonaWindowPage.tsx', import.meta.url), 'utf8')
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

describe('iOS standalone app height', () => {
  it('does not size the layout through an inherited or @property --app-h chain', () => {
    // Inherited: every keyboard frame restyled every message node (2ec61d3 fixed that).
    // Non-inherited @property + `inherit`: iOS WebKit did not propagate it, so the chat
    // kept its pre-keyboard height and the composer sat under the keyboard.
    for (const css of stylesheets.map(strip)) {
      expect(css).not.toMatch(/@property\s+--app-h/)
      expect(css).not.toMatch(/--app-h\s*:/)
      expect(css).not.toMatch(/var\(\s*--app-h\b/)
    }
    expect(indexHtml).not.toMatch(/setProperty\(\s*['"]--app-h/)
  })

  it('index.html writes the height inline on exactly the layout boxes', () => {
    expect(indexHtml).toMatch(/querySelectorAll\('\.app-shell, \.phone-canvas, \.composer-expanded-layer, \.metadata-full-page, \.library-sheet-layer, \.message-editor-layer, \.forum-sheet-layer, \.preset-editor-layer, \.persona-drawer-layer, \.wj-lyric-paste-layer, \.pwx-theater-layer, \.pwx-stage-layer'\)/)
    expect(indexHtml).toMatch(/document\.getElementById\('root'\)/)
    expect(indexHtml).toMatch(/box\.style\.height = value/)
    expect(indexHtml).toMatch(/window\.__weijingApplyAppHeight\s*=/)
  })
})

describe('message editor above the iOS keyboard', () => {
  it('pins the edit sheet to the visible area so the save button stays reachable', async () => {
    const { readFileSync } = await import('node:fs')
    const css = readFileSync(new URL('./pwa-fix.css', import.meta.url), 'utf8')
    expect(css).toContain('html[data-standalone] .message-editor-layer { bottom: auto; }')
    expect(css).toContain('html[data-standalone][data-kb] .message-editor-layer { align-items: flex-end;')
  })
})

describe('independent persona window keyboard tail', () => {
  it('uses the measured page-to-composer gap instead of composer height alone', () => {
    const css = readFileSync(new URL('./persona-window.css', import.meta.url), 'utf8')
    expect(css).toContain('var(--persona-scroll-bottom, var(--composer-clearance, 122px))')
  })
})

describe('shared chat keyboard tail', () => {
  it('uses a real tail for the main chat and phone chat instead of padding alone', () => {
    const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8')
    const pwaCss = readFileSync(new URL('./pwa-fix.css', import.meta.url), 'utf8')
    expect(appSource).toContain('className="message-list-tail"')
    expect(css).toContain('.message-list-tail {')
    expect(pwaCss).toContain('The list now owns a real .message-list-tail child')
    expect(pwaCss).not.toContain('padding-bottom: var(--composer-clearance, 122px)')
  })

  it('observes the outer chat page so late iOS height changes re-pin all scopes', () => {
    expect(appSource).toMatch(/const pageObserver = pageElement && typeof ResizeObserver !== 'undefined'/)
    expect(appSource).toContain('pageObserver?.disconnect()')
    expect(personaSource).toMatch(/const pageObserver = pageElement && typeof ResizeObserver !== 'undefined'/)
    expect(personaSource).toContain('pageObserver?.disconnect()')
  })
})

describe('full-page composer entry', () => {
  it('shows the expand button only after a draft needs the long editor', () => {
    expect(appSource).toContain('setComposerCanExpand(fitComposer(textarea))')
    expect(appSource).toMatch(/composerCanExpand\s*&&\s*<button className="composer-expand"/)
  })

  it('keeps the liquid-theme expand button out of the composer grid', () => {
    const css = readFileSync(new URL('./theme-liquid.css', import.meta.url), 'utf8')
    expect(css).toContain('.theme-liquid .composer > :not(.composer-expand)')
    expect(css).toContain('.theme-liquid .composer-expand { position: absolute;')
  })
})

describe('compact chat settings drawer', () => {
  it('uses an 80% right drawer with independently scrollable members and settings', () => {
    const css = readFileSync(new URL('./navigation-shell.css', import.meta.url), 'utf8')
    expect(css).toMatch(/\.right-drawer\s*\{[^}]*width:\s*min\(80vw,\s*420px\)/)
    expect(css).toMatch(/\.right-drawer-scroll\s*\{[^}]*overflow-y:\s*auto/)
    expect(css).toMatch(/\.drawer-member-row\s*\{[^}]*overflow-x:\s*auto/)
  })
})

describe('白笺通讯首页图标', () => {
  it('用八枚专属贴纸替换默认线框图标', () => {
    const css = readFileSync(new URL('./theme-cute-icons.css', import.meta.url), 'utf8')
    expect(css).toContain('.theme-mobile, .theme-warmtea) .home-entrances .home-icon > svg { display: none; }')
    for (const [kind, sticker] of Object.entries({ chat: '💬', persona: '🪞', story: '🎬', characters: '🧸', group: '🫧', phone: '📱', import: '💌', settings: '✨' })) {
      expect(css).toContain(`.theme-mobile [data-home-icon="${kind}"] { --home-sticker: '${sticker}'; }`)
    }
  })
})
