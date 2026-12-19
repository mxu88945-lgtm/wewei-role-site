/**
 * v412 小手机「心声」（照顾祁砚 1.0.116）：他每轮最后写一个 [心声:…]，
 * 是没说出口的一句话。原样留在存储的正文里（重新生成的每一版各带各的），
 * 显示、引用、发回模型时一律剥掉；头像上的小白点点开才看得到。
 */
export const INNER_VOICE_TAG = /[[【]\s*心声\s*[:：]\s*([^\]】\n]*?)\s*[\]】]/g
/** 流式时最后半截还没写完的标记（「[心」「【心声：我……」）。 */
export const INNER_VOICE_PARTIAL = /[[【]\s*心(?:声\s*(?:[:：][^\]】\n]*)?)?$/
export const INNER_VOICE_MAX_CHARS = 80

/** 取最后一个 [心声:…]（≤80 字），正文里全部剥掉。 */
export function extractInnerVoice(text: string): { text: string; voice: string } {
  if (typeof text !== 'string') return { text: '', voice: '' }
  if (!/[[【]\s*心声/.test(text)) return { text, voice: '' }
  let voice = ''
  const cleaned = text.replace(INNER_VOICE_TAG, (_all, value: string) => {
    const one = String(value || '').replace(/\s+/g, ' ').trim()
    if (one) voice = one
    return ''
  }).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  if (voice.length > INNER_VOICE_MAX_CHARS) voice = `${voice.slice(0, INNER_VOICE_MAX_CHARS)}…`
  return { text: cleaned, voice }
}

export function stripInnerVoice(text: string, streaming = false) {
  if (typeof text !== 'string' || !/[[【]\s*心/.test(text)) return text
  let out = text.replace(INNER_VOICE_TAG, '')
  if (streaming) out = out.replace(INNER_VOICE_PARTIAL, '')
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** 存储时把心声放回正文最后一行（清理正文的步骤会把标记剥掉，所以先取出来、清完再放回）。 */
export function withInnerVoice(text: string, voice: string) {
  const one = (voice || '').replace(/\s+/g, ' ').replace(/[\]】]/g, '').trim()
  if (!one) return text
  return `${text.trim()}\n[心声:${one}]`
}
