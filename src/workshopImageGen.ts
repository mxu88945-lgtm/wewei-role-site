import { readPlotImageGenerationConfig } from './plotImageGeneration'

/**
 * v399：工坊助手生图（给角色卡画形象图）。
 * 两种接口都支持：
 * - images：gpt-image / dall-e 那种专门的 /v1/images/generations；
 * - chat：gemini 图片模型那种在 /v1/chat/completions 里直接回图（OpenRouter 的 message.images、content 数组、或 markdown data:image）。
 */
export type WorkshopImageGenKind = 'images' | 'chat'
export type WorkshopImageGenConfig = { kind: WorkshopImageGenKind; baseUrl: string; apiKey: string; model: string; size: '1024x1024' | '1024x1536' | '1536x1024' }
export const WORKSHOP_IMAGE_GEN_KEY = 'weijing.workshopImageGen'
export const WORKSHOP_IMAGE_SIZES: Array<{ value: WorkshopImageGenConfig['size']; label: string }> = [
  { value: '1024x1536', label: '竖图 2:3（立绘）' },
  { value: '1024x1024', label: '方图 1:1（头像）' },
  { value: '1536x1024', label: '横图 3:2' },
]

const storage = () => { try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }

type Profile = Pick<WorkshopImageGenConfig, 'baseUrl' | 'apiKey' | 'model'>
type Stored = { kind?: WorkshopImageGenKind; size?: string; profiles?: Partial<Record<WorkshopImageGenKind, Partial<Profile>>> } & Partial<Profile>

function readStored(): Stored {
  try { return JSON.parse(storage()?.getItem(WORKSHOP_IMAGE_GEN_KEY) || '{}') || {} } catch { return {} }
}

// v400.1：两种接口各存各的地址、密钥、模型，切换不串
function profileFor(stored: Stored, kind: WorkshopImageGenKind): Profile {
  const saved = stored.profiles?.[kind]
  const legacy = !stored.profiles && (stored.kind || 'images') === kind ? stored : undefined
  const source = saved || legacy
  const plot = kind === 'images' ? readPlotImageGenerationConfig() : { baseUrl: '', apiKey: '', model: '' }
  const pick = (key: keyof Profile) => typeof source?.[key] === 'string' ? String(source[key]) : plot[key]
  return { baseUrl: pick('baseUrl'), apiKey: pick('apiKey'), model: pick('model') }
}

export function loadWorkshopImageGen(): WorkshopImageGenConfig {
  const stored = readStored()
  const kind: WorkshopImageGenKind = stored.kind === 'chat' ? 'chat' : 'images'
  const size = stored.size === '1024x1024' || stored.size === '1536x1024' ? stored.size : '1024x1536'
  return { kind, size, ...profileFor(stored, kind) }
}

export function saveWorkshopImageGen(config: WorkshopImageGenConfig) {
  const stored = readStored()
  const profiles: Partial<Record<WorkshopImageGenKind, Profile>> = {
    images: profileFor(stored, 'images'),
    chat: profileFor(stored, 'chat'),
    [config.kind]: { baseUrl: config.baseUrl, apiKey: config.apiKey, model: config.model },
  }
  try { storage()?.setItem(WORKSHOP_IMAGE_GEN_KEY, JSON.stringify({ kind: config.kind, size: config.size, profiles })) } catch { /* 私密模式 */ }
}

/** 切到另一种接口：带出那一种自己存的地址、密钥、模型 */
export function switchWorkshopImageGenKind(config: WorkshopImageGenConfig, kind: WorkshopImageGenKind): WorkshopImageGenConfig {
  if (config.kind === kind) return config
  saveWorkshopImageGen(config)
  return { kind, size: config.size, ...profileFor(readStored(), kind) }
}

export const workshopImageGenReady = (config: WorkshopImageGenConfig) => Boolean(config.baseUrl.trim() && config.apiKey.trim() && config.model.trim())

export function workshopImageGenLabel(config: WorkshopImageGenConfig) {
  if (!workshopImageGenReady(config)) return '没接'
  return config.model.trim()
}

function apiBase(baseUrl: string) {
  const base = baseUrl.trim().replace(/\/+$/, '').replace(/\/(chat\/completions|images\/generations)$/i, '')
  return /\/v\d+[a-z]*$/i.test(base) ? base : `${base}/v1`
}

/** chat 接口回图的几种常见写法，按顺序找第一张。 */
export function extractChatImage(payload: unknown): string {
  const message = (payload as { choices?: Array<{ message?: Record<string, unknown> }> } | null)?.choices?.[0]?.message
  if (!message) return ''
  const images = message.images as Array<{ image_url?: { url?: string } | string; url?: string; b64_json?: string }> | undefined
  for (const image of images || []) {
    const url = typeof image.image_url === 'string' ? image.image_url : image.image_url?.url || image.url || (image.b64_json ? `data:image/png;base64,${image.b64_json}` : '')
    if (url) return url
  }
  const content = message.content
  if (Array.isArray(content)) {
    for (const part of content as Array<Record<string, unknown>>) {
      const imageUrl = part.image_url as { url?: string } | string | undefined
      const url = typeof imageUrl === 'string' ? imageUrl : imageUrl?.url
      if (url) return url
      const inline = (part.inline_data || part.inlineData) as { data?: string; mime_type?: string; mimeType?: string } | undefined
      if (inline?.data) return `data:${inline.mime_type || inline.mimeType || 'image/png'};base64,${inline.data}`
    }
  }
  if (typeof content === 'string') {
    const data = content.match(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+/)
    if (data) return data[0]
    const link = content.match(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/)
    if (link) return link[1]
  }
  return ''
}

async function toDataUrl(url: string, signal: AbortSignal) {
  if (url.startsWith('data:')) return url
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`图片下载失败（${response.status}）`)
  const blob = await response.blob()
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('图片读取失败'))
    reader.onerror = () => reject(new Error('图片读取失败'))
    reader.readAsDataURL(blob)
  })
}

export async function generateWorkshopImage(config: WorkshopImageGenConfig, prompt: string, signal?: AbortSignal): Promise<string> {
  if (!workshopImageGenReady(config)) throw new Error('还没接生图模型：点右上角 ••• →「生图模型」填好接口、密钥和模型。')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 180_000)
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort, { once: true })
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey.trim()}` }
  const text = prompt.trim().slice(0, 4000)
  try {
    if (config.kind === 'images') {
      const response = await fetch(`${apiBase(config.baseUrl)}/images/generations`, { method: 'POST', signal: controller.signal, headers, body: JSON.stringify({ model: config.model.trim(), prompt: text, n: 1, size: config.size }) })
      const payload = await response.json().catch(() => null) as { data?: Array<{ b64_json?: string; url?: string }>; error?: { message?: string } } | null
      if (!response.ok) throw new Error(payload?.error?.message || `生图接口请求失败（${response.status}）`)
      const first = payload?.data?.[0]
      if (first?.b64_json) return first.b64_json.startsWith('data:') ? first.b64_json : `data:image/png;base64,${first.b64_json}`
      if (first?.url) return await toDataUrl(first.url, controller.signal)
      throw new Error('生图接口没有返回图片。')
    }
    const ratio = config.size === '1024x1536' ? '2:3' : config.size === '1536x1024' ? '3:2' : '1:1'
    const response = await fetch(`${apiBase(config.baseUrl)}/chat/completions`, {
      method: 'POST', signal: controller.signal, headers,
      body: JSON.stringify({ model: config.model.trim(), stream: false, modalities: ['image', 'text'], messages: [{ role: 'user', content: `${text}\n\n画面比例 ${ratio}。只输出图片。` }] }),
    })
    const payload = await response.json().catch(() => null) as { error?: { message?: string } } | null
    if (!response.ok) throw new Error(payload?.error?.message || `生图接口请求失败（${response.status}）`)
    const url = extractChatImage(payload)
    if (!url) throw new Error('模型回了话但没回图片，确认选的是能出图的模型（比如 gemini 的 image 版）。')
    return await toDataUrl(url, controller.signal)
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error(signal?.aborted ? '已停止画图。' : '画图超时了（3 分钟），检查一下接口或网络再试。')
    throw error
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

export async function dataUrlToFile(dataUrl: string, name: string) {
  const blob = await fetch(dataUrl).then((response) => response.blob())
  const ext = blob.type.includes('jpeg') ? 'jpg' : blob.type.includes('webp') ? 'webp' : 'png'
  return new File([blob], `${name}.${ext}`, { type: blob.type || 'image/png' })
}
