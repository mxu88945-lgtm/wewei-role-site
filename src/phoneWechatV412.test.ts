import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { extractInnerVoice, stripInnerVoice, withInnerVoice } from './phoneInnerVoice'
import { cleanPhoneOutput, phoneDmRules, phoneFinalGuard, phoneModeRules, phoneStreamPreview } from './phoneGroup'
import { splitPhoneBubbles } from './phoneBubbles'

const app = readFileSync('src/App.tsx', 'utf8')
const css = readFileSync('src/phone-wechat.css', 'utf8')
const wechat = readFileSync('src/PhoneWechat.tsx', 'utf8') + readFileSync('src/usePhoneLongPress.ts', 'utf8')

describe('v412 小手机心声', () => {
  it('取最后一个心声，正文剥掉', () => {
    expect(extractInnerVoice('喝水了没\n别光顾着笑。\n[心声:其实挺想她的]')).toEqual({ text: '喝水了没\n别光顾着笑。', voice: '其实挺想她的' })
    expect(extractInnerVoice('嗯\n【心声：先别让她看出来】').voice).toBe('先别让她看出来')
    expect(extractInnerVoice('没有心声').voice).toBe('')
  })
  it('流式半截、清理、存储放回', () => {
    expect(stripInnerVoice('好。\n[心声:我', true)).toBe('好。')
    expect(cleanPhoneOutput('好。\n[心声:想她]')).toBe('好。')
    expect(phoneStreamPreview('好。\n[心声:其实')).toBe('好。')
    expect(withInnerVoice('好。', '想她')).toBe('好。\n[心声:想她]')
    expect(withInnerVoice('好。', '')).toBe('好。')
  })
  it('生成时先取心声再清理、最后放回存储', () => {
    expect(app).toContain("extractInnerVoice(cleanOutput || output).voice")
    expect(app).toContain('withInnerVoice(ensurePlotImageTags(')
  })
})

describe('v412 小手机提示词：短消息、不写动作', () => {
  it('群聊和私聊都一句一行、带心声，不再允许动作旁白', () => {
    for (const rules of [phoneModeRules('谢聿衡', ['谢聿衡', '虞山行'], '周惟惟'), phoneDmRules('谢聿衡', '周惟惟'), phoneFinalGuard('谢聿衡', '周惟惟')]) {
      expect(rules).toContain('一句一行')
      expect(rules).toContain('[心声:')
      expect(rules).not.toContain('可以写动作、旁白和心理活动')
      expect(rules).not.toContain('按语意分自然段')
    }
  })
})

describe('v412 气泡拆分', () => {
  it('一行一个气泡，旧动作单独拿出来', () => {
    expect(splitPhoneBubbles('别光顾着笑\n*盯着屏幕顿了很久*\n听话。', { short: false })).toEqual([
      { kind: 'say', text: '别光顾着笑' }, { kind: 'act', text: '盯着屏幕顿了很久' }, { kind: 'say', text: '听话。' },
    ])
  })
  it('旧的长段落切成几条，论坛卡片整块', () => {
    const long = '虞山行刚才踩我倒是踩得挺利落，说我是十二年的旧账没算明白。但你这句听着可比那份协议还要狠得多。戏里我是在雨廊下失控，在楼下守了整夜。我也死死按着那两枚素圈不肯放手。'
    const parts = splitPhoneBubbles(long + long, { short: false })
    expect(parts.length).toBeGreaterThan(1)
    expect(splitPhoneBubbles('看这个\n【分享论坛帖子】《标题》（板块·他）\n正文', { short: false }).slice(-1)[0]?.text).toContain('正文')
  })
})

describe('v412 微信样式与长按菜单', () => {
  it('小手机不再走档案主题，消息上没有可见操作按钮，长按出菜单', () => {
    expect(app).toContain("const archiveTheme = activeConversation?.phone ? null :")
    expect(app).toContain('data-pwx-mid={message.id}')
    expect(app).toContain("{...(activeConversation?.phone ? phoneLongPress.handlers : {})}")
    for (const label of ["'复制'", "'引用'", "'删除'", "'重新生成'"]) expect(app).toContain(`label: ${label}`)
    expect(wechat).toContain('const PRESS_MS = 460')
  })
  it('头像白点 + 心声卡；输入栏 语音/输入/表情/加号', () => {
    expect(css).toContain('.pwx-avatar.has-voice::after')
    expect(css).toContain('grid-template-areas: "thumbs thumbs thumbs thumbs" "quote quote quote quote" "voice input emoji plus" "panel panel panel panel"')
    expect(app).toContain('className="pwx-key pwx-voice-key"')
    expect(app).toContain('className="pwx-key pwx-emoji-key"')
  })
  it('消息区不用 backdrop-filter（输入栏里只有 none），浮层不用裸 header', () => {
    expect(css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/-webkit-backdrop-filter: none !important; backdrop-filter: none !important;/g, '')).not.toMatch(/backdrop-filter/)
    expect(wechat).not.toMatch(/<header/)
  })
})
