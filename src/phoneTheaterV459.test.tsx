import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { buildStagePassages, type PhoneTheater, type StageItem } from './phoneTheater'
import { PhoneTheaterStage } from './PhoneTheater'

const css = readFileSync('src/phone-wechat.css', 'utf8')
const base: PhoneTheater = { id: 't', castIds: ['a'], background: '周末去瑞士雪山滑雪', startedAt: 1, startMsgId: 0, time: '周末', place: '雪山' }
const cast = (id: number, text: string, scene?: StageItem['scene']): StageItem => ({ id, kind: 'cast', speakerId: 'a', name: '傅承砚', text, ...(scene ? { scene } : {}) })
const render = (items: StageItem[], opening?: { time: string; place: string }) => renderToStaticMarkup(<PhoneTheaterStage theater={base} ended={false} passages={buildStagePassages(items, { opening })} castNames={['傅承砚']} userName="周惟惟" multiCast={false} danmakuOn={false} danmaku={[]} onDanmakuDone={() => {}} onToggleDanmaku={() => {}} onEnd={() => {}} onClose={() => {}} onSend={() => {}} onHelp={async () => ''} />)

describe('v459 场景卡归那段戏：头像+名字 → 场景卡 → 正文', () => {
  it('开场那张：名字在卡上面，卡在正文上面', () => {
    const html = render([cast(1, '他扣下雪镜。', { time: '周末午后', place: '高山黑道起点' })])
    const who = html.indexOf('pwx-stage-who'), card = html.indexOf('pwx-stage-scene-card'), prose = html.indexOf('他扣下雪镜。')
    expect(who).toBeGreaterThan(0)
    expect(card).toBeGreaterThan(who)
    expect(prose).toBeGreaterThan(card)
  })
  it('转场：同一个人连着说也另起一段、重写名字，卡在名字下面', () => {
    const items = [cast(1, '他推门。', { time: '午后', place: '雪道' }), cast(2, '入夜，他点起壁炉。', { time: '深夜', place: '木屋' })]
    const passages = buildStagePassages(items)
    expect(passages.map((p) => p.kind)).toEqual(['cast', 'cast'])
    const html = render(items)
    const second = html.indexOf('入夜，他点起壁炉。')
    const lastWho = html.lastIndexOf('pwx-stage-who', second), lastCard = html.lastIndexOf('pwx-stage-scene-card', second)
    expect(html.split('pwx-stage-speaker').length - 1).toBe(2)
    expect(lastCard).toBeGreaterThan(lastWho)
    expect(lastWho).toBeGreaterThan(html.indexOf('他推门。'))
  })
  it('没人认领的那张（正在演的场景）还是单独放最上面', () => {
    const passages = buildStagePassages([cast(1, '他没说话。')], { opening: { time: '周末', place: '雪山' } })
    expect(passages.map((p) => p.kind)).toEqual(['scene', 'cast'])
    expect(passages[1].scene).toBeUndefined()
  })
  it('✦ 帮答是 48px 浅色圆按钮', () => {
    expect(css).toMatch(/\.pwx-stage-help \{[^}]*width: 48px; height: 48px;[^}]*border-radius: 50%; background: #fbf8f1;/)
  })
})

describe('v459 小剧场 ✕ 不再穿透到群聊顶栏', () => {
  it('swallowGhostClick：窗口内吞掉 click（捕获阶段），到点放开、去掉 guard', async () => {
    const { swallowGhostClick } = await import('./ghostClick')
    const listeners: Array<{ type: string; fn: (e: Event) => void; capture: unknown }> = []
    const attrs = new Set<string>()
    const doc = {
      addEventListener: (type: string, fn: (e: Event) => void, capture: unknown) => { listeners.push({ type, fn, capture }) },
      removeEventListener: (type: string, fn: (e: Event) => void) => { const i = listeners.findIndex((l) => l.type === type && l.fn === fn); if (i >= 0) listeners.splice(i, 1) },
      documentElement: { setAttribute: (name: string) => { attrs.add(name) }, removeAttribute: (name: string) => { attrs.delete(name) } },
    }
    let t = 1000
    const release = swallowGhostClick(450, doc as never, () => t)
    expect(attrs.has('data-ghost-guard')).toBe(true)
    expect(listeners).toHaveLength(1)
    expect(listeners[0]).toMatchObject({ type: 'click', capture: true })
    const calls: string[] = []
    const ev = { preventDefault: () => calls.push('pd'), stopPropagation: () => calls.push('sp'), stopImmediatePropagation: () => calls.push('sip') } as unknown as Event
    t = 1200; listeners[0].fn(ev)
    expect(calls).toEqual(['pd', 'sp', 'sip'])
    release()
    expect(listeners).toHaveLength(0)
    expect(attrs.has('data-ghost-guard')).toBe(false)
  })
  it('✕ 和开演面板「取消」走 closes；CSS 有 guard', () => {
    const tsx = readFileSync('src/PhoneTheater.tsx', 'utf8')
    expect(tsx).toContain('className="pwx-stage-close" aria-label="收起小剧场，回到群聊" {...tap(onClose, { closes: true })}')
    expect(tsx).toContain('if (options.closes) { event.stopPropagation(); swallowGhostClick() }')
    expect(css).toContain('html[data-ghost-guard] #root, html[data-ghost-guard] #root * { pointer-events: none !important; }')
  })
})

describe('v459 弹幕：每段戏后都试、失败看得见、台下几人', async () => {
  const { DANMAKU_MIN_GAP_MS, danmakuWaitMs, parseDanmaku, shouldRequestDanmaku, theaterAudience, theaterAudienceLabel } = await import('./phoneTheater')
  const app = readFileSync('src/App.tsx', 'utf8')
  const audience = [{ id: 'c', name: '沈衍' }, { id: 'd', name: '秦放' }]

  it('真实节奏：一对一，演员每 ~25 秒一段——v459 第一段后就请；按 v453（攒 2 条 + 30 秒、失败也清零）第一段永远不请', () => {
    // 开演 t=0，演员段落在 25s / 50s / 75s 写完；每次请求都失败（模型空回）
    const run = (every: number, gap: number) => {
      const pace = { repliesSince: 0, lastAt: 0, inFlight: false }
      const fired: number[] = []
      for (const t of [25_000, 50_000, 75_000]) {
        pace.repliesSince += 1
        const ok = pace.repliesSince >= every && t - pace.lastAt >= gap && !pace.inFlight
        if (ok) { fired.push(t); pace.repliesSince = 0; pace.lastAt = t }
      }
      return fired
    }
    expect(run(2, 30_000)).toEqual([50_000])            // v453：三段戏只请了 1 次，一失败就又要等两段
    expect(run(1, DANMAKU_MIN_GAP_MS)).toEqual([25_000, 50_000, 75_000])
    const gate = { enabled: true, inFlight: false, repliesSince: 1, lastAt: 0, now: 25_000, audience: 2 }
    expect(shouldRequestDanmaku(gate)).toBe(true)
    expect(shouldRequestDanmaku({ ...gate, inFlight: true })).toBe(false)   // 一次只请一个
    expect(danmakuWaitMs({ ...gate, lastAt: 15_000 })).toBe(10_000)         // 只差时间 → 排定时补上
    expect(danmakuWaitMs({ ...gate, audience: 0 })).toBeNull()
  })
  it('台下：去掉演员；小字「台下 N 人在看」，没人就直说', () => {
    const theater = { id: 't', castIds: ['a'], background: 'x', startedAt: 1, startMsgId: 0 }
    expect(theaterAudience([{ id: 'a' }, { id: 'c' }, { id: 'd' }], theater).map((m) => m.id)).toEqual(['c', 'd'])
    expect(theaterAudience([{ id: 'a' }], theater)).toEqual([])
    expect(theaterAudienceLabel(3)).toBe('台下 3 人在看')
    expect(theaterAudienceLabel(0)).toBe('台下没人')
  })
  it('解析宽松：尾逗号、一行一条「名字：弹幕」都认', () => {
    expect(parseDanmaku('[{"name":"沈衍","text":"傅总这是要上天"},]', audience)).toEqual([{ name: '沈衍', text: '傅总这是要上天' }])
    expect(parseDanmaku('沈衍：傅总这是要上天\n- 秦放: 嗑到了', audience)).toEqual([{ name: '沈衍', text: '傅总这是要上天' }, { name: '秦放', text: '嗑到了' }])
    expect(parseDanmaku('不好意思', audience)).toBeNull()
  })
  it('接线：每段戏后（不等整轮）、窗口里重新生成后都记一段；失败闪「弹幕没连上」；窗口拿到台下人数', () => {
    expect(app).toContain('if (!dm && liveTheater(conversation.id)) notePhoneTheaterReplies(conversation.id, 1, groupMessages)')
    expect(app).not.toContain('if (!dm && replies > 0) notePhoneTheaterReplies(conversation.id, replies)')
    expect(app).toContain('.then(() => { if (inCast) notePhoneTheaterReplies(conversationId, 1) })')
    expect(app).toContain("flashDanmakuNote(conversationId, '弹幕没连上', fails.join")
    expect(app).toContain('audienceCount={ended ? undefined : danmakuAudienceOf(activeConversation).length}')
  })
  it('窗口：弹幕开关旁显示台下人数 / 失败那行', () => {
    const props = { theater: base, ended: false, passages: [], castNames: ['傅承砚'], userName: '周惟惟', multiCast: false, danmakuOn: true, danmaku: [], onDanmakuDone: () => {}, onToggleDanmaku: () => {}, onEnd: () => {}, onClose: () => {}, onSend: () => {} }
    expect(renderToStaticMarkup(<PhoneTheaterStage {...props} audienceCount={4} />)).toContain('台下 4 人在看')
    const warn = renderToStaticMarkup(<PhoneTheaterStage {...props} audienceCount={4} danmakuNote="弹幕没连上" />)
    expect(warn).toContain('pwx-stage-audience warn')
    expect(warn).toContain('弹幕没连上')
    expect(warn).not.toContain('台下 4 人在看')
    expect(renderToStaticMarkup(<PhoneTheaterStage {...props} />)).not.toContain('pwx-stage-audience')
  })
})
