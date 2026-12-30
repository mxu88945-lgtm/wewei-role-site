import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const app = readFileSync('src/App.tsx', 'utf8')
const card = app.slice(app.indexOf('function UpdateCard()'), app.indexOf('</section>', app.indexOf('function UpdateCard()')))
const history = app.slice(app.indexOf('const UPDATE_HISTORY'), app.indexOf('function UpdateCard()'))

describe('v494 应用更新卡片变短', () => {
  it('卡片只直接显示当前版本、最新提示和一句说明', () => {
    // v495 起当前版本那几行每版都换，这里只认格式；具体文字见 phoneAltCardsV495 / wakePackage 测试。
    expect(card).toMatch(/当前版本：v\d+ · \d{4}\.\d{2}\.\d{2}/)
    expect(card).toContain('className="update-highlight"')
    expect(card).toContain('className="update-latest"')
    expect(card).not.toContain('v492：')
  })
  it('更早的更新默认折叠（details 不带 open），每个版本一行', () => {
    expect(card).toMatch(/<details className="update-history"><summary>更早的更新<\/summary>/)
    expect(card).not.toMatch(/<details[^>]*\bopen\b/)
    expect(card).toContain('UPDATE_HISTORY.map(')
  })
  it('旧说明文字都还在（v493 到 v468）', () => {
    for (let v = 468; v <= 494; v += 1) expect(history).toContain(`["v${v}", `)
    expect(history).toContain('私聊右上角 ••• → 聊天信息')
    expect(history).toContain('红包、转账额度上限 50 万金币')
  })
})
