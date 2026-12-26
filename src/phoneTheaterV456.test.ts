import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { applyTheaterScene, buildPhoneTheaterBlock, buildStagePassages, phoneTheaterFinalGuard, phoneTheaterNudge, setTheaterSceneManual, stageOpeningScene, stageRegenTarget, theaterSceneHeaderDue, type PhoneTheater, type StageItem } from './phoneTheater'
import { hideStreamingSceneHeader, parseTheaterScene, sameTheaterScene, stripTheaterSceneTag } from './theaterScene'
import { cleanPhoneOutput, phoneStreamPreview } from './phoneGroup'
import { TheaterSceneCard } from './PhoneTheater'

const app = readFileSync('src/App.tsx', 'utf8')
const css = readFileSync('src/phone-wechat.css', 'utf8')
const base: PhoneTheater = { id: 't', castIds: ['a'], background: '周末去瑞士雪山滑雪', startedAt: 1, startMsgId: 0 }
const story = '时间：一月十二日，清晨\n地点：临江市·谢氏私立医院顶层独立套房\n环境：冬日晨光穿透落地玻璃漫入室内，空气里浮动着温粥与消毒水交织的微凉气息。\n\n那声干脆利落的挂断轻响落进安静的套房里。'

describe('v456 读场景栏（正文剧情同一个写法）', () => {
  it('开头三行 / <scene> 包着 / 带 emoji 前缀都认，环境留整句', () => {
    expect(parseTheaterScene(story)).toEqual({ time: '一月十二日，清晨', place: '临江市·谢氏私立医院顶层独立套房', env: '冬日晨光穿透落地玻璃漫入室内，空气里浮动着温粥与消毒水交织的微凉气息。' })
    expect(parseTheaterScene('<scene>时间：深夜\n地点：木屋</scene>\n他推门。')).toEqual({ time: '深夜', place: '木屋' })
    expect(parseTheaterScene('⏰ 时间：午后\n🏙️ 地点：雪道\n他笑了。')).toEqual({ time: '午后', place: '雪道' })
    expect(parseTheaterScene('环境：雪落无声\n时间：黄昏\n地点：缆车站\n正文')).toEqual({ time: '黄昏', place: '缆车站', env: '雪落无声。' })
  })
  it('一行「时间：明天」不算；正文中间的时间：不算', () => {
    expect(parseTheaterScene('时间：明天\n一起去吗')).toBeNull()
    expect(parseTheaterScene('他看了看表。\n时间：深夜\n地点：木屋')).toBeNull()
  })
  it('v455 标签照样认，第三项 = 环境；后写的标签盖过开头的', () => {
    expect(parseTheaterScene('正文\n【场景：深夜｜木屋壁炉边｜炉火噼啪作响】')).toEqual({ time: '深夜', place: '木屋壁炉边', env: '炉火噼啪作响。' })
    expect(parseTheaterScene('【场景：时间：清晨｜地点：缆车站｜环境：雾很浓】')).toEqual({ time: '清晨', place: '缆车站', env: '雾很浓。' })
    expect(parseTheaterScene('正文\n【环境：风很大】\n【场景：夜里｜山顶】')).toEqual({ time: '夜里', place: '山顶', env: '风很大。' })
    expect(parseTheaterScene('时间：午后\n地点：雪道\n环境：阳光刺眼。\n正文\n【场景：深夜｜木屋】')).toEqual({ time: '深夜', place: '木屋' })
    expect(parseTheaterScene('【场景：深夜/木屋】')).toEqual({ time: '深夜', place: '木屋' })
  })
  it('剥掉：带环境的场景栏平时也剥；只有时间地点两行的，只在窗口里（anyHeader）剥', () => {
    expect(stripTheaterSceneTag(story)).toBe('那声干脆利落的挂断轻响落进安静的套房里。')
    expect(cleanPhoneOutput(story + '\n[心声:别走]')).toBe('那声干脆利落的挂断轻响落进安静的套房里。')
    expect(stripTheaterSceneTag('时间：周六下午\n地点：老地方\n别迟到')).toBe('时间：周六下午\n地点：老地方\n别迟到')
    expect(stripTheaterSceneTag('时间：周六下午\n地点：老地方\n别迟到', { anyHeader: true })).toBe('别迟到')
    expect(stripTheaterSceneTag('正文\n【场景：深夜｜木屋｜风雪】')).toBe('正文')
  })
  it('流式：开头的场景栏行不闪出来', () => {
    expect(hideStreamingSceneHeader('时间：清晨\n地点：医院\n他')).toBe('他')
    expect(phoneStreamPreview('时间：清晨\n地点：医院\n环境：很冷。\n他推门进来。')).toBe('他推门进来。')
    expect(phoneStreamPreview('他推门。\n【环境：冷')).toBe('他推门。')
  })
  it('sameTheaterScene 只比时间地点', () => {
    expect(sameTheaterScene({ time: '深夜', place: '木屋', env: 'a' }, { time: '深夜', place: '木屋' })).toBe(true)
    expect(sameTheaterScene({ time: '深夜', place: '木屋' }, { time: '清晨', place: '木屋' })).toBe(false)
  })
})

describe('v456 状态：环境、写过场景栏', () => {
  it('apply 记环境、写过；换地方没给环境 → 旧环境去掉', () => {
    const a = applyTheaterScene(base, { time: '午后', place: '雪道', env: '阳光刺眼。' })
    expect(a).toMatchObject({ time: '午后', place: '雪道', env: '阳光刺眼。', sceneWritten: true })
    expect(applyTheaterScene(a, { time: '午后', place: '雪道' })).toBe(a)
    expect(applyTheaterScene(a, { place: '木屋' }).env).toBeUndefined()
  })
  it('手动改：可写环境；换了时间地点没传环境 → 去掉', () => {
    const a = { ...base, time: '午后', place: '雪道', env: '风大。' }
    expect(setTheaterSceneManual(a, { time: '午后', place: '雪道', env: '雪停了' }).env).toBe('雪停了')
    expect(setTheaterSceneManual(a, { time: '夜里', place: '雪道' }).env).toBeUndefined()
  })
  it('开场那条（没写过）一定要写；写过且齐了就不逼', () => {
    expect(theaterSceneHeaderDue({ time: '午后', place: '雪道' })).toBe(true)
    expect(theaterSceneHeaderDue({ time: '午后', place: '雪道', sceneWritten: true })).toBe(false)
    expect(theaterSceneHeaderDue({ time: '午后', sceneWritten: true })).toBe(true)
  })
})

describe('v456 提示词', () => {
  it('教三行场景栏（时间/地点/环境），开场必须写；之后转场才写', () => {
    const open = buildPhoneTheaterBlock({ theater: { ...base, time: '午后', place: '雪道' }, speakerName: '傅承砚', castNames: ['傅承砚'], audienceNames: [], userName: '周惟惟' })
    expect(open).toContain('时间：……\n地点：……\n环境：')
    expect(open).toContain('这是你们这场戏的开场：这次回复必须以场景栏开头')
    const later = buildPhoneTheaterBlock({ theater: { ...base, time: '午后', place: '雪道', env: '风大。', sceneWritten: true }, speakerName: '傅承砚', castNames: ['傅承砚'], audienceNames: [], userName: '周惟惟' })
    expect(later).toContain('｜环境 风大。')
    expect(later).toContain('只有转场')
    expect(later).not.toContain('必须以场景栏开头')
    expect(phoneTheaterFinalGuard('傅承砚', '周惟惟', { time: '午后', place: '雪道' })).toContain('【必须】这次回复第一行就是场景栏')
    expect(phoneTheaterFinalGuard('傅承砚', '周惟惟', { time: '午后', place: '雪道', sceneWritten: true })).not.toContain('【必须】')
    expect(phoneTheaterNudge({ userName: '周惟惟', open: true })).toContain('先写三行场景栏')
  })
})

describe('v456 窗口里的场景卡', () => {
  const cast = (id: number, text: string, scene?: StageItem['scene']): StageItem => ({ id, kind: 'cast', speakerId: 'a', name: '傅承砚', text, ...(scene ? { scene } : {}) })
  it('第一条戏自己的场景栏 = 最上面那张；转场再来一张；同一处不重复', () => {
    const items = [cast(1, '他推门。', { time: '午后', place: '雪道', env: '风大。' }), { id: 2, kind: 'me' as const, name: '周惟惟', text: '走吧' }, cast(3, '他跟上。', { time: '午后', place: '雪道' }), cast(4, '入夜。', { time: '深夜', place: '木屋' })]
    const passages = buildStagePassages(items, { opening: stageOpeningScene({ ...base, time: '深夜', place: '木屋' }, items) })
    // v459 卡挂在那段戏上（名字 → 卡 → 正文），不再单独一段
    expect(passages.map((p) => p.kind)).toEqual(['cast', 'me', 'cast', 'cast'])
    expect(passages[0].scene).toEqual({ time: '午后', place: '雪道', env: '风大。' })
    expect(passages[2].scene).toBeUndefined()
    expect(passages[3].scene).toEqual({ time: '深夜', place: '木屋' })
    expect(stageRegenTarget(passages, false)).toBe(4)
  })
  it('没写过场景栏（老场次）：最上面用当前场景（猜的也算）；后面换过场 → 按背景猜', () => {
    const items = [cast(1, '他推门。')]
    expect(buildStagePassages(items, { opening: stageOpeningScene({ ...base, time: '周末', place: '雪山', sceneGuess: true }, items) })[0]).toMatchObject({ kind: 'scene', scene: { time: '周末', place: '雪山' } })
    const moved = [cast(1, '他推门。'), cast(2, '入夜。', { time: '深夜', place: '木屋' })]
    expect(stageOpeningScene({ ...base, time: '深夜', place: '木屋' }, moved)).toEqual({ time: '周末', place: '雪山' })
    expect(buildStagePassages([cast(1, 'x')], { opening: stageOpeningScene({ ...base, background: '吵架了' }, [cast(1, 'x')]) })[0].kind).toBe('cast')
    // 还没人开口也先给一张（开演那一刻）
    expect(buildStagePassages([], { opening: stageOpeningScene({ ...base, time: '午后', place: '雪道' }, []) }).map((p) => p.kind)).toEqual(['scene'])
  })
  it('卡片：THEATER · SCENE + 时间/地点/环境三行；没环境就两行', () => {
    const html = renderToStaticMarkup(TheaterSceneCard({ scene: { time: '一月十二日，清晨', place: '临江市', env: '冬日晨光。' } }))
    expect(html).toContain('THEATER · SCENE')
    expect(html).toContain('<span>时间：</span>一月十二日，清晨')
    expect(html).toContain('<span>环境：</span>冬日晨光。')
    expect(renderToStaticMarkup(TheaterSceneCard({ scene: { time: '午后', place: '雪道' } }))).not.toContain('环境')
    expect(css).toMatch(/\.pwx-stage-scene-card \{[^}]*border-left: 3px solid/)
    expect(css).not.toMatch(/\.pwx-stage-scene-card \{[^}]*backdrop-filter/)
  })
  it('接线：存 stageScene、窗口里剥场景栏、开场卡', () => {
    expect(app).toContain('...(stageSceneForMessage ? { stageScene: stageSceneForMessage } : {})')
    expect(app).toContain("parseTheaterScene(message.text || '') || message.stageScene || null")
    expect(app).toContain('{ anyHeader: true }')
    expect(app).toContain('stageOpeningScene(stage, items)')
  })
})
