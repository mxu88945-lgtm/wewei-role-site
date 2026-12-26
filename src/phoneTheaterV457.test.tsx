import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { buildPhoneTheaterBlock, buildStagePassages, phoneTheaterFinalGuard, type PhoneTheater, type StageItem } from './phoneTheater'
import { buildReplyHelperMessages } from './replyHelper'
import { cleanPhoneOutput } from './phoneGroup'
import { extractInnerVoice } from './phoneInnerVoice'
import { PhoneTheaterStage } from './PhoneTheater'

const app = readFileSync('src/App.tsx', 'utf8')
const css = readFileSync('src/phone-wechat.css', 'utf8')
const tsx = readFileSync('src/PhoneTheater.tsx', 'utf8')
const base: PhoneTheater = { id: 't', castIds: ['a', 'b'], background: '周末去瑞士雪山滑雪', startedAt: 1, startMsgId: 0, time: '周末午后', place: '雪山木屋' }

describe('v457 心声挂在段落上', () => {
  it('同一个人并段时心声按顺序收齐；她的段没有心声', () => {
    const items: StageItem[] = [
      { id: 1, kind: 'cast', speakerId: 'a', name: '谢聿衡', text: '他推开门。', voice: '她冷不冷' },
      { id: 2, kind: 'cast', speakerId: 'a', name: '谢聿衡', text: '“进来。”', voice: '耳朵好红，可爱' },
      { id: 3, kind: 'me', name: '周惟惟', text: '“哦。”' },
      { id: 4, kind: 'cast', speakerId: 'b', name: '傅承砚', text: '他没说话。' },
    ]
    const passages = buildStagePassages(items)
    expect(passages[0].voices).toEqual(['她冷不冷', '耳朵好红，可爱'])
    expect(passages[1].voices).toBeUndefined()
    expect(passages[2].voices).toBeUndefined()
  })
  it('演员的 [心声:…] 从正文剥掉，另取得到', () => {
    const raw = '他推开门。\n“到了。”\n[心声:她居然真的来了，偷乐]'
    expect(cleanPhoneOutput(raw)).toBe('他推开门。\n“到了。”')
    expect(extractInnerVoice(raw).voice).toBe('她居然真的来了，偷乐')
  })
  it('提示词仍要写 [心声]，并说可以俏皮坦白', () => {
    const block = buildPhoneTheaterBlock({ theater: base, speakerName: '谢聿衡', userName: '周惟惟', castNames: ['谢聿衡', '傅承砚'], audienceNames: [] })
    expect(block).toContain('[心声:…]')
    expect(block).toContain('俏皮')
    expect(phoneTheaterFinalGuard('谢聿衡', '周惟惟')).toContain('[心声:…]（没说出口的一句，可以俏皮坦白）')
  })
  it('App 把心声挂到 StageItem 上', () => {
    expect(app).toContain("extractInnerVoice(message.text || '').voice\n      return [{ id: message.id, kind: 'cast'")
    expect(app).toContain('...(voice ? { voice } : {})')
  })
})

describe('v457 头像', () => {
  const passages = buildStagePassages([
    { id: 1, kind: 'cast', speakerId: 'a', name: '谢聿衡', text: '他推开门。', voice: '她冷不冷' },
    { id: 2, kind: 'me', name: '周惟惟', text: '“哦。”' },
    { id: 3, kind: 'cast', speakerId: 'b', name: '傅承砚', text: '他没说话。' },
  ])
  const html = renderToStaticMarkup(<PhoneTheaterStage theater={base} ended={false} passages={passages} castNames={['谢聿衡', '傅承砚']} userName="周惟惟" multiCast danmakuOn={false} danmaku={[]} onDanmakuDone={() => {}} onToggleDanmaku={() => {}} onEnd={() => {}} onClose={() => {}} onSend={() => {}} avatars={{ a: 'data:image/png;base64,AA' }} userAvatar="data:image/png;base64,BB" onHelp={async () => ''} />)
  it('演员头像是按钮（有心声带小点），没头像用名字末字；她的头像在她那段', () => {
    expect(html).toContain('class="pwx-stage-face has-voice" aria-label="看谢聿衡这段的心声"')
    expect(html).toContain('src="data:image/png;base64,AA"')
    expect(html).toContain('aria-label="傅承砚的头像"><i>砚</i>')
    expect(html).toMatch(/pwx-stage-passage me"><div class="pwx-stage-who"><span class="pwx-stage-face" aria-hidden="true"><img src="data:image\/png;base64,BB"/)
  })
  it('✦ 帮答按钮在「说」左边', () => {
    expect(html.indexOf('pwx-stage-help')).toBeGreaterThan(0)
    expect(html.indexOf('pwx-stage-help')).toBeLessThan(html.indexOf('pwx-stage-say'))
  })
  it('CSS：30px 圆头像、她那侧反向、心声小点、无毛玻璃', () => {
    expect(css).toContain('.pwx-stage-face { position: relative; flex: none; display: inline-grid; place-items: center; width: 30px; height: 30px;')
    expect(css).toContain('.pwx-stage-passage.me .pwx-stage-who { flex-direction: row-reverse;')
    expect(css).toContain('.pwx-stage-face.has-voice::after')
    const v457 = css.slice(css.indexOf('/* v457 小剧场'))
    expect(v457).not.toContain('backdrop-filter')
  })
  it('心声卡复用群里的 PhoneVoiceCard，新按钮都走一下点按', () => {
    expect(tsx).toContain("import { PhoneVoiceCard } from './PhoneWechat'")
    expect(tsx).toContain('{...tap(help)}')
    expect(tsx).toContain('{...tap(() => { if (voices.length) setVoiceOf({ name: label, voices }) })}')
  })
  it('App 传演员头像和她的小手机头像', () => {
    // v461 头像表也带群里所有人（中途下台的人以前那几段还有头像）
    expect(app).toContain('avatars={Object.fromEntries([...new Set([...stage.castIds, ...(activeConversation.participantIds || [])])].map((id) => [id, characters.find((item) => item.id === id)?.avatar]))} userAvatar={identityFor(activeConversation).avatar}')
  })
})

describe('v457 AI 帮答（照搬群里那套 + 番外场景）', () => {
  it('同一份 buildReplyHelperMessages，多一段小剧场', () => {
    const messages = buildReplyHelperMessages({ userName: '周惟惟', userDescription: '', conversationTitle: '群 · 小剧场', recentMessages: [{ author: '谢聿衡', text: '他推开门。' }], theater: { background: '周末去瑞士雪山滑雪', time: '周末午后', place: '雪山木屋', castNames: ['谢聿衡'] } })
    expect(messages).toHaveLength(2)
    expect(String(messages[0].content)).toContain('你是“AI 帮答”')
    expect(String(messages[0].content)).toContain('【小剧场番外｜此刻在演】')
    expect(String(messages[0].content)).toContain('此刻场景：时间 周末午后｜地点 雪山木屋')
    expect(String(messages[0].content)).toContain('不写场景栏、不写 [心声]')
    expect(String(messages[1].content)).toContain('谢聿衡：他推开门。')
  })
  it('没传 theater 时群里的帮答一字不变', () => {
    const messages = buildReplyHelperMessages({ userName: '周惟惟', userDescription: '', conversationTitle: 'x', recentMessages: [] })
    expect(String(messages[0].content)).not.toContain('小剧场')
  })
  it('App：同一个帮答渠道 / 模型、同参数，只填输入框；落幕不给', () => {
    const fn = app.slice(app.indexOf('const generateStageHelperDraft'), app.indexOf('/** v455 她在窗口里点场景栏'))
    expect(fn).toContain('apiChannels.find((item) => item.id === replyHelperApiId) || api')
    expect(fn).toContain('withApiModel(baseChannel, replyHelperModelName || baseChannel.modelName)')
    expect(fn).toContain('maxTokens: REPLY_HELPER_MAX_TOKENS')
    expect(fn).toContain('cleanReplyHelperDraft(output)')
    expect(fn).not.toContain('sendMessage')
    expect(app).toContain('onHelp={ended ? undefined : (current) => generateStageHelperDraft(conversationId, stage.id, current)}')
    expect(tsx).toContain("setHelpError(reason instanceof Error ? reason.message : 'AI 帮答没写出来')")
  })
})
