import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { CHANNEL_STALE_KEY } from './personaChannel'
import { PersonaChannelStaleCard } from './PersonaChannelStaleCard'
import { MemoryHealthCard } from './MemoryHealthCard'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => {
    store.set(key, value)
  },
  removeItem: (key: string) => {
    store.delete(key)
  },
})

describe('PersonaChannelStaleCard (第 3 条)', () => {
  beforeEach(() => store.clear())

  it('没有待确认时什么都不渲染', () => {
    expect(
      renderToStaticMarkup(
        <PersonaChannelStaleCard personaId="char-a" personaName="阿砚" />,
      ),
    ).toBe('')
  })

  it('只列这个人格的待确认，写明来源与原因；能删的来源才有删除按钮', () => {
    store.set(
      CHANNEL_STALE_KEY,
      JSON.stringify([
        {
          id: 's1',
          personaId: 'char-a',
          source: 'phone',
          sourceRef: 'conv:pm1',
          title: '口味',
          text: '他喜欢喝美式，不加糖',
          reason: 'contradict',
          changedText: '改喝拿铁了，加糖',
          at: 1000,
          status: 'pending',
        },
        {
          id: 's2',
          personaId: 'char-a',
          source: 'backstage',
          sourceRef: 'n1',
          title: '手记',
          text: '今晚月亮很圆',
          reason: 'deleted-elsewhere',
          changedText: '已删',
          at: 1000,
          status: 'pending',
        },
        {
          id: 's3',
          personaId: 'char-b',
          source: 'phone',
          sourceRef: 'conv:pm2',
          title: '别人的',
          text: '不该出现',
          reason: 'contradict',
          changedText: 'x',
          at: 1000,
          status: 'pending',
        },
        {
          id: 's4',
          personaId: 'char-a',
          source: 'phone',
          sourceRef: 'conv:pm3',
          title: '已确认的',
          text: '不该出现',
          reason: 'contradict',
          changedText: 'x',
          at: 1000,
          status: 'confirmed',
        },
      ]),
    )
    const html = renderToStaticMarkup(
      <PersonaChannelStaleCard
        personaId="char-a"
        personaName="阿砚"
        canDelete={(item) => item.source === 'phone'}
        onDelete={() => {}}
      />,
    )
    expect(html).toContain('跨处待确认 · 阿砚（2）')
    expect(html).toContain('小手机「口味」 · 结论对不上')
    expect(html).toContain('幕后手记「手记」 · 别处已删，这里还留着')
    expect(html).not.toContain('别人的')
    expect(html).not.toContain('已确认的')
    expect(html).toContain('删除这条旧记忆')
    expect(html).toContain('知道了，不用改')
  })
})

describe('MemoryHealthCard (第 5 条)', () => {
  it('干净时报干净，有问题时列出来', () => {
    const clean = renderToStaticMarkup(
      <MemoryHealthCard
        input={{
          longMemories: [
            {
              conversationId: 'c1',
              id: 'm1',
              title: '口味',
              content: '他喜欢喝美式',
              createdAt: 1,
            },
          ],
          existingConversationIds: new Set(['c1']),
          personaMemories: [],
          personaThreads: {},
          channelStalePending: 0,
        }}
      />,
    )
    expect(clean).toContain('1 条长期记忆')
    expect(clean).toContain('干净')
    const dirty = renderToStaticMarkup(
      <MemoryHealthCard
        input={{
          longMemories: [
            {
              conversationId: 'gone',
              id: 'm1',
              title: '孤儿',
              content: '对话没了',
              createdAt: 1,
            },
          ],
          existingConversationIds: new Set(['c1']),
          personaMemories: [],
          personaThreads: {},
          channelStalePending: 2,
        }}
      />,
    )
    expect(dirty).toContain('孤儿记忆')
    expect(dirty).toContain('跨处待确认')
  })
})
