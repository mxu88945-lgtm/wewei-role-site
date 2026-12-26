import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { applyTheaterScene, buildPhoneTheaterBlock, buildStagePassages, fillTheaterSceneGuess, guessTheaterScene, isStageFailedReply, phoneTheaterFinalGuard, setTheaterSceneManual, stageFailLabel, stageRegenTarget, theaterSceneNeeded, type PhoneTheater, type StageItem } from './phoneTheater'
import { parseTheaterScene, stripTheaterSceneTag } from './theaterScene'
import { cleanPhoneOutput, phoneStreamPreview } from './phoneGroup'

const app = readFileSync('src/App.tsx', 'utf8')
const stageTsx = readFileSync('src/PhoneTheater.tsx', 'utf8')
const css = readFileSync('src/phone-wechat.css', 'utf8')
const base: PhoneTheater = { id: 't1', castIds: ['fu'], background: '周末和傅承砚去瑞士雪山滑雪', startedAt: 1, startMsgId: 10 }

describe('v455 失败行 / 重新生成', () => {
  it('没连上的灰字、空回复算失败；她的、灰字、正常回复不算', () => {
    expect(isStageFailedReply({ role: 'assistant', characterId: 'fu', phoneNotice: true, finishReason: 'request_failed' }, '')).toBe(true)
    expect(isStageFailedReply({ role: 'assistant', characterId: 'fu' }, '')).toBe(true)
    expect(isStageFailedReply({ role: 'assistant', characterId: 'fu' }, '他笑了。')).toBe(false)
    expect(isStageFailedReply({ role: 'assistant', phoneNotice: true }, '')).toBe(false)
    expect(isStageFailedReply({ role: 'user', characterId: 'fu' }, '')).toBe(false)
    expect(stageFailLabel('傅承砚')).toBe('傅承砚这段没写出来')
  })
  it('失败行单独一段；重新生成只挂在最后一段演员的戏上', () => {
    const items: StageItem[] = [
      { id: 11, kind: 'cast', speakerId: 'fu', name: '傅承砚', text: '他抬手。' },
      { id: 12, kind: 'cast', speakerId: 'fu', name: '傅承砚', text: '“跟紧了。”' },
    ]
    const passages = buildStagePassages(items)
    expect(passages).toHaveLength(1)
    expect(stageRegenTarget(passages, false)).toBe(12)
    expect(stageRegenTarget(passages, true)).toBeNull()
    const withMe = buildStagePassages([...items, { id: 13, kind: 'me', name: '周惟惟', text: '好呀' }])
    expect(stageRegenTarget(withMe, false)).toBeNull()
    const withFail = buildStagePassages([...items, { id: 13, kind: 'fail', speakerId: 'fu', name: '傅承砚', text: '' }])
    expect(withFail[1].kind).toBe('fail')
    expect(stageRegenTarget(withFail, false)).toBeNull()
    const typing = buildStagePassages([{ ...items[0], typing: true }])
    expect(stageRegenTarget(typing, false)).toBeNull()
    const withNote = buildStagePassages([...items, { id: 13, kind: 'note', name: '', text: '周惟惟发了一个表情' }])
    expect(stageRegenTarget(withNote, false)).toBe(12)
  })
  it('接线：窗口重新生成走 regenerateMessage（群里长按同一条），失败的不当旧版本；小剧场里不管 muteFailNotice 都留失败行', () => {
    expect(app).toContain('void regenerateMessage(message, inCast ? { phoneNudge: phoneTheaterNudge(')
    expect(app).toContain("...(failedReply ? {} : { replacement: message })")
    expect(app).toContain('(!latestPhone?.muteFailNotice || castFailed)')
    expect(app).toContain("kind: 'fail'")
    expect(app).toContain('onRegenerate={(id) => regenerateStageMessage(conversationId, id)}')
    expect(stageTsx).toContain('· 重新生成')
    expect(stageTsx).toContain('↻ 重新生成')
  })
  it('一下点按：群里那张卡 / 在群里展开 用 oneTap（pointerup），窗口按钮用 useOneTap', () => {
    expect(app).toMatch(/pwx-stage-card\$\{ended \? ' ended' : ''\}`\} \{\.\.\.oneTap\(/)
    expect(app).toContain('className="pwx-stage-card-expand" {...oneTap(')
    expect(readFileSync('src/oneTap.ts', 'utf8')).toContain('export function oneTap(')
    expect(stageTsx).toMatch(/className="pwx-stage-regen"[^>]*\{\.\.\.tap\(/)
  })
})

describe('v455 场景标签更宽 + 必写 + 兜底', () => {
  it('认各种写法', () => {
    expect(parseTheaterScene('正文\n【场景:周末午后|雪山】')).toEqual({ time: '周末午后', place: '雪山' })
    expect(parseTheaterScene('【 场景 ： 深夜 ｜ 木屋壁炉边 】')).toEqual({ time: '深夜', place: '木屋壁炉边' })
    expect(parseTheaterScene('[场景：清晨/酒店套房]')).toEqual({ time: '清晨', place: '酒店套房' })
    expect(parseTheaterScene('【场景：时间：黄昏，地点：雪道尽头】')).toEqual({ time: '黄昏', place: '雪道尽头' })
    expect(parseTheaterScene('他笑了。\n【时间：第二天清晨】【地点：木屋】')).toEqual({ time: '第二天清晨', place: '木屋' })
    expect(parseTheaterScene('【地点：缆车上】')).toEqual({ place: '缆车上' })
    expect(parseTheaterScene('【时间线】很长')).toBeNull()
  })
  it('全部剥掉，不进正文；流式也截断', () => {
    expect(stripTheaterSceneTag('他笑了。\n【时间：清晨】【地点：木屋】')).toBe('他笑了。')
    expect(cleanPhoneOutput('他笑了。\n【场景:午后|雪山】')).not.toContain('场景')
    expect(phoneStreamPreview('他笑了。\n【时间：清')).not.toContain('【')
  })
  it('猜：瑞士雪山 → 雪山，周末 → 周末；只有国家 → 国家', () => {
    expect(guessTheaterScene('周末和傅承砚去瑞士雪山滑雪')).toEqual({ time: '周末', place: '雪山' })
    expect(guessTheaterScene('一起去冰岛看极光').place).toBe('冰岛')
  })
  it('缺项才补、标猜的；演员写齐后不再算猜的；她手动改清掉猜的', () => {
    const guessed = fillTheaterSceneGuess(base)
    expect(guessed).toMatchObject({ time: '周末', place: '雪山', sceneGuess: true })
    expect(theaterSceneNeeded(guessed)).toBe(true)
    expect(fillTheaterSceneGuess(guessed)).toBe(guessed)
    const real = applyTheaterScene(guessed, { time: '午后', place: '雪道' })
    expect(real.sceneGuess).toBeUndefined()
    expect(theaterSceneNeeded(real)).toBe(false)
    const manual = setTheaterSceneManual(guessed, { time: ' 傍晚 ', place: '' })
    expect(manual).toMatchObject({ time: '傍晚' })
    expect(manual.place).toBeUndefined()
    expect(manual.sceneGuess).toBeUndefined()
    const full = { ...base, time: '午后', place: '雪道' }
    expect(fillTheaterSceneGuess(full)).toBe(full)
  })
  it('没定 / 猜的：最后检查末尾必须写标签，带例子；定了就不逼', () => {
    const guard = phoneTheaterFinalGuard('傅承砚', '周惟惟', base)
    expect(guard).toContain('【必须】')
    expect(guard.trim().split('\n').slice(-5).join('\n')).toContain('环境：窗外的雪还在落')   // v456 例子换成三行场景栏
    expect(phoneTheaterFinalGuard('傅承砚', '周惟惟', { time: '午后', place: '雪道', sceneWritten: true })).not.toContain('【必须】')
    expect(buildPhoneTheaterBlock({ theater: base, speakerName: '傅承砚', castNames: ['傅承砚'], audienceNames: [], userName: '周惟惟' })).toContain('这次回复必须以场景栏开头')
    expect(app).toContain('phoneTheaterFinalGuard(speaker.name, identity.name, castNow)')
  })
  it('窗口：打开时补猜的（老场次也有）；场景栏可点 → 小编辑框', () => {
    expect(app).toContain('const stageTheaterId = stageView?.theaterId')
    expect(app).toContain('onSetScene={ended ? undefined : (scene) => setStageScene(conversationId, stage.id, scene)}')
    expect(stageTsx).toContain('点此设定时间地点')
    expect(stageTsx).toContain('pwx-stage-scene-edit')
  })
})

describe('v455 名字 + 米白', () => {
  it('一对一也写名字；她的段落靠右、右边线', () => {
    expect(stageTsx).toContain('const label = passage.name')
    expect(css).toMatch(/\.pwx-stage-passage\.me \{[^}]*margin: [^;]*auto;[^}]*border-right: 2px/)
    expect(css).toMatch(/\.pwx-stage-passage\.me \.pwx-stage-speaker \{[^}]*text-align: right/)
  })
  it('米白：底 #f6f1e7、旁白 #2b2622、对白 #8a4b1f；窗口不再用深色底', () => {
    expect(css).toMatch(/\.pwx-stage-layer \{[^}]*background: #f6f1e7/)
    expect(css).toMatch(/\.pwx-stage-passage \.narr \{ color: #2b2622; \}/)
    expect(css).toMatch(/\.pwx-stage-passage \.say \{ color: #8a4b1f; \}/)
    expect(css).not.toMatch(/\.pwx-stage-layer \{[^}]*#121214/)
    const block = css.slice(css.indexOf('.pwx-stage-layer {'), css.indexOf('.pwx-stage-card-row'))
    expect(block).not.toContain('backdrop-filter')
  })
})
