import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  formatReceiptTime,
  PERSONA_MEMORY_RECEIPT_KEY,
  readPersonaMemoryReceipt,
  savePersonaMemoryReceipt,
} from './personaMemoryReceipt'
import type { PersonaMemoryAudit } from './personaWindowMemory'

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

const audit = (
  overrides: Partial<PersonaMemoryAudit> = {},
): PersonaMemoryAudit => ({
  query: '美式还是拿铁',
  budget: 4000,
  used: 1200,
  lanes: [
    {
      key: 'core',
      label: '核心记忆',
      chars: 300,
      selected: 2,
      candidates: 3,
      suppressed: 0,
      preview: '他喜欢喝美式',
    },
    {
      key: 'original',
      label: '旧原文',
      chars: 900,
      selected: 1,
      candidates: 5,
      suppressed: 1,
      preview: '…',
    },
  ],
  sources: [
    {
      threadId: 't1',
      messageId: 7,
      role: 'assistant',
      title: '窗口 1',
      createdAt: 1,
    },
  ],
  recallMode: 'semantic',
  pastLife: {
    enabled: true,
    poolChunks: 4,
    poolChars: 800,
    recalled: [{ label: '小手机', chars: 200 }],
    chars: 200,
  },
  ...overrides,
})

describe('personaMemoryReceipt (第 9 条)', () => {
  beforeEach(() => store.clear())

  it('存精简版：字数/命中/来源数在，lane preview 全文不在', () => {
    const receipt = savePersonaMemoryReceipt(audit(), '顾祁砚')
    expect(receipt.personaName).toBe('顾祁砚')
    expect(receipt.used).toBe(1200)
    expect(receipt.sources).toBe(1)
    expect(receipt.lanes).toHaveLength(2)
    expect(receipt.lanes[0]).toEqual({
      label: '核心记忆',
      chars: 300,
      selected: 2,
      candidates: 3,
    })
    expect(receipt.lanes[1].suppressed).toBe(1)
    const raw = store.get(PERSONA_MEMORY_RECEIPT_KEY) || ''
    expect(raw).not.toContain('他喜欢喝美式')
    expect(readPersonaMemoryReceipt()).toEqual(receipt)
  })

  it('损坏 JSON / 缺字段回落空态', () => {
    store.set(PERSONA_MEMORY_RECEIPT_KEY, '{坏掉')
    expect(readPersonaMemoryReceipt()).toBeNull()
    store.set(
      PERSONA_MEMORY_RECEIPT_KEY,
      JSON.stringify({ personaName: '顾祁砚' }),
    )
    expect(readPersonaMemoryReceipt()).toBeNull()
  })

  it('时间写成“月日 时:分”', () => {
    expect(formatReceiptTime(new Date('2026-12-05T21:30:00').getTime())).toBe(
      '12月5日 21:30',
    )
  })
})
