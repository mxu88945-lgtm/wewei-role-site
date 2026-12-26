import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cleanPhoneOutput, phoneStreamPreview } from './phoneGroup'
import {
  buildPhoneWishBoardNote, buildPhoneWishNote, buildPhoneWishRecheckMessages, groupPhoneWishesByDay, hasNewPhoneWishes, isNewPhoneWish,
  mergePhoneWishRecheck, parsePhoneWishRecheck, phoneWishDayLabel, phoneWishRecheckToast, readPhoneWishes, removePhoneWish, resolvePhoneWishes,
  selectPhoneWishRecheckLines, setPhoneWishStatus, similarWish, stripPhoneWishForStreaming, stripPhoneWishTags, takePhoneWishTags, type PhoneWish,
} from './phoneWish'

const members = [{ id: 'a', name: '谢聿衡' }, { id: 'b', name: '秦放' }, { id: 'c', name: '顾祁砚' }]
const base = { speakerId: 'c', speakerName: '顾祁砚', adminIds: ['c'], members, userName: '宁梦曦', userNames: ['周惟惟'], now: 1_000 }
const wish = (over: Partial<PhoneWish>): PhoneWish => ({ id: 'w1', memberId: 'b', memberName: '秦放', text: '想要她周末陪他看电影', byAdminId: 'c', at: 500, status: 'todo', ...over })

describe('v450 标签解析与去除', () => {
  it('取出【记下：名字｜内容】，最多 2 个，并从正文去掉', () => {
    const out = takePhoneWishTags('行，记下了。\n【记下：秦放｜想要她周末陪他看电影】\n【记下：聿衡|希望她早点睡】\n【记下：顾祁砚｜第三个】')
    expect(out.text).toBe('行，记下了。')
    expect(out.tags).toEqual([{ name: '秦放', text: '想要她周末陪他看电影' }, { name: '聿衡', text: '希望她早点睡' }])
  })
  it('内容截到 40 字', () => {
    const long = '想'.repeat(60)
    expect(Array.from(takePhoneWishTags(`【记下：秦放｜${long}】`).tags[0].text)).toHaveLength(40)
  })
  it('cleanPhoneOutput 不管谁写的都去掉', () => {
    expect(cleanPhoneOutput('好嘞\n【记下：秦放｜想吃火锅】')).toBe('好嘞')
    expect(stripPhoneWishTags('没有标签')).toBe('没有标签')
  })
  it('流式：写到一半的标签不露出来', () => {
    expect(stripPhoneWishForStreaming('收到。\n【记下：秦放｜想')).toBe('收到。\n')
    expect(stripPhoneWishForStreaming('收到。【记')).toBe('收到。')
    expect(stripPhoneWishForStreaming('收到。【记下：秦放｜想吃】还有')).toBe('收到。还有')
    expect(phoneStreamPreview('收到了。\n【记下：秦放｜想吃火')).not.toContain('记下')
  })
})

describe('v450 只认管理员、她不能当许愿人、去重', () => {
  const tags = [{ name: '秦放', text: '想吃火锅' }]
  it('非管理员写的忽略', () => {
    expect(resolvePhoneWishes(tags, { ...base, speakerId: 'a' })).toEqual([])
  })
  it('管理员写的记成待办', () => {
    const [item] = resolvePhoneWishes(tags, base)
    expect(item).toMatchObject({ memberId: 'b', memberName: '秦放', text: '想吃火锅', byAdminId: 'c', status: 'todo', at: 1_000 })
  })
  it('她自己（各身份名、群主、我）不能当许愿人；不在群里的人也不行', () => {
    expect(resolvePhoneWishes([{ name: '宁梦曦', text: 'x' }, { name: '周惟惟', text: 'y' }, { name: '群主', text: 'z' }, { name: '路人甲', text: 'w' }], base)).toEqual([])
  })
  it('三字名可以只写名', () => {
    expect(resolvePhoneWishes([{ name: '聿衡', text: '希望她早点睡' }], base)[0].memberId).toBe('a')
  })
  it('同一人、意思差不多的待办 / 延后不再记；别人说的照记', () => {
    const existing = [wish({ text: '想吃火锅！', status: 'later' })]
    expect(resolvePhoneWishes([{ name: '秦放', text: '想吃火锅' }], { ...base, existing })).toEqual([])
    expect(resolvePhoneWishes([{ name: '谢聿衡', text: '想吃火锅' }], { ...base, existing })).toHaveLength(1)
  })
  it('同一条消息里重复的只记一次', () => {
    expect(resolvePhoneWishes([{ name: '秦放', text: '想吃火锅' }, { name: '秦放', text: '想吃火锅呀' }], base)).toHaveLength(1)
  })
  it('完成超过 3 天的同样愿望可以再记', () => {
    const existing = [wish({ text: '想吃火锅', status: 'done', doneAt: 0 })]
    expect(resolvePhoneWishes(tags, { ...base, existing, now: 4 * 86_400_000 })).toHaveLength(1)
    expect(resolvePhoneWishes(tags, { ...base, existing, now: 86_400_000 })).toEqual([])
  })
  it('相似度', () => {
    expect(similarWish('想要她周末陪他看电影', '想要她周末陪看电影')).toBe(true)
    expect(similarWish('想吃火锅', '想去海边')).toBe(false)
  })
})

describe('v450 状态、红点', () => {
  it('旧数据没有 = 空；旧状态读成待办', () => {
    expect(readPhoneWishes(undefined)).toEqual([])
    expect(readPhoneWishes([{ ...wish({}), status: 'open' }])[0].status).toBe('todo')
  })
  it('只有比看过时间新的待办亮红点', () => {
    expect(hasNewPhoneWishes([wish({ at: 500 })], undefined)).toBe(true)
    expect(hasNewPhoneWishes([wish({ at: 500 })], 600)).toBe(false)
    expect(hasNewPhoneWishes([wish({ at: 700, status: 'later' })], 600)).toBe(false)
    expect(hasNewPhoneWishes([wish({ at: 700 })], 600)).toBe(true)
    expect(isNewPhoneWish(wish({ at: 700, status: 'done' }), 600)).toBe(false)
  })
  it('她选状态：完成记 doneAt，改回待办 / 延后清掉；划掉 = 删', () => {
    const done = setPhoneWishStatus([wish({})], 'w1', 'done', 9)
    expect(done[0]).toMatchObject({ status: 'done', doneAt: 9 })
    const later = setPhoneWishStatus(done, 'w1', 'later')
    expect(later[0].status).toBe('later')
    expect(later[0].doneAt).toBeUndefined()
    expect(removePhoneWish(later, 'w1')).toEqual([])
  })
  it('按天分组', () => {
    const now = new Date(2026, 11, 26, 14).getTime()
    expect(phoneWishDayLabel(now - 3_600_000, now)).toBe('今天')
    expect(phoneWishDayLabel(new Date(2026, 11, 25, 9).getTime(), now)).toBe('昨天')
    expect(phoneWishDayLabel(new Date(2026, 11, 20, 9).getTime(), now)).toBe('12月20日')
    const groups = groupPhoneWishesByDay([wish({ id: '1', at: now - 1000 }), wish({ id: '2', at: new Date(2026, 11, 25, 9).getTime() }), wish({ id: '3', at: now - 2000 })], now)
    expect(groups.map((group) => [group.label, group.items.map((item) => item.id)])).toEqual([['今天', ['1', '3']], ['昨天', ['2']]])
  })
})

describe('v450 管理员提示词', () => {
  it('说明不让私聊、不重写；板上已有的只列没完成的（≤8）', () => {
    expect(buildPhoneWishNote('宁梦曦')).toContain('【记下：名字｜愿望内容】')
    expect(buildPhoneWishNote('宁梦曦')).toContain('不用私聊')
    const list = Array.from({ length: 10 }, (_, index) => wish({ id: `w${index}`, text: `愿望${index}`, at: index }))
    const note = buildPhoneWishBoardNote([...list, wish({ id: 'd', text: '已完成的', status: 'done' })])
    expect(note.split('\n').filter((line) => line.startsWith('- '))).toHaveLength(8)
    expect(note).not.toContain('已完成的')
    expect(buildPhoneWishBoardNote([])).toBe('')
  })
  it('App 只给管理员加，且接了解析和红点', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('groupAdmins.includes(speaker.id) ? [buildPhoneAdminNote(')
    expect(app).toContain('buildPhoneWishBoardNote(conversation.phone?.wishes)')
    expect(app).toContain('takePhoneWishTags(cleanOutput || output)')
    expect(app).toContain('hasNewPhoneWishes(activeConversation.phone.wishes, activeConversation.phone.wishesSeenAt)')
    expect(readFileSync('src/conversationLifecycle.ts', 'utf8')).toContain('wishes?: PhoneWish[]')
  })
})

describe('v450 重新整理', () => {
  it('取最近 3 天、跳过灰字、按字数封顶，时间正序', () => {
    const now = 10 * 86_400_000
    const lines = [
      { at: now - 4 * 86_400_000, author: '秦放', text: '太早了' },
      { at: now - 1000, author: '秦放', text: '想吃火锅' },
      { at: now - 500, author: '系统', text: '某人被禁言', notice: true },
      { at: now - 100, author: '宁梦曦', text: '好呀', fromUser: true },
    ]
    expect(selectPhoneWishRecheckLines(lines, now)).toEqual(['秦放：想吃火锅', '宁梦曦：好呀'])
    const many = Array.from({ length: 300 }, (_, index) => ({ at: now - 300 + index, author: '秦放', text: '字'.repeat(200) }))
    const picked = selectPhoneWishRecheckLines(many, now)
    expect(picked.length).toBeLessThanOrEqual(200)
    expect(picked.join('\n').length).toBeLessThanOrEqual(12_000 + 200)
  })
  it('请求只有一条 system，带上板和群聊', () => {
    const msgs = buildPhoneWishRecheckMessages({ adminName: '顾祁砚', userName: '宁梦曦', memberNames: ['秦放'], history: ['秦放：想吃火锅'], board: [wish({})] })
    expect(msgs.filter((item) => item.role === 'system')).toHaveLength(1)
    expect(msgs[1].content).toContain('秦放：想吃火锅')
    expect(msgs[1].content).toContain('想要她周末陪他看电影')
  })
  it('解析：去 <think>、代码块；读不出 = null，[] = 没有', () => {
    expect(parsePhoneWishRecheck('<think>[乱写]</think>```json\n[{"member":"秦放","text":"想吃火锅"}]\n```')).toEqual([{ name: '秦放', text: '想吃火锅' }])
    expect(parsePhoneWishRecheck('[]')).toEqual([])
    expect(parsePhoneWishRecheck('')).toBeNull()
    expect(parsePhoneWishRecheck('没有')).toBeNull()
  })
  it('合并：她选的状态一个不动、不删她的条目；漏的加成待办并亮红点', () => {
    const existing = [wish({ id: 'x', text: '想吃火锅', status: 'done', doneAt: 1, at: 1 }), wish({ id: 'y', memberId: 'a', memberName: '谢聿衡', text: '希望她早点睡', status: 'later', at: 2 }), wish({ id: 'z', text: '想去海边', status: 'todo', at: 3 })]
    const out = mergePhoneWishRecheck(existing, [{ name: '秦放', text: '想吃火锅' }, { name: '聿衡', text: '希望她早点睡觉' }, { name: '秦放', text: '想养一只猫' }, { name: '宁梦曦', text: '我自己' }], { adminId: 'c', members, userName: '宁梦曦', now: 9_000, makeId: () => 'new' })
    expect(out.added).toBe(1)
    expect(out.wishes.find((item) => item.id === 'x')).toMatchObject({ status: 'done', doneAt: 1 })
    expect(out.wishes.find((item) => item.id === 'y')?.status).toBe('later')
    expect(out.wishes.find((item) => item.id === 'z')?.status).toBe('todo')
    const added = out.wishes.find((item) => item.id === 'new')!
    expect(added).toMatchObject({ memberId: 'b', text: '想养一只猫', status: 'todo', at: 9_000 })
    expect(hasNewPhoneWishes(out.wishes, 5_000)).toBe(true)
    expect(out.wishes).toHaveLength(4)
  })
  it('明显重复：同一人两条都是待办才并成最早那条；完成 / 延后的不碰', () => {
    const existing = [wish({ id: 'old', text: '想吃火锅', at: 1 }), wish({ id: 'dup', text: '想吃火锅！', at: 2 }), wish({ id: 'kept', text: '想吃火锅啊', status: 'later', at: 3 })]
    const out = mergePhoneWishRecheck(existing, [], { adminId: 'c', members, userName: '宁梦曦' })
    expect(out.merged).toBe(1)
    expect(out.wishes.map((item) => item.id)).toEqual(['old', 'kept'])
  })
  it('提示语', () => {
    expect(phoneWishRecheckToast({ added: 2, merged: 0 })).toBe('新增 2 条')
    expect(phoneWishRecheckToast({ added: 0, merged: 0 })).toBe('新增 0 条，没有漏记的')
    expect(phoneWishRecheckToast({ error: '模型返回了空内容' })).toBe('没整理成：模型返回了空内容')
  })
})

describe('v450 愿望板渲染', () => {
  it('空状态 / 分区 / 新条目红点 / 重新整理按钮', async () => {
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { PhoneWishBoard } = await import('./PhoneWishBoard')
    const noop = () => undefined
    expect(renderToStaticMarkup(createElement(PhoneWishBoard, { wishes: [], members, onClose: noop, onStatus: noop, onRemove: noop }))).toContain('管理员还没记下愿望')
    const html = renderToStaticMarkup(createElement(PhoneWishBoard, { wishes: [wish({ id: 'n', at: Date.now() }), wish({ id: 'l', text: '想去海边', status: 'later' }), wish({ id: 'd', text: '想吃火锅', status: 'done', doneAt: 1 })], seenAt: Date.now() - 60_000, members, onClose: noop, onStatus: noop, onRemove: noop, onRecheck: async () => '' }))
    expect(html).toContain('>待办<')
    expect(html).toContain('>延后<')
    expect(html).toContain('已完成')
    expect(html).not.toContain('想吃火锅')   // 已完成默认折叠
    expect(html.match(/pwx-wish-new/g)).toHaveLength(1)
    expect(html).toContain('记下：顾祁砚')
    expect(html).toContain('重新整理')
  })
})
