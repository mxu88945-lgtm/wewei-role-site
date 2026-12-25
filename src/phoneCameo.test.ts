import { describe, expect, it } from 'vitest'
import type { Character } from './characterCard'
import type { Conversation } from './conversationLifecycle'
import { buildPhoneArchive, type PhoneArchiveSource } from './phoneGroup'
import { collectPhoneCameos, conversationCameoStints, PHONE_CAMEO_STINT_MAX, PHONE_CAMEO_TOTAL } from './phoneCameo'

const T = 1_766_000_000_000
const card = (id: string, name: string) => ({ id, name }) as Character
const xie = card('xie', '谢聿衡')
const yu = card('yu', '虞山行')
const gu = card('gu', '顾祁砚')
const characters = [xie, yu, gu]

const conv = (id: string, characterId: string, extra: Partial<Conversation> = {}) => ({ id, characterId, title: id, messages: [], createdAt: 0, updatedAt: T, ...extra }) as Conversation

/** 谢聿衡的长剧情《临江》，虞山行来客串、说过两句。 */
const linjiang = (extra: Partial<Conversation> = {}) => conv('linjiang', 'xie', {
  title: '临江',
  cameos: [{ characterId: 'yu', present: true, joinedAt: T + 1000, background: '临江新来的律师，替苏苒打离婚官司' }],
  messages: [
    { id: T + 1, role: 'user', text: '你又迟到了。' },
    { id: T + 2, role: 'assistant', text: '<scene>栖澜公馆</scene>谢聿衡把外套扔在沙发上。' },
    { id: T + 3, role: 'user', text: '律师来了。' },
    { id: T + 4, role: 'assistant', characterId: 'yu', text: '虞山行推门进来：“谢先生，离婚协议我带来了。”' },
    { id: T + 5, role: 'assistant', text: '谢聿衡冷笑：“谁请你来的？”' },
    { id: T + 6, role: 'user', text: '我请的。' },
  ],
  ...extra,
})
const yuOwn = conv('yu-own', 'yu', { title: '虞山行·山居', messages: [{ id: T + 7, role: 'assistant', text: '山里下雨了。' }] })

const source = (character: Character, conversation?: Conversation, extra = false): PhoneArchiveSource => ({ character, conversation, characterMemories: [], longMemories: [], extra })
const nameOf = (message: { characterId?: string }) => characters.find((item) => item.id === message.characterId)?.name || '谢聿衡'
const boundIds = (bindings: Record<string, string[]>) => (id: string) => bindings[id] || []

describe('v436 phone cameo recap', () => {
  it('leaves the archive byte-identical when there is no cameo anywhere', () => {
    const plain = conv('linjiang', 'xie', { title: '临江', messages: linjiang().messages.filter((message) => message.characterId !== 'yu') })
    const sources = [source(xie, plain), source(yu, yuOwn)]
    const cameos = collectPhoneCameos({ members: [xie, yu], boundIds: boundIds({ xie: ['linjiang'], yu: ['yu-own'] }), conversations: [plain, yuOwn], characters, userName: '惟惟', now: T + 10_000 })
    expect(cameos).toBeNull()
    expect(buildPhoneArchive(sources, 'xie', '惟惟', nameOf, cameos)).toBe(buildPhoneArchive(sources, 'xie', '惟惟', nameOf))
    // 有客串但和这个群的人都无关：同样逐字不变。
    const other = conv('other', 'gu', { cameos: [{ characterId: 'xie', present: false, joinedAt: 1 }] })
    expect(collectPhoneCameos({ members: [yu], boundIds: boundIds({ yu: ['yu-own'] }), conversations: [other, yuOwn], characters, userName: '惟惟' })).toBeNull()
  })

  it('host archive says who is guesting, with a short passage and the right speaker names', () => {
    const story = linjiang()
    const cameos = collectPhoneCameos({ members: [xie, yu], boundIds: boundIds({ xie: ['linjiang'], yu: ['yu-own'] }), conversations: [story, yuOwn], characters, userName: '惟惟', now: T + 10_000 })
    const archive = buildPhoneArchive([source(xie, story), source(yu, yuOwn)], 'yu', '惟惟', nameOf, cameos)
    expect(archive).toContain('客串近况（别的世界观的角色来这场戏客串）')
    expect(archive).toContain('· 虞山行正在这场戏里客串｜他在这本戏里：临江新来的律师')
    expect(archive).toContain('经过（截一小段）：')
    expect(archive).toContain('惟惟：律师来了。 / 虞山行：虞山行推门进来')
    expect(archive).toContain('谢聿衡：谢聿衡冷笑')
    // 最近几句里客串者那句显示为他本人。
    expect(archive).toMatch(/最近几句：[\s\S]*虞山行：虞山行推门进来/)
    // 客串者方向：他自己（说话人）名下也有，用「你」。
    expect(archive).toContain('【虞山行的客串近况｜这是你自己演过的客串】')
    expect(archive).toContain('· 你正在谢聿衡的戏《临江》里客串｜他在这本戏里')
    expect(archive).toContain('跟你自己那几场戏是不同的故事')
    expect(archive).toContain('跨世界观客串')
  })

  it('guest archive (cameo not bound anywhere) prefers his cameo memories and is public to others', () => {
    const story = linjiang({ cameos: [{ characterId: 'yu', present: false, joinedAt: T }], characterMemories: { yu: [
      { id: 'm1', title: '离婚协议', content: '我在《谢聿衡的戏》里替苏苒把离婚协议递给了谢聿衡，他当场撕了。', category: 'event', status: 'confirmed', enabled: true, createdAt: 0, updatedAt: 0, cameo: true },
    ] } })
    const cameos = collectPhoneCameos({ members: [yu, gu], boundIds: boundIds({ yu: ['yu-own'] }), conversations: [story, yuOwn], characters, userName: '惟惟', now: T + 10_000 })
    const archive = buildPhoneArchive([source(yu, yuOwn), source(gu)], 'gu', '惟惟', nameOf, cameos)
    expect(archive).toContain('【虞山行的客串近况｜他去别人的戏里客串】')
    expect(archive).toContain('· 虞山行曾在谢聿衡的戏《临江》里客串（已离场）')
    expect(archive).toContain('经过（他记下的）：离婚协议：我在《谢聿衡的戏》里替苏苒')
    expect(archive).not.toContain('截一小段')
    // 宿主谢聿衡不在群里：没有宿主那段。
    expect(archive).not.toContain('来这场戏客串')
  })

  it('clips each passage and keeps only the most recent stints', () => {
    const long = '很长的一句话'.repeat(200)
    const many = Array.from({ length: 12 }, (_, index) => conv(`h${index}`, 'gu', { title: `第${index}场`, cameos: [{ characterId: 'yu', present: false, joinedAt: 0 }], messages: [{ id: T + index * 1000, role: 'assistant', characterId: 'yu', text: long }] }))
    const stint = conversationCameoStints(many[0], characters, '惟惟', T + 100_000)[0]
    expect(stint.text.length).toBeLessThanOrEqual(PHONE_CAMEO_STINT_MAX)
    const cameos = collectPhoneCameos({ members: [yu, gu], boundIds: boundIds({ gu: many.map((item) => item.id) }), conversations: many, characters, userName: '惟惟', now: T + 100_000 })!
    const all = [...Object.values(cameos.hosted).flat(), ...Object.values(cameos.visits).flat()]
    expect(all.length).toBeLessThanOrEqual(PHONE_CAMEO_TOTAL)
    expect(cameos.visits.yu.map((item) => item.title)).toEqual(['第11场', '第10场', '第9场'])
  })

  it('group story cameos count too (participant + cameo flag)', () => {
    const group = conv('g', 'xie', { kind: 'group', title: '临江群像', participantIds: ['xie', 'gu', 'yu'], cameos: [{ characterId: 'yu', present: true, joinedAt: T }], messages: [{ id: T + 1, role: 'assistant', characterId: 'yu', text: '我来看看。' }] })
    const stints = conversationCameoStints(group, characters, '惟惟', T + 10_000)
    expect(stints).toHaveLength(1)
    expect(stints[0].hostName).toBe('谢聿衡、顾祁砚')
    expect(stints[0].present).toBe(true)
  })
})
