import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildWorkshopCopilotPrompt, createEmptyCharacterWorkshopDraft, matchLibraryCardByName, parseWorkshopCopilotResponse } from './characterWorkshop'
import type { Character } from './characterCard'

const card = (id: string, name: string) => ({ id, name } as unknown as Character)

describe('v387 工坊助手直接改原卡', () => {
  it('parses editCard', () => {
    expect(parseWorkshopCopilotResponse('{"reply":"我把谢聿衡的卡调进草稿","next":"","editCard":"谢聿衡","patch":null}').editCard).toBe('谢聿衡')
    expect(parseWorkshopCopilotResponse('{"reply":"好","next":"","patch":null}').editCard).toBeUndefined()
  })
  it('matches a unique same-name library card only', () => {
    expect(matchLibraryCardByName([card('a', '谢聿衡'), card('b', '顾祁砚')], ' 谢聿衡 ')?.id).toBe('a')
    expect(matchLibraryCardByName([card('a', '谢聿衡'), card('b', '谢聿衡')], '谢聿衡')).toBeNull()
    expect(matchLibraryCardByName([card('a', '谢聿衡')], '')).toBeNull()
  })
  it('prompt teaches editCard and says what the draft is bound to', () => {
    const base = { draft: createEmptyCharacterWorkshopDraft(), request: '改开场白', messages: [], library: '谢聿衡｜衡川资本' }
    expect(buildWorkshopCopilotPrompt(base)).toContain('editCard')
    expect(buildWorkshopCopilotPrompt({ ...base, boundCard: '谢聿衡' })).toContain('绑定的是角色库里的原卡「谢聿衡」')
    expect(buildWorkshopCopilotPrompt(base)).toContain('没有绑定角色库里的卡')
  })
  it('UI loads the card into the draft and offers 更新原卡 in the window too', () => {
    const src = readFileSync('src/CharacterWorkshop.tsx', 'utf8')
    expect(src).toContain('response.editCard')
    expect(src).toContain('setBaseCharacter(target)')
    expect(src).toContain('ww-update-original')
    expect(src).toContain('updateOriginalCard')
  })
})
