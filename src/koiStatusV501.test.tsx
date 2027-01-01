import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { extractKoiStatus, normalizeStatusTheme, parseKoiStatus, parseMetric, splitPeople, splitTimeValue, STATUS_THEMES } from './koiStatus'
import KoiStatusCard from './KoiStatusCard'

// v501「睡莲游鲤」状态栏主题（湖面版）回归。
describe('v501 睡莲游鲤：读字段', () => {
  it('时间拆成大号时间 / 日期 / 英文星期 / 小字', () => {
    expect(splitTimeValue('2025年10月24日 周五 20:14 夜')).toEqual({ time: '20:14', date: '2025.10.24', weekday: 'FRIDAY', timeNote: '夜' })
    expect(splitTimeValue('傍晚')).toEqual({ time: '', date: '', weekday: '', timeNote: '傍晚' })
    expect(splitTimeValue('3月2日 9:05').time).toBe('09:05')
  })

  it('好感类数值：百分比 / 分数 / 箭头都认', () => {
    expect(parseMetric('好感度', '5%（初眠）')).toMatchObject({ value: 5, percent: true, note: '初眠' })
    expect(parseMetric('心动值', '65/100')).toMatchObject({ value: 65, percent: true })
    expect(parseMetric('好感', '+3 → 35 微妙')).toMatchObject({ value: 35, percent: true, note: '微妙' })
    expect(parseMetric('好感', '说不清')).toBeNull()
  })

  it('在场人物拆名字，去掉括号说明', () => {
    expect(splitPeople('甲（站在窗边）、乙 / 丙')).toEqual(['甲', '乙', '丙'])
    expect(splitPeople('无')).toEqual([])
  })

  it('字段按标签归类，缺的块是空的；不写死示例里的名字和文字', () => {
    const data = parseKoiStatus('⏰时间：2026年1月1日 周五 11:48｜📍地点：湖边茶室｜🌤天气：小雨·9°C｜💗好感：42%｜状态：低头拨茶｜在场人物：阿禾、小满｜💭心声：她今天好像不太开心')
    expect(data).toMatchObject({ time: '11:48', date: '2026.01.01', weekday: 'FRIDAY', location: '湖边茶室', weather: '小雨·9°C', people: ['阿禾', '小满'], inner: '她今天好像不太开心' })
    expect(data?.metric).toMatchObject({ value: 42, percent: true })
    expect(data?.desc).toEqual([{ label: '状态', value: '低头拨茶' }])
    const sparse = parseKoiStatus('状态：沉默')
    expect(sparse).toMatchObject({ time: '', location: '', weather: '', metric: null, people: [], inner: '' })
    const html = renderToStaticMarkup(<KoiStatusCard data={sparse!} title="某角色" />)
    expect(html).not.toContain('koi-time')
    expect(html).not.toContain('koi-metric')
    expect(html).not.toContain('koi-people')
    expect(html).not.toContain('koi-inner')
    for (const sample of ['何靖之', '林浅', '朝江市', '临 水 手 记', '20:14']) expect(html).not.toContain(sample)
    const source = readFileSync('src/KoiStatusCard.tsx', 'utf8') + readFileSync('src/koiStatus.ts', 'utf8')
    for (const sample of ['何靖之', '林浅', '朝江市', '酒店宴会厅', '临水手记']) expect(source).not.toContain(sample)
  })

  it('占位话不显示；场景块补时间地点', () => {
    const out = extractKoiStatus('<scene>时间：深夜 23:10\n地点：码头</scene>\n正文。\n<gts_status>状态：本轮未更新｜心情：平静</gts_status>', 'gts_status')
    expect(out.data).toMatchObject({ time: '23:10', timeNote: '深夜', location: '码头', desc: [{ label: '心情', value: '平静' }] })
    expect(out.body).not.toContain('gts_status')
    expect(out.body).toContain('<scene>')
  })

  it('没有状态块 / 读不出字段 → 正文原样（退回角色卡原样）', () => {
    expect(extractKoiStatus('只有正文', 'status')).toEqual({ body: '只有正文', data: null })
    const raw = '正文<status>一段没有冒号的话</status>'
    expect(extractKoiStatus(raw, 'status')).toEqual({ body: raw, data: null })
  })
})

describe('v501 睡莲游鲤：开关与动画约束', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  const css = readFileSync('src/koi-status.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const card = readFileSync('src/KoiStatusCard.tsx', 'utf8')
  const mc = readFileSync('src/MessageContent.tsx', 'utf8')

  it('默认角色卡原样；设置里能选睡莲游鲤；小手机不用', () => {
    expect(normalizeStatusTheme(undefined)).toBe('card')
    expect(normalizeStatusTheme('xx')).toBe('card')
    expect(STATUS_THEMES.map((t) => t.name)).toEqual(['角色卡原样', '睡莲游鲤'])
    expect(app).toContain("read<unknown>('weijing.statusTheme', 'card')")
    expect(app).toContain("write('weijing.statusTheme', statusTheme)")
    expect(app).toContain('<b>状态栏样式</b>')
    expect(app).toContain("statusTheme={activeConversation?.phone ? 'card' : statusTheme}")
    expect(mc).toContain("statusTheme === 'koi' && statusTag && !streaming")
  })

  it('动画只动 transform / opacity；不用 filter、backdrop-filter、图片；减弱动态 + 离屏/隐藏暂停', () => {
    expect(css).not.toMatch(/(?<![-\w])filter\s*:/)
    expect(css).not.toMatch(/backdrop-filter/)
    expect(css).not.toMatch(/url\(/)
    expect(card).not.toMatch(/<img|\.png|\.jpg|\.webp|data:image/)
    const keyframes = [...css.matchAll(/@keyframes [\w-]+ \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map((m) => m[1]).join('\n')
    const props = [...keyframes.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1])
    expect(new Set(props)).toEqual(new Set(['transform', 'opacity']))
    expect(css).toContain('@media (prefers-reduced-motion: reduce)')
    expect(css).toContain('.koi-status:not(.is-live) * { animation-play-state: paused !important; }')
    expect(card).toContain('IntersectionObserver')
    expect(card).toContain("'visibilitychange'")
    expect(card).toContain('document.hidden')
    expect(card).toContain('export default memo(KoiStatusCard)')
  })
})
