import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('v373 启动不白屏', () => {
  const html = readFileSync('index.html', 'utf8')
  const sw = readFileSync('public/sw.js', 'utf8')
  it('第三方字体 CSS 不挡首屏，React 挂上前有启动提示', () => {
    expect(html).toMatch(/fontsapi\.zeoseven\.com[^>]*media="print"[^>]*onload="this\.media='all'"/)
    expect(html).toContain('<div id="root"><div id="weijing-boot"')
  })
  it('sw 安装时把新外壳和它的 assets 下好，导航只在 assets 都在本机时才用网络外壳', () => {
    expect(sw).toMatch(/installShell\(cache\)/)
    expect(sw).toContain('fresh.ready')
    const pattern = new RegExp('/wewei-role-site/assets/[^"\'\\s)>]+', 'g')
    expect('<script src="/wewei-role-site/assets/index-A1.js"></script><link href="/wewei-role-site/assets/index-B2.css">'.match(pattern)).toEqual(['/wewei-role-site/assets/index-A1.js', '/wewei-role-site/assets/index-B2.css'])
  })
})
