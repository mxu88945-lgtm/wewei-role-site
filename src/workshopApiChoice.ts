/**
 * v366：AI 角色卡工坊用哪个渠道 / 哪个模型。
 * 工坊里「生成所用渠道」和顶部工坊助手共用同一份选择（一直如此），这里只是把它存起来，
 * 并允许在渠道自带模型之外，另选一个从该渠道「拉取模型」拿到的模型。
 * - 渠道：只有她在工坊里亲手换过才记住（weijing.workshop.channelId）；没换过 = 以前的行为（跟随当前全局渠道）。
 * - 模型：按渠道记在 modelListCache 的 pick 表里，作用域 'workshop'；没选 = 用渠道自己的模型名。
 */
import type { ApiChannel } from './apiChannels'
import { readPickedModel, savePickedModel } from './modelListCache'

export const WORKSHOP_CHANNEL_KEY = 'weijing.workshop.channelId'
export const WORKSHOP_MODEL_SCOPE = 'workshop'

function store(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

/** 初始渠道：她在工坊里选过且渠道还在 → 用它；否则 defaultChannelId → 第一个渠道。 */
export function initialWorkshopChannelId(channels: readonly Pick<ApiChannel, 'id'>[], defaultChannelId?: string): string {
  let saved = ''
  try { saved = store()?.getItem(WORKSHOP_CHANNEL_KEY) || '' } catch { saved = '' }
  if (saved && channels.some((item) => item.id === saved)) return saved
  if (defaultChannelId && channels.some((item) => item.id === defaultChannelId)) return defaultChannelId
  return channels[0]?.id || defaultChannelId || ''
}

export function saveWorkshopChannelId(channelId: string) {
  try { store()?.setItem(WORKSHOP_CHANNEL_KEY, channelId) } catch { /* 存储满：只是不记住 */ }
}

export function readWorkshopModel(channelId: string | undefined): string {
  return readPickedModel(WORKSHOP_MODEL_SCOPE, channelId) || ''
}

/** 传空字符串 = 回到渠道自带模型。 */
export function saveWorkshopModel(channelId: string | undefined, modelName: string) {
  savePickedModel(WORKSHOP_MODEL_SCOPE, channelId, modelName)
}

/** 实际发请求用的渠道：渠道本身 + 工坊单独选的模型（没选就是渠道原模型）。 */
export function workshopEffectiveChannel<T extends ApiChannel>(channel: T | undefined, pickedModel: string): T | undefined {
  if (!channel) return channel
  const model = pickedModel.trim()
  return model && model !== channel.modelName ? { ...channel, modelName: model } : channel
}
