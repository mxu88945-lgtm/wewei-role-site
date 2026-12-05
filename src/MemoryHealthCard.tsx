/**
 * 记忆健康卡（第 5 条）：渲染时直接从父组件传进来的快照算一遍，不用 state。
 * 只列问题，不自动修：孤儿、疑似重复、空白、超长、来源消息已删、跨处待确认笔数。
 */
import { checkMemoryHealth, type MemoryHealthInput } from './memoryHealth'

export function MemoryHealthCard({ input }: { input: MemoryHealthInput }) {
  const health = checkMemoryHealth(input)
  return (
    <section className="persona-source-card memory-health-card">
      <strong>
        记忆健康 · {health.counts.long} 条长期记忆 · {health.counts.persona}{' '}
        条人格记忆 · {health.counts.issues} 个问题
      </strong>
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
    </section>
  )
}
