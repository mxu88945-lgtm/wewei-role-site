import { describe, expect, it, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { COPILOT_IDENTITY_KEY, copilotDisplayName, loadCopilotIdentity, normalizeCopilotIdentity, saveCopilotIdentity, withCopilotName } from './workshopCopilotIdentity'

describe('workshop copilot identity (v395)', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) }, removeItem: (k: string) => { store.delete(k) } } })
  })
  it('keeps a trimmed name and only safe avatars', () => {
    expect(normalizeCopilotIdentity({ name: '  顾  凛  ', avatar: 'javascript:alert(1)' })).toEqual({ name: '顾 凛', avatar: '' })
    expect(normalizeCopilotIdentity({ name: 'x'.repeat(40), avatar: 'data:image/jpeg;base64,AA' }).name).toHaveLength(16)
    expect(normalizeCopilotIdentity(null)).toEqual({ name: '', avatar: '' })
  })
  it('saves under a weijing.* key so backups carry it, and removes when empty', () => {
    expect(COPILOT_IDENTITY_KEY.startsWith('weijing.')).toBe(true)
    saveCopilotIdentity({ name: '顾凛', avatar: '' })
    expect(loadCopilotIdentity().name).toBe('顾凛')
    saveCopilotIdentity({ name: '', avatar: '' })
    expect(localStorage.getItem(COPILOT_IDENTITY_KEY)).toBeNull()
    expect(copilotDisplayName(loadCopilotIdentity())).toBe('工坊助手')
  })
  it('tells the model its name only when she named it, inside the single system text', () => {
    expect(withCopilotName('SYS', { name: '', avatar: '' })).toBe('SYS')
    expect(withCopilotName('SYS', { name: '顾凛', avatar: '' })).toContain('「顾凛」')
  })
  it('window mode uses the right drawer instead of the bottom sheet', () => {
    const src = readFileSync(new URL('./CharacterWorkshop.tsx', import.meta.url), 'utf8')
    expect(src).toContain('<WorkshopCopilotDrawer')
    expect(src).not.toContain('className="ww-sheet-layer"')
    const drawer = readFileSync(new URL('./WorkshopCopilotDrawer.tsx', import.meta.url), 'utf8')
    expect(drawer).toContain('persona-drawer-layer')
    expect(drawer).toContain('right-drawer')
  })
})

describe('v396 drawer stacks above the workshop window', () => {
  it('drawer layer z-index beats .workshop-window and is specific enough', () => {
    const css = readFileSync(new URL('./character-workshop.css', import.meta.url), 'utf8')
    const win = Number(css.match(/\.workshop-window \{[^}]*z-index: (\d+)/)?.[1])
    const drawer = Number(css.match(/\.drawer-layer\.ww-drawer-layer \{ z-index: (\d+)/)?.[1])
    expect(drawer).toBeGreaterThan(win)
  })
})
