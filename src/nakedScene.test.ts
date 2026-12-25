import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import MessageContent from './MessageContent'
import { normalizeStoredCharacter } from './characterCard'
import { ensureWorkshopDisplayRegexScripts } from './characterWorkshop'
import { wrapNakedSceneHeader } from './nakedScene'
import { applyRegexScripts } from './regexEngine'

const scripts = ensureWorkshopDisplayRegexScripts([])
const BODY = '他把外套搭在椅背上。\n\n“还没睡？”'
const NAKED = '时间：一月十日，深夜十二点过八分\n地点：衡川医院十九层会诊室外\n环境：走廊只剩一排应急灯'

describe('v434 naked scene header', () => {
  it('wraps a leading 时间/地点/环境 block when the card has a scene regex', () => {
    expect(wrapNakedSceneHeader(`${NAKED}\n\n${BODY}`, scripts)).toBe(`<scene>${NAKED}</scene>\n\n${BODY}`)
    expect(wrapNakedSceneHeader(`⏰ 时间：23:48\n🏙️ 地点：A市\n${BODY}`, scripts)).toBe(`<scene>⏰ 时间：23:48\n🏙️ 地点：A市</scene>\n\n${BODY}`)
  })

  it('leaves everything else alone', () => {
    expect(wrapNakedSceneHeader(`${NAKED}\n\n${BODY}`, [])).toBeNull()
    expect(wrapNakedSceneHeader(`<scene>${NAKED}</scene>\n\n${BODY}`, scripts)).toBeNull()
    expect(wrapNakedSceneHeader(`时间：深夜\n\n${BODY}`, scripts)).toBeNull()
    expect(wrapNakedSceneHeader(`${BODY}\n\n${NAKED}`, scripts)).toBeNull()
    expect(wrapNakedSceneHeader(`时间：深夜\n\n地点：医院\n${BODY}`, scripts)).toBeNull()
    expect(wrapNakedSceneHeader(`他说：时间不多了。\n地点：天台\n${BODY}`, scripts)).toBeNull()
  })

  it('the default workshop scene regex eats the wrapped header', () => {
    const character = normalizeStoredCharacter({ id: 'naked-test', name: '陈述安', regexScripts: scripts })
    const out = applyRegexScripts(wrapNakedSceneHeader(`${NAKED}\n\n${BODY}`, scripts)!, scripts, character, '用户', 2, 'display')
    expect(out).toContain('weijing-workshop-scene')
    expect(out).toContain('一月十日，深夜十二点过八分')
    expect(out).not.toMatch(/<\s*\/?\s*scene\b/i)
    expect(out).toContain(BODY)
  })

  it('plain replies without scene lines render byte for byte the same', () => {
    const character = normalizeStoredCharacter({ id: 'naked-test', name: '陈述安', regexScripts: scripts })
    const html = renderToStaticMarkup(createElement(MessageContent, { text: BODY, role: 'assistant', character, userName: '用户', noStatus: true }))
    expect(html).toContain('还没睡？')
    expect(html).not.toContain('weijing-workshop-scene')
  })
})
