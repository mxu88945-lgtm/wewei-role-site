import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { normalizePersonaAppearance, personaWallpaper, personaWallpaperKey, resolvePersonaAppearance, type PersonaAppearanceValues, type PersonaTheme } from './personaAppearance'
import { normalizeWallpapers, themeWallpaperKey } from './chatWallpaper'
import { addPersonaThread, emptyPersonaState, enablePersona, normalizePersonaState, updatePersona, updatePersonaThread } from './personaWindow'
import { getPersonaAppearanceScope, setPersonaState } from './personaWindowStore'
import { durableGet, durableSet } from './persistentStore'

const theme: PersonaTheme = { id: 'pearl', name: '月光珍珠', mode: 'pearl', baseColor: '#f8f7f5', textColor: '#403d42', narrationColor: '#716d74', quoteColor: '#6a5360', frost: .68 }
const defaults: PersonaAppearanceValues = { theme, fontSize: 16, uiScale: 90, uiWeight: 500, baseColor: theme.baseColor, textColor: theme.textColor, narrationColor: theme.narrationColor, quoteColor: theme.quoteColor }

describe('persona appearance isolation and persistence', () => {
  it('keeps legacy personas on app defaults and validates imported appearance values', () => {
    expect(resolvePersonaAppearance(undefined, defaults)).toEqual(defaults)
    expect(normalizePersonaAppearance({ theme: { id: 'bad', mode: 'injected' }, textColor: 'url(foo)', fontSize: NaN, uiScale: '100' })).toBeUndefined()
    expect(normalizePersonaAppearance({ fontSize: 200, uiScale: 1, uiWeight: 999, textColor: '#112233' })).toEqual({ fontSize: 22, uiScale: 80, uiWeight: 700, textColor: '#112233' })
  })

  it('restores a persona theme and text overrides across threads and durable backups, without changing the other persona', async () => {
    let state = enablePersona(enablePersona(emptyPersonaState(), 'yu'), 'gu')
    const id = state.personas[0].id
    state = updatePersona(state, id, (item) => ({ ...item, appearance: { theme, fontSize: 20, textColor: '#123456' } }))
    state = addPersonaThread(state, id)
    await durableSet('test.personaAppearance', JSON.parse(JSON.stringify(state)))
    const restored = normalizePersonaState(await durableGet('test.personaAppearance'))
    const persona = restored.personas.find((item) => item.id === id)!
    expect(persona.threads).toHaveLength(2)
    expect(persona.appearance).toEqual({ theme, fontSize: 20, textColor: '#123456' })
    expect(restored.personas.find((item) => item.id !== id)?.appearance).toBeUndefined()
    const result = resolvePersonaAppearance(persona.appearance, { ...defaults, narrationColor: '#aaaaaa' })
    expect(result.textColor).toBe('#123456')
    expect(result.narrationColor).toBe(theme.narrationColor)
    expect(defaults.fontSize).toBe(16)
  })

  it('uses theme wallpaper as read-only fallback; persona/theme wallpaper edits stay isolated and survive normalization', async () => {
    const shared = { enabled: true, source: 'image' as const, image: 'data:image/png;base64,YQ==', imageOpacity: 1, color: '#ffffff', colorOpacity: .5 }
    const key = personaWallpaperKey('yu', 'pearl')
    const wallpapers = normalizeWallpapers({ [themeWallpaperKey('pearl')]: shared, [key]: { ...shared, colorOpacity: .1 } })
    await durableSet('test.personaWallpapers', wallpapers)
    const restored = normalizeWallpapers(await durableGet('test.personaWallpapers'))
    expect(personaWallpaper(restored, 'yu', 'pearl', '#112233').colorOpacity).toBe(.1)
    expect(personaWallpaper(restored, 'gu', 'pearl', '#112233').colorOpacity).toBe(.5)
    // v384：yu 在 pearl 下那份只是主题共用图的副本（不是他自己的照片），换到 sage 不再借它——不然又是别人的形象图
    expect(personaWallpaper(restored, 'yu', 'sage', '#112233').image).toBe('')
    expect(personaWallpaper(restored, 'gu', 'sage', '#112233').image).toBe('')
    expect(restored[themeWallpaperKey('pearl')]).toEqual(shared)
    delete restored[key]
    expect(personaWallpaper(restored, 'yu', 'pearl', '#112233')).toEqual(shared)
  })

  it('v376 a new theme shows each persona their own photo, not the shared theme wallpaper of another persona', () => {
    const xie = { enabled: true, source: 'image' as const, image: 'data:image/png;base64,WElF', imageOpacity: 1, color: '#ffffff', colorOpacity: .5 }
    const yu = { ...xie, image: 'data:image/png;base64,WVU=' }
    const wallpapers = normalizeWallpapers({ [themeWallpaperKey('ember')]: xie, [personaWallpaperKey('xie', 'greynote')]: xie, [personaWallpaperKey('yu', 'greynote')]: yu })
    expect(personaWallpaper(wallpapers, 'yu', 'ember', '#3a2c20').image).toBe(yu.image)
    expect(personaWallpaper(wallpapers, 'xie', 'ember', '#3a2c20').image).toBe(xie.image)
    expect(personaWallpaper(wallpapers, 'nobody', 'ember', '#3a2c20').image).toBe(xie.image)
    expect(personaWallpaper({ ...wallpapers, 'character:c-nobody': yu }, 'nobody', 'ember', '#3a2c20', 'c-nobody').image).toBe(yu.image)
    const yuEmber = { ...yu, image: 'data:image/png;base64,RU1C' }
    expect(personaWallpaper({ ...wallpapers, [personaWallpaperKey('yu', 'ember')]: yuEmber }, 'yu', 'ember', '#3a2c20').image).toBe(yuEmber.image)
    expect(personaWallpaper(normalizeWallpapers({ [personaWallpaperKey('yu', 'greynote')]: { ...yu, enabled: false } }), 'yu', 'ember', '#3a2c20').image).toBe('')
  })

  it('v384 a persona whose current-theme wallpaper is a leaked copy of the shared (谢聿衡) photo shows their own photo again, without touching stored data', () => {
    const photo = (b64: string) => ({ enabled: true, source: 'image' as const, image: `data:image/jpeg;base64,${b64}`, imageOpacity: 1, color: '#ffffff', colorOpacity: .3 })
    const xie = photo('WElF'), yu = photo('WVU='), lin = photo('TElO')
    // 她的真实存档形状：主题共用 = 谢聿衡；虞山行在浅灰信笺里设过自己的；林某只在角色聊天里设过；
    // v376 以前在玫瑰塔罗的人格窗口里动过透明度 → 共用那张被整份存成了他们这个主题「自己的」。
    const stored = normalizeWallpapers({
      [themeWallpaperKey('rosearcana')]: xie,
      'character:c-xie': xie,
      [personaWallpaperKey('persona-c-xie', 'rosearcana')]: { ...xie, colorOpacity: .2 },
      [personaWallpaperKey('persona-c-yu', 'greynote')]: yu,
      [personaWallpaperKey('persona-c-yu', 'rosearcana')]: { ...xie, colorOpacity: .1 },
      'character:c-lin': lin,
      [personaWallpaperKey('persona-c-lin', 'rosearcana')]: { ...xie, imageOpacity: .8 },
      [personaWallpaperKey('persona-c-lin', 'ember')]: xie,
    })
    const snapshot = JSON.stringify(stored)
    expect(personaWallpaper(stored, 'persona-c-yu', 'rosearcana', '#fff8f6', 'c-yu').image).toBe(yu.image)
    expect(personaWallpaper(stored, 'persona-c-lin', 'rosearcana', '#fff8f6', 'c-lin').image).toBe(lin.image)
    expect(personaWallpaper(stored, 'persona-c-lin', 'frostnote', '#fff8f6', 'c-lin').image).toBe(lin.image)
    // 谢聿衡自己那份还是他自己的
    const xieShown = personaWallpaper(stored, 'persona-c-xie', 'rosearcana', '#fff8f6', 'c-xie')
    expect(xieShown.image).toBe(xie.image)
    expect(xieShown.colorOpacity).toBe(.2)
    // 什么自己的都没有的人格：照旧显示主题共用
    expect(personaWallpaper(stored, 'persona-c-new', 'rosearcana', '#fff8f6', 'c-new').image).toBe(xie.image)
    // 自己真设过的、这个主题下的那份优先
    const yuRose = photo('Uk9TRQ==')
    expect(personaWallpaper({ ...stored, [personaWallpaperKey('persona-c-yu', 'rosearcana')]: yuRose }, 'persona-c-yu', 'rosearcana', '#fff8f6', 'c-yu').image).toBe(yuRose.image)
    // 只读：一份存档都没改、没删
    expect(JSON.stringify(stored)).toBe(snapshot)
    expect(Object.keys(stored)).toHaveLength(8)
  })

  it('does not invalidate the app shell appearance snapshot for streaming text or another persona changes', () => {
    let state = enablePersona(enablePersona(emptyPersonaState(), 'gu'), 'yu')
    setPersonaState(() => state)
    const scope = getPersonaAppearanceScope()!
    const persona = state.personas.find((item) => item.id === scope.id)!
    state = updatePersonaThread(state, persona.id, persona.activeThreadId, (thread) => ({ ...thread, messages: [{ id: 1, role: 'assistant', text: '流式回复', createdAt: 1 }] }))
    setPersonaState(() => state)
    expect(getPersonaAppearanceScope()).toBe(scope)
    setPersonaState((current) => updatePersona(current, current.personas.find((item) => item.id !== scope.id)!.id, (item) => ({ ...item, appearance: { fontSize: 22 } })))
    expect(getPersonaAppearanceScope()).toBe(scope)
    setPersonaState((current) => updatePersona(current, scope.id, (item) => ({ ...item, appearance: { fontSize: 19 } })))
    expect(getPersonaAppearanceScope()).not.toBe(scope)
    expect(getPersonaAppearanceScope()?.appearance?.fontSize).toBe(19)
    expect(getPersonaAppearanceScope([{ id: 'gu' }])?.characterId).toBe('gu')
    expect(getPersonaAppearanceScope([])).toBeUndefined()
  })
})
