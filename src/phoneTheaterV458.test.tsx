import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { buildStagePassages, type PhoneTheater } from './phoneTheater'
import { PhoneTheaterStage } from './PhoneTheater'
import { STAGE_INPUT_LINE, STAGE_INPUT_MIN_H, stageInputHeight, stageInputLines, stageInputMaxHeight } from './stageInputSize'

const css = readFileSync('src/phone-wechat.css', 'utf8')
const tsx = readFileSync('src/PhoneTheater.tsx', 'utf8')
const base: PhoneTheater = { id: 't', castIds: ['a'], background: '周末去瑞士雪山滑雪', startedAt: 1, startMsgId: 0, time: '周末', place: '雪山' }

describe('v458 小剧场输入框自动长高', () => {
  it('最少一行 48px；最多键盘上方 40% 或 8 行取小', () => {
    expect(STAGE_INPUT_MIN_H).toBe(48)
    expect(stageInputMaxHeight(470)).toBe(188) // iPhone 键盘开着
    expect(stageInputMaxHeight(2000)).toBe(Math.round(STAGE_INPUT_LINE * 8 + 22)) // 8 行封顶
    expect(stageInputMaxHeight(60)).toBe(STAGE_INPUT_MIN_H) // 再小也留一行
  })
  it('按内容长，超过上限就框里滚', () => {
    expect(stageInputHeight(20 + STAGE_INPUT_LINE, 470)).toEqual({ height: 48, scroll: false })
    expect(stageInputHeight(20 + STAGE_INPUT_LINE * 4, 470)).toEqual({ height: Math.ceil(20 + STAGE_INPUT_LINE * 4 + 2), scroll: false })
    expect(stageInputHeight(20 + STAGE_INPUT_LINE * 12, 470)).toEqual({ height: 188, scroll: true })
    expect(stageInputLines(20 + STAGE_INPUT_LINE * 5)).toBe(5)
    expect(stageInputLines(0)).toBe(1)
  })
  it('CSS：16px 字、行高 1.6、多行圆角矩形、不再写死 44px / max 120px', () => {
    expect(css).toMatch(/\.pwx-stage-input textarea \{[^}]*font-size: 16px; line-height: 1\.6;/)
    expect(css).toMatch(/\.pwx-stage-field\.multi textarea \{[^}]*border-radius: 16px;/)
    expect(css).not.toContain('height: 44px; max-height: 120px')
    expect(css).toMatch(/\.pwx-stage-input \{[^}]*align-items: flex-end;/)
    expect(css).toMatch(/\.pwx-stage-editor \{ position: absolute; inset: 0;/)
  })
  it('✦ / 输入框 / 说 顺序不变；一开始没有 ⤢ 和大编辑', () => {
    const passages = buildStagePassages([{ id: 1, kind: 'cast', speakerId: 'a', name: '傅承砚', text: '他没说话。' }])
    const html = renderToStaticMarkup(<PhoneTheaterStage theater={base} ended={false} passages={passages} castNames={['傅承砚']} userName="周惟惟" multiCast={false} danmakuOn={false} danmaku={[]} onDanmakuDone={() => {}} onToggleDanmaku={() => {}} onEnd={() => {}} onClose={() => {}} onSend={() => {}} onHelp={async () => ''} />)
    const help = html.indexOf('pwx-stage-help'), field = html.indexOf('pwx-stage-field'), say = html.indexOf('pwx-stage-say')
    expect(help).toBeGreaterThan(0)
    expect(field).toBeGreaterThan(help)
    expect(say).toBeGreaterThan(field)
    expect(html).not.toContain('pwx-stage-expand')
    expect(html).not.toContain('pwx-stage-editor')
  })
  it('超过 3 行出 ⤢；大编辑有「完成」和「说」；帮答填完回到草稿开头；长高时贴底', () => {
    expect(tsx).toContain('inputLines > STAGE_INPUT_EXPAND_LINES && <button type="button" className="pwx-stage-expand"')
    expect(tsx).toContain('className="pwx-stage-editor-done" {...tap(closeSheet)}>完成</button>')
    expect(tsx).toMatch(/pwx-stage-editor-head[\s\S]*className="pwx-stage-say" disabled=\{!line\.trim\(\)\} \{\.\.\.tap\(send\)\}>说<\/button>/)
    expect(tsx).toContain('draftTop.current = true')
    expect(tsx).toContain('el.setSelectionRange(0, 0)')
    expect(tsx).toContain('if (wasPinned) box.scrollTop = box.scrollHeight')
  })
})
