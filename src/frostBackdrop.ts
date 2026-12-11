import { useEffect, useState, type RefObject } from 'react'

/**
 * v369 磨砂信笺：不靠 backdrop-filter 的磨砂。
 *
 * 她 iPhone（主屏 PWA）上 backdrop-filter 一直没生效：v367 信纸后面照片清清楚楚。最可能的原因：信纸在
 * .message-list 里，它是 overflow-y: scroll + -webkit-overflow-scrolling: touch 的滚动容器，iOS 把它合成成
 * 独立的滚动层（UIScrollView）；壁纸 .wallpaper-layers 在滚动层外面、z-index:-1 垫在 .chat-canvas（isolation）
 * 最底下。iOS 的 backdrop 取样跨不过这个滚动层边界——反过来也一样：index.css 的 .chat-header::before 注释早就记着
 * “iOS composites chat glyphs above backdrop-filter”，顶栏的 blur 也取不到滚动层里的字。真机没法在沙箱验证，
 * 所以这里干脆不依赖它：把壁纸（底色 + 图片透明度 + 颜色纱，和 WallpaperLayers 一样叠好）按壁纸框的尺寸 cover
 * 裁好，缩小后在 canvas 里模糊一次（约等于 CSS blur(24px) saturate(1.25)），缓存成 blob URL。
 * 每张信纸 / 输入框自己的背景就是这张模糊图，background-size = 壁纸框大小，background-position = 壁纸框左上角
 * 减去元素左上角；只给（快要）看得见的元素在滚动时用一个 rAF 写 --frost-x / --frost-y。壁纸本身保持清晰。
 */

export const FROST_BLUR_PX = 24
export const FROST_SATURATE = 1.25
/** 模糊图的宽度（CSS 像素的 1/2 左右就够：低频图，放大后看不出）。 */
const FROST_BITMAP_WIDTH = 200

export type FrostSource = { image: string; imageOpacity: number; baseColor: string; veilColor: string; veilOpacity: number }

/** background-size: cover + center 时图片在框里的位置和大小（框坐标）。 */
export function coverRect(imageWidth: number, imageHeight: number, boxWidth: number, boxHeight: number) {
  if (!imageWidth || !imageHeight || !boxWidth || !boxHeight) return { x: 0, y: 0, width: boxWidth, height: boxHeight }
  const scale = Math.max(boxWidth / imageWidth, boxHeight / imageHeight)
  const width = imageWidth * scale
  const height = imageHeight * scale
  return { x: (boxWidth - width) / 2, y: (boxHeight - height) / 2, width, height }
}

/** 三遍盒式模糊逼近高斯 σ 的盒子半径（W3C 的公式：d = floor(σ·3·√(2π)/4 + .5)）。 */
export function boxRadiusForSigma(sigma: number) {
  if (sigma <= 0) return 0
  const d = Math.floor(sigma * 3 * Math.sqrt(2 * Math.PI) / 4 + .5)
  return Math.max(1, Math.floor(d / 2))
}

function boxBlurPass(src: Uint8ClampedArray, dst: Uint8ClampedArray, width: number, height: number, radius: number, horizontal: boolean) {
  const lines = horizontal ? height : width
  const length = horizontal ? width : height
  const step = horizontal ? 4 : width * 4
  const span = radius * 2 + 1
  for (let line = 0; line < lines; line += 1) {
    const start = horizontal ? line * width * 4 : line * 4
    for (let channel = 0; channel < 3; channel += 1) {
      let sum = 0
      // 边缘夹住（clamp），和 CSS blur 在不透明底上看起来一致，不会把四边晕成黑/透明。
      for (let k = -radius; k <= radius; k += 1) sum += src[start + Math.min(length - 1, Math.max(0, k)) * step + channel]
      for (let i = 0; i < length; i += 1) {
        dst[start + i * step + channel] = sum / span
        const add = Math.min(length - 1, i + radius + 1)
        const drop = Math.max(0, i - radius)
        sum += src[start + add * step + channel] - src[start + drop * step + channel]
      }
    }
    for (let i = 0; i < length; i += 1) dst[start + i * step + 3] = 255
  }
}

/** 原地：三遍横 + 三遍竖盒式模糊，再做 saturate（同 CSS saturate() 的矩阵）。 */
export function blurPixels(data: Uint8ClampedArray, width: number, height: number, radius: number, saturate = 1) {
  if (radius > 0 && width > 1 && height > 1) {
    const scratch = new Uint8ClampedArray(data.length)
    for (let pass = 0; pass < 3; pass += 1) {
      boxBlurPass(data, scratch, width, height, radius, true)
      boxBlurPass(scratch, data, width, height, radius, false)
    }
  }
  if (saturate !== 1) {
    const s = saturate
    const m = [
      .213 + .787 * s, .715 - .715 * s, .072 - .072 * s,
      .213 - .213 * s, .715 + .285 * s, .072 - .072 * s,
      .213 - .213 * s, .715 - .715 * s, .072 + .928 * s,
    ]
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2]
      data[i] = m[0] * r + m[1] * g + m[2] * b
      data[i + 1] = m[3] * r + m[4] * g + m[5] * b
      data[i + 2] = m[6] * r + m[7] * g + m[8] * b
    }
  }
  return data
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    if (/^https?:/i.test(src) && !src.startsWith(location.origin)) img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('frost: image failed to load'))
    img.src = src
  })
}

const cache = new Map<string, Promise<string>>()
const CACHE_LIMIT = 4

/** 壁纸框 boxWidth×boxHeight（CSS 像素）的模糊副本，blob URL；同一张图同一比例只算一次。失败（跨域被污染等）返回 ''。 */
export function blurredWallpaper(source: FrostSource, boxWidth: number, boxHeight: number, blur = FROST_BLUR_PX): Promise<string> {
  const w = Math.max(1, Math.round(boxWidth))
  const h = Math.max(1, Math.round(boxHeight))
  const image = source.image
  const key = JSON.stringify([image.length, image.slice(0, 96), image.slice(-96), source.imageOpacity, source.baseColor, source.veilColor, source.veilOpacity, Math.round(w / 8), Math.round(h / 8), blur])
  const hit = cache.get(key)
  if (hit) return hit
  const job = (async () => {
    const img = await loadImage(source.image)
    const scale = Math.min(1, FROST_BITMAP_WIDTH / w)
    const cw = Math.max(1, Math.round(w * scale))
    const ch = Math.max(1, Math.round(h * scale))
    const canvas = document.createElement('canvas')
    canvas.width = cw
    canvas.height = ch
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return ''
    ctx.fillStyle = source.baseColor || '#eeefef'
    ctx.fillRect(0, 0, cw, ch)
    const fit = coverRect(img.naturalWidth, img.naturalHeight, cw, ch)
    ctx.globalAlpha = Math.max(0, Math.min(1, source.imageOpacity))
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, fit.x, fit.y, fit.width, fit.height)
    if (source.veilOpacity > 0) {
      ctx.globalAlpha = Math.min(1, source.veilOpacity)
      ctx.fillStyle = source.veilColor
      ctx.fillRect(0, 0, cw, ch)
    }
    ctx.globalAlpha = 1
    const pixels = ctx.getImageData(0, 0, cw, ch)
    blurPixels(pixels.data, cw, ch, boxRadiusForSigma(blur * scale), FROST_SATURATE)
    ctx.putImageData(pixels, 0, 0)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', .9))
    return blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/jpeg', .9)
  })().catch(() => '')
  cache.set(key, job)
  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value as string
    const stale = cache.get(oldest)
    cache.delete(oldest)
    void stale?.then((url) => { if (url.startsWith('blob:')) URL.revokeObjectURL(url) })
  }
  return job
}

/** 元素背景（background-origin: border-box）要偏移多少，才和壁纸框对齐。 */
export function frostOffset(wall: { left: number; top: number }, element: { left: number; top: number }) {
  return { x: Math.round((wall.left - element.left) * 10) / 10, y: Math.round((wall.top - element.top) * 10) / 10 }
}

// v375：焦糖暮色（ember）的气泡也用这张模糊图（她 iPhone 上 ember 的 backdrop-filter 一样没生效，照片清清楚楚）。
export const FROST_TARGETS = '.archive-frostnote .archive-body, .chat-page:not(.phone-chat) > .composer, .theme-ember .chat-page:not(.phone-chat) .message-flat-body, .theme-ember .chat-page:not(.phone-chat) .message-content-bubble, .theme-ember .chat-page:not(.phone-chat) .message-layout-bubble .message-content-rich'

/**
 * 磨砂信笺 + 有图片壁纸时返回模糊副本的 URL（还没算好 / 不需要时是 ''），并负责把每个（快要）看得见的信纸 /
 * 输入框的 --frost-x/--frost-y/--frost-w/--frost-h 写好。滚动、键盘、尺寸变化都只排一个 rAF。
 */
/** source 要用 useMemo 稳住（里面的 image 可能是几 MB 的 data URL，别每次渲染都比较/序列化）。 */
export function useFrostBackdrop(source: FrostSource | null, canvasRef: RefObject<HTMLElement | null>) {
  const [url, setUrl] = useState('')
  const [box, setBox] = useState<{ width: number; height: number } | null>(null)
  const sourceKey = source?.image ? source : null

  // 壁纸框大小（旋转 / 窗口变化才变；键盘弹出时 100dvh 不变）。
  useEffect(() => {
    if (!sourceKey) { setBox(null); return }
    const measure = () => {
      const wall = canvasRef.current?.querySelector<HTMLElement>(':scope > .wallpaper-layers')
      const rect = wall?.getBoundingClientRect()
      if (!rect || !rect.width || !rect.height) return
      setBox((current) => current && Math.round(current.width / 8) === Math.round(rect.width / 8) && Math.round(current.height / 8) === Math.round(rect.height / 8) ? current : { width: rect.width, height: rect.height })
    }
    measure()
    const frame = requestAnimationFrame(measure)
    window.addEventListener('resize', measure)
    window.addEventListener('orientationchange', measure)
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', measure); window.removeEventListener('orientationchange', measure) }
  }, [sourceKey, canvasRef])

  useEffect(() => {
    if (!sourceKey || !box) { setUrl(''); return }
    let live = true
    void blurredWallpaper(sourceKey, box.width, box.height).then((next) => { if (live) setUrl(next) })
    return () => { live = false }
  }, [sourceKey, box])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!url || !canvas) return
    const visible = new Set<HTMLElement>()
    const known = new WeakSet<HTMLElement>()
    let frame = 0
    let full = true
    const wallRect = () => (canvas.querySelector<HTMLElement>(':scope > .wallpaper-layers')?.getBoundingClientRect())
    const write = (elements: Iterable<HTMLElement>) => {
      const wall = wallRect()
      if (!wall) return
      const list = [...elements]
      const rects = list.map((element) => element.getBoundingClientRect()) // 先全部读，再全部写，免得来回排版
      list.forEach((element, index) => {
        const offset = frostOffset(wall, rects[index])
        element.style.setProperty('--frost-x', `${offset.x}px`)
        element.style.setProperty('--frost-y', `${offset.y}px`)
        element.style.setProperty('--frost-w', `${wall.width}px`)
        element.style.setProperty('--frost-h', `${wall.height}px`)
      })
    }
    const intersection = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const element = entry.target as HTMLElement
        if (entry.isIntersecting) visible.add(element)
        else visible.delete(element)
      }
      schedule(false)
    }, { rootMargin: '60% 0px' })
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => schedule(false))
    const adopt = () => {
      const fresh: HTMLElement[] = []
      canvas.querySelectorAll<HTMLElement>(FROST_TARGETS).forEach((element) => {
        if (known.has(element)) return
        known.add(element)
        fresh.push(element)
        intersection.observe(element)
        resize?.observe(element)
      })
      return fresh
    }
    const run = () => {
      frame = 0
      const fresh = adopt()
      if (full) {
        full = false
        write(canvas.querySelectorAll<HTMLElement>(FROST_TARGETS))
        return
      }
      // 新出现的（下一帧画之前就对齐）+ 看得见的。
      write(new Set([...fresh, ...[...visible].filter((element) => element.isConnected)]))
    }
    const schedule = (all: boolean) => {
      if (all) full = true
      if (!frame) frame = requestAnimationFrame(run)
    }
    const onScroll = () => schedule(false)
    const onResize = () => schedule(true)
    const mutations = new MutationObserver(() => schedule(false))
    mutations.observe(canvas, { childList: true, subtree: true })
    canvas.addEventListener('scroll', onScroll, { capture: true, passive: true })
    window.addEventListener('resize', onResize)
    window.visualViewport?.addEventListener('resize', onScroll)
    window.visualViewport?.addEventListener('scroll', onScroll)
    schedule(true)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      intersection.disconnect()
      resize?.disconnect()
      mutations.disconnect()
      canvas.removeEventListener('scroll', onScroll, { capture: true })
      window.removeEventListener('resize', onResize)
      window.visualViewport?.removeEventListener('resize', onScroll)
      window.visualViewport?.removeEventListener('scroll', onScroll)
    }
  }, [url, canvasRef])

  return url
}
