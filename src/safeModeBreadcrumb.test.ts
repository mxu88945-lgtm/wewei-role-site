import { describe, expect, it } from 'vitest'
import { markBreadcrumbClean, noteStage, readBreadcrumb, setBreadcrumbVersion, stageLabel } from './safeMode'

const memory = () => { const map = new Map<string, string>(); return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v) }, removeItem: (k: string) => { map.delete(k) } } }

describe('v410 崩溃面包屑', () => {
  it('记下最后进入的页面和版本，切后台标记 clean', () => {
    const store = memory()
    setBreadcrumbVersion('v410')
    noteStage('more', store)
    expect(readBreadcrumb(store)).toMatchObject({ s: 'more', v: 'v410' })
    expect(readBreadcrumb(store)?.clean).toBeFalsy()
    markBreadcrumbClean(true, store)
    expect(readBreadcrumb(store)?.clean).toBe(true)
    markBreadcrumbClean(false, store)
    expect(readBreadcrumb(store)?.clean).toBe(false)
  })
  it('页面名翻成中文', () => {
    expect(stageLabel('more')).toBe('设置')
    expect(stageLabel('settings:数据大小')).toBe('应用设置·数据大小')
  })
})
