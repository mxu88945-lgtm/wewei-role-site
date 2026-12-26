/**
 * v458 小剧场输入框自动长高：最少 1 行，按内容长，最多约可见区域（键盘上方）的 40% 或 8 行，取小的，再多就框里滚。
 * 数字跟 phone-wechat.css 的 .pwx-stage-input textarea 对齐（16px 字、行高 1.6、上下内边距 10px、边框 1px）。
 */
export const STAGE_INPUT_FONT = 16
export const STAGE_INPUT_LINE = STAGE_INPUT_FONT * 1.6
export const STAGE_INPUT_PAD_Y = 10
export const STAGE_INPUT_BORDER = 1
export const STAGE_INPUT_MAX_LINES = 8
export const STAGE_INPUT_MAX_RATIO = 0.4
/** 超过几行就给右上角 ⤢ 大编辑。 */
export const STAGE_INPUT_EXPAND_LINES = 3

const chrome = STAGE_INPUT_PAD_Y * 2 + STAGE_INPUT_BORDER * 2
export const STAGE_INPUT_MIN_H = Math.ceil(STAGE_INPUT_LINE + chrome)

/** 最高能长到多少（border-box px）。viewportHeight = visualViewport.height（键盘开着就是键盘上方那块）。 */
export function stageInputMaxHeight(viewportHeight: number): number {
  const byLines = STAGE_INPUT_LINE * STAGE_INPUT_MAX_LINES + chrome
  const byViewport = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight * STAGE_INPUT_MAX_RATIO : byLines
  return Math.max(STAGE_INPUT_MIN_H, Math.round(Math.min(byLines, byViewport)))
}

/** scrollHeight（不含边框）→ 框该多高、要不要框里滚。 */
export function stageInputHeight(scrollHeight: number, viewportHeight: number): { height: number; scroll: boolean } {
  const max = stageInputMaxHeight(viewportHeight)
  const want = Math.ceil(scrollHeight + STAGE_INPUT_BORDER * 2)
  return { height: Math.min(max, Math.max(STAGE_INPUT_MIN_H, want)), scroll: want > max + 1 }
}

/** scrollHeight → 大约几行字（≥1）。 */
export function stageInputLines(scrollHeight: number): number {
  return Math.max(1, Math.round((scrollHeight - STAGE_INPUT_PAD_Y * 2) / STAGE_INPUT_LINE))
}
