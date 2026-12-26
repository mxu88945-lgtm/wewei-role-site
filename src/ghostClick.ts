/**
 * v459 触屏点了会让自己消失的按钮（小剧场 ✕ 等）：pointerup 里关掉之后，iOS 还会补一个 click，
 * 落到底下露出来的那个按钮上（群聊顶栏左上 → 打开小手机聊天列表）。这里在接下来 ~450ms 里
 * 抓住并吞掉那个 click（捕获阶段），同时 html[data-ghost-guard] 让 #root 暂时不接触摸。
 */
type GuardDoc = Pick<Document, 'addEventListener' | 'removeEventListener'> & { documentElement: Pick<HTMLElement, 'setAttribute' | 'removeAttribute'> }

export const GHOST_CLICK_MS = 450

export function swallowGhostClick(ms = GHOST_CLICK_MS, doc: GuardDoc | undefined = typeof document === 'undefined' ? undefined : document, now: () => number = Date.now) {
  if (!doc) return () => {}
  const until = now() + ms
  const block = (event: Event) => {
    if (now() >= until) return
    event.preventDefault()
    event.stopPropagation()
    event.stopImmediatePropagation?.()
  }
  doc.documentElement.setAttribute('data-ghost-guard', '')
  doc.addEventListener('click', block, true)
  let done = false
  const release = () => {
    if (done) return
    done = true
    doc.removeEventListener('click', block, true)
    doc.documentElement.removeAttribute('data-ghost-guard')
  }
  setTimeout(release, ms)
  return release
}
