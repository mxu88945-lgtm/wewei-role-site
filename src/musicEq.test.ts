import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { applyPreset, createEqEngine, dbToGain, EQ_CORS_FALLBACK_TOAST, EQ_DEFAULT, EQ_MODES, EQ_PRESETS, EQ_STORAGE_KEY, isBypass, isEqMode, isRemoteSrc, loadEqMode, presetHeadroom, probeCors, saveEqMode, type EqMode } from './musicEq'

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) }, m } }

describe('听歌音效 (v357)', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('默认原声，原声 = 旁路', () => {
    expect(EQ_DEFAULT).toBe('flat')
    expect(isBypass('flat')).toBe(true)
    for (const m of ['bass', 'vocal', 'bright', 'soft'] as EqMode[]) expect(isBypass(m)).toBe(false)
    expect(EQ_MODES.map((m) => m.label)).toEqual(['原声', '重低音', '人声', '明亮', '柔和'])
    expect(EQ_PRESETS.flat).toMatchObject({ low: 0, mid: 0, high: 0, makeup: 0 })
  })

  it('预设方向对，提升的都有负补偿，不会明显削波', () => {
    expect(EQ_PRESETS.bass.low).toBeGreaterThan(0)
    expect(EQ_PRESETS.vocal.mid).toBeGreaterThan(0)
    expect(EQ_PRESETS.vocal.midFreq).toBeGreaterThanOrEqual(1000)
    expect(EQ_PRESETS.vocal.midFreq).toBeLessThanOrEqual(3000)
    expect(EQ_PRESETS.bright.high).toBeGreaterThan(0)
    expect(EQ_PRESETS.soft.high).toBeLessThan(0)
    for (const { id } of EQ_MODES) {
      expect(EQ_PRESETS[id].makeup).toBeLessThanOrEqual(0)
      expect(presetHeadroom(id)).toBeLessThanOrEqual(1.5)
    }
  })

  it('本机存：原声删键，其他存 id，坏值回原声', () => {
    const s = mem()
    expect(loadEqMode(s)).toBe('flat')
    saveEqMode('bass', s)
    expect(s.m.get(EQ_STORAGE_KEY)).toBe('bass')
    expect(loadEqMode(s)).toBe('bass')
    saveEqMode('flat', s)
    expect(s.m.has(EQ_STORAGE_KEY)).toBe(false)
    s.setItem(EQ_STORAGE_KEY, 'loud')
    expect(loadEqMode(s)).toBe('flat')
    expect(loadEqMode(null)).toBe('flat')
    expect(isEqMode('toString')).toBe(false)
  })

  it('blob/data 不算远程，网易云 CDN 算', () => {
    expect(isRemoteSrc('blob:https://x/abc')).toBe(false)
    expect(isRemoteSrc('data:audio/mp3;base64,AA')).toBe(false)
    expect(isRemoteSrc('https://m701.music.126.net/a.m4a')).toBe(true)
    expect(isRemoteSrc('')).toBe(false)
  })

  it('预设写进节点', () => {
    const p = () => ({ value: -99 })
    const nodes = { low: { gain: p() }, mid: { gain: p(), frequency: p() }, high: { gain: p() }, out: { gain: p() } }
    applyPreset(nodes, 'vocal')
    expect(nodes.mid.gain.value).toBe(EQ_PRESETS.vocal.mid)
    expect(nodes.mid.frequency.value).toBe(EQ_PRESETS.vocal.midFreq)
    expect(nodes.out.gain.value).toBeCloseTo(dbToGain(EQ_PRESETS.vocal.makeup))
    applyPreset(nodes, 'flat')
    expect([nodes.low.gain.value, nodes.mid.gain.value, nodes.high.gain.value, nodes.out.gain.value]).toEqual([0, 0, 0, 1])
  })

  it('没有 AudioContext 的环境：不建图，接不上（播放器继续原声）', () => {
    const eng = createEqEngine()
    expect(eng.created()).toBe(false)
    expect(eng.attach({} as HTMLAudioElement)).toBe(false)
    expect(eng.created()).toBe(false)
  })

  it('懒建：创建引擎不建 context，第一次接元素才建，只接一次', () => {
    const made: string[] = []
    const node = () => ({ connect: vi.fn(), gain: { value: 0 }, frequency: { value: 0 }, Q: { value: 0 }, type: '' })
    class FakeCtx {
      state = 'running'; currentTime = 0; destination = {}; onstatechange: unknown = null
      constructor() { made.push('ctx') }
      createBiquadFilter() { return node() }
      createGain() { return node() }
      createMediaElementSource() { made.push('src'); return node() }
      resume() { return Promise.resolve() }
      suspend() { return Promise.resolve() }
    }
    vi.stubGlobal('window', { AudioContext: FakeCtx })
    const eng = createEqEngine()
    expect(made).toEqual([])
    const el = {} as HTMLAudioElement
    expect(eng.attach(el)).toBe(true)
    expect(eng.attach(el)).toBe(true)
    expect(made).toEqual(['ctx', 'src'])
    expect(eng.isAttached(el)).toBe(true)
    expect(eng.running()).toBe(true)
  })

  it('CORS 探测：有响应 = 可以，抛错/超时 = 不行（回原声）', async () => {
    expect(await probeCors('https://a/x', 1000, (async () => new Response('', { status: 403 })) as typeof fetch)).toBe(true)
    expect(await probeCors('https://a/x', 1000, (async () => { throw new TypeError('Failed to fetch') }) as typeof fetch)).toBe(false)
    const hang = ((_u: string, init?: RequestInit) => new Promise((_r, rej) => init?.signal?.addEventListener('abort', () => rej(new Error('abort'))))) as typeof fetch
    expect(await probeCors('https://a/x', 20, hang)).toBe(false)
    expect(EQ_CORS_FALLBACK_TOAST).toBe('这首歌的音源不支持音效，已用原声播放')
  })

  it('播放器：原声路径不碰 Web Audio，均衡器只在手势里懒建', () => {
    const src = readFileSync(new URL('./MusicPlayer.tsx', import.meta.url), 'utf8')
    expect(src).not.toMatch(/new (webkit)?AudioContext/)
    expect(src.match(/createEqEngine\(\)/g)?.length).toBe(2) // primeEq + selectEq
    expect(src).toMatch(/if \(isBypass\(mode\) \|\| !eng\) \{[\s\S]*?removeAttribute\('crossorigin'\)/)
    expect(src).toMatch(/function primeEq\(\)[\s\S]*?if \(isBypass\(eqModeRef\.current\)/)
  })
})
