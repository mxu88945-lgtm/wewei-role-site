/**
 * v366：工坊助手「大窗口」的纯逻辑（便于测试）。
 * - 大窗口贴着 visualViewport：top = offsetTop，height = 可见高度。iOS 键盘（连同上面那条 ∧ ∨ ✓ 辅助栏）
 *   弹出时可见高度会把它们都扣掉，所以输入框永远钉在辅助栏正上方，被压缩的是消息列表。
 *   不用 100vh / 100dvh：iOS 键盘弹出时它们不变，输入框会沉到键盘下面（她截图里的 bug）。
 * - 换行键：手机（pointer: coarse）上回车 = 换行，只有「发送」按钮发；电脑上 Enter 发、Shift+Enter 换行。
 *   中文输入法选词时的回车（isComposing / keyCode 229）永远不发送。
 */
export type ViewportLike = { height: number; offsetTop: number }
export type CopilotFullBox = { top: number; height: number; keyboard: boolean }

/** fullHeight：不含键盘时的窗口高度（innerHeight 与 clientHeight 取大）。 */
export function copilotFullBox(vv: ViewportLike | null | undefined, fullHeight: number): CopilotFullBox | null {
  if (!vv || !(vv.height > 0)) return null
  const height = Math.round(vv.height)
  const top = Math.max(0, Math.round(vv.offsetTop || 0))
  // 键盘：可见区域比整窗矮 120px 以上（和 index.html 的判断一致）
  const keyboard = fullHeight > 0 && height < fullHeight - 120
  return { top, height, keyboard }
}

export type EnterKeyLike = { key: string; shiftKey?: boolean; isComposing?: boolean; keyCode?: number }

/** 这次回车要不要直接发送。coarse = 触屏设备。 */
export function copilotEnterSends(event: EnterKeyLike, coarse: boolean): boolean {
  if (event.key !== 'Enter') return false
  if (event.isComposing || event.keyCode === 229) return false
  if (coarse) return false
  return !event.shiftKey
}

export function isCoarsePointer(): boolean {
  try { return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches) } catch { return false }
}

/** 窄屏（手机）才在点输入框时自动进入大窗口；电脑/平板宽屏保持卡片内联。 */
export function shouldAutoExpandCopilot(): boolean {
  try { return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(max-width: 699px)').matches) } catch { return false }
}
