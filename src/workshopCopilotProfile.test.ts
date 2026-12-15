import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildWorkshopCopilotPrompt, buildWorkshopCopilotProfilePrompt, createEmptyCharacterWorkshopDraft } from './characterWorkshop'

describe('v383 工坊助手跨卡长期记忆', () => {
  it('injects the profile into every copilot prompt', () => {
    const prompt = buildWorkshopCopilotPrompt({ draft: createEmptyCharacterWorkshopDraft(), request: '你好', messages: [], profile: '喜欢淡紫' })
    expect(prompt).toContain('喜欢淡紫')
  })
  it('profile prompt keeps the old memory and the session', () => {
    const prompt = buildWorkshopCopilotProfilePrompt({ previousProfile: '旧：喜欢玫瑰粉', messages: [{ role: 'user', content: '状态栏要简洁' } as never], draftName: '顾祁砚' })
    expect(prompt).toContain('旧：喜欢玫瑰粉'); expect(prompt).toContain('状态栏要简洁'); expect(prompt).toContain('顾祁砚')
  })
  it('profile survives clearing: its key is never removed by clear()', () => {
    const src = readFileSync(new URL('./CharacterWorkshop.tsx', import.meta.url), 'utf8')
    expect(src).toContain("const COPILOT_PROFILE_KEY = 'weijing.workshop.copilotProfile'")
    expect(src).not.toMatch(/removeItem\(WORKSHOP_STORAGE_KEY\)[^\n]*COPILOT_PROFILE_KEY/)
  })
})

describe('v383 参考卡', () => {
  it('reference cards carry worldview and worldbook into the copilot prompt', async () => {
    const { buildWorkshopReferenceCards } = await import('./characterWorkshop')
    const refs = buildWorkshopReferenceCards([{ id: 'a', name: '顾祁砚', tagline: '', description: '民国上海，顾家少帅', personality: '', scenario: '', greeting: '', creatorNotes: '', systemPrompt: '', regexScripts: [], libraryGroup: '沪上', characterBook: { name: 'wb', entries: [{ id: 1, keys: ['沈副官'], secondary_keys: [], comment: '沈副官', content: '顾祁砚的副官，沉默寡言', constant: false, selective: false, insertion_order: 0, enabled: true, position: 'before_char', use_regex: false, extensions: {} }] } } as never])
    expect(refs).toContain('民国上海'); expect(refs).toContain('沈副官'); expect(refs).toContain('沪上')
    const prompt = buildWorkshopCopilotPrompt({ draft: createEmptyCharacterWorkshopDraft(), request: '捏沈副官的副卡', messages: [], references: refs })
    expect(prompt).toContain('参考卡（只读资料'); expect(prompt).toContain('顾祁砚的副官')
    expect(buildWorkshopCopilotPrompt({ draft: createEmptyCharacterWorkshopDraft(), request: 'x', messages: [] })).not.toContain('参考卡（只读资料')
  })
})

describe('v385 助手自己翻角色库', () => {
  const card = (id: string, name: string, extra: Record<string, unknown> = {}) => ({ id, name, tagline: '', description: '', personality: '', scenario: '', greeting: '', creatorNotes: '', systemPrompt: '', regexScripts: [], ...extra }) as never
  it('catalog lists every card and the prompt teaches readCards', async () => {
    const { buildWorkshopLibraryCatalog } = await import('./characterWorkshop')
    const catalog = buildWorkshopLibraryCatalog([card('a', '顾祁砚', { libraryGroup: '沪上', tagline: '民国少帅' }), card('b', '谢聿衡')])
    expect(catalog).toContain('顾祁砚｜故事：沪上｜民国少帅'); expect(catalog).toContain('谢聿衡')
    const prompt = buildWorkshopCopilotPrompt({ draft: createEmptyCharacterWorkshopDraft(), request: '沈副官是谁', messages: [], library: catalog })
    expect(prompt).toContain('readCards'); expect(prompt).toContain('角色库目录')
    expect(buildWorkshopCopilotPrompt({ draft: createEmptyCharacterWorkshopDraft(), request: 'x', messages: [] })).not.toContain('角色库目录')
  })
  it('parses readCards and finds cards by name, story, and worldbook text', async () => {
    const { parseWorkshopCopilotResponse, searchWorkshopLibrary } = await import('./characterWorkshop')
    const response = parseWorkshopCopilotResponse('{"reply":"我去翻一下","next":"","readCards":["顾祁砚","沈副官","不存在的人"],"patch":null}')
    expect(response.readCards).toEqual(['顾祁砚', '沈副官', '不存在的人'])
    const cards = [card('a', '顾祁砚', { libraryGroup: '沪上' }), card('b', '谢聿衡', { characterBook: { name: '', entries: [{ id: 1, keys: ['沈副官'], content: '谢家的副官', enabled: true }] } })]
    const found = searchWorkshopLibrary(cards, response.readCards!)
    expect(found.ids).toEqual(['a', 'b']); expect(found.missing).toEqual(['不存在的人'])
    expect(searchWorkshopLibrary(cards, ['沪上']).ids).toEqual(['a'])
    expect(searchWorkshopLibrary(cards, ['顾祁砚的卡']).ids).toEqual(['a'])
  })
})
