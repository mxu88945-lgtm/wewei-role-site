// v395：工坊助手的头像和名字（她自己起），只存这台手机；weijing.* 前缀会跟着备份走。
export const COPILOT_IDENTITY_KEY = 'weijing.workshopCopilotIdentity'
export const DEFAULT_COPILOT_NAME = '工坊助手'
export const MAX_COPILOT_NAME = 16

export type CopilotIdentity = { name: string; avatar: string }

export function normalizeCopilotIdentity(value: unknown): CopilotIdentity {
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const name = typeof raw.name === 'string' ? raw.name.replace(/\s+/g, ' ').trim().slice(0, MAX_COPILOT_NAME) : ''
  const avatar = typeof raw.avatar === 'string' && /^(data:image\/|https:\/\/)/.test(raw.avatar) ? raw.avatar : ''
  return { name, avatar }
}

export function loadCopilotIdentity(): CopilotIdentity {
  try { return normalizeCopilotIdentity(JSON.parse(localStorage.getItem(COPILOT_IDENTITY_KEY) || 'null')) } catch { return { name: '', avatar: '' } }
}

export function saveCopilotIdentity(identity: CopilotIdentity) {
  const clean = normalizeCopilotIdentity(identity)
  try {
    if (!clean.name && !clean.avatar) localStorage.removeItem(COPILOT_IDENTITY_KEY)
    else localStorage.setItem(COPILOT_IDENTITY_KEY, JSON.stringify(clean))
  } catch { /* 存储满了就只在这次打开里生效 */ }
  return clean
}

export const copilotDisplayName = (identity: CopilotIdentity) => identity.name || DEFAULT_COPILOT_NAME

/** 她起了名字时，告诉助手用这个名字自称（拼在唯一那条 system 里）。 */
export function withCopilotName(system: string, identity: CopilotIdentity) {
  return identity.name ? `${system}\n她给你起的名字是「${identity.name}」，自称和署名都用这个名字。` : system
}
