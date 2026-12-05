import { describe, expect, it } from 'vitest'
import { checkMemoryHealth } from './memoryHealth'

describe('memoryHealth', () => {
  it('孤儿、重复、空白、超长、来源已删、跨处待确认一次性列出来', () => {
    const result = checkMemoryHealth({
      longMemories: [
        {
          conversationId: 'gone',
          id: 'o1',
          title: '孤儿',
          content: '这段对话已经不在了',
        },
        {
          conversationId: 'c1',
          id: 'd1',
          title: '重复A',
          content: '他喜欢喝美式，不加糖',
        },
        {
          conversationId: 'c1',
          id: 'd2',
          title: '重复B',
          content: '他喜欢喝美式，不加糖',
        },
        { conversationId: 'c1', id: 'e1', title: '空白', content: '   ' },
        {
          conversationId: 'c1',
          id: 'l1',
          title: '超长',
          content: '很长'.repeat(2000),
        },
      ],
      existingConversationIds: new Set(['c1']),
      personaMemories: [
        {
          personaId: 'p1',
          personaName: '阿砚',
          entries: [
            {
              id: 's1',
              title: '来源没了',
              content: 'x',
              sourceThreadId: 't-missing',
              sourceMessageIds: [1],
            },
          ],
        },
      ],
      personaThreads: { p1: [{ id: 't1', messageIds: [1, 2] }] },
      channelStalePending: 2,
    })
    const kinds = result.issues.map((issue) => issue.kind)
    expect(kinds).toEqual(
      expect.arrayContaining([
        'orphan',
        'duplicate',
        'empty',
        'oversize',
        'stale-source',
        'channel-stale',
      ]),
    )
    expect(result.counts.long).toBe(5)
    expect(result.counts.issues).toBe(result.issues.length)
  })

  it('干净的记忆没有问题', () => {
    const result = checkMemoryHealth({
      longMemories: [
        {
          conversationId: 'c1',
          id: 'a',
          title: '口味',
          content: '他喜欢喝美式',
        },
      ],
      existingConversationIds: new Set(['c1']),
      personaMemories: [],
      personaThreads: {},
      channelStalePending: 0,
    })
    expect(result.issues).toEqual([])
  })
})
