/**
 * 人格级通道待确认卡（第 3 条纠正连锁的落点）：三处里某一处改了/删了一条，
 * 另外两处里结论对不上的旧版不会被自动改、自动删，只记在这里等人确认。
 * 只读展示 + 两个动作：确认无误（留着，不再提醒）、删除这条（调用方决定哪些来源能删）。
 */
import { useSyncExternalStore } from 'react'
import {
  getChannelStaleSnapshot,
  resolveChannelStale,
  subscribeChannelStale,
  type ChannelStaleItem,
  type PersonaChannelSource,
} from './personaChannel'

const SOURCE_LABEL: Record<PersonaChannelSource, string> = {
  'persona-window': '独立窗口',
  phone: '小手机',
  backstage: '幕后手记',
}

const REASON_LABEL = {
  contradict: '结论对不上',
  'deleted-elsewhere': '别处已删，这里还留着',
} as const

export function PersonaChannelStaleCard({
  personaId,
  personaName,
  canDelete,
  onDelete,
}: {
  personaId: string
  personaName: string
  canDelete?: (item: ChannelStaleItem) => boolean
  onDelete?: (item: ChannelStaleItem) => void
}) {
  const stale = useSyncExternalStore(
    subscribeChannelStale,
    getChannelStaleSnapshot,
    getChannelStaleSnapshot,
  )
  const pending = stale.filter(
    (item) => item.status === 'pending' && item.personaId === personaId,
  )
  if (!pending.length) return null
  return (
    <section className="persona-source-card persona-channel-stale">
      <strong>
        跨处待确认 · {personaName}（{pending.length}）
      </strong>
      <small>
        独立窗口、小手机、幕后手记是同一个你在不同地方的记录；某一处改了，别处还没跟上的列在这里，不会自动改、不会自动删。
      </small>
      {pending.map((item) => (
        <article key={item.id} className="memory-entry">
          <div>
            <strong>
              {SOURCE_LABEL[item.source]}「{item.title}」 ·{' '}
              {REASON_LABEL[item.reason]}
            </strong>
            <small>{new Date(item.at).toLocaleString()}</small>
          </div>
          <p>{item.text}</p>
          <small>触发：{item.changedText}</small>
          <div className="memory-entry-actions">
            <button
              className="soft-button"
              onClick={() => resolveChannelStale(item.id, 'confirmed')}
            >
              确认无误
            </button>
            {canDelete?.(item) && onDelete && (
              <button
                className="danger-link"
                onClick={() => {
                  onDelete(item)
                  resolveChannelStale(item.id, 'dismissed')
                }}
              >
                删除这条旧记忆
              </button>
            )}
            {(!canDelete || !canDelete(item)) && (
              <button
                className="soft-button"
                onClick={() => resolveChannelStale(item.id, 'dismissed')}
              >
                知道了，不用改
              </button>
            )}
          </div>
        </article>
      ))}
    </section>
  )
}
