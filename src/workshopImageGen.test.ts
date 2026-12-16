import { describe, expect, it } from 'vitest'
import { extractChatImage } from './workshopImageGen'
import { parseWorkshopCopilotResponse } from './characterWorkshop'

describe('v399 工坊生图', () => {
  it('chat 接口回图的几种写法都认', () => {
    expect(extractChatImage({ choices: [{ message: { content: '', images: [{ image_url: { url: 'data:image/png;base64,AAA' } }] } }] })).toBe('data:image/png;base64,AAA')
    expect(extractChatImage({ choices: [{ message: { content: [{ type: 'image_url', image_url: { url: 'https://x/y.png' } }] } }] })).toBe('https://x/y.png')
    expect(extractChatImage({ choices: [{ message: { content: [{ inline_data: { mime_type: 'image/jpeg', data: 'BBB' } }] } }] })).toBe('data:image/jpeg;base64,BBB')
    expect(extractChatImage({ choices: [{ message: { content: '给你 ![img](data:image/png;base64,CCC=) 好了' } }] })).toBe('data:image/png;base64,CCC=')
    expect(extractChatImage({ choices: [{ message: { content: '![a](https://cdn/a.webp)' } }] })).toBe('https://cdn/a.webp')
    expect(extractChatImage({ choices: [{ message: { content: '没有图' } }] })).toBe('')
  })
  it('助手回复里的 drawImage 会被读出来', () => {
    const response = parseWorkshopCopilotResponse('{"reply":"我照卡画一张","drawImage":"半身立绘，黑发","patch":null}')
    expect(response.drawImage).toBe('半身立绘，黑发')
    expect(parseWorkshopCopilotResponse('{"reply":"好","drawImage":""}').drawImage).toBeUndefined()
  })
})

describe('v400.1 两种接口各存各的', () => {
  it('切到聊天出图不带专门接口的地址，切回来还在', async () => {
    const { loadWorkshopImageGen, saveWorkshopImageGen, switchWorkshopImageGenKind } = await import('./workshopImageGen')
    const map = new Map<string, string>()
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v) }, removeItem: (k: string) => { map.delete(k) }, clear: () => map.clear() } })
    const images = { ...loadWorkshopImageGen(), kind: 'images' as const, baseUrl: 'https://a/v1', apiKey: 'ka', model: 'gpt-image-1' }
    saveWorkshopImageGen(images)
    const chat = switchWorkshopImageGenKind(images, 'chat')
    expect(chat.baseUrl).toBe('')
    expect(chat.model).toBe('')
    saveWorkshopImageGen({ ...chat, baseUrl: 'https://g/v1', apiKey: 'kg', model: 'gemini-2.5-flash-image' })
    const back = switchWorkshopImageGenKind(loadWorkshopImageGen(), 'images')
    expect(back).toMatchObject({ baseUrl: 'https://a/v1', model: 'gpt-image-1' })
    expect(switchWorkshopImageGenKind(back, 'chat')).toMatchObject({ baseUrl: 'https://g/v1', model: 'gemini-2.5-flash-image' })
  })
})
