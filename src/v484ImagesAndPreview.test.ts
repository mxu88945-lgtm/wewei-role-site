import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { requestBreakdown } from './RequestPreviewPage'

describe('v484', () => {
  it('breaks a phone request into blocks', () => {
    const info = requestBreakdown([
      { role: 'system', content: '你是秦放。\n\n【整改中心·金币】规则很长很长\n【群友们的人设与世界观】' + 'x'.repeat(500) },
      { role: 'user', content: '在吗' },
      { role: 'assistant', content: '在' },
    ])
    expect(info.parts[0].label).toBe('群友们的人设与世界观')
    expect(info.parts.some((part) => part.label === '聊天正文（2 条）' && part.chars === 3)).toBe(true)
  })
  it('plus opens the picker directly; flat images get their own bubble', () => {
    const src = readFileSync('src/PersonaWindowPage.tsx', 'utf8')
    expect(src).toContain('aria-label="图片或文件" {...tap(() => attachmentInputRef.current?.click())}')
    expect(src).not.toContain('role="menuitem" {...tap(() => { setPlusOpen(false); attachmentInputRef')
    expect(src).toContain('<div className="message-flat-images">{imagesNode}</div>')
    expect(readFileSync('src/PhoneChatInfo.tsx', 'utf8')).toContain('模型发送内容（一条吃多少）')
  })
})
