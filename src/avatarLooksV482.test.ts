import { describe, expect, it } from 'vitest'
import { avatarSig, avatarsToDescribe, buildAvatarLooksNote, clipAvatarLook, lookFor, rememberAvatarLook, AVATAR_RETRY_MS, type AvatarLooks } from './avatarLooks'

const a = 'data:image/jpeg;base64,AAAA'
const b = 'data:image/jpeg;base64,BBBBBB'

describe('v482 avatar looks', () => {
  it('signs avatars and clips descriptions', () => {
    expect(avatarSig(a)).not.toBe(avatarSig(b))
    expect(avatarSig('')).toBe('')
    expect(Array.from(clipAvatarLook('「' + '黑发'.repeat(40) + '」')).length).toBe(40)
  })
  it('emoji avatars need no look-up, image ones do until described', () => {
    const people = [{ id: 'c1', name: '裴屿', avatar: a }, { id: 'c2', name: '谢聿衡', avatar: '🐱' }, { id: 'c3', name: '无头像' }]
    expect(avatarsToDescribe(people, {}).map((p) => p.id)).toEqual(['c1'])
    expect(lookFor(people[1], {})).toBe('一个 emoji：🐱')
    const looks = rememberAvatarLook({}, people[0], '黑发少年，白衬衫，冷淡表情')
    expect(avatarsToDescribe(people, looks)).toEqual([])
    const note = buildAvatarLooksNote([...people, { id: 'user', name: '周惟惟', avatar: '🌸' }], looks)
    expect(note).toContain('· 裴屿：黑发少年，白衬衫，冷淡表情')
    expect(note).toContain('· 周惟惟（她）：一个 emoji：🌸')
    expect(note).not.toContain('无头像')
  })
  it('remembers the previous look after a change for a few days', () => {
    const now = 1_000_000
    let looks: AvatarLooks = rememberAvatarLook({}, { id: 'c1', name: '裴屿', avatar: a }, '旧头像：小猫', now)
    expect(avatarsToDescribe([{ id: 'c1', name: '裴屿', avatar: b }], looks, now)).toHaveLength(1)
    looks = rememberAvatarLook(looks, { id: 'c1', name: '裴屿', avatar: b }, '新头像：夕阳背影', now)
    expect(buildAvatarLooksNote([{ id: 'c1', name: '裴屿', avatar: b }], looks, 'user', now + 1000)).toContain('最近刚换的，之前是：旧头像：小猫')
    expect(buildAvatarLooksNote([{ id: 'c1', name: '裴屿', avatar: b }], looks, 'user', now + 4 * 86400000)).not.toContain('之前是')
  })
  it('waits an hour after a failed look before retrying', () => {
    const person = { id: 'c1', name: '裴屿', avatar: a }
    const looks = rememberAvatarLook({}, person, '', 0)
    expect(avatarsToDescribe([person], looks, 1000)).toEqual([])
    expect(avatarsToDescribe([person], looks, AVATAR_RETRY_MS + 1)).toHaveLength(1)
    expect(buildAvatarLooksNote([person], looks)).toBe('')
  })
})
