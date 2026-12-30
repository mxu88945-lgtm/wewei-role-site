import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { countConversationStats } from './conversationStats'
import { stripLeadingSpeakerLabels } from './outputSanitizer'

// v488 小手机提速：消息列表只在真正影响它的状态变了才重画。
const app = readFileSync('src/App.tsx', 'utf8')
const appStart = app.indexOf('\nfunction App()')
const appEnd = app.indexOf('\nfunction PetSettings(', appStart)
const appBody = app.slice(appStart, appEnd)

/** 这些状态变了不重画消息列表（列表本身不读它们）。 */
const CHAT_ROWS_SKIP = ['phoneVoice', 'chatJump', 'phoneEmojiOpen', 'phoneHoldTalk', 'phoneToast', 'composerExpanded', 'composerToolsOpen', 'phoneModesOpen', 'petPosition', 'phoneMenu', 'quoteDraft', 'viewerImage', 'mentionPickerOpen', 'danmaku', 'messageMenuId', 'phonePeekFor']

const appStates = [...appBody.matchAll(/^ {2}const \[([A-Za-z0-9_]+), set[A-Za-z0-9_]+\] = useState/gm)].map((match) => match[1])
const depsSource = appBody.slice(appBody.indexOf('const chatRowsDeps: unknown[] = ['), appBody.indexOf('const chatRows = useMemo'))
const deps = depsSource.slice(depsSource.indexOf('= [') + 3, depsSource.lastIndexOf(']')).split(',').map((item) => item.trim()).filter(Boolean)
const rowsSource = appBody.slice(appBody.indexOf('const theaterCardAt = new Map'), appBody.indexOf('// v488 小手机提速：消息列表'))

describe('v488 小手机消息列表 memo', () => {
  it('App 里每个 useState 要么进 chatRowsDeps，要么在 CHAT_ROWS_SKIP（新加状态别忘了）', () => {
    expect(appStates.length).toBeGreaterThan(100)
    const missing = appStates.filter((name) => !deps.includes(name) && !CHAT_ROWS_SKIP.includes(name))
    expect(missing).toEqual([])
    expect(deps.filter((name) => CHAT_ROWS_SKIP.includes(name))).toEqual([])
    expect(deps.filter((name) => !appStates.includes(name))).toEqual([])
    expect(CHAT_ROWS_SKIP.filter((name) => !appStates.includes(name))).toEqual([])
  })

  it('跳过的状态（和输入框 draft）消息列表里一个都不读', () => {
    expect(rowsSource).toContain('const renderChatMessage = (message: Message) =>')
    for (const name of [...CHAT_ROWS_SKIP, 'draft']) {
      expect(rowsSource, name).not.toMatch(new RegExp(`(?<![\\w.'"])${name}\\b(?!['":])`))
    }
  })

  it('列表从 memo 里拿，JSX 里不再现场 map', () => {
    expect(appBody).toContain('const chatRows = useMemo(() => page !== \'chat\' ? null : renderedChatMessages.map(')
    expect(appBody).toContain('{chatRows}')
    expect(appBody).not.toContain('{renderedChatMessages.map(')
  })

  it('列表里「重新编辑」用最新的输入框内容（函数式 setDraft，不读旧闭包里的 draft）', () => {
    const start = appBody.indexOf('const reeditRecalledMessage = ')
    const body = appBody.slice(start, appBody.indexOf('\n  }\n', start))
    expect(body).toContain('setDraft((current) => current.trim() ? `${current}${text}` : text)')
    expect(body).not.toMatch(/\bdraft\.trim\(\)/)
  })

  it('滚动时跳转按钮的值没变就不 set（不再每帧整页重画）', () => {
    expect(appBody).toContain('setChatJump((current) => current.up === next.up && current.down === next.down && current.visible === visible ? current : { ...next, visible })')
  })

  it('桌宠自己溜达不通知 App，拖动松手才记位置；组件 memo', () => {
    const pet = readFileSync('src/Pet.tsx', 'utf8')
    const wander = pet.slice(pet.indexOf('const wander = () =>'), pet.indexOf('wander()\n    return'))
    expect(wander).not.toContain('onPositionChange(')
    expect(pet).toContain('if (moved) onPositionChange(positionRef.current)')
    expect(pet).toContain('export default memo(Pet)')
  })
})

describe('v488 每次重画的小计算', () => {
  it('countConversationStats 结果不变', () => {
    expect(countConversationStats([{ role: 'user' }, { role: 'assistant' }, { role: 'assistant' }, { role: 'system' }])).toEqual({ rounds: 1, replies: 2, total: 4 })
    expect(countConversationStats([])).toEqual({ rounds: 0, replies: 0, total: 0 })
  })

  it('stripLeadingSpeakerLabels 正则缓存后反复调用结果一样', () => {
    const names = ['谢聿衡', '苏苒', '旁白']
    for (let round = 0; round < 3; round += 1) {
      expect(stripLeadingSpeakerLabels('【谢聿衡】：今天吃火锅', names)).toBe('今天吃火锅')
      expect(stripLeadingSpeakerLabels('[苏苒] [旁白] 嗯', names)).toBe('嗯')
      expect(stripLeadingSpeakerLabels('没有名字头', names)).toBe('没有名字头')
    }
    expect(stripLeadingSpeakerLabels('【别人】你好', ['谢聿衡'])).toBe('【别人】你好')
    expect(stripLeadingSpeakerLabels('【别人】你好', ['别人'])).toBe('你好')
  })

  it('5212 条消息数一遍很快', () => {
    const messages = Array.from({ length: 5212 }, (_, index) => ({ role: index % 4 === 0 ? 'user' : 'assistant' }))
    const started = performance.now()
    for (let i = 0; i < 50; i += 1) countConversationStats(messages)
    expect(countConversationStats(messages)).toEqual({ rounds: 1303, replies: 3909, total: 5212 })
    expect(performance.now() - started).toBeLessThan(500)
  })
})
