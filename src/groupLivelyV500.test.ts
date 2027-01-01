import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { RELAY_DEFAULT_MAX, judgeNextSpeaker, linesSinceUser, relayFillerChance, type RelayLine } from './phoneRelayJudge'
import { extractInlineAnims, peekStickerAnim, putStickerAnims, resetStickerAnimsForTest, saveStickerAnim, stickerAnimId, INLINE_ANIM_KEEP_CHARS } from './stickerAnims'
import { stickerToCollect } from './phoneStickers'
import { DURABLE_KEYS } from './backupStore'

// v500 回归：①群里她说一句、一个人回完就没人接（v492 兜底接话只有 0.32）；②粘贴表情原动图塞在聊天记录里，整份写库拖慢输入/滚动/流式。
const speakers = [
  { id: 'lan', name: '兰凌霄' },
  { id: 'liu', name: '刘要' },
  { id: 'qin', name: '秦放' },
  { id: 'xie', name: '谢聿衡' },
]
const base = { speakers, userName: '周惟惟', max: RELAY_DEFAULT_MAX }
/** 可复现的伪随机（mulberry32）。 */
const prng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

describe('v500 群聊接话不再一句就断', () => {
  it('截图那种：兰凌霄说 → 她说 → 刘要回（没点名、没问句）→ 还会有人接', () => {
    const history: RelayLine[] = [
      { who: 'lan', text: '今天食堂的菜又咸了' },
      { who: 'user', text: '我中午直接没吃' },
      { who: 'liu', text: '难怪下午看你蔫蔫的' },
    ]
    // v499 及以前这里 0.6 ≥ 0.32 → 没人接；现在 0.75
    const pick = judgeNextSpeaker({ ...base, history, replies: 1, random: () => 0.6 })
    expect(pick.id).not.toBeNull()
    expect(pick.id).not.toBe('liu')
    expect(relayFillerChance(1, linesSinceUser(history))).toBeGreaterThanOrEqual(0.7)
  })

  it('她一句话平均能换来两个人以上接（模拟 2000 次，纯闲聊、没人点名）', () => {
    const rand = prng(500)
    const chatter = ['哈哈确实', '我也这么觉得', '下午要下雨了', '刚开完会好累', '晚上吃啥好呢', '这周末有空']
    let total = 0
    let maxSeen = 0
    for (let run = 0; run < 2000; run += 1) {
      const history: RelayLine[] = [{ who: 'lan', text: '在吗在吗' }, { who: 'user', text: '在呀怎么了' }, { who: 'liu', text: chatter[run % chatter.length] }]
      const spoken: Record<string, number> = { liu: 1 }
      let replies = 1
      for (;;) {
        const verdict = judgeNextSpeaker({ ...base, history, replies, spoken, random: rand })
        if (!verdict.id) break
        replies += 1
        spoken[verdict.id] = (spoken[verdict.id] || 0) + 1
        history.push({ who: verdict.id, text: chatter[(run + replies) % chatter.length] })
      }
      total += replies
      maxSeen = Math.max(maxSeen, replies)
    }
    expect(total / 2000).toBeGreaterThan(2)
    expect(maxSeen).toBeLessThanOrEqual(RELAY_DEFAULT_MAX)
  })

  it('没她参与的自动闲聊照旧越聊越少（不会吵个没完）', () => {
    expect(relayFillerChance(1, Infinity)).toBeCloseTo(0.62)
    expect(relayFillerChance(4, 4)).toBeLessThan(0.25)
  })
})

describe('v500 粘贴表情原动图不进聊天记录', () => {
  beforeEach(() => resetStickerAnimsForTest())
  const big = `data:image/gif;base64,${'R0lGOD'.repeat(2000)}`

  it('同一张图同一个 id；不同图不同 id', () => {
    expect(stickerAnimId(big)).toBe(stickerAnimId(`${big}`))
    expect(stickerAnimId(big)).not.toBe(stickerAnimId(`${big}A`))
    expect(stickerAnimId(`${big.slice(0, -1)}X`)).not.toBe(stickerAnimId(big))   // 同长度、只差最后一个字也要分开
  })

  it('旧消息里的大 anim 换成 animRef；小图、非小手机聊天不动；没东西搬时原数组不变', () => {
    const convs = [
      { id: 'g', phone: { bindings: {} }, messages: [{ id: 1, role: 'user', text: '[表情]', sticker: { name: '表情', anim: big } }, { id: 2, role: 'user', text: '[表情]', sticker: { name: '表情', anim: 'data:image/gif;base64,AA' } }] },
      { id: 's', messages: [{ id: 3, role: 'user', text: 'x', sticker: { name: '表情', anim: big } }] },
    ]
    const out = extractInlineAnims(convs)
    expect(out.moved).toBe(1)
    const moved = out.conversations[0].messages[0].sticker as Record<string, unknown>
    expect(moved.anim).toBeUndefined()
    expect(moved.animRef).toBe(stickerAnimId(big))
    expect(out.anims[stickerAnimId(big)]).toBe(big)
    expect(out.conversations[0].messages[1]).toBe(convs[0].messages[1])
    expect(out.conversations[1]).toBe(convs[1])
    expect(big.length).toBeGreaterThan(INLINE_ANIM_KEEP_CHARS)
    const again = extractInlineAnims(out.conversations)
    expect(again.moved).toBe(0)
    expect(again.conversations).toBe(out.conversations)
  })

  it('存进 weijing.stickerAnims（进备份），能按 id 取回；长按「添加」也认 animRef', async () => {
    const id = await saveStickerAnim(big)
    expect(id).toBe(stickerAnimId(big))
    expect(peekStickerAnim(id)).toBe(big)
    expect(await putStickerAnims({ [id]: big })).toBe(true)
    expect(DURABLE_KEYS.has('weijing.stickerAnims')).toBe(true)
    const collect = stickerToCollect({ role: 'user', sticker: { name: '表情', animRef: id }, images: [{ dataUrl: 'data:image/png;base64,still' }] }, [], peekStickerAnim)
    expect(collect).toEqual({ saved: false, dataUrl: big })
  })

  it('接线：粘贴发表情只存 animRef；启动搬旧数据；表情气泡按 animRef 显示动图', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain("const animRef = anim ? await saveStickerAnim(anim) : ''")
    expect(app).toContain("sendPhoneStickerRef.current({ name: '表情', ...(animRef ? { animRef } : {}) }, [image], '[表情]')")
    expect(app).not.toContain("sendPhoneSticker({ name: '表情', ...(anim ? { anim } : {}) }")
    expect(app).toMatch(/extractInlineAnims\(conversationsRef\.current\)[\s\S]{0,200}putStickerAnims\(found\.anims\)/)
    const view = readFileSync('src/PhoneStickerPanel.tsx', 'utf8')
    expect(view).toContain('useStickerAnim(sticker.animRef)')
  })
})
