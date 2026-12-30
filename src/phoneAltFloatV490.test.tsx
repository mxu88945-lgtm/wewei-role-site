import { readFileSync } from 'node:fs'
import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PhoneAltFloat, PhoneAltFloatMenu } from './PhoneAlts'
import { ALT_FLOAT_DEFAULT, ALT_FLOAT_DRAG_PX, ALT_FLOAT_SIZE, altFloatClamp, altFloatIsDrag, altFloatMenuPlacement, altFloatPlace, altFloatSnap, readAltFloatPos, type PhoneAlt } from './phoneAlts'

const USER = '周惟惟'
const linzi: PhoneAlt = { id: 'alt-a', name: '林子', gender: '男' }
const xiaoman: PhoneAlt = { id: 'alt-b', name: '小满', avatar: 'data:image/png;base64,AAAA' }
const bounds = { left: 0, right: 390, top: 100, bottom: 640 }

/** 没有 DOM：把元素树展开，找出菜单里的按钮直接点。 */
function buttons(node: ReactNode): ReactElement<{ onClick?: () => void; 'aria-checked'?: boolean; children?: ReactNode }>[] {
  if (Array.isArray(node)) return node.flatMap(buttons)
  if (!isValidElement(node)) return []
  const element = node as ReactElement<{ children?: ReactNode; onClick?: () => void }>
  const own = element.type === 'button' ? [element] : []
  return [...own, ...buttons(element.props.children)]
}

describe('v490 浮动小圆点：渲染', () => {
  it('群里没有其他身份：什么都不渲染', () => {
    expect(renderToStaticMarkup(<PhoneAltFloat alts={[]} selfName={USER} onPick={() => undefined} />)).toBe('')
  })
  it('有身份、她本人在说：圆点显示她的头像，没头像就一个「我」字，不带蓝边', () => {
    const plain = renderToStaticMarkup(<PhoneAltFloat alts={[linzi]} selfName={USER} onPick={() => undefined} />)
    expect(plain).toContain('pwx-altf-dot')
    expect(plain).toContain('<i>我</i>')
    expect(plain).not.toContain('is-alt')
    expect(plain).toContain(`现在以「${USER}（本人）」的身份说话`)
    const withFace = renderToStaticMarkup(<PhoneAltFloat alts={[linzi]} selfName={USER} selfAvatar="data:image/png;base64,ME" onPick={() => undefined} />)
    expect(withFace).toContain('src="data:image/png;base64,ME"')
  })
  it('用马甲说话：带 is-alt（蓝边），圆点是那个身份的头像', () => {
    const html = renderToStaticMarkup(<PhoneAltFloat alts={[linzi, xiaoman]} currentId="alt-b" selfName={USER} onPick={() => undefined} />)
    expect(html).toContain('pwx-altf is-alt')
    expect(html).toContain('src="data:image/png;base64,AAAA"')
    expect(html).toContain('现在以「小满」的身份说话')
  })
  it('currentId 指向已删的身份：当本人', () => {
    const html = renderToStaticMarkup(<PhoneAltFloat alts={[linzi]} currentId="gone" selfName={USER} onPick={() => undefined} />)
    expect(html).not.toContain('is-alt')
  })
})

describe('v490 浮动小圆点：菜单切换', () => {
  it('列出本人 + 各身份，当前那个打勾', () => {
    const html = renderToStaticMarkup(<PhoneAltFloatMenu alts={[linzi, xiaoman]} currentId="alt-a" selfName={USER} onPick={() => undefined} />)
    expect(html).toContain(`${USER}<em>本人</em>`)
    expect(html).toContain('林子<em>男</em>')
    expect(html).toContain('小满')
    expect(html.match(/✓/g)?.length).toBe(1)
    expect(html).toMatch(/aria-checked="true" class="active">[^]*?林子/)
  })
  it('点哪个就切哪个（本人 = undefined）', () => {
    const picked: (string | undefined)[] = []
    const tree = PhoneAltFloatMenu({ alts: [linzi, xiaoman], currentId: 'alt-a', selfName: USER, onPick: (id) => picked.push(id) })
    const items = buttons(tree)
    expect(items).toHaveLength(3)
    expect(items.map((item) => item.props['aria-checked'])).toEqual([false, true, false])
    items[2].props.onClick?.()
    items[0].props.onClick?.()
    items[1].props.onClick?.()
    expect(picked).toEqual(['alt-b', undefined, 'alt-a'])
  })
})

describe('v490 浮动小圆点：拖动和位置', () => {
  it('移动不超过 6px 算点，超过才算拖', () => {
    expect(ALT_FLOAT_DRAG_PX).toBe(6)
    expect(altFloatIsDrag(0, 0)).toBe(false)
    expect(altFloatIsDrag(4, 4)).toBe(false)
    expect(altFloatIsDrag(6, 0)).toBe(false)
    expect(altFloatIsDrag(0, -7)).toBe(true)
    expect(altFloatIsDrag(5, 5)).toBe(true)
  })
  it('默认贴右边、中下部；坏数据回默认', () => {
    expect(ALT_FLOAT_DEFAULT.side).toBe('right')
    expect(ALT_FLOAT_DEFAULT.ratio).toBeGreaterThan(0.5)
    expect(readAltFloatPos(null)).toEqual(ALT_FLOAT_DEFAULT)
    expect(readAltFloatPos('{oops')).toEqual(ALT_FLOAT_DEFAULT)
    expect(readAltFloatPos('{"side":"up","ratio":9}')).toEqual({ side: 'right', ratio: 1 })
    expect(readAltFloatPos('{"side":"left","ratio":0.2}')).toEqual({ side: 'left', ratio: 0.2 })
    const at = altFloatPlace(ALT_FLOAT_DEFAULT, bounds)
    expect(at.x).toBe(390 - 6 - ALT_FLOAT_SIZE)
    expect(at.y).toBeGreaterThan((bounds.top + bounds.bottom) / 2 - ALT_FLOAT_SIZE)
    expect(at.y + ALT_FLOAT_SIZE).toBeLessThanOrEqual(bounds.bottom)
  })
  it('拖动中夹在可用区域里（不进顶栏、不压输入框）', () => {
    expect(altFloatClamp({ x: -50, y: 10 }, bounds)).toEqual({ x: 0, y: 100 })
    expect(altFloatClamp({ x: 999, y: 999 }, bounds)).toEqual({ x: 390 - ALT_FLOAT_SIZE, y: 640 - ALT_FLOAT_SIZE })
  })
  it('松手吸到最近的左 / 右边，y 记比例，放回来位置一样', () => {
    const left = altFloatSnap({ x: 120, y: 100 }, bounds)
    expect(left).toEqual({ side: 'left', ratio: 0 })
    const right = altFloatSnap({ x: 260, y: 350 }, bounds)
    expect(right.side).toBe('right')
    expect(right.ratio).toBeCloseTo(0.5, 5)
    expect(altFloatPlace(right, bounds)).toEqual({ x: 390 - 6 - ALT_FLOAT_SIZE, y: 350 })
    expect(altFloatPlace({ side: 'left', ratio: 0.5 }, bounds).x).toBe(6)
  })
  it('键盘弹起可用高度变小：比例不变，圆点还在可视区域里', () => {
    const keyboard = { ...bounds, bottom: 330 }
    const at = altFloatPlace({ side: 'right', ratio: 1 }, keyboard)
    expect(at.y + ALT_FLOAT_SIZE).toBeLessThanOrEqual(330)
    const squeezed = altFloatPlace({ side: 'right', ratio: 1 }, { ...bounds, bottom: 120 })
    expect(squeezed.y).toBe(100)
  })
  it('菜单往屏幕里面开；圆点在下半往上开', () => {
    expect(altFloatMenuPlacement({ side: 'right', ratio: 0.8 })).toEqual({ toward: 'left', up: true })
    expect(altFloatMenuPlacement({ side: 'left', ratio: 0.1 })).toEqual({ toward: 'right', up: false })
  })
})

describe('v490 接线', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  const css = readFileSync('src/phone-wechat.css', 'utf8')
  it('输入框里不再有切换头像，也不再让出 42px', () => {
    expect(app).not.toContain('PhoneAltSwitch')
    expect(app).not.toContain('pwx-has-alt')
    expect(css).not.toContain('padding-left: 42px')
    expect(css).not.toContain('.pwx-alt-switch')
  })
  it('只在小手机群聊、有身份时渲染浮动点；用稳定回调切换', () => {
    expect(app).toContain('{activeConversation?.phone && !activeConversation.phone.dm && phoneAltsHere.length > 0 && !phoneModesOpen && <PhoneAltFloat key={`alt-float-${activeConversation.id}`} alts={phoneAltsHere} currentId={phoneAltNow?.id}')
    expect(app).toContain('onPick={pickPhoneAltHere} />')
    expect(app).toContain('const setPhoneSpeakingAs = useCallback(')
    expect(app).toContain('const phoneAltsHere = useMemo(')
  })
  it('占位符照旧提示当前身份', () => {
    expect(app).toContain("phoneAltNow ? `以「${phoneAltNow.name}」的身份说点什么……` : '说点什么……'")
  })
  it('z-index 在顶栏之上、聊天信息 / 弹层之下', () => {
    const float = readFileSync('src/phone-altfloat.css', 'utf8')
    expect(float).toMatch(/\.pwx-altf \{ position: fixed; z-index: 41;/)
    // 毛玻璃只在这一个小圆点的单独样式表里，phone-wechat.css 照旧不用。
    expect(readFileSync('src/PhoneAlts.tsx', 'utf8')).toContain("import './phone-altfloat.css'")
    expect(css).not.toContain('pwx-altf')
  })
  it('PhoneAltFloat 自己管位置 / 菜单状态（memo，不进 App 的 useState）', () => {
    const src = readFileSync('src/PhoneAlts.tsx', 'utf8')
    expect(src).toContain('export const PhoneAltFloat = memo(function PhoneAltFloat(')
    expect(app).not.toMatch(/useState[^\n]*altFloat/i)
  })
})
