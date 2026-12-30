import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Character } from './characterCard'
import type { Message } from './conversationLifecycle'
import { latestUserMessageId } from './messageReactions'
import { lastUserTime } from './phoneAway'
import { buildDmGroupPeek, buildBackstageNote } from './phoneGroup'
import { PhoneAltFloat, PhoneAltSection } from './PhoneAlts'
import { buildPhoneAltsNote, currentPhoneAlt, lastUserAuthor, phoneAltMessageFields, phoneAltNameError, phoneAltOf, phoneAltPromptText, phoneAuthorName, readPhoneAlts, removePhoneAlt, savePhoneAlt, type PhoneAlt } from './phoneAlts'
import { buildChatPrompt } from './promptBuilder'

const USER = '周惟惟'
const linzi: PhoneAlt = { id: 'alt-a', name: '林子', gender: '男', bio: '周惟惟的大学同学' }
const xiaoman: PhoneAlt = { id: 'alt-b', name: '小满' }
const character: Character = {
  id: 'xie', name: '谢聿衡', tagline: '', description: '律师。', personality: '', scenario: '', greeting: '', alternateGreetings: [], mesExample: '', creatorNotes: '',
  systemPrompt: '', postHistoryInstructions: '', beautificationProtocol: '', tags: [], creator: '', characterVersion: '', regexScripts: [],
  characterBook: { name: '', entries: [] },
}

describe('v489 其他身份：数据兼容', () => {
  it('旧数据没有字段 = 没有马甲、她本人说话', () => {
    expect(readPhoneAlts(undefined)).toEqual([])
    expect(currentPhoneAlt(undefined)).toBeUndefined()
    expect(currentPhoneAlt({})).toBeUndefined()
    expect(phoneAltMessageFields(undefined)).toEqual({})
    const old: Message = { id: 1, role: 'user', text: '在吗' }
    expect(phoneAltOf(old, {})).toBeUndefined()
    expect(phoneAuthorName(old, USER)).toBe(USER)
    expect(buildPhoneAltsNote({ phone: {}, userName: USER, history: [old] })).toBe('')
  })
  it('坏数据丢掉，同名只留一个，speakingAs 指向不存在的 = 本人', () => {
    const list = readPhoneAlts([linzi, { id: 'x', name: '' }, { id: 'y', name: '林子' }, null, 'abc', { id: 'z', name: '阿 七', gender: '其他', avatar: 'http://x' }])
    expect(list.map((alt) => alt.name)).toEqual(['林子', '阿 七'])
    expect(list[1].gender).toBeUndefined()
    expect(list[1].avatar).toBeUndefined()
    expect(currentPhoneAlt({ alts: [linzi], speakingAs: 'gone' })).toBeUndefined()
    expect(currentPhoneAlt({ alts: [linzi], speakingAs: 'alt-a' })?.name).toBe('林子')
  })
  it('名字必填、不能跟她本人 / 群友重名', () => {
    expect(phoneAltNameError('  ', [USER])).toBe('名字要填')
    expect(phoneAltNameError('周惟惟', [USER, '谢聿衡'])).toContain('重')
    expect(phoneAltNameError('谢聿衡', [USER, '谢聿衡'])).toContain('重')
    expect(phoneAltNameError('@林子', [USER])).not.toBe('')
    expect(phoneAltNameError('林子', [USER, '谢聿衡'])).toBe('')
  })
  it('新建 / 编辑 / 删除：删了不动历史，名字头像进 altsGone，正在用就切回本人', () => {
    let phone: { alts?: PhoneAlt[]; speakingAs?: string; altsGone?: Record<string, { name: string }> } = { ...savePhoneAlt({}, linzi), speakingAs: 'alt-a' }
    phone = { ...phone, ...savePhoneAlt(phone, xiaoman) }
    phone = { ...phone, ...savePhoneAlt(phone, { ...linzi, bio: '室友' }) }
    expect(phone.alts?.map((alt) => alt.bio || '')).toEqual(['室友', ''])
    const after = removePhoneAlt(phone, 'alt-a')
    expect(after.alts?.map((alt) => alt.id)).toEqual(['alt-b'])
    expect(after.speakingAs).toBeUndefined()
    expect(after.altsGone?.['alt-a']).toEqual({ name: '林子', gender: '男' })
    const said: Message = { id: 5, role: 'user', text: '大家好', asAlt: 'alt-a', altName: '林子' }
    expect(phoneAuthorName(said, USER, after)).toBe('林子')
    expect(phoneAuthorName({ ...said, asAlt: 'nowhere', altName: '老马' }, USER, after)).toBe('老马')
  })
})

describe('v489 其他身份：提示词不泄露她本人', () => {
  const phone = { alts: [linzi, xiaoman] }
  it('马甲那条发给模型：署马甲的名字，绝不出现周惟惟 / 用户本人 / 马甲', () => {
    const text = phoneAltPromptText({ role: 'user', text: '谢律师今天不忙啊', asAlt: 'alt-a', altName: '林子' }, phone)
    expect(text).toBe('【林子｜群里另一位真人用户的发言】\n谢律师今天不忙啊')
    for (const word of [USER, '用户本人', '马甲', '其他身份', '小号']) expect(text).not.toContain(word)
    // 她本人的消息原样
    expect(phoneAltPromptText({ role: 'user', text: '我来啦' }, phone)).toBe('我来啦')
  })
  it('「群里的真人用户」那段：列出每个人（性别 / 简介），说他们是不同的真人，不压制情绪反应', () => {
    const note = buildPhoneAltsNote({ phone, userName: USER })
    expect(note).toContain('【群里的真人用户】')
    expect(note).toContain(`${USER}（主用户）`)
    expect(note).toContain('「林子，男，周惟惟的大学同学」')
    expect(note).toContain('「小满」')
    expect(note).toContain('彼此是不同的人')
    expect(note).toContain('叫他们时用他们自己的名字')
    expect(note).toContain(`别套到他们身上`)
    expect(note).toContain(`别算到${USER}头上`)
    expect(note).toContain('你自己真实的反应和情绪')
    for (const word of ['马甲', '其他身份', '小号', '同一个人', '是她扮演', '扮演']) expect(note).not.toContain(word)
  })
  it('删掉的马甲在最近记录里说过话：照样列进去', () => {
    const gone = removePhoneAlt(phone, 'alt-a')
    const note = buildPhoneAltsNote({ phone: gone, userName: USER, history: [{ role: 'user', asAlt: 'alt-a', altName: '林子' }] })
    expect(note).toContain('「林子，男」')
  })
  it('整条 phone 请求：马甲那条带署名，她本人的不带，周惟惟只出现在她自己那条附近', () => {
    const messages = [
      { role: 'user' as const, text: '我先去洗澡' },
      { role: 'user' as const, text: phoneAltPromptText({ role: 'user', text: '惟惟走了？那我陪谢律师聊', asAlt: 'alt-a' }, phone) },
    ]
    const result = buildChatPrompt({ mode: 'phone', character, user: { name: USER, description: '' }, messages, preset: buildPhoneAltsNote({ phone, userName: USER }), globalWorldbook: '', memory: { entries: [], injectPosition: 'after-main-prompt', injectPrompt: '' }, memoryLength: 24 })
    const turns = result.filter((message) => message.role === 'user').map((message) => String(message.content))
    expect(turns).toContain('我先去洗澡')
    expect(turns.some((content) => content.startsWith('【林子｜群里另一位真人用户的发言】\n惟惟走了？'))).toBe(true)
  })
  it('回谁：最后一条是马甲发的就「回林子」', () => {
    const list: Message[] = [{ id: 1, role: 'user', text: 'a' }, { id: 2, role: 'assistant', text: 'b' }, { id: 3, role: 'user', text: 'c', asAlt: 'alt-a', altName: '林子' }]
    expect(lastUserAuthor(list, USER, phone)).toBe('林子')
    expect(lastUserAuthor(list.slice(0, 2), USER, phone)).toBe(USER)
  })
  it('表情回应只贴她本人那条；「离开多久」不把马甲的话算她来过', () => {
    const t0 = 1_800_000_000_000
    const list: Message[] = [{ id: t0, role: 'user', text: '我' }, { id: t0 + 60_000, role: 'user', text: '林子', asAlt: 'alt-a' }]
    expect(latestUserMessageId(list)).toBe(t0)
    expect(lastUserTime(list, t0 + 120_000)).toBe(t0)
  })
  it('私聊里看到的群聊：马甲署自己的名字 +（真人群友），不进「她更早说过」', () => {
    const groupMessages: Message[] = [...Array.from({ length: 16 }, (_, index) => ({ id: index + 1, role: 'assistant' as const, text: `闲聊${index}`, characterId: 'xie' })), { id: 30, role: 'user', text: '我是林子', asAlt: 'alt-a', altName: '林子' }]
    const early: Message[] = [{ id: 0, role: 'user', text: '林子早先的话', asAlt: 'alt-a', altName: '林子' }, ...groupMessages]
    const peek = buildDmGroupPeek([{ title: '戏外群', participantIds: ['xie'], messages: early, phone: {} }], 'xie', (message) => message.role === 'user' ? phoneAuthorName(message, USER, undefined, { tag: true }) : '谢聿衡')
    expect(peek).toContain('林子（真人群友）：我是林子')
    expect(peek).not.toContain('她在群里更早说过')
    expect(peek).not.toContain(`${USER}：我是林子`)
  })
  it('长剧情里的「戏外日常」：马甲的话不算她说的', () => {
    const note = buildBackstageNote([{ id: 'g', title: '群', kind: 'group', characterId: 'xie', participantIds: ['xie'], phone: { bindings: {} }, messages: [{ id: 1, role: 'user', text: '谢律师好', asAlt: 'alt-a', altName: '林子' }], createdAt: 1, updatedAt: 2 } as never], 'xie', '谢聿衡', USER, () => '谢聿衡')
    expect(note).toContain('林子（真人群友）：谢律师好')
    expect(note).not.toContain(`${USER}：谢律师好`)
  })
})

describe('v489 其他身份：界面', () => {
  it('切换（v490 起是浮动小圆点）：没有马甲不出现；有就出现，用马甲时带 is-alt', () => {
    expect(renderToStaticMarkup(<PhoneAltFloat alts={[]} selfName={USER} onPick={() => undefined} />)).toBe('')
    const html = renderToStaticMarkup(<PhoneAltFloat alts={[linzi]} currentId="alt-a" selfName={USER} onPick={() => undefined} />)
    expect(html).toContain('现在以「林子」的身份说话')
    expect(html).toContain('pwx-altf is-alt')
  })
  it('聊天信息：「我的其他身份」新建入口和每个身份一行', () => {
    const html = renderToStaticMarkup(<PhoneAltSection alts={[linzi]} selfName={USER} takenNames={[USER]} speakingAs="alt-a" onSave={() => undefined} onRemove={() => undefined} onSpeakAs={() => undefined} />)
    expect(html).toContain('我的其他身份')
    expect(html).toContain('林子')
    expect(html).toContain('正在用')
    expect(html).toContain('＋ 新建一个身份')
  })
})

describe('v489 其他身份：App 接线', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  it('发消息：选了身份就带 asAlt（游戏 / 卧底 / 外卖 / 编辑重发等不带）', () => {
    expect(app).toContain("const speakingAlt = conversation.phone && !conversation.phone.dm && !phoneGame && !extraFields && !undercoverActive && (textOverride === undefined || stickerSend) ? currentPhoneAlt(")
    expect(app).toContain('...(extraFields || {}), ...phoneAltMessageFields(speakingAlt) } : null')
    expect(app).toContain('await sendMessage(text, nextMessages, rewritten, undefined, undefined, keepAlt)')
  })
  it('提示词：马甲那条署名、加「群里的真人用户」、回谁用 lastUserAuthor', () => {
    expect(app).toContain("if (isPhone && !conversation.phone?.dm && message.role === 'user' && message.asAlt) return { ...message, text: phoneAltPromptText(")
    expect(app).toContain('buildPhoneAltsNote({ phone: conversationsRef.current.find((item) => item.id === conversation.id)?.phone ?? conversation.phone, userName: identity.name, history: nextMessages.slice(-80) })')
    expect(app).toContain('phoneTurnNudge({ userName: dm ? identity.name : lastUserAuthor(')
  })
  it('记忆提炼 / 上下文压缩 / 撤回：马甲的话记在马甲名下', () => {
    expect(app).toContain("item.role === 'user' ? phoneAuthorName(item, identity.name, targetConversation.phone, { tag: true })")
    expect(app).toContain('? phoneAuthorName(item, userName, conversation.phone, { tag: true })')
    expect(app).toContain('applyPhoneRecall(live.messages, message.id, phoneAuthorName(message, identityFor(conv).name, conv.phone))')
  })
  it('显示：右边、头像名字用那个身份；输入框占位符提示当前身份', () => {
    expect(app).toContain("const authorName = isUser ? altInfo?.name || identity.name : messageCharacter.name")
    expect(app).toContain("const showName = (!isUser || Boolean(altInfo)) && activeConversation.kind === 'group' && !activeConversation.phone.dm")
    expect(app).toContain('`以「${phoneAltNow.name}」的身份说点什么……`')
  })
})
