import { useEffect, useState } from 'react'
import { copilotFullBox, type CopilotFullBox } from './workshopCopilotLayout'

/**
 * v366：工坊助手大窗口打开时，跟着 visualViewport 的 offsetTop / height 走（键盘、辅助栏都会被扣掉）。
 * 只在值真的变了时 setState；resize/scroll 用 rAF 合并（iOS 键盘动画每帧都发事件）。
 * iOS 有时最后一次 resize 来得晚：聚焦后再补量几次。
 */
export function useCopilotFullViewport(enabled: boolean): CopilotFullBox | null {
  const [box, setBox] = useState<CopilotFullBox | null>(null)
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null
    if (!enabled || !vv) { setBox(null); return }
    let frame = 0
    const timers: number[] = []
    const measure = () => {
      frame = 0
      const full = Math.max(window.innerHeight, document.documentElement.clientHeight)
      const next = copilotFullBox(vv, full)
      setBox((cur) => cur && next && cur.top === next.top && cur.height === next.height && cur.keyboard === next.keyboard ? cur : next)
    }
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(measure) }
    const late = () => { for (const delay of [60, 250, 520, 900]) timers.push(window.setTimeout(schedule, delay)) }
    measure()
    vv.addEventListener('resize', schedule)
    vv.addEventListener('scroll', schedule)
    window.addEventListener('focusin', late)
    window.addEventListener('focusout', late)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      for (const timer of timers) window.clearTimeout(timer)
      vv.removeEventListener('resize', schedule)
      vv.removeEventListener('scroll', schedule)
      window.removeEventListener('focusin', late)
      window.removeEventListener('focusout', late)
    }
  }, [enabled])
  return box
}
