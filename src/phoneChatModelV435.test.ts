import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createApiChannel, resolveApiChannel, type ApiChannel } from './apiChannels'
import { PhoneChatInfo, type PhoneInfoModels } from './PhoneChatInfo'
import { type PhoneUniformModel, clearPhoneUniformModel, phoneMemberChannel, phoneModelRows, phoneUniformState, setPhoneMemberModel, setPhoneUniformModel } from './phoneChatModel'

const channel = (id: string, name: string, modelName: string, apiKey = 'k'): ApiChannel => ({ ...createApiChannel(2, { apiKey, modelName, baseUrl: 'https://x.test/v1' }), id, name })
const main = channel('main', '电子蝴蝶', 'gemini-4-carbon')
const other = channel('other', '小鲸鱼', 'deepseek-v4')
const broken = channel('broken', '空渠道', 'gpt-x', '')
const channels = [main, other, broken]
const members = [{ id: 'fu', name: '傅承砚' }, { id: 'qin', name: '秦放' }, { id: 'gu', name: '顾荒' }]

const group = () => ({
  id: 'g1',
  participantIds: ['fu', 'qin', 'gu'] as string[],
  participantApiIds: { fu: 'main', qin: 'other', gu: 'broken', held: 'other' },
  participantModelNames: { fu: 'gemini-4-carbon', qin: 'deepseek-v4-pro', gu: 'gpt-x', held: 'deepseek-v4' },
  phone: { bindings: {} as Record<string, string> } as { bindings: Record<string, string>; uniformModel?: PhoneUniformModel },
})

describe('v435 聊天信息页直接看 / 改模型', () => {
  it('每行显示的就是请求会用的渠道 + 模型（同 conversationApiFor 的 resolveApiChannel），来源标签', () => {
    const conversation = group()
    const rows = phoneModelRows(conversation, members, channels, main)
    for (const row of rows) {
      const used = resolveApiChannel(channels, main, conversation.participantApiIds[row.id as 'fu'], conversation.participantModelNames[row.id as 'fu'])
      expect(row.channelId).toBe(used.id)
      expect(row.modelName).toBe(used.modelName)
    }
    expect(rows.map((row) => [row.name, row.modelName, row.channelName, row.source])).toEqual([
      ['傅承砚', 'gemini-4-carbon', '电子蝴蝶', '主聊天'],
      ['秦放', 'deepseek-v4-pro', '小鲸鱼', '单独'],
      // 绑的渠道没填全 → 实际退到主聊天渠道（带他那格模型名）
      ['顾荒', 'gpt-x', '电子蝴蝶', '主聊天'],
    ])
    expect(phoneUniformState(conversation, ['fu', 'qin', 'gu'])).toBeNull()
  })

  it('没动设置：读取不改会话对象（请求逐字不变）', () => {
    const conversation = group()
    const before = JSON.stringify(conversation)
    phoneModelRows(conversation, members, channels, main)
    phoneUniformState(conversation, ['fu', 'qin', 'gu'])
    expect(JSON.stringify(conversation)).toBe(before)
    expect(clearPhoneUniformModel(conversation)).toBe(conversation)
  })

  it('改一个成员：只写他那两格（participantApiIds / participantModelNames）', () => {
    const next = setPhoneMemberModel(group(), 'fu', 'other', 'deepseek-r2')
    expect(next.participantApiIds).toEqual({ ...group().participantApiIds, fu: 'other' })
    expect(next.participantModelNames).toEqual({ ...group().participantModelNames, fu: 'deepseek-r2' })
    expect(phoneMemberChannel(next, 'fu', channels, main)).toMatchObject({ id: 'other', modelName: 'deepseek-r2' })
    expect(next.phone).toEqual(group().phone)
  })

  it('全员统一：每个现成员写同一份、留置区的人不动；改了某人就变回跟各成员', () => {
    const uni = setPhoneUniformModel(group(), 'other', 'deepseek-v4')
    expect(uni.participantApiIds).toEqual({ fu: 'other', qin: 'other', gu: 'other', held: 'other' })
    expect(uni.participantModelNames).toEqual({ fu: 'deepseek-v4', qin: 'deepseek-v4', gu: 'deepseek-v4', held: 'deepseek-v4' })
    expect(phoneUniformState(uni, uni.participantIds!)).toEqual({ apiId: 'other', modelName: 'deepseek-v4' })
    expect(phoneModelRows(uni, members, channels, main).map((row) => row.source)).toEqual(['群统一', '群统一', '群统一'])
    const one = setPhoneMemberModel(uni, 'qin', 'main', 'gemini-4-carbon')
    expect(one.phone!.uniformModel).toBeUndefined()
    expect(phoneUniformState(one, one.participantIds!)).toBeNull()
    // 改成和统一一样 → 仍算统一
    expect(setPhoneMemberModel(uni, 'qin', 'other', 'deepseek-v4').phone!.uniformModel).toEqual({ apiId: 'other', modelName: 'deepseek-v4' })
    // 选回跟各成员：只去掉记号，每个人那两格不动
    const follow = clearPhoneUniformModel(uni)
    expect(follow.phone!.uniformModel).toBeUndefined()
    expect(follow.participantApiIds).toEqual(uni.participantApiIds)
  })

  it('页面：群聊模型 + 每人一行「模型 · 渠道」+ 来源；私聊一行「模型」；不传就和以前一样', () => {
    const noop = () => undefined
    const base = { title: '小群', dm: false, members, notice: null, onSaveNotice: noop, onClose: noop, onSearch: noop, onChatSettings: noop, onGroupSettings: noop }
    const models: PhoneInfoModels = { channels, rows: phoneModelRows(group(), members, channels, main), uniform: null, main: { apiId: 'main', modelName: 'gemini-4-carbon' }, onMember: noop, onUniform: noop, onFollowMembers: noop }
    const html = renderToStaticMarkup(createElement(PhoneChatInfo, { ...base, models }))
    expect(html).toContain('群聊模型')
    expect(html).toContain('跟各成员')
    expect(html).toContain('deepseek-v4-pro · 小鲸鱼')
    expect(html).toContain('>单独<')
    expect(html.indexOf('群聊模型')).toBeLessThan(html.indexOf('群设置（成员、头像、规则）'))
    const dm = renderToStaticMarkup(createElement(PhoneChatInfo, { ...base, dm: true, members: [members[0]], models: { ...models, rows: models.rows.slice(0, 1), onUniform: undefined } }))
    expect(dm).not.toContain('群聊模型')
    expect(dm).toContain('<span>模型</span>')
    expect(dm).toContain('gemini-4-carbon · 电子蝴蝶')
    const old = renderToStaticMarkup(createElement(PhoneChatInfo, base))
    expect(old).not.toContain('群聊模型')
  })

  it('请求路径没改：小手机仍走 conversationApiFor（participantApiIds / participantModelNames），新拉进来的人才跟统一', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('models={phoneInfoModels(activeConversation)}')
    expect(app).toContain('uniformNow ? uniformNow.apiId : api.id')
    expect(app).not.toMatch(/uniformModel[^\n]*conversationApiFor/)
  })
})
