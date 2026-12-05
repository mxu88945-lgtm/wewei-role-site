/**
 * 人格窗口检查 receipt（第 9 条）：最近一次记忆检查的精简版，只留最新一轮，
 * 存在 localStorage `weijing.personaMemoryReceipt.v1`（weijing.* 会进整包备份）。
 * 不存 lane preview 全文、不存旧原文；没有本轮 audit 时，检查卡显示这份上一次记录。
 */
import type { PersonaMemoryAudit } from './personaWindowMemory'

export const PERSONA_MEMORY_RECEIPT_KEY = 'weijing.personaMemoryReceipt.v1'

export type PersonaMemoryReceipt = {
  at: number
  personaName: string
  query: string
  used: number
  budget: number
  sources: number
  recallMode?: 'semantic' | 'keyword'
  pastLifeChars?: number
  lanes: {
    label: string
    chars: number
    selected: number
    candidates: number
    suppressed?: number
  }[]
}

export function savePersonaMemoryReceipt(
  audit: PersonaMemoryAudit,
  personaName: string,
): PersonaMemoryReceipt {
  const receipt: PersonaMemoryReceipt = {
    at: Date.now(),
    personaName,
    query: audit.query,
    used: audit.used,
    budget: audit.budget,
    sources: audit.sources.length,
    ...(audit.recallMode ? { recallMode: audit.recallMode } : {}),
    ...(audit.pastLife ? { pastLifeChars: audit.pastLife.chars } : {}),
    lanes: audit.lanes.map((lane) => ({
      label: lane.label,
      chars: lane.chars,
      selected: lane.selected,
      candidates: lane.candidates,
      ...(lane.suppressed ? { suppressed: lane.suppressed } : {}),
    })),
  }
  try {
    localStorage.setItem(PERSONA_MEMORY_RECEIPT_KEY, JSON.stringify(receipt))
  } catch {
    /* 记不下也不挡聊天 */
  }
  return receipt
}

export function readPersonaMemoryReceipt(): PersonaMemoryReceipt | null {
  try {
    const raw = JSON.parse(
      localStorage.getItem(PERSONA_MEMORY_RECEIPT_KEY) || 'null',
    ) as unknown
    if (!raw || typeof raw !== 'object') return null
    const item = raw as Partial<PersonaMemoryReceipt>
    if (
      typeof item.at !== 'number' ||
      typeof item.personaName !== 'string' ||
      !Array.isArray(item.lanes)
    )
      return null
    return item as PersonaMemoryReceipt
  } catch {
    return null
  }
}

/** “12月5日 21:30”这种短时间，给“上一次检查 · 人格名 · 月日 时分”用。 */
export function formatReceiptTime(at: number): string {
  const date = new Date(at)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
