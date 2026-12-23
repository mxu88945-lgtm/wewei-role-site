import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { addBackstageNote, appendBackstageCharacterReply, backstageCastText, backstageExchangeText, backstageNowText, buildBackstageChatMessages, buildBackstagePrompt, replyToBackstageNote, toggleBackstageWriter, type BackstageNotebook } from './backstageNotes'

const textOf = (content: unknown) => typeof content === 'string' ? content : (content as Array<{ type: string; text?: string }>).map((part) => part.text || '').join('\n')

// 她截图：谢聿衡写「你演苏苒…」，她回「苏苒是独立卡，不是我演的」，他回「……等等，独立卡？」；之后新手记又写「你演苏苒」；下午 15:49 写「你大半夜…」。
function storyBook(): BackstageNotebook {
  let book: BackstageNotebook = toggleBackstageWriter(undefined, 'xie')
  book = addBackstageNote(book, 'xie', '你演苏苒在京都勾着我，转头又对别人笑', 1)!
  const first = book.notes[0].id
  book = replyToBackstageNote(book, first, '抱歉，苏苒是独立卡，不是我演的', 2)
  book = appendBackstageCharacterReply(book, first, '……等等，独立卡？那我刚才骂错人了', 3)
  for (let i = 0; i < 3; i += 1) book = addBackstageNote(book, 'xie', `第${i + 2}篇：今天这场戏憋屈`, 10 + i)!
  return book
}

describe('v429 幕后手记：回过的话不掉、谁演谁、现实时段', () => {
  it('her answered correction stays in the story prompt after newer notes (not only the latest exchange)', () => {
    const prompt = buildBackstagePrompt({ notebook: storyBook(), speakerId: 'xie', speakerName: '谢聿衡', userName: '周惟惟', heroineName: '裴以沫', independentNames: ['苏苒'], now: new Date(2026, 11, 23, 15, 49) })
    expect(prompt).toContain('【最近幕后你们私下说过的话｜她纠正过的事实，以后不许再弄错】')
    expect(prompt).toContain('苏苒是独立卡，不是我演的')
    expect(prompt).toContain('你回她：「……等等，独立卡？')
    expect(prompt).toContain('就是事实')
    expect(prompt).toContain('【这本戏谁演谁｜写手记前先对清楚】周惟惟本人演：「裴以沫」')
    expect(prompt).toContain('独立卡：「苏苒」')
    expect(prompt).toContain('独立卡的言行不是周惟惟演的，不要算到她头上')
    expect(prompt).toContain('不许凭感觉说成半夜')
    expect(prompt).toContain('【写幕后手记时的现实时间】现在是现实里的下午 15:49')
    // per-turn values sit at the end of the block, fixed rules before them
    expect(prompt.indexOf('【这本戏谁演谁')).toBeLessThan(prompt.indexOf('【最近幕后你们私下说过的话'))
    expect(prompt.trim().endsWith('（剧情时间另算）。')).toBe(true)
  })
  it('exchange block: last 6 notes only, newest kept under the 1200 cap, chronological', () => {
    const notes = Array.from({ length: 8 }, (_, i) => ({ id: `n${i}`, characterId: 'x', text: `手记${i}${'长'.repeat(300)}`, createdAt: i, replies: [{ text: `回${i}${'回'.repeat(400)}`, at: i }, { text: '嗯'.repeat(200), at: i, from: 'character' as const }] }))
    const out = backstageExchangeText(notes)
    expect(out.length).toBeLessThan(1500)
    expect(out).toContain('手记7')
    expect(out).not.toContain('手记1')
    const few = backstageExchangeText([{ id: 'a', characterId: 'x', text: 'A', createdAt: 1, replies: [{ text: '第一', at: 1 }] }, { id: 'b', characterId: 'x', text: 'B', createdAt: 2, replies: [{ text: '第二', at: 2 }] }, { id: 'c', characterId: 'x', text: 'C', createdAt: 3 }])
    expect(few).toBe('')
    const him = (id: string, t: string, at: number) => ({ id, characterId: 'x', text: id, createdAt: at, replies: [{ text: t, at }, { text: `接${t}`, at: at + 1, from: 'character' as const }] })
    const two = backstageExchangeText([him('A', '第一', 1), him('B', '第二', 2), { id: 'C', characterId: 'x', text: 'C', createdAt: 3, replies: [{ text: '还没接', at: 3 }] }])
    expect(two.indexOf('第一')).toBeLessThan(two.indexOf('第二'))
    expect(two).toContain('你回她：「接第二」')
    expect(two).not.toContain('还没接')
  })
  it('cast line: director skipped, solo stage says no independent cards', () => {
    const group = backstageCastText({ userName: '周惟惟', heroineName: '裴以沫', speakerName: '谢聿衡', independentNames: ['苏苒', '谢聿衡', '导演'], directorName: '导演' })
    expect(group).toContain('你（谢聿衡）演：「谢聿衡」。')
    expect(group).toContain('导演「导演」负责旁白')
    expect(group).toContain('独立卡：「苏苒」——')
    const solo = backstageCastText({ userName: '周惟惟', speakerName: '谢聿衡' })
    expect(solo).toContain('她在剧本里的女主')
    expect(solo).toContain('外加没有角色卡的路人 NPC')
    expect(solo).toContain('除此之外没有独立卡角色')
  })
  it('real time of day', () => {
    expect(backstageNowText(new Date(2026, 11, 23, 15, 49))).toContain('下午 15:49')
    expect(backstageNowText(new Date(2026, 11, 23, 2, 5))).toContain('凌晨（半夜） 02:05')
  })
  it('backstage private chat also knows the cast, real time and earlier corrections', () => {
    let book = storyBook()
    const last = book.notes[book.notes.length - 1].id
    book = replyToBackstageNote(book, last, '你下午说什么大半夜', 20)
    const messages = buildBackstageChatMessages({ book, noteId: last, speakerName: '谢聿衡', userName: '周惟惟', heroineName: '裴以沫', independentNames: ['苏苒'], now: new Date(2026, 11, 23, 15, 49) })
    const system = textOf(messages[0].content)
    expect(system).toContain('苏苒是独立卡，不是我演的')
    expect(system).toContain('独立卡：「苏苒」')
    expect(system).not.toContain('【')
    expect(system).toContain('下午 15:49')
    expect(system).toContain('这里是你本人在现实里和她私聊')
    expect(system).toContain('— 这一篇手记（你写的） —')
  })
  it('App wires the cast (group members minus speaker and director) into both prompts', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('const backstageCastFor = (conversation: Conversation, speakerId: string)')
    expect(app).toContain("statusTag: requiresCharacterStatus ? statusTag : '', ...cast })")
    expect(app).toContain('...backstageCastFor(conversation, speaker.id),')
  })
})
