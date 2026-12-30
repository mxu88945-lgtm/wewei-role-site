import { readFileSync, readdirSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { sameAltFloatBounds } from './phoneAlts'

/**
 * v491 她真机：进小手机群 → 聊天信息，页面来回跳、点成员模型没反应、返回也回不去。
 * 根因：v490 的浮动小圆点 <PhoneAltFloat key={activeConversation.id}> 和同一层的
 * <PhoneChatInfo key={activeConversation.id}> 用了同一个 key。React 同级重复 key 会把子节点复制 / 漏删，
 * 流式回复每重画一次就多叠一层「聊天信息」（无头 Chromium 复现：12 秒叠到 11 层），点的永远是旧的那层。
 * 这里把所有 .tsx 里「同一个父元素下的直接子元素」的 key 表达式全部比一遍，一样的就报错。
 */
function duplicateSiblingKeys(file: string, source: string) {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const problems: string[] = []
  const keyOf = (node: ts.Node): string | undefined => {
    const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : undefined
    if (!opening) return undefined
    for (const prop of opening.attributes.properties) {
      if (ts.isJsxAttribute(prop) && prop.name.getText(sf) === 'key' && prop.initializer) return prop.initializer.getText(sf)
    }
    return undefined
  }
  /** 子元素可能包在 {cond && <X key=…/>} / {a ? <X/> : <Y/>} 里：这些仍是同一层的兄弟。 */
  const keysIn = (node: ts.Node): string[] => {
    const own = keyOf(node)
    if (own) return [own]
    if (ts.isJsxExpression(node) && node.expression) return keysIn(node.expression)
    if (ts.isParenthesizedExpression(node)) return keysIn(node.expression)
    if (ts.isBinaryExpression(node) && (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken || node.operatorToken.kind === ts.SyntaxKind.BarBarToken)) return keysIn(node.right)
    // 三元的两边不会同时出现，各算各的位置，不当兄弟比。
    return []
  }
  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      const seen = new Map<string, number>()
      for (const child of node.children) for (const key of keysIn(child)) seen.set(key, (seen.get(key) || 0) + 1)
      for (const [key, count] of seen) if (count > 1) problems.push(`${file}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1} 同级 ${count} 个 key=${key}`)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return problems
}

describe('v491 同级重复 key（小手机聊天信息叠层）', () => {
  it('检测器本身能抓到 v490 那种写法', () => {
    const bad = 'const a = <section>{open && <Info key={id} />}<div />{alts && <Float key={id} />}</section>'
    expect(duplicateSiblingKeys('bad.tsx', bad)).toHaveLength(1)
    const ok = 'const a = <section>{open && <Info key={`chat-info-${id}`} />}{alts && <Float key={`alt-float-${id}`} />}{list.map((x) => <i key={x.id} />)}</section>'
    expect(duplicateSiblingKeys('ok.tsx', ok)).toEqual([])
  })
  it('src 里所有 .tsx 都没有同级重复 key', () => {
    const files = readdirSync('src').filter((name) => name.endsWith('.tsx') && !name.includes('.test.'))
    const problems = files.flatMap((name) => duplicateSiblingKeys(name, readFileSync(`src/${name}`, 'utf8')))
    expect(problems).toEqual([])
  })
  it('App：聊天信息和浮动圆点 key 不同，聊天信息开着时不画圆点', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('<PhoneChatInfo key={`chat-info-${activeConversation.id}`}')
    expect(app).toMatch(/phoneAltsHere\.length > 0 && !phoneModesOpen && <PhoneAltFloat key=\{`alt-float-\$\{activeConversation\.id\}`\}/)
    expect(app).not.toContain('<PhoneAltFloat key={activeConversation.id}')
    expect(app).not.toContain('<PhoneChatInfo key={activeConversation.id}')
  })
})

describe('v491 浮动圆点：量出来没变就不 setState', () => {
  const b = { left: 0, right: 390, top: 100, bottom: 640 }
  it('第一次（没有旧值）要 set', () => expect(sameAltFloatBounds(null, b)).toBe(false))
  it('完全一样 / 差不到半像素：不 set', () => {
    expect(sameAltFloatBounds(b, { ...b })).toBe(true)
    expect(sameAltFloatBounds(b, { ...b, bottom: 640.3, top: 99.8 })).toBe(true)
  })
  it('真变了（键盘弹起）：要 set', () => expect(sameAltFloatBounds(b, { ...b, bottom: 330 })).toBe(false))
})

describe('v491 看头像不跟正经回复抢同一个渠道', () => {
  it('refreshAvatarLooks 挪到这条回复结束后（finally 里延后 1.5 秒）再跑', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('const refreshAvatarsAfterReply = conversation.phone ? () => { void refreshAvatarLooks(')
    expect(app).toContain('if (refreshAvatarsAfterReply) window.setTimeout(refreshAvatarsAfterReply, 1500)')
    expect(app).not.toMatch(/if \(conversation\.phone\) void refreshAvatarLooks\(/)
  })
})
