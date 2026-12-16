import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const app = readFileSync(new URL('./App.tsx', import.meta.url), 'utf8')
const workshop = readFileSync(new URL('./CharacterWorkshop.tsx', import.meta.url), 'utf8')
const css = readFileSync(new URL('./character-workshop.css', import.meta.url), 'utf8')
const windowBlock = workshop.slice(workshop.indexOf('if (isWindow) {'), workshop.indexOf("return <div className={`workshop-page"))

describe('v386 AI 工坊助手主页窗口', () => {
  it('Page 类型有 workshop-copilot，主页角色库后面有入口', () => {
    expect(app).toMatch(/type Page = [^\n]*'workshop-copilot'/)
    const home = app.slice(app.indexOf('<div className="home-entrances">'))
    const characters = home.indexOf("navigate('characters')")
    const entry = home.indexOf("navigate('workshop-copilot')")
    expect(entry).toBeGreaterThan(characters)
    expect(home).toContain('<strong>AI 工坊助手</strong><small>聊着做卡、改卡 · 会自己翻角色库</small>')
    expect(app).toContain("workshop: <>")
  })
  it('窗口页渲染同一个 CharacterWorkshop，mode="window"，草稿按钮回原工坊页', () => {
    expect(app).toContain(`{page === 'workshop-copilot' && <CharacterWorkshop mode="window" onOpenDraft={() => navigate('character-workshop')}`)
    expect(workshop).toContain("mode = 'page', onOpenDraft")
    expect(workshop).toContain("mode?: 'page' | 'window'")
  })
  it('窗口里没有放大/收起，也没有表单生成和草稿编辑区', () => {
    expect(windowBlock).toContain('workshop-window')
    expect(windowBlock).not.toContain('放大')
    expect(windowBlock).not.toContain('copilot-full-toggle')
    expect(windowBlock).not.toContain('workshop-generate')
    expect(windowBlock).not.toContain('brief-card')
    expect(windowBlock).toContain('{composerEl}')
    expect(windowBlock).toContain('⋯')
    expect(windowBlock).toContain('草稿·')
  })
  it('两种模式共用同一份 state 和存储键', () => {
    expect(workshop).toContain("const WORKSHOP_STORAGE_KEY = 'weijing.characterWorkshop'")
    expect(workshop.match(/<WorkshopCopilotComposer /g)?.length).toBe(1)
    expect(workshop).toContain("useCopilotFullViewport(copilotFull || mode === 'window')")
    // v395：窗口模式的设置改右侧抽屉，抽屉里用同一份 refPickerBody / 快捷说法
    expect(windowBlock).toContain('<WorkshopCopilotDrawer')
    expect(windowBlock).toContain('refPicker={refPickerBody}')
  })
  it('参考卡选择会从存档读回来', () => {
    expect(workshop).toContain('copilotRefIds: Array.isArray(parsed.copilotRefIds) ? parsed.copilotRefIds : []')
  })
  it('窗口样式：fixed 整屏、消息列表自己滚、安全区', () => {
    expect(css).toMatch(/\.workshop-window \{ position: fixed;[^}]*env\(safe-area-inset-bottom\)/)
    expect(css).toMatch(/\.workshop-window \.copilot-chat\.ww-chat \{ flex: 1 1 auto; min-height: 0;/)
    const block = css.slice(css.indexOf('v386：AI 工坊助手主页窗口'))
    expect(block).not.toMatch(/#fff\b|#ffffff|#000\b|#000000|:\s*white\b|:\s*black\b/i)
  })
})
