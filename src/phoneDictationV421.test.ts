import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isDictationCancel, joinDictation } from './usePhoneDictation'

describe('v421 按住说话', () => {
  it('听写结果接进草稿', () => {
    expect(joinDictation('', ' 你好 ')).toBe('你好')
    expect(joinDictation('我想', '吃饭')).toBe('我想吃饭')
    expect(joinDictation('hello', 'world')).toBe('hello world')
    expect(joinDictation('原样', '  ')).toBe('原样')
  })
  it('滑到左上才取消', () => {
    expect(isDictationCancel(800, 100, 700, 390)).toBe(true)
    expect(isDictationCancel(800, 300, 700, 390)).toBe(false)
    expect(isDictationCancel(800, 100, 780, 390)).toBe(false)
  })
  it('语音按钮接上按住手势，不再只是点开键盘', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('{...phoneDictation.handlers}')
    expect(app).toContain('按住 说话')
    expect(app).toContain('松开 转文字')
    expect(readFileSync('src/usePhoneDictation.ts', 'utf8')).toContain('r.continuous = false')
    const css = readFileSync('src/phone-wechat.css', 'utf8')
    expect(css.slice(css.indexOf('/* v421'))).not.toContain('backdrop-filter')
  })
})
