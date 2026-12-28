import { describe, expect, it } from 'vitest'
import { isPhoneConversation, withRetry } from './cloudSync'
import { readFileSync } from 'node:fs'

describe('v467 cloud backup: retry + light scope', () => {
  it('retries network blips then succeeds', async () => {
    let n = 0
    const seen: number[] = []
    const value = await withRetry(async () => { n += 1; if (n < 3) throw new Error('连不上云端'); return 'ok' }, (attempt) => seen.push(attempt), [0, 0, 0, 0])
    expect(value).toBe('ok')
    expect(seen).toEqual([1, 2])
  })
  it('gives up after the last wait', async () => {
    let n = 0
    await expect(withRetry(async () => { n += 1; throw new Error('down') }, undefined, [0, 0])).rejects.toThrow('down')
    expect(n).toBe(3)
  })
  it('does not retry 4xx', async () => {
    let n = 0
    await expect(withRetry(async () => { n += 1; throw Object.assign(new Error('请先登录'), { status: 401 }) }, undefined, [0, 0])).rejects.toThrow('请先登录')
    expect(n).toBe(1)
  })
  it('light scope keeps only phone conversations', () => {
    const list = [{ id: 'a' }, { id: 'b', phone: { bindings: {} } }, null]
    expect(list.filter(isPhoneConversation).map((item) => (item as { id: string }).id)).toEqual(['b'])
  })
  it('card offers the scope choice and partial restore', () => {
    const card = readFileSync('src/CloudBackupCard.tsx', 'utf8')
    expect(card).toContain('只备独立窗口 + 小手机')
    expect(card).toContain('restorePartialBackup')
  })
})
