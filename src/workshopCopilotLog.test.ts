import { describe, expect, it } from 'vitest'
import { recallOldTranscript } from './workshopCopilotMemory'

describe('v394 workshop copilot old transcript recall', () => {
  it('finds an older message by keywords', () => {
    const older = [
      { role: 'user', content: '谢聿衡的状态栏我想要奶白色磨砂，标题用英文小字', createdAt: 1 },
      { role: 'assistant', content: '好的，我先写场景栏。', createdAt: 2 },
      { role: 'user', content: '今天天气不错', createdAt: 3 },
    ]
    const out = recallOldTranscript('谢聿衡状态栏还是奶白磨砂那个', older)
    expect(out).toContain('奶白色磨砂')
    expect(out).not.toContain('天气')
  })
  it('returns empty when nothing older', () => {
    expect(recallOldTranscript('随便', [])).toBe('')
  })
})
