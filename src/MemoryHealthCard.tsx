/**
 * 记忆健康卡（第 5 条）：渲染时直接从父组件传进来的快照算一遍。
 * 列出孤儿、疑似重复、空白、超长、来源消息已删、跨处待确认笔数。
 * v408：可以一键「清理重复」（先存快照，可撤销），孤儿记忆确认后清理。
 * v409：不再每次重绘都整套重算——按输入指纹缓存；重复扫描放到挂载后的空闲时刻做（有上限），
 * 先显示其余问题和「正在检查重复…」。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { checkMemoryHealth, memoryHealthSignature, type MemoryHealthInput } from './memoryHealth'

export type MemoryCleanupControls = {
  /** 合并几乎重复的记忆，返回清掉了几条。 */
  cleanDuplicates: () => number
  /** 清理孤儿记忆（自己弹确认），返回清掉了几条；取消返回 -1。 */
  cleanOrphans: () => number
  /** 上一次清理留下的快照。 */
  undo?: { count: number; label: string; onUndo: () => void }
}

export function MemoryHealthCard({ input, cleanup }: { input: MemoryHealthInput; cleanup?: MemoryCleanupControls }) {
  const signature = memoryHealthSignature(input)
  const inputRef = useRef(input)
  inputRef.current = input
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const quick = useMemo(() => checkMemoryHealth(input, { duplicates: false }), [signature])
  const [full, setFull] = useState<{ signature: string; health: ReturnType<typeof checkMemoryHealth> } | null>(null)
  useEffect(() => {
    if (full?.signature === signature) return
    const timer = window.setTimeout(() => {
      try {
        const started = performance.now()
        const health = checkMemoryHealth(inputRef.current)
        // v411：最近一次完整检查花了多少毫秒（只给测速脚本看，不显示）。
        ;(window as Window & { __wjHealthMs?: number }).__wjHealthMs = Math.round(performance.now() - started)
        setFull({ signature, health })
      } catch (error) { console.error('记忆健康检查失败', error) }
    }, 350)
    return () => window.clearTimeout(timer)
  }, [signature, full?.signature])
  const scanning = full?.signature !== signature
  const health = scanning ? quick : full!.health
  const [toast, setToast] = useState('')
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 4000)
    return () => window.clearTimeout(timer)
  }, [toast])
  const runDuplicates = () => {
    if (!cleanup) return
    const count = cleanup.cleanDuplicates()
    setToast(count ? `已清理 ${count} 条重复记忆，可以撤销` : '没有可以合并的重复记忆')
  }
  const runOrphans = () => {
    if (!cleanup) return
    const count = cleanup.cleanOrphans()
    if (count >= 0) setToast(count ? `已清理 ${count} 条孤儿记忆，可以撤销` : '没有孤儿记忆')
  }
  return (
    <section className="persona-source-card memory-health-card">
      <strong>
        记忆健康 · {health.counts.long} 条长期记忆 · {health.counts.persona}{' '}
        条人格记忆 · {health.counts.issues} 个问题
      </strong>
      {scanning && <small>正在检查重复…</small>}
      {cleanup && (health.counts.duplicates > 0 || health.counts.orphans > 0 || cleanup.undo) && (
        <div className="memory-health-actions">
          {health.counts.duplicates > 0 && (
            <button type="button" className="soft-button" onClick={runDuplicates}>
              清理重复（{health.counts.duplicates} 条）
            </button>
          )}
          {health.counts.orphans > 0 && (
            <button type="button" className="soft-button" onClick={runOrphans}>
              清理孤儿记忆（{health.counts.orphans} 条）
            </button>
          )}
          {cleanup.undo && (
            <button type="button" className="soft-button" onClick={() => { cleanup.undo?.onUndo(); setToast('已撤销，记忆恢复到清理前') }}>
              撤销{cleanup.undo.label}（{cleanup.undo.count} 条）
            </button>
          )}
        </div>
      )}
      {cleanup && health.counts.duplicates > 0 && (
        <small>清理只合并同一对话同一分支里几乎一样的（长记忆要整条几乎都在另一条里）：留最早的日期、更完整的内容；核心、阶段整理、锁定和你手改过的不动。清理前会存一份快照。</small>
      )}
      {health.issues.length === 0 ? (
        <small>干净，没发现孤儿、重复、空白或超长。</small>
      ) : (
        <details open>
          <summary>看问题</summary>
          {health.issues.map((issue, index) => (
            <p key={`${issue.kind}-${issue.ref || ''}-${index}`}>
              <strong>{issue.label}</strong> · {issue.detail}
            </p>
          ))}
        </details>
      )}
      {toast && <div className="memory-health-toast" role="status">{toast}</div>}
    </section>
  )
}
