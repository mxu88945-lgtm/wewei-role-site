import type { PointerEvent } from 'react'

let oneTapSuppressUntil = 0
/**
 * v455 不是 hook 的同款一下点按（给 App 渲染循环里的按钮用，比如群里那张小剧场卡 / 「在群里展开」）。
 * 手指在上面滑过（滚动）不算点：pointerdown 记起点，挪超过 10px 就不执行。
 */
export function oneTap(action: () => void) {
  let start: { x: number; y: number } | null = null
  return {
    onPointerDown: (event: PointerEvent) => { start = { x: event.clientX, y: event.clientY } },
    onPointerUp: (event: PointerEvent) => {
      if (event.pointerType !== 'touch') return
      const moved = start ? Math.abs(event.clientX - start.x) + Math.abs(event.clientY - start.y) > 10 : false
      start = null
      if (moved) return
      event.preventDefault()
      oneTapSuppressUntil = Date.now() + 500
      action()
    },
    onClick: () => {
      if (Date.now() < oneTapSuppressUntil) return
      action()
    },
  }
}
