import { useCallback, useEffect, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'

/** v412 小手机：长按气泡 460ms（或 contextmenu）弹菜单，照顾祁砚 1.0.116。 */
export type PhoneMenuAnchor = { messageId: number; top: number; bottom: number; left: number; width: number }

const PRESS_MS = 460
const MOVE_CANCEL_PX = 10

/** 消息列表上做事件委托：按住带 data-pwx-mid 的气泡 460ms 弹菜单，挪动 >10px / 抬手 / 滚动就取消。 */
export function usePhoneLongPress(enabled: boolean, onOpen: (anchor: PhoneMenuAnchor) => void) {
  const timer = useRef(0)
  const start = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)
  const openRef = useRef(onOpen)
  useEffect(() => { openRef.current = onOpen }, [onOpen])
  const cancel = useCallback(() => { window.clearTimeout(timer.current); timer.current = 0; start.current = null }, [])
  useEffect(() => cancel, [cancel])
  const targetOf = (node: EventTarget | null) => (node instanceof Element ? node.closest<HTMLElement>('[data-pwx-mid]') : null)
  const open = (target: HTMLElement) => {
    const id = Number(target.dataset.pwxMid)
    if (!Number.isFinite(id)) return
    const rect = target.getBoundingClientRect()
    fired.current = true
    openRef.current({ messageId: id, top: rect.top, bottom: rect.bottom, left: rect.left, width: rect.width })
  }
  /** v452 刚才那一下是长按（弹了菜单）：图片之类的按钮别再当成点按打开。下一次按下时清掉。 */
  const justFired = () => fired.current
  if (!enabled) return { cancel, justFired, handlers: {} }
  return {
    cancel,
    justFired,
    handlers: {
      onPointerDown: (event: ReactPointerEvent) => {
        const target = targetOf(event.target)
        if (!target || (event.pointerType === 'mouse' && event.button !== 0)) return
        cancel()
        fired.current = false
        start.current = { x: event.clientX, y: event.clientY }
        timer.current = window.setTimeout(() => { timer.current = 0; open(target) }, PRESS_MS)
      },
      onPointerMove: (event: ReactPointerEvent) => {
        const from = start.current
        if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > MOVE_CANCEL_PX) cancel()
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onContextMenu: (event: ReactMouseEvent) => {
        const target = targetOf(event.target)
        if (!target) return
        event.preventDefault()
        if (!fired.current) open(target)
      },
    },
  }
}

