import { describe, expect, it } from 'vitest'
import { estimateDataBytes, estimateDataBytesAsync, estimateStringBytes } from './dataSize'

describe('v410 数据大小估算（不 JSON.stringify 整库）', () => {
  it('中文按 3 字节，英文按 1 字节', () => {
    expect(estimateStringBytes('abc')).toBe(3)
    expect(estimateStringBytes('你好')).toBe(6)
    expect(estimateStringBytes('data:image/png;base64,' + 'A'.repeat(10000))).toBe(10022)
  })
  it('和真正序列化的字节数接近', () => {
    const data = { list: Array.from({ length: 50 }, (_, i) => ({ id: 'm' + i, text: '今天他说了一句话'.repeat(20), n: i })) }
    const real = new TextEncoder().encode(JSON.stringify(data)).length
    const est = estimateDataBytes(data)
    expect(Math.abs(est - real) / real).toBeLessThan(0.1)
  })
  it('异步版结果一致', async () => {
    const data = { a: ['x', '中文'], b: { c: 'hello' } }
    expect(await estimateDataBytesAsync(data, 2)).toBe(estimateDataBytes(data))
  })
})
