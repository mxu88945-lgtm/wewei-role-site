import { useEffect, useLayoutEffect, type RefObject } from 'react'

/**
 * v423 右侧「聊天设置」抽屉的液态磨砂样式：每组标题前加线条小图标，点标题能折叠/展开（记在本机）。
 * 只改外观和折叠，抽屉里的按钮、功能一个不动。
 */
const STORE = 'weijing.drawerCollapsed'

const path = (d: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>${d}</svg>`)}")`

const ICONS: Array<[RegExp, string]> = [
  [/小手机/, path("<rect x='7' y='3' width='10' height='18' rx='2.5'/><path d='M11 17.5h2'/>")],
  [/聊天设置|消息显示|群聊回复/, path("<path d='M5 18.5 4 21l3.4-1.4A8 8 0 1 0 5 18.5z'/>")],
  [/角色与高级|工具服务/, path("<path d='M4 7h10M18 7h2M4 17h4M12 17h8'/><circle cx='16' cy='7' r='2'/><circle cx='10' cy='17' r='2'/>")],
  [/幕后/, path("<path d='M6 4h9l3 3v13H6z'/><path d='M9 11h6M9 15h4'/>")],
  [/记忆|人格/, path("<path d='M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z'/>")],
  [/剧情|分线/, path("<path d='M6 3v18M6 8c6 0 8 3 12 3M6 16c4 0 6-2 12-2'/>")],
  [/感知|锁屏/, path("<path d='M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'/>")],
  [/小心思|怎么用/, path("<path d='M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z'/>")],
]

export function drawerIconFor(title: string): string {
  return ICONS.find(([re]) => re.test(title))?.[1] || path("<circle cx='12' cy='12' r='3.2'/>")
}

function readCollapsed(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(STORE) || '[]') as string[]) } catch { return new Set() }
}

function titleOf(section: Element): string {
  return (section.querySelector(':scope > .drawer-section-title > strong')?.textContent || '').trim()
}

export function useDrawerGlass(ref: RefObject<HTMLElement | null>, open: boolean) {
  // 每次渲染后把折叠状态和图标补回去（React 不会去动这些后加的 class）
  useLayoutEffect(() => {
    const root = ref.current
    if (!open || !root) return
    const collapsed = readCollapsed()
    root.querySelectorAll('.drawer-compact-group').forEach((section) => {
      const title = titleOf(section)
      if (!title) return
      const el = section as HTMLElement
      el.classList.add('glass-foldable')
      el.classList.toggle('glass-folded', collapsed.has(title))
      el.style.setProperty('--glass-icon', drawerIconFor(title))
      const head = el.querySelector(':scope > .drawer-section-title') as HTMLElement | null
      if (head) { head.setAttribute('role', 'button'); head.setAttribute('aria-expanded', String(!collapsed.has(title))) }
    })
  })
  useEffect(() => {
    const root = ref.current
    if (!open || !root) return
    const onClick = (event: Event) => {
      const target = event.target as HTMLElement
      if (target.closest('.drawer-section-title button, .drawer-section-title input, .drawer-section-title select')) return
      const head = target.closest('.drawer-compact-group > .drawer-section-title')
      if (!head || !root.contains(head)) return
      const section = head.parentElement as HTMLElement
      const title = titleOf(section)
      if (!title) return
      const collapsed = readCollapsed()
      if (collapsed.has(title)) collapsed.delete(title); else collapsed.add(title)
      try { localStorage.setItem(STORE, JSON.stringify([...collapsed])) } catch { /* 存不下就只这次生效 */ }
      section.classList.toggle('glass-folded', collapsed.has(title))
      head.setAttribute('aria-expanded', String(!collapsed.has(title)))
    }
    root.addEventListener('click', onClick)
    return () => root.removeEventListener('click', onClick)
  }, [ref, open])
}
