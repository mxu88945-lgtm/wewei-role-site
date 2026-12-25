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
  it('红包和转账能输入到 100000', () => {
    expect(packet).toContain("setTotal(event.target.value.replace(/\\D/g, '').slice(0, 6))")
    expect(packet).toContain("setAmount(event.target.value.replace(/\\D/g, '').slice(0, 6))")
    expect(packet).toContain("setCount(event.target.value.replace(/\\D/g, '').slice(0, 2))")
  })
})

import { PHONE_GIFT_CATALOG, parsePhoneGiftLine, phoneGiftMessage, makeDiyGift } from './phoneGifts'
describe('v439 聊天礼物卡', () => {
  it('图鉴礼物解析出图案、描述、附言', () => {
    const item = PHONE_GIFT_CATALOG[0]
    const info = parsePhoneGiftLine(phoneGiftMessage('周惟惟', '虞山行', item, '今晚去兜风吧～'))
    expect(info?.name).toBe(item.name)
    expect(info?.icon).toBe(item.icon)
    expect(info?.toName).toBe('虞山行')
    expect(info?.subtitle).toBe(item.subtitle)
    expect(info?.note).toBe('今晚去兜风吧～')
  })
  it('自制礼物从礼物记录里找图案，普通文字不解析', () => {
    const diy = makeDiyGift('小狗玩偶', '', '🐶')
    const info = parsePhoneGiftLine(phoneGiftMessage('周惟惟', '虞山行', diy, ''), { records: [{ giftName: '小狗玩偶', giftIcon: '🐶' } as never] })
    expect(info?.icon).toBe('🐶')
    expect(info?.note).toBe('')
    expect(parsePhoneGiftLine('你好')).toBeNull()
  })
})
