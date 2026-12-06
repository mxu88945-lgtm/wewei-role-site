import { memo, useMemo, useState } from 'react'
import MessageContent from './MessageContent'
import { characterFromWorkshopDraft, sampleReplyFromMesExample, type CharacterWorkshopDraft } from './characterWorkshop'
import ErrorBoundary from './ErrorBoundary'

type PreviewSource = { key: string; label: string; text: string; opening: boolean }

/** 工坊草稿实时气泡预览：和聊天页同一个渲染器（开场模板 + 正则 + 状态栏），草稿一改就跟着变。 */
function WorkshopPreview({ draft, avatar, userName = '你', pending = false }: { draft: CharacterWorkshopDraft; avatar?: string; userName?: string; pending?: boolean }) {
  const character = useMemo(() => characterFromWorkshopDraft(draft, avatar), [draft, avatar])
  const sources = useMemo<PreviewSource[]>(() => {
    const list: PreviewSource[] = []
    if (draft.greeting.trim()) list.push({ key: 'greeting', label: '开场白', text: draft.greeting, opening: true })
    draft.alternateGreetings.forEach((text, index) => { if (text.trim()) list.push({ key: `alt-${index}`, label: `备选 ${index + 1}`, text, opening: true }) })
    const sample = sampleReplyFromMesExample(draft.mesExample)
    if (sample) list.push({ key: 'sample', label: '示例回复', text: sample, opening: false })
    return list
  }, [draft.greeting, draft.alternateGreetings, draft.mesExample])
  const [picked, setPicked] = useState('greeting')
  const current = sources.find((item) => item.key === picked) || sources[0]
  const name = draft.name.trim() || '角色'

  return <details className="workshop-live-preview" open>
    <summary>{pending ? '提案预览' : '实时预览'}<small>{pending ? '这是还没写入的方案，点“写入整个工坊”才生效' : current ? '和聊天页同一套显示，草稿一改就更新' : '写出开场白后这里会显示气泡'}</small></summary>
    {sources.length > 1 && <div className="workshop-preview-tabs" role="tablist">
      {sources.map((item) => <button key={item.key} role="tab" aria-selected={item.key === current?.key} className={item.key === current?.key ? 'active' : ''} onClick={() => setPicked(item.key)}>{item.label}</button>)}
    </div>}
    {current ? <div className="workshop-preview-stage">
      <div className="message-row assistant message-layout-bubble">
        <div className="message-line message-line-bubble">
          <div className="message-avatar">{avatar ? <img src={avatar} alt="" /> : name.slice(-1)}</div>
          <div className="message-bubble-column"><span className="message-bubble-author">{name}</span>
            <ErrorBoundary name="工坊预览"><MessageContent key={`${current.key}-${draft.regexScripts.length}`} text={current.text} role="assistant" character={character} userName={userName} layout="bubble" opening={current.opening} /></ErrorBoundary>
          </div>
        </div>
      </div>
    </div> : <p className="workshop-preview-empty">还没有开场白。让助手先写开场，或者在下面草稿里填一段。</p>}
  </details>
}

/** v366：memo——父组件（整个工坊）因为别的状态重绘时，预览不跟着重算正则/渲染。 */
export default memo(WorkshopPreview)
