import { describe, expect, it } from 'vitest'
import {
  beginMemoryEdit,
  memoryVersionCount,
  restoreMemoryVersion,
} from './memoryVersions'

describe('memoryVersions', () => {
  it('同一轮编辑只留一版改前内容', () => {
    const entry: {
      content: string
      title: string
      history?: { content: string; title?: string; at: number }[]
    } = { content: '他喜欢喝美式', title: '口味' }
    const started = beginMemoryEdit(entry, 1000)
    expect(memoryVersionCount(started)).toBe(1)
    expect(started.history?.[0].content).toBe('他喜欢喝美式')
    // 再调一次同一轮：内容没变过版，不重复留
    const again = beginMemoryEdit({ ...started, content: '他喜欢喝美式' }, 2000)
    expect(memoryVersionCount(again)).toBe(1)
  })

  it('恢复旧版时先把当前内容留一版', () => {
    const entry = beginMemoryEdit(
      {
        content: '新内容',
        title: '口味',
        history: [{ content: '旧内容', title: '口味', at: 1000 }],
      },
      2000,
    )
    const restored = restoreMemoryVersion(entry, 0, 3000)
    expect(restored.content).toBe('旧内容')
    expect(memoryVersionCount(restored)).toBe(2)
    expect(restored.history?.[1].content).toBe('新内容')
  })

  it('最多留 5 版', () => {
    let entry: {
      content: string
      history?: { content: string; at: number }[]
    } = { content: 'v0' }
    for (let i = 1; i <= 7; i++) {
      entry = beginMemoryEdit(entry, i * 1000)
      entry = { ...entry, content: `v${i}` }
    }
    expect(memoryVersionCount(entry)).toBe(5)
    expect(entry.history?.[0].content).toBe('v2')
  })

  it('不存在的版本不动', () => {
    const entry = { content: '现在', history: [{ content: '以前', at: 1 }] }
    expect(restoreMemoryVersion(entry, 9)).toBe(entry)
  })
})
