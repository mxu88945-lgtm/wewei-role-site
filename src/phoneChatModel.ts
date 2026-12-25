import { isApiChannelComplete, resolveApiChannel, withApiModel, type ApiChannel } from './apiChannels'

/**
 * v435 小手机「聊天信息」页直接看 / 改模型。
 *
 * 小手机群聊（和私聊）用模型的真实逻辑没变：每个成员一份 conversation.participantApiIds[id]（渠道）
 * + participantModelNames[id]（模型），发请求时 conversationApiFor → resolveApiChannel(渠道列表, 主聊天渠道, 渠道, 模型)：
 * 绑的渠道还在且填全 → 用它（模型名覆盖）；不然退到主聊天当前渠道（带上那个模型名）；再不行随便一个填全的渠道。
 * 建群时每人抄一份当时的主聊天渠道 + 模型。这里只读写这两张表，不另起配置。
 *
 * 「全员统一」= 一次把每个成员的那两格写成同一个渠道 + 模型；phone.uniformModel 只记“是统一过的”（页面显示用 + 之后拉进来的新人默认跟它），
 * 请求不读它。
 */
export type PhoneUniformModel = { apiId: string; modelName: string }

export type PhoneModelSource = '群统一' | '单独' | '主聊天' | '兜底'

export type PhoneModelRow = {
  id: string
  name: string
  /** 现在发请求会用的渠道 id / 名 / 模型名。 */
  channelId: string
  channelName: string
  modelName: string
  source: PhoneModelSource
}

type ModelConversation = {
  participantIds?: string[]
  participantApiIds?: Record<string, string>
  participantModelNames?: Record<string, string>
  phone?: { uniformModel?: PhoneUniformModel }
}

/** 和 App.conversationApiFor 的非客串分支同一个算式（小手机没有客串）。 */
export function phoneMemberChannel(conversation: ModelConversation, characterId: string, channels: ApiChannel[], mainApi: ApiChannel): ApiChannel {
  return resolveApiChannel(channels, mainApi, conversation.participantApiIds?.[characterId], conversation.participantModelNames?.[characterId])
}

function sameAsUniform(conversation: ModelConversation, id: string, uniform: PhoneUniformModel) {
  return conversation.participantApiIds?.[id] === uniform.apiId && (conversation.participantModelNames?.[id] || '') === uniform.modelName
}

export function phoneModelSource(conversation: ModelConversation, characterId: string, channels: ApiChannel[], mainApi: ApiChannel): PhoneModelSource {
  const uniform = conversation.phone?.uniformModel
  const channel = phoneMemberChannel(conversation, characterId, channels, mainApi)
  const boundId = conversation.participantApiIds?.[characterId]
  const bound = boundId ? channels.find((item) => item.id === boundId) : undefined
  const usesBound = Boolean(bound && isApiChannelComplete(withApiModel(bound, conversation.participantModelNames?.[characterId])) && channel.id === bound.id)
  if (usesBound && uniform && sameAsUniform(conversation, characterId, uniform)) return '群统一'
  if (usesBound) return channel.id === mainApi.id && channel.modelName === mainApi.modelName ? '主聊天' : '单独'
  return channel.id === mainApi.id ? '主聊天' : '兜底'
}

export function phoneModelRows(conversation: ModelConversation, members: Array<{ id: string; name: string }>, channels: ApiChannel[], mainApi: ApiChannel): PhoneModelRow[] {
  return members.map((member) => {
    const channel = phoneMemberChannel(conversation, member.id, channels, mainApi)
    return { id: member.id, name: member.name, channelId: channel.id, channelName: channel.name, modelName: channel.modelName, source: phoneModelSource(conversation, member.id, channels, mainApi) }
  })
}

/** 「群聊模型」那一行：统一过、而且现在每个成员都还是那一份 → 统一的；否则「跟各成员」。 */
export function phoneUniformState(conversation: ModelConversation, memberIds: string[]): PhoneUniformModel | null {
  const uniform = conversation.phone?.uniformModel
  if (!uniform || !memberIds.length) return null
  return memberIds.every((id) => sameAsUniform(conversation, id, uniform)) ? uniform : null
}

/** 改某个成员：写的就是他那两格；改完不再算全员统一。 */
export function setPhoneMemberModel<T extends ModelConversation>(conversation: T, characterId: string, apiId: string, modelName: string): T {
  const next = {
    ...conversation,
    participantApiIds: { ...(conversation.participantApiIds || {}), [characterId]: apiId },
    participantModelNames: { ...(conversation.participantModelNames || {}), [characterId]: modelName },
  }
  if (!conversation.phone) return next
  const uniform = conversation.phone.uniformModel
  const stillUniform = uniform && (conversation.participantIds || []).filter((id) => id !== characterId).every((id) => sameAsUniform(conversation, id, uniform)) && uniform.apiId === apiId && uniform.modelName === modelName
  if (!uniform || stillUniform) return next
  const phone = { ...conversation.phone }
  delete phone.uniformModel
  return { ...next, phone }
}

/** 全员统一：每个现成员的两格都写成这一份，并记一下“统一过”。留置区的人不动（拉回来时原样回来）。 */
export function setPhoneUniformModel<T extends ModelConversation>(conversation: T, apiId: string, modelName: string): T {
  const ids = conversation.participantIds || []
  return {
    ...conversation,
    participantApiIds: { ...(conversation.participantApiIds || {}), ...Object.fromEntries(ids.map((id) => [id, apiId])) },
    participantModelNames: { ...(conversation.participantModelNames || {}), ...Object.fromEntries(ids.map((id) => [id, modelName])) },
    ...(conversation.phone ? { phone: { ...conversation.phone, uniformModel: { apiId, modelName } } } : {}),
  }
}

/** 选回「跟各成员」：只去掉“统一过”的记号，每个人当前那两格不动（还是刚才统一的那份，可以一个个改）。 */
export function clearPhoneUniformModel<T extends ModelConversation>(conversation: T): T {
  if (!conversation.phone?.uniformModel) return conversation
  const phone = { ...conversation.phone }
  delete phone.uniformModel
  return { ...conversation, phone }
}
