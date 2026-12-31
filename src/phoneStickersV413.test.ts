import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PHONE_NOTO, matchNoto, phoneStickerNote, pickSticker, splitStickerSegments, stickerKeepsOriginal, stickerNameFromFile, stickerPreviewText, stickerToken, normalizeStickerList, type PhoneStickerItem } from './phoneStickers'
import { cleanPhoneOutput, phonePromptHistory } from './phoneGroup'
import { sanitizeAssistantOutput } from './outputSanitizer'
import { DURABLE_KEYS } from './backupStore'

const app = readFileSync('src/App.tsx', 'utf8')
const panel = readFileSync('src/PhoneStickerPanel.tsx', 'utf8')
const css = readFileSync('src/phone-wechat.css', 'utf8')
const fav = (id: string, name: string): PhoneStickerItem => ({ id, name, dataUrl: 'data:image/gif;base64,R0lGOD', ts: 1 })

describe('v413 他发的 [表情:x]', () => {
  it('单独拆成表情段，前后文字照旧；照抄的「（发了一个表情：哼）」也认', () => {
    expect(splitStickerSegments('你又来了\n[表情:弹脑门]\n下次不许')).toEqual([{ kind: 'text', text: '你又来了\n' }, { kind: 'sticker', name: '弹脑门' }, { kind: 'text', text: '\n下次不许' }])
    expect(splitStickerSegments('（发了一个表情：哼）')).toEqual([{ kind: 'sticker', name: '哼' }])
    expect(splitStickerSegments('［表情：摸摸头］')).toEqual([{ kind: 'sticker', name: '摸摸头' }])
    expect(splitStickerSegments('没有表情')).toEqual([{ kind: 'text', text: '没有表情' }])
  })
  it('清理和历史都不会剥掉表情标记', () => {
    const text = '你又来了\n[表情:弹脑门]\n[心声:想她]'
    expect(cleanPhoneOutput(sanitizeAssistantOutput(text))).toBe('你又来了\n[表情:弹脑门]')
    const history = phonePromptHistory([{ id: 1, role: 'assistant', text, characterId: 'a' }], 10)
    expect(history[0].text).toContain('[表情:弹脑门]')
  })
  it('挑表情：她库里同名 → 相近 → 内置相近 → 库里固定一张 → 内置固定一张', () => {
    const list = [fav('a', '摸摸头'), fav('b', '哼唧')]
    expect(pickSticker('摸摸头', list)).toEqual({ name: '摸摸头', favId: 'a' })
    expect(pickSticker('哼', list)).toEqual({ name: '哼唧', favId: 'b' })
    expect(pickSticker('笑哭', []).noto).toBe(matchNoto('笑哭')?.[0])
    const one = pickSticker('弹脑门', list)
    expect(one.favId && ['a', 'b'].includes(one.favId)).toBe(true)
    expect(pickSticker('弹脑门', list)).toEqual(one)
    expect(pickSticker('弹脑门', []).noto).toBeTruthy()
  })
})

describe('v413 她的表情库', () => {
  it('大小：动图 ≤3MB 原样、小 png 原样、其余压静图', () => {
    expect(stickerKeepsOriginal({ type: 'image/gif', size: 2_000_000 } as Blob)).toBe(true)
    expect(stickerKeepsOriginal({ type: 'image/gif', size: 4_000_000 } as Blob)).toBe(false)
    expect(stickerKeepsOriginal({ type: 'image/png', size: 300_000 } as Blob)).toBe(true)
    expect(stickerKeepsOriginal({ type: 'image/jpeg', size: 100_000 } as Blob)).toBe(false)
  })
  it('名字、标记、预览', () => {
    expect(stickerNameFromFile({ name: 'IMG_3034.GIF' }, 2)).toBe('表情3')
    expect(stickerNameFromFile({ name: '摸摸头.gif' }, 0)).toBe('摸摸头')
    expect(stickerToken('摸摸头')).toBe('[表情:摸摸头]')
    expect(stickerPreviewText('[表情:摸摸头]')).toBe('[动画表情]')
    expect(normalizeStickerList([fav('a', 'x'), { id: 'b', dataUrl: 'https://x' }, null])).toHaveLength(1)
  })
  it('进完整备份，按 durable 恢复', () => {
    expect(DURABLE_KEYS.has('weijing.phoneStickers')).toBe(true)
  })
  it('提示词短、只列她起过名字的和内置的', () => {
    const note = phoneStickerNote([fav('a', '摸摸头'), fav('b', '表情3')])
    expect(note).toContain('[表情:名字]')
    expect(note).toContain('摸摸头')
    expect(note).not.toContain('表情3')
    expect(note).toContain(PHONE_NOTO[0][1])
    expect(note.length).toBeLessThan(400)
  })
})

describe('v413 接线', () => {
  it('😊 面板是表情库；粘贴进输入框直接当表情发（v498 起不再弹选择单）；每轮带表情提示', () => {
    expect(app).toContain('<PhoneStickerPanel')
    expect(app).toContain('onPaste={onPhoneComposerPaste}')
    expect(app).not.toContain('<PhonePasteSheet')
    expect(app).toContain('phoneStickerNote(phoneStickerLoad.current.list)')
    expect(app).toContain('...stickerField')
    expect(app).toContain('splitStickerSegments(displayText)')
  })
  it('文件选择不带 accept，浮层不用裸 header，消息区没有 backdrop-filter', () => {
    expect(panel).toContain('type="file"')
    expect(panel).not.toMatch(/accept=/)
    expect(panel).not.toMatch(/<header/)
    const added = css.slice(css.indexOf('v413'))
    expect(added).not.toMatch(/backdrop-filter\s*:\s*(?!none)/)
  })
})
