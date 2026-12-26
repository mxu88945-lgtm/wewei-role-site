import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cleanPhoneOutput, phoneStreamPreview } from './phoneGroup'
import {
  applyTheaterScene, buildPhoneTheaterBlock, buildStagePassages, createPhoneTheater, guessTheaterScene, parseTheaterScene, phoneTheaterFinalGuard,
  stageParagraphs, stripTheaterSceneTag, theaterCardLabel, theaterStatusParts, type PhoneTheater,
} from './phoneTheater'

const theater = (over: Partial<PhoneTheater> = {}): PhoneTheater => ({ id: 't1', castIds: ['a'], background: '周末，傅承砚和白安安约定去了瑞士，然后去了雪山，准备滑雪', startedAt: 1, startMsgId: 10, ...over })
const app = readFileSync('src/App.tsx', 'utf8')
const css = readFileSync('src/phone-wechat.css', 'utf8')
const stageTsx = readFileSync('src/PhoneTheater.tsx', 'utf8')

describe('v454 小说排版', () => {
  it('旁白 / 对白分段；「……：“……”」在冒号后断开；括号整行算旁白', () => {
    const text = '傅承砚单膝半蹲在羊毛地毯上，替她扣好雪靴。\n他抬手，嗓音低沉微哑：“阿尔卑斯的黑道不认你白氏的合同条款。”\n“护膝垫结实了没有，嗯？”\n（他低笑了一声）'
    expect(stageParagraphs(text)).toEqual([
      { kind: 'narr', text: '傅承砚单膝半蹲在羊毛地毯上，替她扣好雪靴。' },
      { kind: 'narr', text: '他抬手，嗓音低沉微哑：' },
      { kind: 'say', text: '“阿尔卑斯的黑道不认你白氏的合同条款。”' },
      { kind: 'say', text: '“护膝垫结实了没有，嗯？”' },
      { kind: 'narr', text: '他低笑了一声' },
    ])
  })
  it('v453 旧写法（括号动作 + 不带引号的台词）：括号 → 旁白，其余 → 对白；她不带引号的话算对白', () => {
    expect(stageParagraphs('（推门）有人吗？')).toEqual([{ kind: 'narr', text: '推门' }, { kind: 'say', text: '有人吗？' }])
    expect(stageParagraphs('我才不怕摔', { bareIsSay: true })).toEqual([{ kind: 'say', text: '我才不怕摔' }])
    expect(stageParagraphs('窗外是万丈晴雪。')).toEqual([{ kind: 'narr', text: '窗外是万丈晴雪。' }])
  })
  it('同一个人连着的几条并成一段 passage；换人 / 她 / 灰字另起；正在写的挂 typing', () => {
    const passages = buildStagePassages([
      { id: 11, kind: 'cast', speakerId: 'a', name: '傅承砚', text: '他站起身。' },
      { id: 12, kind: 'cast', speakerId: 'a', name: '傅承砚', text: '“走了。”' },
      { id: 13, kind: 'me', name: '周惟惟', text: '等等我' },
      { id: 14, kind: 'note', name: '', text: '周惟惟发了一个表情' },
      { id: 15, kind: 'cast', speakerId: 'b', name: '秦放', text: '“我也去。”' },
      { id: 16, kind: 'cast', speakerId: 'b', name: '秦放', text: '', typing: true },
    ])
    expect(passages.map((item) => [item.kind, item.name, item.ids, item.typing])).toEqual([
      ['cast', '傅承砚', [11, 12], false], ['me', '周惟惟', [13], false], ['note', '', [14], false], ['cast', '秦放', [15, 16], true],
    ])
    expect(passages[0].paragraphs).toEqual([{ kind: 'narr', text: '他站起身。' }, { kind: 'say', text: '“走了。”' }])
    expect(buildStagePassages([{ id: 1, kind: 'cast', speakerId: 'a', name: 'x', text: '   ' }])).toEqual([])
  })
  it('卡片文字 / 场景栏', () => {
    expect(theaterCardLabel({ title: '雪山' }, 3, false)).toBe('🎭 小剧场《雪山》 · 3 段 · 点开看')
    expect(theaterCardLabel({}, 5, true)).toBe('🎭 小剧场 · 5 段 · 已落幕 · 点开重看')
    expect(theaterStatusParts({ time: '周末', place: '雪山' })).toEqual(['🕰 周末', '📍 雪山'])
    expect(theaterStatusParts({})).toEqual([])
  })
})

describe('v454 时间地点', () => {
  it('开演面板可填，存在 theater 上；预填只取一眼能看出的', () => {
    const made = createPhoneTheater({ castIds: ['a'], background: 'x', time: ' 周末午后 ', place: '雪山木屋', memberIds: ['a'], startMsgId: 1, now: 2, makeId: () => 'id' })
    expect(made).toMatchObject({ time: '周末午后', place: '雪山木屋' })
    expect(createPhoneTheater({ castIds: ['a'], background: 'x', memberIds: ['a'], startMsgId: 1 })).not.toHaveProperty('time')
    expect(guessTheaterScene(theater().background)).toEqual({ time: '周末', place: '雪山' })
    expect(guessTheaterScene('他们吵架了')).toEqual({ time: '', place: '' })
  })
  it('【场景：时间｜地点】读最后一个、只改写到的项、空 / 不变不算', () => {
    expect(parseTheaterScene('正文\n【场景：深夜｜木屋壁炉边】')).toEqual({ time: '深夜', place: '木屋壁炉边' })
    expect(parseTheaterScene('【场景：时间：清晨｜地点：缆车站】')).toEqual({ time: '清晨', place: '缆车站' })
    expect(parseTheaterScene('[场景:同上|山顶]')).toEqual({ place: '山顶' })
    expect(parseTheaterScene('【场景：-｜-】')).toBeNull()
    expect(parseTheaterScene('没有标签')).toBeNull()
    const t = theater({ time: '周末', place: '雪山', sceneWritten: true })   // v456 写过场景栏的才算「没变返回原对象」
    expect(applyTheaterScene(t, { place: '山顶' })).toMatchObject({ time: '周末', place: '山顶' })
    expect(applyTheaterScene(t, { time: '周末' })).toBe(t)
    expect(applyTheaterScene(t, null)).toBe(t)
  })
  it('标签不显示、不进记录（cleanPhoneOutput 剥掉），流式也藏住', () => {
    expect(stripTheaterSceneTag('“走吧。”\n【场景：深夜｜木屋】')).toBe('“走吧。”')
    expect(cleanPhoneOutput('他推开门。\n“到了。”\n【场景：深夜｜木屋】\n[心声:她冷不冷]')).toBe('他推开门。\n“到了。”')
    expect(phoneStreamPreview('他推开门。\n【场景：深')).toBe('他推开门。')
  })
  it('提示词：给当前时间地点、教写标签；没定时让演员定', () => {
    const block = buildPhoneTheaterBlock({ theater: theater({ time: '周末', place: '雪山' }), speakerName: '傅承砚', castNames: ['傅承砚'], audienceNames: ['秦放'], userName: '周惟惟' })
    expect(block).toContain('此刻场景：时间 周末｜地点 雪山')
    expect(block).toContain('时间：……\n地点：……')   // v456 改成正文剧情的场景栏写法
    expect(buildPhoneTheaterBlock({ theater: theater(), speakerName: '傅承砚', castNames: ['傅承砚'], audienceNames: [], userName: '周惟惟' })).toContain('还没定，你按背景定')
  })
  it('接线：演员的回复里有标签就更新进行中的 theater', () => {
    expect(app).toContain('stage.castIds.includes(speaker.id) ? parseTheaterScene(output) || parseTheaterScene(cleanOutput || output) : null')
    expect(app).toContain('fillTheaterSceneGuess(applyTheaterScene(now, scene))')
  })
})

describe('v454 一条回复 = 一整段（不拆成一句一行）', () => {
  it('提示词明确不适用「一句一行」，按小说写；最后检查同样', () => {
    const block = buildPhoneTheaterBlock({ theater: theater(), speakerName: '傅承砚', castNames: ['傅承砚'], audienceNames: [], userName: '周惟惟' })
    expect(block).toContain('不适用「一句一行、只写说出口的话、不写动作」')
    expect(block).toContain('不要拆成一句一行的聊天消息')
    expect(phoneTheaterFinalGuard('傅承砚', '周惟惟')).toContain('不拆成一句一行的聊天')
  })
  it('窗口里不走 splitPhoneBubbles：戏里的消息排成 passage；群聊里收成一张卡', () => {
    expect(stageTsx).not.toContain('splitPhoneBubbles')
    expect(app).toContain('const items = theaterStageItems(activeConversation, stage, isGenerating); return buildStagePassages(items, { opening: stageOpeningScene(stage, items) })')
    expect(app).toContain('if (theaterCardAt.get(message.id) !== stage.id) return null')
    expect(app).toContain('theaterCardLabel(stage, count, ended)')
  })
})

describe('v454 窗口', () => {
  it('开演 / 横幅 / 卡片打开；✕ 收起不再自动弹；落幕关窗口', () => {
    expect(app).toContain('setStageView({ conversationId, theaterId: theater.id })   // v454 开演直接进小剧场窗口')
    expect(app).toContain('stageMinimizedRef.current.add(stage.id); setStageView(null) }}')
    expect(app).toContain("setStageView((current) => current?.conversationId === conversationId ? null : current)   // v454 落幕关窗口")
    expect(app).toContain('<PhoneTheaterBanner theater={activeConversation.phone.theater}')
  })
  it('她在窗口里说的走群聊发送；顶栏 ✕ / 弹幕 开关 / 落幕（要确认）', () => {
    expect(app).toContain('sendStageLine(conversationId, text) }}')
    expect(app).toContain('void sendMessage(text)')
    expect(stageTsx).toContain("弹幕 {danmakuOn ? '开' : '关'}")
    expect(stageTsx).toContain('role="alertdialog" aria-label="确认落幕"')
    expect(stageTsx).toContain('<PhoneDanmakuLayer items={danmaku} onDone={onDanmakuDone} />')
  })
  it('键盘：窗口在内联高度列表里、standalone bottom:auto；不用毛玻璃', () => {
    expect(readFileSync('index.html', 'utf8')).toContain('.pwx-stage-layer')
    expect(css).toContain('html[data-standalone] .pwx-stage-layer { bottom: auto; }')
    expect(css.slice(css.indexOf('/* v454')).includes('backdrop-filter')).toBe(false)
  })
})
