import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { collectedSticker, imageFilesFromTransfer, pastedImageSources, stickerToCollect, type PhoneStickerItem } from './phoneStickers'

const app = readFileSync('src/App.tsx', 'utf8')
const fav = (id: string, name: string, dataUrl = `data:image/png;base64,${id}`): PhoneStickerItem => ({ id, name, dataUrl, ts: 1 })
const png = (name = 'a.png', type = 'image/png') => new File([new Uint8Array([1, 2, 3])], name, { type })

describe('v498 粘贴的图直接当表情发', () => {
  it('clipboardData 的 files 和 items 都接，非图片不接', () => {
    expect(imageFilesFromTransfer({ files: [png(), png('b.txt', 'text/plain')] as unknown as FileList, items: [] as unknown as DataTransferItemList })).toHaveLength(1)
    const file = png('x.gif', 'image/gif')
    const items = [{ kind: 'file', type: 'image/gif', getAsFile: () => file }, { kind: 'string', type: 'text/plain', getAsFile: () => null }]
    expect(imageFilesFromTransfer({ files: [] as unknown as FileList, items: items as unknown as DataTransferItemList })).toEqual([file])
    expect(imageFilesFromTransfer(null)).toEqual([])
  })
  it('HTML 里内嵌的 data:/blob: 图也接（输入法插富文本），http 外链不取、同一张不重复', () => {
    const html = '<p><img alt="x" src="data:image/gif;base64,R0lG"><img src=\'blob:https://a/1\'><img src="https://x.com/a.png"><img src="data:image/gif;base64,R0lG"></p>'
    expect(pastedImageSources(html)).toEqual(['data:image/gif;base64,R0lG', 'blob:https://a/1'])
    expect(pastedImageSources('')).toEqual([])
  })
  it('不再弹「当表情 / 当照片」选择单，粘贴、表情面板「粘贴」按钮都走一步直发；beforeinput 也接', () => {
    expect(app).not.toContain('<PhonePasteSheet')
    expect(app).not.toContain('openPhonePaste(')
    expect(app).toContain('onPaste={onPhoneComposerPaste}')
    expect(app).toContain("addEventListener('beforeinput'")
    const paste = app.slice(app.indexOf('const onPhoneComposerPaste'), app.indexOf('const onPhoneComposerBeforeInput'))
    expect(paste).toContain('void sendPastedStickers(files)')
    expect(paste).not.toContain('setDraft')
    const button = app.slice(app.indexOf('const pastePhoneClipboard'), app.indexOf('const onPhoneComposerPaste'))
    expect(button).toContain('sendPastedStickers(files)')
  })
  it('直发走表情那条路：缩图 + 小动图保留 anim，不存收藏；输入框里的字不清（sendMessage 带 stickerSend 时不 setDraft）', () => {
    const send = app.slice(app.indexOf('const sendPastedStickers'), app.indexOf('const filesFromPastedSources'))
    expect(send).toContain('shrinkSticker(file, PASTE_STILL_SIDE, true)')
    expect(send).toContain('PASTE_ANIM_MAX_BYTES')
    expect(send).toContain("sendPhoneStickerRef.current({ name: '表情', ...(animRef ? { animRef } : {}) }, [image], '[表情]')")   // v500：原动图存 weijing.stickerAnims，消息只留 animRef
    expect(send).not.toContain('addPhoneStickers')
    expect(app).toContain("if (!phoneGame && !stickerSend) setDraft('')")
  })
})

describe('v498 长按表情 →「添加」', () => {
  const favs = [fav('s1', '摸摸头')]
  it('粘贴发出的动图存动图，静图存缩图', () => {
    expect(stickerToCollect({ role: 'user', text: '[表情]', sticker: { name: '表情', anim: 'data:image/gif;base64,AAA' }, images: [{ dataUrl: 'data:image/png;base64,still' }] }, favs)).toEqual({ saved: false, dataUrl: 'data:image/gif;base64,AAA' })
    expect(stickerToCollect({ role: 'user', text: '[表情]', sticker: { name: '表情' }, images: [{ dataUrl: 'data:image/png;base64,still' }] }, favs)).toEqual({ saved: false, dataUrl: 'data:image/png;base64,still' })
  })
  it('已在收藏里的（库里那张 / 同一张图 / 角色发的库里表情）显示已添加', () => {
    expect(stickerToCollect({ role: 'user', sticker: { name: '摸摸头', favId: 's1' } }, favs)).toEqual({ saved: true })
    expect(stickerToCollect({ role: 'user', sticker: { name: '表情' }, images: [{ dataUrl: 'data:image/png;base64,s1' }] }, favs)).toEqual({ saved: true })
    expect(stickerToCollect({ role: 'assistant', text: '好啦\n[表情:摸摸头]' }, favs)).toEqual({ saved: true })
  })
  it('普通文字、内置表情、读不到图的不出「添加」', () => {
    expect(stickerToCollect({ role: 'user', text: '你好' }, favs)).toBeNull()
    expect(stickerToCollect({ role: 'user', sticker: { name: '笑哭', noto: '1f602' } }, favs)).toBeNull()
    expect(stickerToCollect({ role: 'assistant', text: '[表情:笑哭]' }, [])).toBeNull()
    expect(stickerToCollect({ role: 'user', sticker: { name: '旧的', favId: 'gone' } }, favs)).toBeNull()
  })
  it('收进库的表情按序号起名、id 是 stk-', () => {
    const item = collectedSticker('data:image/gif;base64,AAA', 4)
    expect(item.name).toBe('表情5')
    expect(item.id).toMatch(/^stk-/)
    expect(item.dataUrl).toBe('data:image/gif;base64,AAA')
  })
  it('菜单接线：添加 / 已添加，toast「已添加表情」，不重复存', () => {
    expect(app).toContain("label: collect.saved ? '已添加' : '添加'")
    const collect = app.slice(app.indexOf('const collectPhoneSticker'), app.indexOf('const collectPhoneSticker') + 600)
    expect(collect).toContain("flashPhoneToast('已添加表情')")
    expect(collect).toContain('box.list.some((item) => item.dataUrl === dataUrl)')
  })
  it('v498 已挪进更早的更新（v499 起）', () => {
    expect(app).toMatch(/UPDATE_HISTORY[^\n]*\n(\s*\["v\d+".*\n)*\s*\["v498"/)   // v500：前面又多了 v499，只要 v498 还在历史里
    expect(app).toContain('["v497"')
  })
})
