import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('v430 幕后手记私聊字号跟手记正文一致', () => {
  const css = readFileSync('src/backstage-notes.css', 'utf8')
  const runtime = readFileSync('src/runtime-enhancements.css', 'utf8')
  it('手记正文吃界面字号（.phone-canvas :where(p)），他的回复用同一个算式、更高特异性', () => {
    expect(runtime).toMatch(/\.phone-canvas :where\(p, li[^{]*\{\s*font-size: calc\(14px \* var\(--ui-font-scale, 1\)\) !important;\s*font-weight: var\(--ui-font-weight, 500\) !important;/)
    expect(css).toMatch(/\.phone-canvas \.backstage-notes-page \.backstage-reply\.from-character \{ font-size: calc\(14px \* var\(--ui-font-scale, 1\)\) !important; font-weight: var\(--ui-font-weight, 500\) !important; \}/)
  })
  it('她自己的深色气泡不动', () => {
    expect(css).not.toMatch(/\.phone-canvas[^{]*from-user/)
  })
})
