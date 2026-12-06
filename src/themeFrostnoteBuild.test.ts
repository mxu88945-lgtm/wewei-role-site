import { build, type Rollup } from 'vite'
import { describe, expect, it } from 'vitest'

/**
 * v368：磨砂信笺在她 iPhone 上没磨砂。这里真的跑一次 Vite 生产构建（用仓库自己的 vite.config.ts 和
 * postcss.config.js：tailwind + autoprefixer + esbuild 压缩），只构建 theme-frostnote.css，检查产物里
 * 信纸和输入框仍有 -webkit-backdrop-filter，@supports 条件也还带着 -webkit- 那一半（iOS 17 及以下靠它）。
 */
const entry = new URL('./theme-frostnote.css', import.meta.url).pathname
const root = new URL('..', import.meta.url).pathname

async function builtFrostnoteCss() {
  const result = await build({ root, configFile: `${root}vite.config.ts`, logLevel: 'silent', build: { write: false, emptyOutDir: false, rollupOptions: { input: { frost: entry } } } })
  const outputs = (Array.isArray(result) ? result : [result]) as Rollup.RollupOutput[]
  const css = outputs.flatMap((output) => output.output).filter((item): item is Rollup.OutputAsset => item.type === 'asset' && item.fileName.endsWith('.css'))
  return css.map((item) => String(item.source)).join('\n')
}

/** `selector{decls}` blocks of the minified CSS, each with the @supports/@media condition it sits in. */
function blocks(css: string) {
  const found: { at: string; selector: string; body: string }[] = []
  const walk = (text: string, at: string) => {
    let index = 0
    while (index < text.length) {
      const open = text.indexOf('{', index)
      if (open < 0) break
      const head = text.slice(index, open).trim()
      let depth = 1
      let close = open + 1
      while (close < text.length && depth) { if (text[close] === '{') depth += 1; else if (text[close] === '}') depth -= 1; close += 1 }
      const inner = text.slice(open + 1, close - 1)
      if (head.startsWith('@')) walk(inner, head)
      else found.push({ at, selector: head, body: inner })
      index = close
    }
  }
  walk(css, '')
  return found
}

describe('v368 built 磨砂信笺 CSS keeps the iPhone blur', () => {
  it('cards and composer still carry -webkit-backdrop-filter after the production build', async () => {
    const css = await builtFrostnoteCss()
    expect(css.length).toBeGreaterThan(1000)
    const all = blocks(css)
    const card = all.find((item) => item.at.startsWith('@supports') && item.selector === '.theme-frostnote .archive-frostnote .archive-body')
    const composer = all.find((item) => item.at.startsWith('@supports') && item.selector === '.theme-frostnote .chat-page:not(.phone-chat) .composer')
    for (const rule of [card, composer]) {
      expect(rule).toBeTruthy()
      expect(rule!.body).toMatch(/-webkit-backdrop-filter:blur\(24px\) saturate\(1\.25\)/)
      expect(rule!.body).toMatch(/(^|;)backdrop-filter:blur\(24px\) saturate\(1\.25\)/)
      // 条件里 -webkit- 那一半还在：iOS 17 只认带前缀的写法。
      expect(rule!.at).toContain('-webkit-backdrop-filter')
      expect(rule!.at).toMatch(/[^-]backdrop-filter/)
    }
    // 卡片磨砂底 .70、输入框 .78（esbuild 会把 rgba 写成 8 位十六进制）。
    expect(card!.body).toMatch(/background:(#ffffffb3|rgba\(255,\s?255,\s?255,\s?\.7\))/)
    expect(composer!.body).toMatch(/background:(#ffffffc7|rgba\(255,\s?255,\s?255,\s?\.78\))/)
    // 没进 @supports 的兜底是 .92 近乎不透明，没有 blur。
    const fallback = all.find((item) => !item.at && item.selector === '.theme-frostnote .archive-frostnote .archive-body')
    expect(fallback?.body).toMatch(/background:(#ffffffeb|rgba\(255,\s?255,\s?255,\s?\.92\))/)
    expect(fallback?.body).not.toMatch(/backdrop-filter/)
    // v369：壁纸本身不再被强制模糊。
    expect(css).not.toMatch(/wallpaper-image\{[^}]*filter/)
    // v369：canvas 副本磨砂的规则在产物里保留：关掉 backdrop-filter、背景是 --frost-img 按 --frost-x/y 对齐。
    const canvasCard = all.find((item) => !item.at && item.selector.includes('.phone-canvas.theme-frostnote.frost-canvas .archive-frostnote .archive-body'))
    expect(canvasCard?.body).toMatch(/backdrop-filter:none/)
    expect(canvasCard?.body).toMatch(/var\(--frost-img\) var\(--frost-x,0px\) var\(--frost-y,0px\)\s?\/\s?var\(--frost-w,100vw\) var\(--frost-h,100vh\) no-repeat border-box/)
  }, 60000)
})
