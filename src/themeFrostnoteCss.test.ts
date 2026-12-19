import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { messageThemeLayout } from './chatThemeLayout'
import { themeWallpaperKey, themeWallpaperWithFallback, normalizeWallpaper } from './chatWallpaper'
import { normalizePersonaAppearance, personaWallpaper } from './personaAppearance'

const file = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8')
const frost = file('theme-frostnote.css')
const grey = file('theme-greynote.css')
const main = file('main.tsx')
const app = file('App.tsx')
const heading = file('ArchiveHeading.tsx')
const content = file('MessageContent.tsx')
/** Innermost `selector { body }` pairs, so an @supports wrapper is never mistaken for a rule. */
const rules = [...frost.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match) => `${match[1].trim()} {${match[2]}`)

describe('v367 磨砂信笺 (frostnote): 浅灰信笺不动', () => {
  it('keeps theme-greynote.css byte-identical and never targets greynote', () => {
    expect(createHash('sha256').update(grey).digest('hex')).toBe('46f72968d2fd8405e2d78c7778ac379902ddebc68988c34c7a6e0b69eaaffe90')
    expect(grey).not.toContain('frostnote')
    expect(frost.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/greynote/)
    expect(app).toContain("{ id: 'greynote', name: '浅灰信笺', mode: 'greynote', baseColor: '#f1f1f0', textColor: '#3a3836', narrationColor: '#8f8c89', quoteColor: '#3a6482', frost: .5 },")
  })
})

describe('v367 磨砂信笺 is a selectable archive theme in the main chat', () => {
  it('is in the theme library once, imported, and wired as an archive theme with its own heading subline', () => {
    expect(app.match(/\{ id: 'frostnote', name: '磨砂信笺', mode: 'frostnote'/g)?.length).toBe(1)
    expect(main).toContain("import './theme-greynote.css'\nimport './theme-frostnote.css'")
    expect(messageThemeLayout('frostnote', 'bubble').archive).toBe('frostnote')
    expect(messageThemeLayout('frostnote', 'bubble', 'user').rowClass).toContain('archive-row archive-frostnote')
    expect(app).toContain("chatTheme === 'greynote' || chatTheme === 'frostnote') ? chatTheme : null")
    expect(heading).toContain("(theme === 'greynote' || theme === 'frostnote') && <small>{user ? 'à toi' : 'pour toi'}</small>")
    // 富文本卡（iframe）里的对白也是浅灰蓝小泡。
    expect(content).toContain("if (paper === 'frostnote' && !raw)")
    expect(content).toMatch(/paper === 'frostnote'[\s\S]{0,1500}background:rgba\(225,232,245,\.45\)!important/)
  })

  it('covers every view the archive themes cover: 主聊天 / 长剧情 (same chat page, single + group) and 人格窗口', () => {
    // 主聊天和长剧情是同一个 chat-page：除了小手机，档案主题都生效（和浅灰信笺同一个判断）。
    expect(app).toMatch(/const archiveTheme = activeConversation\?\.phone \? null : chatTheme === 'pudding' \? 'pudding' : \([^)]*chatTheme === 'frostnote'\) \? chatTheme : null/)
    // 人格窗口：主题库里能选（不过滤），存得住，消息走同一套 messageThemeLayout。
    expect(app).toContain('appearanceControls={{ values: displayAppearance, themes: allThemes,')
    const stored = normalizePersonaAppearance({ theme: { id: 'frostnote', name: '磨砂信笺', mode: 'frostnote', baseColor: '#eeefef', textColor: '#33312f', narrationColor: '#6f6c69', quoteColor: '#3a6482' } })
    expect(stored?.theme?.mode).toBe('frostnote')
    expect(file('PersonaWindowPage.tsx')).toContain('messageThemeLayout(props.themeMode')
    // 输入框磨砂的选择器同时命中主聊天和人格窗口（.chat-page.persona-window-page），不命中小手机。
    expect(frost).toContain('.theme-frostnote .chat-page:not(.phone-chat) .composer {')
  })
})

describe('v367 磨砂信笺 look', () => {
  it('letter card: near-opaque .92 fallback first, then .70 white + 24px blur under @supports (v368)', () => {
    expect(frost).toMatch(/\.theme-frostnote \.archive-frostnote \.archive-body \{[^}]*border: 1px solid rgba\(255,255,255,\.7\);[^}]*background: rgba\(255,255,255,\.92\);[^}]*box-shadow: 0 10px 28px rgba\(30,34,42,\.16\)/)
    expect(frost).toMatch(/@supports \(\(-webkit-backdrop-filter: blur\(1px\)\) or \(backdrop-filter: blur\(1px\)\)\) \{\s*\/\* autoprefixer: off \*\/\s*\.theme-frostnote \.archive-frostnote \.archive-body \{ background: rgba\(255,255,255,\.7\); -webkit-backdrop-filter: blur\(24px\) saturate\(1\.25\); backdrop-filter: blur\(24px\) saturate\(1\.25\); \}/)
    expect(frost).toContain("content: 'Mon Chéri'")
    expect(frost).toContain(".archive-frostnote.user .archive-body::before { content: 'Réponse'; }")
    expect(frost).toContain('.theme-frostnote .archive-frostnote .archive-body :is(.message-narration,.chat-narration,em) { color: var(--chat-narration-color,#6f6c69)')
  })

  it('quotes are translucent blue-grey pills, one per line, with no blur of their own', () => {
    const quote = rules.find((rule) => rule.startsWith('.theme-frostnote .archive-frostnote .archive-body :is(.message-quote,.chat-quote)'))
    expect(quote).toBeTruthy()
    expect(quote).toContain('display: inline;')
    expect(quote).toContain('border: 1px solid rgba(255,255,255,.55);')
    expect(quote).toContain('border-radius: 10px;')
    expect(quote).toContain('background: rgba(225,232,245,.45);')
    expect(quote).toContain('box-decoration-break: clone; -webkit-box-decoration-break: clone;')
    expect(quote).toContain('color: var(--chat-quote-color,#3a6482)')
    expect(quote).not.toMatch(/backdrop-filter/)
    expect(app).toContain("quoteColor: '#3a6482', frost: .5 },\n  { id: 'warmtea'")
  })

  it('user letter is cooler frost, on the right, and shrinks to its text', () => {
    expect(frost).toContain('.theme-frostnote .archive-frostnote.user .archive-body { background: rgba(244,246,250,.68); }')
    expect(frost).toContain('.archive-frostnote.user .archive-heading { flex-direction: row-reverse; }')
    expect(frost).toMatch(/\.archive-frostnote\.user \.archive-body \{ width: fit-content; min-width: 190px;/)
  })

  it('blur only on the letter cards and the chat composer (not 小手机 / workshop)', () => {
    const blurred = rules.filter((rule) => /backdrop-filter:/.test(rule))
    expect(blurred.length).toBeGreaterThan(0)
    for (const rule of blurred) expect(rule).toMatch(/\.archive-frostnote \.archive-body \{|\.chat-page:not\(\.phone-chat\) \.composer \{/)
    expect(frost).toMatch(/\.theme-frostnote \.chat-page:not\(\.phone-chat\) \.composer \{ background: rgba\(255,255,255,\.78\); -webkit-backdrop-filter: blur\(24px\) saturate\(1\.25\); backdrop-filter: blur\(24px\) saturate\(1\.25\); \}/)
    expect(frost.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/copilot-composer \{|workshop/)
    // 深色壁纸会把输入框字改白；磨砂输入框是浅色，要改回深字。
    expect(frost).toContain('.phone-canvas.theme-frostnote.has-wallpaper.wallpaper-dark .chat-page:not(.phone-chat) .composer:not(.copilot-composer) textarea { color: #33312f !important;')
    expect(frost).not.toMatch(/url\(|animation/)
  })
})

describe('v367 磨砂信笺 borrows the 浅灰信笺 wallpaper read-only until it has its own', () => {
  const photo = normalizeWallpaper({ enabled: true, source: 'image', image: 'data:image/png;base64,AAAA' })
  it('falls back to greynote only for frostnote and only while frostnote has none', () => {
    const wallpapers = { [themeWallpaperKey('greynote')]: photo }
    expect(themeWallpaperWithFallback(wallpapers, themeWallpaperKey('frostnote'))).toBe(photo)
    expect(themeWallpaperWithFallback(wallpapers, themeWallpaperKey('mist'))).toBeUndefined()
    const own = normalizeWallpaper({ enabled: false })
    expect(themeWallpaperWithFallback({ ...wallpapers, [themeWallpaperKey('frostnote')]: own }, themeWallpaperKey('frostnote'))).toBe(own)
    expect(app).toContain('normalizeWallpaper(themeWallpaperWithFallback(chatWallpapers, wallpaperKey), chatBaseColor)')
  })
  it('人格窗口 with no wallpaper of its own also borrows it', () => {
    const wallpapers = { [themeWallpaperKey('greynote')]: photo }
    expect(personaWallpaper(wallpapers, 'p1', 'frostnote', '#eeefef').image).toBe(photo.image)
    expect(personaWallpaper(wallpapers, 'p1', 'mist', '#eeefef').image).not.toBe(photo.image)
  })
})

describe('v368 磨砂信笺 really frosts on iPhone', () => {
  it('v369: the wallpaper itself is NOT force-blurred any more (only her own settings blur it)', () => {
    const rules = frost.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(rules).not.toMatch(/wallpaper-image[^{]*\{[^}]*filter/)
    expect(rules).not.toMatch(/wallpaper-layers[^{]*\{[^}]*filter/)
    expect(rules).not.toContain('scale(1.06)')
  })
  it('v369: with the canvas copy ready, cards and composer paint the pre-blurred wallpaper themselves, no backdrop-filter', () => {
    for (const selector of ['.phone-canvas.theme-frostnote.frost-canvas .archive-frostnote.user .archive-body {', '.phone-canvas.theme-frostnote.frost-canvas .chat-page:not(.phone-chat) .composer {']) {
      const line = frost.split('\n').find((item) => item.startsWith(selector) && item.includes('var(--frost-img)'))
      expect(line, selector).toBeTruthy()
      expect(line!).toMatch(/var\(--frost-img\) var\(--frost-x,0px\) var\(--frost-y,0px\) \/ var\(--frost-w,100vw\) var\(--frost-h,100vh\) no-repeat border-box/)
      expect(line!).toMatch(/linear-gradient\(rgba\(2\d\d,2\d\d,2\d\d,\.(6[2-9]|70?)\)/)
    }
    expect(frost).toMatch(/\.frost-canvas \.chat-page:not\(\.phone-chat\) \.composer \{ -webkit-backdrop-filter: none; backdrop-filter: none; background: linear-gradient\(rgba\(255,255,255,\.66\)/)
  })
  it('every frosted background has a near-opaque (≥ .9) fallback outside @supports, and no thin translucent fallback', () => {
    const outside = frost.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@supports[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '').replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '')
    for (const selector of ['.theme-frostnote .archive-frostnote .archive-body {', '.theme-frostnote .archive-frostnote.user .archive-body {', '.theme-frostnote .chat-page:not(.phone-chat) .composer {']) {
      const rule = outside.split('\n').find((line) => line.startsWith(selector) && /background:/.test(line))
      expect(rule, selector).toBeTruthy()
      expect(rule!).toMatch(/background: rgba\(2\d\d,2\d\d,2\d\d,\.9\d?\)/)
      expect(rule!).not.toMatch(/backdrop-filter/)
    }
  })
  it('each @supports block opts out of autoprefixer so the -webkit- half of the condition survives the build', () => {
    const blocks = frost.match(/^@supports[^{]*\{[\s\S]*?\n\}/gm) || []
    expect(blocks.length).toBe(3)
    for (const block of blocks) expect(block).toContain('/* autoprefixer: off */')
  })
  it('system "reduce transparency" gets near-opaque cards and composer', () => {
    expect(frost).toMatch(/@media \(prefers-reduced-transparency: reduce\) \{[\s\S]*?\.archive-body, \.theme-frostnote \.chat-page:not\(\.phone-chat\) \.composer \{ background: rgba\(255,255,255,\.92\); \}/)
  })
})
