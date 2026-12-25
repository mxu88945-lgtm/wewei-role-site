import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('v438 小手机聊天「＋」礼物', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  const gifts = readFileSync('src/PhoneGifts.tsx', 'utf8')
  const packet = readFileSync('src/RedPacket.tsx', 'utf8')
  it('＋ 菜单有礼物，打开后只送进当前聊天', () => {
    expect(app).toContain('aria-label="送礼物"')
    expect(app).toContain('phoneGiftSheetOpen && activeConversation?.phone && <div className="phone-gift-sheet"')
    expect(app).toContain('fixedDestination={activeConversation.phone.dm ? { id: activeConversation.id')
    expect(app).toContain('const direct = conversations.find((entry) => entry.id === destinationId && entry.phone?.dm')
    expect(gifts).toContain('{fixedDestination ? <div className="phone-gift-routes"')
  })
  it('红包和转账能输入到 50000', () => {
    expect(packet).toContain("setTotal(event.target.value.replace(/\\D/g, '').slice(0, 5))")
    expect(packet).toContain("setAmount(event.target.value.replace(/\\D/g, '').slice(0, 5))")
    expect(packet).toContain("setCount(event.target.value.replace(/\\D/g, '').slice(0, 2))")
  })
})
