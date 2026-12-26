/**
 * v434 场景栏无标签兜底。
 * 卡的场景栏正则（如工坊默认 weijing-workshop-scene-glass）只认 <scene>…</scene>；
 * 有的模型漏写标签，回复开头直接写「时间：…\n地点：…(\n环境：…)」裸行。
 * 只在这些条件都满足时补上 <scene> 包裹：
 * - 回复里没有任何 <scene> 标签；
 * - 角色有启用的、匹配 <scene 的显示正则；
 * - 第一个非空行起、中间不隔空行的连续「时间/地点/环境：内容」行（可带 ⏰🏙️ 之类前缀），
 *   且时间和地点都有、每个字段只出现一次。
 * 渲染端再确认补上的 <scene> 真被正则吃掉了，否则退回原文（见 MessageContent）。
 */
import type { RegexScript } from './characterCard'

/** v456 小剧场场景卡也用这一套行格式（theaterScene.ts）。 */
export const SCENE_LINE = /^[ \t]*(?:[^\s\p{L}\p{N}：:]{1,4}[ \t]*)?(时间|地点|环境)[ \t]*[：:][ \t]*\S/u

export function hasSceneDisplayRegex(scripts: readonly RegexScript[] | undefined) {
  return (scripts || []).some((script) => !script.disabled && Boolean(script.replaceString)
    && (script.placement.length === 0 || script.placement.includes(2))
    && ((script.findRegex || '').toLowerCase().includes('<scene') || (script.findRegex || '').toLowerCase().includes('scene>')))
}

/** 能补就返回补好 <scene> 的文本，否则 null（原文不动）。 */
export function wrapNakedSceneHeader(text: string, scripts: readonly RegexScript[] | undefined): string | null {
  if (!text || /<\s*\/?\s*scene\b/i.test(text) || !hasSceneDisplayRegex(scripts)) return null
  const lead = /^\s*/.exec(text)![0]
  const lines = text.slice(lead.length).replace(/\r\n?/g, '\n').split('\n')
  const seen = new Set<string>()
  let count = 0
  for (const line of lines) {
    const match = SCENE_LINE.exec(line)
    if (!match || seen.has(match[1])) break
    seen.add(match[1])
    count += 1
  }
  if (!seen.has('时间') || !seen.has('地点')) return null
  const header = lines.slice(0, count).map((line) => line.trim()).join('\n')
  const rest = lines.slice(count).join('\n').replace(/^\s+/, '')
  return `<scene>${header}</scene>${rest ? `\n\n${rest}` : ''}`
}
