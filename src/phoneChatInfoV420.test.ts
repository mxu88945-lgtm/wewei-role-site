import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PhoneChatInfo } from './PhoneChatInfo'
import { PhoneMuteSheet, PhoneVoiceCard } from './PhoneWechat'

const noop = () => undefined
const members = [{ id: 'fu', name: '傅承砚' }, { id: 'qin', name: '秦放' }]
const base = { title: '小群', dm: false, members, notice: null, onSaveNotice: noop, onClose: noop, onSearch: noop, onChatSettings: noop, onGroupSettings: noop, onMember: noop }

describe('v420 聊天信息：积分榜拿掉，留置区一直在', () => {
  const html = renderToStaticMarkup(createElement(PhoneChatInfo, base))
  it('积分榜不显示（分数数据不动，论坛照用）', () => {
    expect(html).not.toContain('积分榜')
    expect(html).not.toContain('总积分')
    expect(html).not.toContain('群里每个人都看得到排名')
    const info = readFileSync('src/PhoneChatInfo.tsx', 'utf8')
    expect(info).not.toContain('phonePoints')
    // 论坛、小商店还在读写同一份积分
    expect(readFileSync('src/Forum.tsx', 'utf8')).toContain("import { addPoints, readPoints, writePoints } from './phonePoints'")
    expect(readFileSync('src/phonePoints.ts', 'utf8')).toContain('export function todayTopPoints')
  })
  it('没人被移出也显示「已移出（留置区）」+ 灰字教怎么移出，就在成员格子后面、查找聊天内容前面', () => {
    expect(html).toContain('已移出（留置区）')
    expect(html).toContain('暂无。点成员头像 → 移出群聊')
    const at = html.indexOf('已移出（留置区）')
    expect(html.indexOf('wx-info-members')).toBeLessThan(at)
    expect(at).toBeLessThan(html.indexOf('群聊名称'))
    expect(at).toBeLessThan(html.indexOf('<span>查找聊天内容</span>'))
    expect(html).not.toContain('<header>')
  })
  it('有人被移出时灰字提示换成列表', () => {
    const held = renderToStaticMarkup(createElement(PhoneChatInfo, { ...base, members: [members[0]], held: [{ id: 'qin', name: '秦放', at: Date.now() }], onPullBack: noop, onPurge: noop }))
    expect(held).toContain('拉回群')
    expect(held).not.toContain('暂无。点成员头像')
  })
  it('私聊没有留置区', () => {
    const dm = renderToStaticMarkup(createElement(PhoneChatInfo, { ...base, dm: true, onMember: undefined }))
    expect(dm).not.toContain('留置区')
  })
  it('成员头像可点；卡片和禁言框上都有「移出群聊」', () => {
    expect(html).toContain('：禁言、移出群聊')
    const card = renderToStaticMarkup(createElement(PhoneVoiceCard, { name: '秦放', voice: '', acts: [], onClose: noop, onPat: noop, mute: { muted: false, remaining: '' }, onMute: noop, onUnmute: noop, onKick: noop }))
    expect(card).toContain('>移出群聊<')
    const sheet = renderToStaticMarkup(createElement(PhoneMuteSheet, { name: '秦放', durations: [{ key: '1h', label: '1小时' }], muted: null, onMute: noop, onUnmute: noop, onClose: noop, onKick: noop }))
    expect(sheet).toContain('>移出群聊<')
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('onKick={member ? () => setPhoneKickFor({ conversationId: conv.id, id: member.id, name: member.name }) : undefined}')
    expect(app).toContain('onKick={activeConversation.participantIds?.includes(target.id) ? () => { setPhoneMuteFor(null); setPhoneKickFor(target) } : undefined}')
  })
  it('群聊提示词里不再说「今日积分榜·群顶上挂着」（服刑积分规则照旧）', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).not.toContain('今日积分榜')
    expect(app).toContain('buildPointsNote(readPoints()')
  })
  it('样式没有毛玻璃', () => {
    const css = readFileSync('src/phone-wechat.css', 'utf8')
    expect(css.slice(css.indexOf('/* v420'))).not.toContain('backdrop-filter')
  })
})
