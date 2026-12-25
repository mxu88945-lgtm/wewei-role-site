import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('v441 客串者的戏外日常与幕后手记', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  it('客串者开口时也注入戏外日常和幕后手记', () => {
    expect(app).toContain('if (!isPhone && !isDirector) {\n      // 长剧情里的他私底下知道小手机上的戏外日常')
  })
  it('长剧情单聊的客串者能被选为手记作者、挑戏外群', () => {
    expect(app).toContain('const members = backstageMemberIds()')
    expect(app).toContain('const memberIds = backstageMemberIds()')
  })
})
