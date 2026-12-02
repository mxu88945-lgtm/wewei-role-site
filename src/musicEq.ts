/**
 * v357 听歌「音效」：原声 / 重低音 / 人声 / 明亮 / 柔和。
 * - 原声（默认）= 完全不碰 Web Audio：new Audio() 直接出声，和 v356 之前一模一样（iOS 锁屏/后台连播最稳）。
 * - 第一次选非原声时才懒建 AudioContext + createMediaElementSource(audio)，
 *   接 lowshelf(100Hz) → peaking(1.5–3kHz) → highshelf(8kHz) → 补偿增益(负 dB，防削波) → destination。
 * - MediaElementSource 一接上，这个 audio 元素就只能从 AudioContext 出声，拆不下来；
 *   所以切回原声 / 跨域回退时，播放器换一个全新的 audio 元素（见 MusicPlayer.rebuildAudio）。
 * - 网易云 CDN（m*.music.126.net）返回 Access-Control-Allow-Origin: *；开音效时远程音源带 crossOrigin='anonymous'，
 *   先做一次 CORS 探测，失败就原声播放（不接图），不会出现「静音」。blob:（本机导入）永远可以。
 */

export type EqMode = 'flat' | 'bass' | 'vocal' | 'bright' | 'soft'

export interface EqPreset {
  /** 低架 100Hz，dB */
  low: number
  /** 中段峰值，dB */
  mid: number
  /** 中段中心频率 Hz */
  midFreq: number
  /** 高架 8kHz，dB */
  high: number
  /** 总增益补偿 dB（≤0） */
  makeup: number
}

export const EQ_LOW_FREQ = 100
export const EQ_HIGH_FREQ = 8000
export const EQ_MID_Q = 1
export const EQ_STORAGE_KEY = 'weijing.musicEq'
export const EQ_DEFAULT: EqMode = 'flat'
export const EQ_CORS_FALLBACK_TOAST = '这首歌的音源不支持音效，已用原声播放'

export const EQ_MODES: { id: EqMode; label: string }[] = [
  { id: 'flat', label: '原声' },
  { id: 'bass', label: '重低音' },
  { id: 'vocal', label: '人声' },
  { id: 'bright', label: '明亮' },
  { id: 'soft', label: '柔和' },
]

export const EQ_PRESETS: Record<EqMode, EqPreset> = {
  flat: { low: 0, mid: 0, midFreq: 2000, high: 0, makeup: 0 },
  bass: { low: 7, mid: -1, midFreq: 1500, high: 1, makeup: -6 },
  vocal: { low: -2, mid: 5, midFreq: 2500, high: 1, makeup: -4 },
  bright: { low: -1, mid: 1, midFreq: 3000, high: 6, makeup: -5 },
  soft: { low: 1.5, mid: -2, midFreq: 2500, high: -5, makeup: -1 },
}

export const isEqMode = (v: unknown): v is EqMode => typeof v === 'string' && Object.prototype.hasOwnProperty.call(EQ_PRESETS, v)
/** 原声 = 不经过 Web Audio */
export const isBypass = (mode: EqMode) => mode === 'flat'

export function loadEqMode(storage: Pick<Storage, 'getItem'> | null | undefined = safeStorage()): EqMode {
  try { const v = storage?.getItem(EQ_STORAGE_KEY); return isEqMode(v) ? v : EQ_DEFAULT } catch { return EQ_DEFAULT }
}
export function saveEqMode(mode: EqMode, storage: Pick<Storage, 'setItem' | 'removeItem'> | null | undefined = safeStorage()) {
  try { if (isBypass(mode)) storage?.removeItem(EQ_STORAGE_KEY); else storage?.setItem(EQ_STORAGE_KEY, mode) } catch { /* 无痕模式等 */ }
}
function safeStorage(): Storage | null { try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }

/** blob:/data: 永远能进 Web Audio；http(s) 跨域要服务器给 CORS。 */
export function isRemoteSrc(src: string): boolean {
  return Boolean(src) && !/^(blob:|data:)/i.test(src)
}

/** 每一段提升后最坏情况下的峰值增益（dB）：补偿后不应高于 +1.5dB（三段叠加的近似上界）。 */
export function presetHeadroom(mode: EqMode): number {
  const p = EQ_PRESETS[mode]
  return Math.max(p.low, 0) + Math.max(p.mid, 0) * 0.5 + Math.max(p.high, 0) * 0.5 + p.makeup
}

export const dbToGain = (db: number) => Math.pow(10, db / 20)

type ParamLike = { value: number; setTargetAtTime?: (v: number, t: number, c: number) => unknown }
export type EqNodesLike = { low: { gain: ParamLike }; mid: { gain: ParamLike; frequency: ParamLike }; high: { gain: ParamLike }; out: { gain: ParamLike } }

/** 把预设写进节点（真 AudioParam 平滑过渡；测试用普通对象直接赋值）。 */
export function applyPreset(nodes: EqNodesLike, mode: EqMode, now = 0) {
  const p = EQ_PRESETS[mode]
  const set = (param: ParamLike, v: number) => {
    if (typeof param.setTargetAtTime === 'function') { try { param.setTargetAtTime(v, now, 0.03); return } catch { /* 落到直接赋值 */ } }
    param.value = v
  }
  set(nodes.low.gain, p.low)
  set(nodes.mid.gain, p.mid)
  set(nodes.mid.frequency, p.midFreq)
  set(nodes.high.gain, p.high)
  set(nodes.out.gain, dbToGain(p.makeup))
}

type AudioCtxCtor = typeof AudioContext
function audioCtxCtor(): AudioCtxCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { AudioContext?: AudioCtxCtor; webkitAudioContext?: AudioCtxCtor }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}
export const eqSupported = () => Boolean(audioCtxCtor())

export interface EqEngine {
  /** 把 audio 接进均衡器（每个元素只接一次）。返回是否接上。 */
  attach(el: HTMLAudioElement): boolean
  isAttached(el: HTMLAudioElement | null): boolean
  setMode(mode: EqMode): void
  /** 播放 / 回到前台时唤醒（iOS 会把 context 挂起或 interrupted）。 */
  resume(): void
  /** 在点击里先把 context 建好并叫醒（iOS 只认手势里的），不接任何元素 */
  prime(): void
  /** 切回原声后让 context 休息，省电 */
  suspend(): void
  running(): boolean
  created(): boolean
}

export function createEqEngine(): EqEngine {
  let ctx: AudioContext | null = null
  let nodes: (EqNodesLike & { input: AudioNode }) | null = null
  let mode: EqMode = EQ_DEFAULT
  const attached = new WeakSet<HTMLAudioElement>()
  let wantRunning = false

  function ensureCtx(): AudioContext | null {
    if (ctx) return ctx
    const Ctor = audioCtxCtor()
    if (!Ctor) return null
    try {
      // iOS 16.4+：声明为播放类音频，锁屏/静音键下更不容易被掐（拿不到就算了）
      const nav = navigator as Navigator & { audioSession?: { type: string } }
      if (nav.audioSession) nav.audioSession.type = 'playback'
    } catch { /* ignore */ }
    // v360：用大缓冲（playback）换稳定，默认 interactive 缓冲太小，iOS 上会时不时卡一下
    try { ctx = new Ctor({ latencyHint: 'playback' }) } catch { try { ctx = new Ctor() } catch { return null } }
    const c = ctx
    // iOS 来电/切后台会把 context 变成 interrupted/suspended；还想出声时就再叫醒一次
    c.onstatechange = () => { if (wantRunning && (c.state as string) !== 'running' && c.state !== 'closed') void c.resume().catch(() => {}) }
    const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = EQ_LOW_FREQ
    const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.Q.value = EQ_MID_Q
    const high = ctx.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = EQ_HIGH_FREQ
    const out = ctx.createGain()
    low.connect(mid); mid.connect(high); high.connect(out); out.connect(ctx.destination)
    nodes = { input: low, low, mid, high, out }
    applyPreset(nodes, mode, ctx.currentTime)
    return ctx
  }

  return {
    attach(el) {
      if (attached.has(el)) return true
      const c = ensureCtx()
      if (!c || !nodes) return false
      try { c.createMediaElementSource(el).connect(nodes.input) } catch { return false }
      attached.add(el)
      wantRunning = true
      if (c.state !== 'running') void c.resume().catch(() => {})
      return true
    },
    isAttached: (el) => Boolean(el && attached.has(el)),
    setMode(next) { mode = next; if (nodes && ctx) applyPreset(nodes, next, ctx.currentTime) },
    prime() { const c = ensureCtx(); if (c && c.state !== 'running') void c.resume().catch(() => {}) },
    resume() { wantRunning = true; if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => {}) },
    suspend() { wantRunning = false; if (ctx && ctx.state === 'running') void ctx.suspend().catch(() => {}) },
    running: () => ctx?.state === 'running',
    created: () => Boolean(ctx),
  }
}

/**
 * 远程音源能不能进 Web Audio：真去拿一下响应头（cors 模式，拿到就 abort，不下整首）。
 * 拿到任何响应（哪怕 403/404）都说明 CORS 头在——播放错误交给 audio 自己报；
 * 超时 / 网络错 / 不给 ACAO（fetch 抛 TypeError）→ false（调用方就用原声播）。
 */
export async function probeCors(url: string, timeoutMs = 4000, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = setTimeout(() => ctrl?.abort(), timeoutMs)
  try {
    await fetchImpl(url, { mode: 'cors', credentials: 'omit', cache: 'no-store', signal: ctrl?.signal })
    return true
  } catch { return false } finally {
    clearTimeout(timer)
    try { ctrl?.abort() } catch { /* ignore */ }
  }
}
