import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DURABLE_KEYS } from './backupStore'
import { PHONE_WALLPAPER_KEY, clampDim, normalizePhoneWallpapers, phoneWallAsChatWallpaper, resolvePhoneWall, setPhoneWall } from './phoneWallpaper'

const img = 'data:image/jpeg;base64,AAAA'

describe('v415 小手机聊天背景', () => {
  it('当前聊天 → 所有小手机聊天 → 微信浅灰', () => {
    let walls = normalizePhoneWallpapers(null)
    expect(resolvePhoneWall(walls, 'c1')).toEqual({ wall: null, from: 'grey' })
    walls = setPhoneWall(walls, 'all', 'c1', { image: img, dim: 0.2, ts: 1 })
    expect(resolvePhoneWall(walls, 'c1').from).toBe('all')
    walls = setPhoneWall(walls, 'chat', 'c1', { image: '', dim: 0, ts: 2 })
    expect(resolvePhoneWall(walls, 'c1')).toEqual({ wall: { image: '', dim: 0, ts: 2 }, from: 'chat' })
    expect(resolvePhoneWall(walls, 'c2').from).toBe('all')
    walls = setPhoneWall(walls, 'chat', 'c1', undefined)
    expect(resolvePhoneWall(walls, 'c1').from).toBe('all')
    walls = setPhoneWall(walls, 'all', 'c1', undefined)
    expect(walls.all).toBeUndefined()
    expect(resolvePhoneWall(walls, 'c1').from).toBe('grey')
  })
  it('读旧/坏数据不炸，调暗限制在 0–60%', () => {
    expect(normalizePhoneWallpapers({ all: { image: 'http://x', dim: 3 }, chats: { a: { image: img, dim: -1 }, b: 5 } })).toEqual({ all: { image: '', dim: 0.6, ts: 0 }, chats: { a: { image: img, dim: 0, ts: 0 } } })
    expect(clampDim(0.333)).toBe(0.33)
    expect(normalizePhoneWallpapers([])).toEqual({ chats: {} })
  })
  it('画布那套：有图 = 图 + 黑色遮罩；没图 = 微信浅灰', () => {
    expect(phoneWallAsChatWallpaper({ image: img, dim: 0.3, ts: 0 })).toMatchObject({ enabled: true, source: 'image', image: img, imageOpacity: 1, color: '#000000', colorOpacity: 0.3 })
    expect(phoneWallAsChatWallpaper(null)).toMatchObject({ source: 'none', color: '#ededed' })
  })
  it('进完整备份', () => {
    expect(DURABLE_KEYS.has(PHONE_WALLPAPER_KEY)).toBe(true)
  })
})

describe('v415 接线', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  const info = readFileSync('src/PhoneChatInfo.tsx', 'utf8')
  const page = readFileSync('src/PhoneWallpaperPage.tsx', 'utf8')
  const css = readFileSync('src/phone-wechat.css', 'utf8')
  it('分段气泡开关去掉了，小手机固定一行一个气泡', () => {
    expect(info).not.toContain('分段气泡')
    expect(app).not.toMatch(/phoneSplit\.|PhoneSplitSetting|capPhoneBubbles/)
    expect(app).toContain("isUser ? [{ kind: 'say' as const, text }] : splitPhoneBubbles(text, { short: false })")
  })
  it('聊天信息里有「设置当前聊天背景」，背景页不用 header、选图不带 accept', () => {
    expect(info).toContain('设置当前聊天背景')
    expect(page).not.toMatch(/<header/)
    expect(page).toContain('type="file"')
    expect(page).not.toContain('accept=')
  })
  it('小手机只画自己的背景，编辑普通壁纸仍用 displayWallpaper', () => {
    expect(app).toContain('const shownWallpaper = phoneWallActive ? phoneWallAsChatWallpaper(resolvePhoneWall(phoneWalls, activeConversation?.id).wall) : displayWallpaper')
    expect(app).toContain('wallpaper={shownWallpaper}')
    expect(app).toContain('normalizeWallpaper({ ...displayWallpaper, ...patch }')
  })
  it('消息区不用 backdrop-filter', () => {
    const v415 = css.slice(css.indexOf('/* v415'))
    expect(v415).not.toMatch(/backdrop-filter\s*:\s*(?!none)/)
  })
})
