import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { careTopicsOf, careTopicsUsedSince, dedupePhoneCare, isCareComplaint, phoneCareNudge } from './phoneCare'
import { phoneRoundFailText, phoneSilentReason, phoneTurnNeedsRetryNotice, shortFailReason } from './phoneFailReason'
import { phoneModeRules } from './phoneGroup'
import { phoneMustReplyNudge } from './phoneGroupTurn'
import { judgeNextSpeaker } from './phoneRelayJudge'

// v503 回归：她 2027-01-01 14:40 在群里发「你们又开始模版催吃药了」（没点名、纯文字），没人回也没有灰字。
// 根因：这一轮第一个被挑到的人回了 [不接话] / 只有心声 / 只有 <think>（看不见的内容）→ 当成「不接话」跳过；
// 接力裁判看最后一条还是她 → no_trigger → 整轮停；0 回复但也 0 报错 → v502 的灰字只在有报错时补 → 静默。
const app = readFileSync('src/App.tsx', 'utf8')
const turn = app.slice(app.indexOf('const runPhoneTurn = async'), app.indexOf('const phoneChatterRound = async'))

const lan = ['大下午的八成是那碗鲫鱼汤太油，或者吃完饭又光着脚在屋里吹凉风了。', '赶紧把棉拖鞋穿好，洗手开热水，别蹲在马桶上对着手机打字。', '出来倒杯温水，先把益生菌翻出来吃了，少在这儿哼哼唧唧。', '[心声:她又不听话]'].join('\n')
const he = ['刚才还翘着尾巴嫌真没劲，这下肠胃替你找着劲了？', '鲫鱼汤刮油又偏凉，稍微炖得油厚一点，你那小娇气肚子哪受得了。', '别蹲在瓷砖地上玩手机，赶紧收拾了回床上。', '去兑半杯温水把益生菌吞了，热水袋隔着衣服捂在小腹上，听到没有？'].join('\n')

describe('v503 她说话一定有回应：要么有人回，要么有可点重试的灰字', () => {
  it('复现前提：最后一条是她时，接力裁判不会挑人（所以第一个人不接就必须换人 / 补灰字）', () => {
    const speakers = [{ id: 'lan', name: '兰凌霄' }, { id: 'he', name: '贺砚川' }]
    expect(judgeNextSpeaker({ speakers, history: [{ who: 'user', text: '你们又开始模版催吃药了' }], userName: '周惟惟', replies: 0, max: 6, random: () => 0 }).id).toBeNull()
  })
  it('任何 0 回复都补灰字（不再只看报错）；被她自己打断 / 游戏轮 / 自己闲聊的不补', () => {
    expect(phoneTurnNeedsRetryNotice({ userTurn: true, stopped: false, replies: 0, failShown: false })).toBe(true)
    expect(phoneTurnNeedsRetryNotice({ userTurn: true, stopped: false, replies: 1, failShown: false })).toBe(false)
    expect(phoneTurnNeedsRetryNotice({ userTurn: true, stopped: true, replies: 0, failShown: false })).toBe(false)
    expect(phoneTurnNeedsRetryNotice({ userTurn: true, stopped: false, replies: 0, failShown: true })).toBe(false)
    expect(phoneTurnNeedsRetryNotice({ userTurn: false, stopped: false, replies: 0, failShown: false })).toBe(false)
    expect(phoneTurnNeedsRetryNotice({ userTurn: true, ordered: true, stopped: false, replies: 0, failShown: false })).toBe(false)
  })
  it('灰字原因', () => {
    expect(phoneSilentReason({ failures: 1, lastFailReason: 'HTTP 429 Too Many Requests' }, shortFailReason)).toBe('模型限流了，过会儿再试')
    expect(phoneSilentReason({ failures: 0, empties: 1, skips: 1 }, shortFailReason)).toContain('空')
    expect(phoneSilentReason({ failures: 0, careDrops: 3 }, shortFailReason)).toContain('嘱咐')
    expect(phoneSilentReason({ failures: 0, skips: 2 }, shortFailReason)).toBe('大家这轮都没接话')
    expect(phoneSilentReason({ failures: 0 }, shortFailReason)).toBe('没回出来')
    expect(phoneRoundFailText([], '大家这轮都没接话')).toBe('⚠️ 这轮没人接上（大家这轮都没接话）· 点一下重试')
    expect(phoneRoundFailText(['兰凌霄'], '只回了 [不接话] / 空内容')).toBe('⚠️ 兰凌霄没回出来（只回了 [不接话] / 空内容）· 点一下重试')
  })
  it('接线：第一个开口的不许 [不接话]（mustReply 再请一次，还不说就当失败出灰字）', () => {
    expect(app).toContain('if ((requestOptions.explicitlyMentioned || requestOptions.mustReply) && phoneGroupSkipped()) {')
    expect(turn).toContain('{ mustReply: true }')
    expect(phoneMustReplyNudge('周惟惟')).toContain('不许只回 [不接话]')
  })
  it('接线：排好的人没回出来 → 换人（最多 2 次）；看不见的回复不算、拿掉；结尾统一补灰字；中途抛错也补', () => {
    expect(turn).toContain('fallbackTries < 2')
    expect(turn).toContain('empties += 1')
    expect(turn).toContain('const blankId = next[next.length - 1].id')
    expect(turn).toContain('phoneTurnNeedsRetryNotice({ userTurn, ordered: Boolean(options.order)')
    expect(turn).toContain('phoneSilentReason({ failures, lastFailReason, empties, careDrops, skips }, shortFailReason)')
    expect(turn).toMatch(/catch \(error\) \{[\s\S]{0,900}phoneRetry: true[\s\S]{0,400}throw error/)
  })
})

describe('v503 模板式嘱咐', () => {
  it('认得嘱咐句和话题；吐槽 / 普通话不算', () => {
    expect(careTopicsOf('出来倒杯温水，先把益生菌翻出来吃了')).toEqual(expect.arrayContaining(['喝水', '吃药']))
    expect(careTopicsOf('别蹲在瓷砖地上玩手机，赶紧收拾了回床上。')).toEqual(expect.arrayContaining(['休息', '手机']))
    expect(careTopicsOf('刚才还翘着尾巴嫌真没劲，这下肠胃替你找着劲了？')).toEqual([])
    expect(careTopicsOf('鲫鱼汤不错，给我留一碗。')).toEqual([])
  })
  it('她的吐槽', () => {
    expect(isCareComplaint('你们又开始模版催吃药了')).toBe(true)
    expect(isCareComplaint('这一排模板看了就想发火')).toBe(true)
    expect(isCareComplaint('别催了我知道')).toBe(true)
    expect(isCareComplaint('今天吃什么呀')).toBe(false)
  })
  it('一个人一条最多留一句嘱咐（兰凌霄那条 2 句嘱咐 → 留 1 句，心声不动）', () => {
    const out = dedupePhoneCare(lan)
    expect(out.dropped).toHaveLength(1)
    expect(out.text.split('\n')).toEqual([lan.split('\n')[0], lan.split('\n')[1], '[心声:她又不听话]'])
    expect(out.emptied).toBe(false)
    expect(out.topics.length).toBeGreaterThan(0)
  })
  it('前面有人嘱咐过 → 第二个人的嘱咐句全去掉，只留调侃', () => {
    const used = dedupePhoneCare(lan).topics
    const out = dedupePhoneCare(he, { used })
    expect(out.dropped).toHaveLength(2)
    expect(out.text).toContain('肠胃替你找着劲了')
    expect(out.text).not.toMatch(/温水|益生菌|回床上|热水袋/)
  })
  it('她在吐槽模板 → 谁的嘱咐都不留；只剩签到行也算一句没剩', () => {
    const only = ['赶紧把棉拖鞋穿好。', '去倒杯温水喝了。', '📋 今日签到 +10'].join('\n')
    const out = dedupePhoneCare(only, { strict: true })
    expect(out.dropped).toHaveLength(2)
    expect(out.emptied).toBe(true)
    expect(dedupePhoneCare('行，不念叨了，你那肚子自己心里有数。', { strict: true }).dropped).toHaveLength(0)
  })
  it('这一轮已经嘱咐过的话题只看她最后一条之后', () => {
    const msgs = [
      { role: 'assistant', text: '记得多喝热水' },
      { role: 'user', text: '肚子疼' },
      { role: 'assistant', text: '出来倒杯温水，先把益生菌吃了' },
    ]
    expect([...careTopicsUsedSince(msgs)].sort()).toEqual(['吃药', '喝水'])
    expect(careTopicsUsedSince(msgs.slice(0, 2)).size).toBe(0)
  })
  it('请求尾巴：吐槽时接住吐槽；别人嘱咐过时换角度', () => {
    expect(phoneCareNudge({ userName: '周惟惟', used: [], strict: true })).toContain('接住这句吐槽本身')
    expect(phoneCareNudge({ userName: '周惟惟', used: ['喝水'], strict: false })).toContain('换个角度')
    expect(phoneCareNudge({ userName: '周惟惟', used: [], strict: false })).toBe('')
    expect(turn).toContain('dedupePhoneCare(reply.text || \'\', { used: careUsed, strict: careStrict })')
    expect(turn).toContain('phoneCareNudge({ userName: identity.name, used: careUsed, strict: careStrict })')
  })
  it('群聊规则写明：不许嘱咐清单、别重复别人的关心、第二个人换角度、吐槽模板时接吐槽', () => {
    const rules = phoneModeRules('兰凌霄', ['兰凌霄', '贺砚川'], '周惟惟')
    expect(rules).toContain('别当嘱咐机')
    expect(rules).toContain('第二个接话的人要换角度')
    expect(rules).toContain('接住吐槽本身')
    // 加在最后，原来的编号不动
    expect(phoneModeRules('谢聿衡', ['谢聿衡'], '惟惟', { allowQuit: false, allowKick: false })).toContain('8. 转发论坛')
  })
})
