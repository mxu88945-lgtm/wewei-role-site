import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createApiChannel } from './apiChannels'
import { copilotEnterSends, copilotFullBox } from './workshopCopilotLayout'
import { initialWorkshopChannelId, readWorkshopModel, saveWorkshopChannelId, saveWorkshopModel, workshopEffectiveChannel, WORKSHOP_CHANNEL_KEY } from './workshopApiChoice'
import { saveCachedModels } from './modelListCache'
import WorkshopApiPicker from './WorkshopApiPicker'
import WorkshopCopilotComposer from './WorkshopCopilotComposer'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => { store.set(key, value) },
  removeItem: (key: string) => { store.delete(key) },
})

const workshopSource = readFileSync(new URL('./CharacterWorkshop.tsx', import.meta.url), 'utf8')
const composerSource = readFileSync(new URL('./WorkshopCopilotComposer.tsx', import.meta.url), 'utf8')
const viewportSource = readFileSync(new URL('./useCopilotFullViewport.ts', import.meta.url), 'utf8')
const css = readFileSync(new URL('./character-workshop.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const rule = (selector: string) => {
  const index = css.indexOf(`${selector} {`)
  expect(index, selector).toBeGreaterThanOrEqual(0)
  return css.slice(index, css.indexOf('}', index))
}

describe('v366 工坊助手大窗口：输入框钉在键盘（含 ∧∨✓ 辅助栏）正上方', () => {
  it('大窗口高度/位置取 visualViewport 的 height / offsetTop，键盘开着时可见高度已扣掉键盘和辅助栏', () => {
    // iPhone 15：整窗 852，键盘 + 辅助栏约 380 → 可见 472，页面被 iOS 推上去 120
    expect(copilotFullBox({ height: 472, offsetTop: 120 }, 852)).toEqual({ top: 120, height: 472, keyboard: true })
    expect(copilotFullBox({ height: 852, offsetTop: 0 }, 852)).toEqual({ top: 0, height: 852, keyboard: false })
    expect(copilotFullBox({ height: 471.6, offsetTop: -3 }, 852)).toEqual({ top: 0, height: 472, keyboard: true })
    expect(copilotFullBox(null, 852)).toBeNull()
  })

  it('组件把 top/height 写成内联样式，hook 监听 visualViewport 的 resize 与 scroll，不用 100vh', () => {
    expect(workshopSource).toMatch(/top: `\$\{copilotFullBox\.top\}px`, height: `\$\{copilotFullBox\.height\}px`/)
    expect(viewportSource).toContain("vv.addEventListener('resize', schedule)")
    expect(viewportSource).toContain("vv.addEventListener('scroll', schedule)")
    const full = rule('.workshop-copilot.copilot-full')
    expect(full).toContain('position: fixed')
    expect(full).toContain('flex-direction: column')
    expect(full).not.toMatch(/100vh/)
  })

  it('消息列表 flex:1 可收缩，输入区等其他块 flex:none 不被压', () => {
    expect(rule('.workshop-copilot.copilot-full > *')).toContain('flex: 0 0 auto')
    const chat = rule('.workshop-copilot.copilot-full > .copilot-chat')
    expect(chat).toContain('flex: 1 1 auto')
    expect(chat).toContain('min-height: 0')
    expect(chat).toContain('max-height: none')
    expect(rule('.workshop-copilot.copilot-full .copilot-composer textarea')).toContain('max-height: 120px')
  })

  it('不再用 scrollIntoView 滚到最新消息（会带着整页一起滚，把输入框挤到键盘下）', () => {
    expect(workshopSource).not.toMatch(/copilotEndRef\.current\?\.scrollIntoView/)
    expect(workshopSource).toContain('list.scrollTop = list.scrollHeight')
  })

  it('有放大/收起按钮，窄屏点输入框自动进入大窗口', () => {
    expect(workshopSource).toContain("copilotFull ? '收起' : '⤢ 放大'")
    expect(workshopSource).toContain('onFocus={onComposerFocus}')
    expect(workshopSource).toContain('shouldAutoExpandCopilot()')
  })

  it('大窗口开着时页面其余部分不参与排版', () => {
    expect(css).toContain('.workshop-page.copilot-full-open .workshop-stack > :not(.workshop-copilot) { display: none; }')
  })
})

describe('v366 打字不重绘整个工坊', () => {
  it('输入框文字不放在 CharacterWorkshop 的 state 里', () => {
    expect(workshopSource).not.toMatch(/useState\([^)]*\)[^\n]*copilotInput|\[copilotInput, setCopilotInput\]/)
    expect(workshopSource).toContain('<WorkshopCopilotComposer ref={composerRef}')
    expect(composerSource).toMatch(/memo\(forwardRef/)
  })
  it('实时预览是 memo 组件', () => {
    expect(readFileSync(new URL('./WorkshopPreview.tsx', import.meta.url), 'utf8')).toContain('export default memo(WorkshopPreview)')
  })
})

describe('v366 回车键', () => {
  it('手机上回车永远换行，只有发送按钮发', () => {
    expect(copilotEnterSends({ key: 'Enter' }, true)).toBe(false)
    expect(copilotEnterSends({ key: 'Enter', shiftKey: false }, true)).toBe(false)
  })
  it('中文输入法选词的回车永远不发送', () => {
    expect(copilotEnterSends({ key: 'Enter', isComposing: true }, false)).toBe(false)
    expect(copilotEnterSends({ key: 'Enter', keyCode: 229 }, false)).toBe(false)
  })
  it('电脑上 Enter 发送、Shift+Enter 换行', () => {
    expect(copilotEnterSends({ key: 'Enter' }, false)).toBe(true)
    expect(copilotEnterSends({ key: 'Enter', shiftKey: true }, false)).toBe(false)
    expect(copilotEnterSends({ key: 'a' }, false)).toBe(false)
  })
  it('输入框带 enterkeyhint', () => {
    const html = renderToStaticMarkup(<WorkshopCopilotComposer placeholder="先聊角色构想" disabled={false} thinking={false} imageBusy={false} imageCount={0} onSend={() => {}} onStop={() => {}} onPickImage={() => {}} />)
    expect(html).toMatch(/enterKeyHint="(enter|send)"|enterkeyhint="(enter|send)"/i)
    // v397：圆形「＋」（图片 / 文件）+ 小圆箭头发送
    expect(html).toContain('copilot-plus')
    expect(html).toContain('aria-label="发送"')
  })
})

describe('v366 工坊渠道 + 拉取模型', () => {
  beforeEach(() => store.clear())
  const a = { ...createApiChannel(1, { modelName: 'gemini-3-8-flash' }), id: 'a', name: '哈基米' }
  const b = { ...createApiChannel(2, { modelName: 'claude-x' }), id: 'b', name: '另一个' }

  it('没在工坊里换过渠道 = 以前的行为（跟随默认渠道）；换过就记住', () => {
    expect(initialWorkshopChannelId([a, b], 'b')).toBe('b')
    expect(initialWorkshopChannelId([a, b], 'gone')).toBe('a')
    saveWorkshopChannelId('a')
    expect(store.get(WORKSHOP_CHANNEL_KEY)).toBe('a')
    expect(initialWorkshopChannelId([a, b], 'b')).toBe('a')
    store.set(WORKSHOP_CHANNEL_KEY, 'deleted')
    expect(initialWorkshopChannelId([a, b], 'b')).toBe('b')
  })

  it('按渠道记住工坊单独选的模型；没选就用渠道自带模型，不改渠道本身', () => {
    expect(readWorkshopModel('a')).toBe('')
    expect(workshopEffectiveChannel(a, '')).toBe(a)
    saveWorkshopModel('a', 'gemini-3-pro')
    expect(readWorkshopModel('a')).toBe('gemini-3-pro')
    expect(readWorkshopModel('b')).toBe('')
    const effective = workshopEffectiveChannel(a, readWorkshopModel('a'))
    expect(effective?.modelName).toBe('gemini-3-pro')
    expect(effective?.baseUrl).toBe(a.baseUrl)
    expect(a.modelName).toBe('gemini-3-8-flash')
    saveWorkshopModel('a', '')
    expect(readWorkshopModel('a')).toBe('')
  })

  it('选择器有「拉取模型」按钮，带出该渠道缓存的模型列表和「渠道自带」选项', () => {
    saveCachedModels('a', [{ id: 'gemini-3-pro' }, { id: 'gemini-3-8-flash' }])
    const html = renderToStaticMarkup(<WorkshopApiPicker channels={[a, b]} channelId="a" pickedModel="gemini-3-pro" onChannelChange={() => {}} onModelChange={() => {}} />)
    expect(html).toContain('生成所用渠道')
    expect(html).toContain('拉取模型')
    expect(html).toContain('渠道自带：gemini-3-8-flash')
    expect(html).toContain('>gemini-3-pro</option>')
  })

  it('表单和助手徽章用的是同一个选择器、同一份状态，不是两套设置', () => {
    const uses = workshopSource.match(/<WorkshopApiPicker [^>]*channelId=\{baseChannel\?\.id \|\| ''\} pickedModel=\{pickedModel\} onChannelChange=\{setChannelId\} onModelChange=\{setPickedModel\}/g) || []
    expect(uses.length).toBe(3) // v395：工坊抽屉「模型与渠道」也是同一个
    expect(workshopSource).toContain('setApiPickerOpen((open) => !open)')
    expect(workshopSource).toContain('workshopEffectiveChannel(baseChannel, pickedModel)')
  })
})
