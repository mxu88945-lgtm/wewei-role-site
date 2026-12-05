/**
 * 记忆版本历史（第 6 条）：编辑一条记忆时，把改前内容留一版，最多 5 版。
 * 纯函数；长剧情长期记忆（LongMemoryEntry）与人格窗口记忆（PersonaMemoryEntry）
 * 共用，history 字段都叫 `history`，恢复时先把当前内容也留一版再还原。
 */
export type MemoryVersion = { content: string; title?: string; at: number }

export const MEMORY_HISTORY_LIMIT = 5

type VersionedEntry = {
  content: string
  title?: string
  history?: MemoryVersion[]
}

const lastVersion = (entry: VersionedEntry): MemoryVersion | undefined =>
  entry.history?.[entry.history.length - 1]

/** 编辑开始时调用（输入框 onFocus）：改前内容与上一版不同才留版，同一轮编辑只留一版。 */
export function beginMemoryEdit<T extends VersionedEntry>(
  entry: T,
  at = Date.now(),
): T {
  const last = lastVersion(entry)
  if (last && last.content === entry.content && last.title === entry.title)
    return entry
  const version: MemoryVersion = {
    content: entry.content,
    ...(entry.title ? { title: entry.title } : {}),
    at,
  }
  return {
    ...entry,
    history: [...(entry.history || []), version].slice(-MEMORY_HISTORY_LIMIT),
  }
}

/** 把 history[index] 的内容恢复为当前内容；恢复前先把当前内容留一版。 */
export function restoreMemoryVersion<T extends VersionedEntry>(
  entry: T,
  index: number,
  at = Date.now(),
): T {
  const versions = entry.history || []
  const target = versions[index]
  if (!target) return entry
  const withCurrent = beginMemoryEdit(entry, at)
  return {
    ...withCurrent,
    content: target.content,
    ...(target.title !== undefined ? { title: target.title } : {}),
  }
}

/** 这一条改过几次（有几版可恢复）。 */
export function memoryVersionCount(entry: VersionedEntry): number {
  return entry.history?.length || 0
}
