/**
 * v410：「惟境真实数据」大小不再 JSON.stringify 整库（几十 MB 的聊天 + 头像/壁纸 data URL
 * 会一次性在内存里多出一两份，iPhone 上直接被杀）。改成遍历对象累加字符串长度，
 * 分批让出主线程，不生成任何大字符串。结果是估算值（中文按 3 字节、其余按 1 字节）。
 */
export function estimateStringBytes(text: string) {
  // data URL / base64 / 英文：按 1 字节；只对短文本逐字判断中文，长串抽样估计，避免逐字扫描几 MB。
  if (text.length > 4096) {
    if (text.startsWith('data:')) return text.length
    let wide = 0
    const step = Math.ceil(text.length / 2048)
    let seen = 0
    for (let i = 0; i < text.length; i += step) { seen += 1; if (text.charCodeAt(i) > 0x7f) wide += 1 }
    return Math.round(text.length * (1 + 2 * (wide / Math.max(1, seen))))
  }
  let bytes = 0
  for (let i = 0; i < text.length; i += 1) bytes += text.charCodeAt(i) > 0x7f ? 3 : 1
  return bytes
}

/** 同步版（测试/小数据用）。 */
export function estimateDataBytes(value: unknown) {
  let total = 0
  const stack: unknown[] = [value]
  const seen = new Set<object>()
  while (stack.length) {
    const item = stack.pop()
    if (typeof item === 'string') total += estimateStringBytes(item) + 2
    else if (typeof item === 'number' || typeof item === 'boolean') total += 6
    else if (item && typeof item === 'object') {
      if (seen.has(item)) continue
      seen.add(item)
      if (Array.isArray(item)) { total += 2; for (const child of item) stack.push(child) }
      else for (const [key, child] of Object.entries(item)) { total += key.length + 4; stack.push(child) }
    }
  }
  return total
}

/** 分批版：每处理 ~4000 个节点让出一次主线程。 */
export async function estimateDataBytesAsync(value: unknown, yieldEvery = 4000) {
  let total = 0
  let steps = 0
  const stack: unknown[] = [value]
  const seen = new Set<object>()
  while (stack.length) {
    const item = stack.pop()
    if (typeof item === 'string') total += estimateStringBytes(item) + 2
    else if (typeof item === 'number' || typeof item === 'boolean') total += 6
    else if (item && typeof item === 'object') {
      if (seen.has(item)) continue
      seen.add(item)
      if (Array.isArray(item)) { total += 2; for (const child of item) stack.push(child) }
      else for (const key in item) { total += key.length + 4; stack.push((item as Record<string, unknown>)[key]) }
    }
    if (++steps % yieldEvery === 0) await new Promise((resolve) => setTimeout(resolve, 0))
  }
  return total
}

export function formatBytes(bytes: number) {
  return bytes < 1048576 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / 1048576).toFixed(2)} MB`
}
