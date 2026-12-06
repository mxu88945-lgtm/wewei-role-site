import { useEffect, useState } from 'react'
import type { ApiChannel } from './apiChannels'
import { fetchApiModels, type ApiModel } from './chatApi'
import { ChannelOptions } from './ChannelOptions'
import { readCachedModels, saveCachedModels } from './modelListCache'

/**
 * v366：工坊「生成所用渠道」+「拉取模型」。页面下方表单和顶部工坊助手的模型徽章打开的是同一个组件、
 * 同一份状态（父组件的 channelId / pickedModel），不是两套设置。
 */
export default function WorkshopApiPicker({ channels, channelId, pickedModel, onChannelChange, onModelChange, compact = false }: {
  channels: ApiChannel[]
  channelId: string
  /** 工坊单独选的模型；空 = 用渠道自带模型 */
  pickedModel: string
  onChannelChange: (id: string) => void
  onModelChange: (model: string) => void
  compact?: boolean
}) {
  const channel = channels.find((item) => item.id === channelId) || channels[0]
  const [models, setModels] = useState<ApiModel[]>(() => readCachedModels(channel?.id))
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    setModels(readCachedModels(channel?.id))
    setLoading(false)
    setMessage('')
  }, [channel?.id])

  const loadModels = async () => {
    if (!channel || loading) return
    setLoading(true); setMessage('正在拉取模型…')
    try {
      const next = await fetchApiModels(channel)
      saveCachedModels(channel.id, next)
      setModels(next.length ? next : readCachedModels(channel.id))
      setMessage(next.length ? `已拉取 ${next.length} 个模型` : '这个渠道没有返回模型列表，仍用渠道自带的模型。')
    } catch (error) {
      setMessage(error instanceof Error ? `拉取失败：${error.message}` : '拉取模型失败。')
    } finally { setLoading(false) }
  }

  const options = pickedModel && !models.some((model) => model.id === pickedModel) ? [{ id: pickedModel }, ...models] : models
  return <div className={`workshop-api-picker${compact ? ' compact' : ''}`}>
    <label><span>生成所用渠道</span><select value={channel?.id || ''} onChange={(event) => onChannelChange(event.target.value)}><ChannelOptions channels={channels} renderLabel={(item) => `${item.name} · ${item.modelName || '未选模型'}`} /></select></label>
    <div className="workshop-model-row">
      <label><span>模型</span><select value={pickedModel} onChange={(event) => onModelChange(event.target.value)} disabled={!channel}>
        <option value="">渠道自带：{channel?.modelName || '未填写'}</option>
        {options.map((model) => <option key={model.id} value={model.id}>{model.id}</option>)}
      </select></label>
      <button type="button" className="workshop-model-fetch" onClick={() => void loadModels()} disabled={!channel || loading}>{loading ? '拉取中…' : '拉取模型'}</button>
    </div>
    {message ? <small className="workshop-model-message">{message}</small> : !models.length && <small className="workshop-model-message">点「拉取模型」读取这个渠道的模型列表，选一个就只在工坊里用，不改渠道本身。</small>}
  </div>
}
