import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { awayLabel, buildOffstageStoryNote, personaVisitNote, phoneAwayNotice } from './phoneAway'
import { collectFreshFeed } from './personaWindow'

const now = 1_800_000_000_000
describe('v472 离开提醒 + 窗口私下通知 + 戏外记忆', () => {
  it('离开 20 分钟以上才弹', () => {
    expect(phoneAwayNotice([{ id: now - 10 * 60_000, role: 'user' }], '沫沫', now)).toBeNull()
    const away = phoneAwayNotice([{ id: now - 3 * 3600_000 - 20 * 60_000, role: 'user' }, { id: now - 60_000, role: 'assistant' }], '沫沫', now)
    expect(away?.text).toBe('⏳ 沫沫 离开了 3 小时 20 分钟，回来了')
    expect(away?.history).toContain('刚回来')
    expect(awayLabel(26 * 3600_000)).toBe('1 天 2 小时')
  })
  it('灰字不算她说话', () => {
    expect(phoneAwayNotice([{ id: now - 2 * 3600_000, role: 'user' }, { id: now - 60_000, role: 'user', phoneNotice: true }], '沫沫', now)).not.toBeNull()
  })
  it('两次说话之间去过他的窗口才提示，只算这段', () => {
    const window = [
      { role: 'user' as const, text: '旧的', createdAt: now - 5 * 3600_000 },
      { role: 'user' as const, text: '想你了', createdAt: now - 30 * 60_000 },
      { role: 'assistant' as const, text: '我也是', createdAt: now - 29 * 60_000 },
    ]
    const note = personaVisitNote(window, now - 2 * 3600_000, now, { char: '阿顾', user: '沫沫' }, false, now)
    expect(note).toContain('只有阿顾知道')
    expect(note).toContain('说了 1 句')
    expect(note).toContain('沫沫：想你了')
    expect(note).not.toContain('旧的')
    expect(note).toContain('别当众说破')
    expect(personaVisitNote(window, now - 20 * 60_000, now, { char: '阿顾', user: '沫沫' }, false, now)).toBe('')
  })
  it('窗口新动态带上她刚从哪儿过来', () => {
    const character = { id: 'a', name: '阿顾' } as never
    const feed = collectFreshFeed({ character, conversations: [{ id: 'g', title: '相亲相爱一家人', kind: 'group', participantIds: ['a'], phone: {}, updatedAt: now, messages: [{ id: now - 5 * 60_000, role: 'user', text: '我去找阿顾了' }] }] as never, userName: '沫沫', now, cursor: { g: now - 3600_000 } })
    expect(feed.text).toContain('沫沫上一次说话是在')
    expect(feed.text).toContain('5 分钟前')
  })
  it('长剧情戏外记忆：不串戏 + 默认开的开关', () => {
    const note = buildOffstageStoryNote({ charName: '阿顾', userName: '沫沫', heroineName: '林晚', window: { memories: ['她怕黑'], recent: ['沫沫：晚安', '你：晚安'] } })
    expect(note).toContain('不要在剧情里提到手机')
    expect(note).toContain('戏里她是林晚')
    expect(note).toContain('阿顾：晚安')
    expect(buildOffstageStoryNote({ charName: '阿顾', userName: '沫沫' })).toBe('')
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('conversation.offstageMemory !== false')
    expect(app).toContain('戏里也记得戏外')
  })
})
