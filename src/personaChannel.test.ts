import { describe, expect, it } from 'vitest'
import {
  applyChannelCorrection,
  buildPersonaChannelDigest,
  collectPersonaChannelEntries,
  findChannelConflicts,
  textsContradict,
  textsNearDuplicate,
} from './personaChannel'

const input = {
  personas: [
    {
      id: 'char-a',
      name: '阿砚',
      memories: [
        {
          id: 'm1',
          title: '口味',
          content: '他喜欢喝美式，不加糖',
          createdAt: 100,
        },
      ],
    },
  ],
  conversations: [
    {
      id: 'conv-phone',
      title: '小手机',
      phone: {},
      characterId: 'char-a',
      backstageNotebook: {
        notes: [
          {
            id: 'n1',
            characterId: 'char-a',
            text: '其实我最近改喝拿铁了，加糖',
            createdAt: 200,
          },
        ],
      },
    },
    {
      id: 'conv-story',
      title: '长剧情',
      backstageNotebook: {
        notes: [
          {
            id: 'n2',
            characterId: 'char-a',
            text: '今晚的月亮很圆',
            createdAt: 300,
          },
        ],
      },
    },
  ],
  memoryEntries: {
    'conv-phone': [
      {
        id: 'pm1',
        title: '口味',
        content: '他喜欢喝美式，不加糖',
        createdAt: 150,
      },
    ],
  },
  phoneDiary: {
    entries: [
      {
        id: 'd1',
        title: '日记',
        body: '今天去喝了美式',
        createdAt: 400,
        unlockedBy: ['char-a'],
      },
    ],
    moods: {
      'char-a': {
        characterId: 'char-a',
        text: '开心',
        day: '2026-12-05',
        updatedAt: 500,
      },
    },
  },
}

describe('personaChannel', () => {
  it('三处都收到：窗口记忆 + 小手机长期记忆/心情/已读日记 + 幕后手记', () => {
    const entries = collectPersonaChannelEntries('char-a', input)
    const sources = entries.map((entry) => entry.source)
    expect(sources).toContain('persona-window')
    expect(sources).toContain('phone')
    expect(sources).toContain('backstage')
    expect(entries.some((entry) => entry.title === '小手机心情')).toBe(true)
    expect(entries.some((entry) => entry.sourceRef === 'n2')).toBe(true)
    // 别人的手记不进来
    const others = collectPersonaChannelEntries('char-a', {
      ...input,
      conversations: [
        {
          id: 'c',
          backstageNotebook: {
            notes: [
              { id: 'n9', characterId: 'char-b', text: '别人的', createdAt: 1 },
            ],
          },
        },
      ],
    })
    expect(others.some((entry) => entry.sourceRef === 'n9')).toBe(false)
  })

  it('digest 只给另外两处，不带自己这一处', () => {
    const digestInput = {
      ...input,
      memoryEntries: {
        'conv-phone': [
          {
            id: 'pm1',
            title: '周末',
            content: '小手机里记着：他周末去爬山',
            createdAt: 150,
          },
        ],
      },
    }
    const digest = buildPersonaChannelDigest(
      'char-a',
      digestInput,
      'persona-window',
    )
    expect(digest).toContain('小手机')
    expect(digest).toContain('幕后手记')
    expect(digest).toContain('爬山')
    expect(digest).not.toContain('他喜欢喝美式，不加糖')
    expect(
      buildPersonaChannelDigest('char-a', {
        personas: [],
        conversations: [],
        memoryEntries: {},
        phoneDiary: { entries: [], moods: {} },
      }),
    ).toBe('')
  })

  it('否定翻了才算冲突，同一件事不算', () => {
    expect(textsContradict('他喜欢喝美式，不加糖', '他不喜欢喝美式')).toBe(true)
    expect(
      textsContradict('他喜欢喝美式，不加糖', '他喜欢喝美式，不加糖'),
    ).toBe(false)
    expect(textsContradict('今天的月亮很圆', '他喜欢喝美式')).toBe(false)
    expect(
      textsNearDuplicate('他喜欢喝美式，不加糖', '他喜欢喝美式，不加糖'),
    ).toBe(true)
    expect(textsNearDuplicate('他喜欢喝美式', '他不喜欢喝美式')).toBe(false)
  })

  it('纠正连锁只扫另外两处，不扫改的那一处本身', () => {
    const entries = collectPersonaChannelEntries('char-a', input)
    const conflicts = findChannelConflicts(
      {
        text: '他不喜欢喝美式，改喝拿铁加糖',
        source: 'persona-window',
        sourceRef: 'm1',
      },
      entries,
    )
    expect(
      conflicts.some((item) => item.entry.sourceRef === 'conv-phone:pm1'),
    ).toBe(true)
    expect(conflicts.some((item) => item.entry.sourceRef === 'm1')).toBe(false)
    const deleted = findChannelConflicts(
      {
        text: '他喜欢喝美式，不加糖',
        deleted: true,
        source: 'persona-window',
        sourceRef: 'm1',
      },
      entries,
    )
    expect(
      deleted.some(
        (item) =>
          item.reason === 'deleted-elsewhere' &&
          item.entry.sourceRef === 'conv-phone:pm1',
      ),
    ).toBe(true)
  })

  it('applyChannelCorrection 只记待确认，不改原文', () => {
    const entries = collectPersonaChannelEntries('char-a', input)
    const before = entries.map((entry) => entry.text)
    applyChannelCorrection(
      'char-a',
      {
        text: '他不喜欢喝美式，改喝拿铁加糖',
        source: 'persona-window',
        sourceRef: 'm1',
      },
      entries,
    )
    expect(entries.map((entry) => entry.text)).toEqual(before)
  })
})
