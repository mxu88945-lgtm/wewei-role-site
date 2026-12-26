import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildPhoneAdminNote, isPhoneAdmin, matchPhoneMember, normalizeMuteDuration, phoneAdminIds, phoneAdminMessage, resolvePhoneAdminAction, stripPhoneAdminForStreaming, stripPhoneAdminTags, takePhoneAdminTag } from './phoneAdmin'
import { cleanPhoneOutput, phoneStreamPreview } from './phoneGroup'
import { PHONE_MUTE_DURATIONS } from './phoneMute'
import { sanitizeAssistantOutput } from './outputSanitizer'

const members = [
  { id: 'aide', name: '周惟惟特助' },
  { id: 'qin', name: '秦 放' },
  { id: 'xie', name: '谢聿衡' },
  { id: 'lu', name: '陆沉' },
]
const base = { speakerId: 'aide', adminIds: ['aide', 'lu'], members, userName: '周惟惟' }

describe('v448 标签解析', () => {
  it('踢出 / 禁言 / 时长 / 理由', () => {
    expect(takePhoneAdminTag('别刷了\n【踢出：秦放】').tag).toEqual({ kind: 'kick', name: '秦放', duration: '', reason: '' })
    expect(takePhoneAdminTag('安静点\n【禁言：谢聿衡 10分钟】').tag).toMatchObject({ kind: 'mute', name: '谢聿衡', duration: '10分钟' })
    expect(takePhoneAdminTag('【禁言：@谢聿衡 2小时，刷屏】').tag).toMatchObject({ name: '谢聿衡', duration: '2小时', reason: '刷屏' })
    expect(takePhoneAdminTag('[禁言:谢聿衡，1天]').tag).toMatchObject({ name: '谢聿衡', duration: '1天', reason: '' })
    expect(takePhoneAdminTag('没有标签').tag).toBeNull()
  })
  it('一条最多一个：只取第一个，全部去掉', () => {
    const out = takePhoneAdminTag('够了\n【踢出：秦放】\n【禁言：谢聿衡 10分钟】')
    expect(out.tag).toMatchObject({ kind: 'kick', name: '秦放' })
    expect(out.text).toBe('够了')
  })
})

describe('v448 去标签', () => {
  it('显示 / 存储清理掉标签行', () => {
    expect(stripPhoneAdminTags('你再刷一个试试。\n【禁言：秦放 10分钟】')).toBe('你再刷一个试试。')
    expect(cleanPhoneOutput('出去冷静一下。\n【踢出：秦放】')).toBe('出去冷静一下。')
    expect(cleanPhoneOutput('【踢出：秦放】')).toBe('')
  })
  it('sanitizeAssistantOutput 不吞标签（App 先取再清）', () => {
    expect(takePhoneAdminTag(sanitizeAssistantOutput('行了。\n【禁言：秦放 10分钟】')).tag).toMatchObject({ kind: 'mute' })
  })
  it('流式半截不露出', () => {
    expect(stripPhoneAdminForStreaming('够了。\n【禁言：秦')).toBe('够了。\n')
    expect(stripPhoneAdminForStreaming('够了。\n【踢')).toBe('够了。\n')
    expect(stripPhoneAdminForStreaming('够了。\n【踢出：秦放】')).toBe('够了。')
    expect(phoneStreamPreview('够了。\n【禁言：秦放 10')).toBe('够了。')
    expect(phoneStreamPreview('够了。\n【踢出：秦放】\n')).toBe('够了。')
  })
})

describe('v448 权限过滤', () => {
  const kick = (name: string) => takePhoneAdminTag(`【踢出：${name}】`).tag
  it('管理员能踢普通成员（宽松匹配去空格）', () => {
    expect(resolvePhoneAdminAction(kick('秦放'), base)).toMatchObject({ kind: 'kick', targetId: 'qin', targetName: '秦 放' })
    expect(resolvePhoneAdminAction(kick('聿衡'), base)).toMatchObject({ targetId: 'xie' })
  })
  it('不能对她、自己、其他管理员、非成员', () => {
    expect(resolvePhoneAdminAction(kick('周惟惟'), base)).toBeNull()
    expect(resolvePhoneAdminAction(kick('周 惟惟'), base)).toBeNull()
    expect(resolvePhoneAdminAction(kick('群主'), base)).toBeNull()
    expect(resolvePhoneAdminAction(kick('周惟惟特助'), base)).toBeNull()
    expect(resolvePhoneAdminAction(kick('陆沉'), base)).toBeNull()
    expect(resolvePhoneAdminAction(kick('路人甲'), base)).toBeNull()
    expect(resolvePhoneAdminAction(kick('她的小号'), { ...base, userNames: ['她的小号'] })).toBeNull()
  })
  it('非管理员写了也不执行', () => {
    expect(resolvePhoneAdminAction(kick('谢聿衡'), { ...base, speakerId: 'qin' })).toBeNull()
  })
  it('有效管理员只算还在群里的', () => {
    expect(phoneAdminIds(['aide', 'gone', 'aide'], ['aide', 'qin'])).toEqual(['aide'])
    expect(phoneAdminIds(undefined, ['aide'])).toEqual([])
    expect(isPhoneAdmin(['aide'], ['aide'], 'aide')).toBe(true)
  })
  it('名字匹配：包含要唯一', () => {
    expect(matchPhoneMember('特助', members)?.id).toBe('aide')
    expect(matchPhoneMember('', members)).toBeNull()
  })
})

describe('v448 时长归一化', () => {
  it('合法的原样', () => {
    for (const item of PHONE_MUTE_DURATIONS) expect(normalizeMuteDuration(item.label)).toBe(item.key)
  })
  it('写错取最接近', () => {
    expect(normalizeMuteDuration('5分钟')).toBe('10m')
    expect(normalizeMuteDuration('30分钟')).toBe('10m')
    expect(normalizeMuteDuration('40分钟')).toBe('1h')
    expect(normalizeMuteDuration('3小时')).toBe('1h')
    expect(normalizeMuteDuration('8h')).toBe('12h')
    expect(normalizeMuteDuration('3天')).toBe('1d')
    expect(normalizeMuteDuration('永久')).toBe('forever')
    expect(normalizeMuteDuration('乱写')).toBe('10m')
    expect(normalizeMuteDuration('')).toBe('10m')
  })
  it('执行出来的 durationKey 也归一化了', () => {
    expect(resolvePhoneAdminAction(takePhoneAdminTag('【禁言：秦放 45分钟】').tag, base)).toMatchObject({ kind: 'mute', targetId: 'qin', durationKey: '1h' })
    expect(resolvePhoneAdminAction(takePhoneAdminTag('【禁言：秦放】').tag, base)).toMatchObject({ durationKey: '10m' })
  })
})

describe('v448 灰字与提示词', () => {
  it('系统提示写法', () => {
    expect(phoneAdminMessage(9, { kind: 'kick', targetId: 'qin', targetName: '秦放', durationKey: '', reason: '' }, '周惟惟特助')).toMatchObject({ id: 9, phoneNotice: true, text: '秦放 被管理员 周惟惟特助 移出群聊', phoneMute: { kind: 'kick', targetId: 'qin' } })
    expect(phoneAdminMessage(10, { kind: 'mute', targetId: 'qin', targetName: '秦放', durationKey: '10m', reason: '' }, '周惟惟特助').text).toBe('秦放 被管理员 周惟惟特助 禁言 10 分钟')
  })
  it('说明里有格式、时长和不能对谁用', () => {
    const note = buildPhoneAdminNote('周惟惟', ['陆沉'])
    expect(note).toContain('【踢出：名字】')
    expect(note).toContain('【禁言：名字 10分钟】')
    expect(note).toContain('周惟惟')
    expect(note).toContain('陆沉')
    for (const item of PHONE_MUTE_DURATIONS) expect(note).toContain(item.label)
  })
  it('App 接上了：只给管理员加说明、发出去后执行、群设置能选', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('groupAdmins.includes(speaker.id) ? [buildPhoneAdminNote(')   // v450 后面接了愿望板说明
    expect(app).toContain('if (phoneAdminRef.current) groupMessages = runPhoneAdminAction(conversation.id, groupMessages)')
    expect(app).toContain('phone-admin-toggle')
    expect(readFileSync('src/conversationLifecycle.ts', 'utf8')).toContain('admins?: string[]')
  })
})
