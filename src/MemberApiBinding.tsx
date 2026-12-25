import { useEffect, useId, useState } from 'react'
import type { ApiChannel } from './apiChannels'
import { fetchApiModels, type ApiModel } from './chatApi'
import { ChannelOptions } from './ChannelOptions'
import { readCachedModels, saveCachedModels } from './modelListCache'

/** 成员的回复渠道 + 模型（选渠道 → 手填 / 获取模型 → 列表里挑）。v435 从 App.tsx 挪出来，小手机聊天信息页也用它。 */
export function MemberApiBinding({ channels, channelId, modelName, onChannelChange, onModelChange }: { channels: ApiChannel[]; channelId: string; modelName: string; onChannelChange: (id: string) => void; onModelChange: (modelName: string) => void }) {
  const channel = channels.find((item) => item.id === channelId) || channels[0]
  const modelListId = useId()
  const [models, setModels] = useState<ApiModel[]>(() => readCachedModels(channel?.id))
  const [modelState, setModelState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [modelMessage, setModelMessage] = useState('')

  useEffect(() => {
    // v229：切渠道直接带出该渠道上次获取的模型列表（与人格窗口共用缓存）。
    setModels(readCachedModels(channel?.id))
    setModelState('idle')
    setModelMessage('')
  }, [channel?.id])

  const loadModels = async () => {
    if (!channel) return
    setModelState('loading')
    setModelMessage('正在获取模型…')
    try {
      const nextModels = await fetchApiModels(channel)
      saveCachedModels(channel.id, nextModels)
      setModels(nextModels.length ? nextModels : readCachedModels(channel.id))
      setModelState('ready')
      setModelMessage(nextModels.length ? `已获取 ${nextModels.length} 个模型` : '接口没有返回可用模型，可继续手动填写。')
    } catch (error) {
      setModelState('error')
      setModelMessage(error instanceof Error ? error.message : '获取模型失败，可继续手动填写。')
    }
  }

  if (!channel) return null
  return <div className="member-api-binding">
    <label><span>回复渠道</span><select value={channel.id} onChange={(event) => onChannelChange(event.target.value)}><ChannelOptions channels={channels} renderLabel={(item) => item.name} /></select></label>
    <label><span>回复模型</span><div className="member-model-field"><input list={modelListId} value={modelName} onChange={(event) => onModelChange(event.target.value)} placeholder={channel.modelName || '手动填写模型名称'} autoCapitalize="none" autoCorrect="off" /><button type="button" onClick={loadModels} disabled={modelState === 'loading'}>{modelState === 'loading' ? '获取中…' : '获取模型'}</button></div></label>
    <datalist id={modelListId}>{models.map((model) => <option value={model.id} key={model.id} />)}</datalist>
    {models.length > 0 && <label><span>模型列表</span><select value={models.some((model) => model.id === modelName) ? modelName : ''} onChange={(event) => { if (event.target.value) onModelChange(event.target.value) }}><option value="">从 {models.length} 个模型中选择</option>{models.map((model) => <option value={model.id} key={model.id}>{model.id}</option>)}</select></label>}
    {modelMessage && <small className={`member-model-message${modelState === 'error' ? ' error' : ''}`}>{modelMessage}</small>}
  </div>
}
