import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { blurPixels, boxRadiusForSigma, coverRect, frostOffset, FROST_TARGETS } from './frostBackdrop'

describe('v369 磨砂信笺 canvas fallback', () => {
  it('cover geometry matches CSS background-size: cover + center', () => {
    expect(coverRect(1000, 1000, 400, 800)).toEqual({ x: -200, y: 0, width: 800, height: 800 })
    expect(coverRect(2000, 1000, 400, 100)).toEqual({ x: 0, y: -50, width: 400, height: 200 })
  })
  it('box radius approximates the gaussian σ (W3C 3-box formula)', () => {
    expect(boxRadiusForSigma(0)).toBe(0)
    expect(boxRadiusForSigma(10)).toBe(9)
    expect(boxRadiusForSigma(2)).toBeGreaterThanOrEqual(1)
  })
  it('blurs a sharp edge into a soft ramp, keeps flat colour, stays opaque', () => {
    const w = 40, h = 4
    const data = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const i = (y * w + x) * 4; const v = x < 20 ? 0 : 255; data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255 }
    blurPixels(data, w, h, 3)
    const at = (x: number) => data[(1 * w + x) * 4]
    expect(at(0)).toBe(0)
    expect(at(39)).toBe(255)
    expect(at(19)).toBeGreaterThan(60)
    expect(at(20)).toBeLessThan(200)
    for (let i = 3; i < data.length; i += 4) expect(data[i]).toBe(255)
  })
  it('saturate 1 leaves grey alone; saturate > 1 pushes colour apart', () => {
    const grey = new Uint8ClampedArray([128, 128, 128, 255])
    blurPixels(grey, 1, 1, 0, 1.25)
    expect([...grey.slice(0, 3)].every((v) => Math.abs(v - 128) <= 1)).toBe(true)
    const red = new Uint8ClampedArray([200, 100, 100, 255])
    blurPixels(red, 1, 1, 0, 1.25)
    expect(red[0]).toBeGreaterThan(200)
    expect(red[1]).toBeLessThan(100)
  })
  it('offset puts the wallpaper box origin under the element', () => {
    expect(frostOffset({ left: 0, top: 0 }, { left: 20, top: 300 })).toEqual({ x: -20, y: -300 })
  })
  it('targets the frosted cards and the main / persona composer only, and App wires it to the canvas', () => {
    expect(FROST_TARGETS.startsWith('.archive-frostnote .archive-body, .chat-page:not(.phone-chat) > .composer')).toBe(true)
    // v375：焦糖暮色的气泡也吃这张模糊图
    expect(FROST_TARGETS).toContain('.theme-ember .chat-page:not(.phone-chat) .message-flat-body')
    const app = readFileSync(new URL('./App.tsx', import.meta.url), 'utf8')
    expect(app).toContain("const frostImage = useFrostBackdrop(frostSource, phoneCanvasRef)")
    expect(app).toContain("${frostImage && frostSource ? ' frost-canvas' : ''}")
    expect(app).toContain("displayAppearance.theme.mode === 'frostnote'")
  })
  it('the frost-test diagnostic page ships and the service worker never stores it as the app shell', () => {
    const page = readFileSync(new URL('../public/frost-test.html', import.meta.url), 'utf8')
    for (const card of ['backdrop-filter（不带前缀）', '-webkit-backdrop-filter', 'canvas 预模糊副本']) expect(page).toContain(card)
    const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')
    expect(sw).toContain("if (request.mode === 'navigate' && !standalonePage)")
  })
})
