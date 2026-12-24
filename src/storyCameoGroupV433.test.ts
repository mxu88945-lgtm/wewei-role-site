import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createBlankCharacter, type Character } from './characterCard'
import type { Conversation } from './conversationLifecycle'
import { addCameos, addGroupCameos, anyCameoOf, dismissGroupCameo, groupCameoActive, groupCameoOf, groupCameoWorldCard, groupOriginalMemberIds, pendingCameoMessages, presentCameos, presentGroupCameos, removeGroupCameo, updateCameo, STORY_CAMEO_DEFAULT_NOTE, STORY_CAMEO_LIMIT } from './storyCameo'
import { cameoRequestParts, type CameoMemorySources } from './storyCameoMemory'
import { collectPastLifeMemory } from './personaWindow'

const entry = (id: number, key: string, content: string) => ({ id, keys: [key], secondary_keys: [], comment: '', content, constant: false, selective: false, insertion_order: id, enabled: true, position: 'before_char', use_regex: false, extensions: {} })
const card = (id: string, name: string, extra: Partial<Character> = {}): Character => ({ ...createBlankCharacter({ name, tagline: `${name}的简介`, description: `${name}，冷静克制。`, greeting: '', tags: '' }), id, ...extra })
const xie = card('xie', '谢聿衡', { scenario: '民国上海，谢聿衡是法租界巡捕房督察长。', greeting: '雨夜。', characterBook: { name: '雾都', entries: [entry(1, '巡捕房', '法租界巡捕房在霞飞路。')] } })
const su = card('su', '苏苒', { characterBook: { name: '苏家', entries: [entry(1, '苏公馆', '苏公馆在愚园路。')] } })
const yu = card('yu', '虞山行', { scenario: '修仙界，虞山行是剑宗首座。', greeting: '剑冢开了。', characterBook: { name: '剑宗', entries: [entry(1, '剑冢', '剑冢在后山。')] } })
const lu = card('lu', '陆屿')
const characters = [xie, su, yu, lu]
const userName = '周惟惟'

// 她真机这本：群剧情「谢聿衡(二)」，原成员谢聿衡、苏苒。
const groupStory = (over: Partial<Conversation> = {}): Conversation => ({
  id: 'xie-group-2', characterId: 'xie', title: '谢聿衡(二)', createdAt: 1, updatedAt: 2, kind: 'group',
  participantIds: ['xie', 'su'], participantApiIds: { xie: 'ch-a', su: 'ch-b' }, participantModelNames: { xie: 'model-a', su: 'model-b' },
  messages: [
    { id: 1, role: 'assistant', characterId: 'xie', text: '雨夜，谢聿衡撑伞立在巡捕房门口。' },
    { id: 2, role: 'user', text: '我把围巾塞给他。' },
    { id: 3, role: 'assistant', characterId: 'su', text: '苏苒在电车站那头笑了一声。' },
  ],
  ...over,
})
const yuStory: Conversation = { id: 'yu-story', characterId: 'yu', title: '剑冢', createdAt: 1, updatedAt: 5, kind: 'single', messages: [
  { id: 10, role: 'user', text: '师兄，后山那坛桂花酿什么时候挖出来？' },
  { id: 11, role: 'assistant', characterId: 'yu', text: '等你筑基那日，我们在后山老槐树下挖出桂花酿，一人一半。' },
] }
const phoneGroup: Conversation = { id: 'phone-1', characterId: 'xie', title: '深夜麻将群', createdAt: 1, updatedAt: 6, kind: 'group', participantIds: ['xie', 'yu'], phone: { bindings: {} }, messages: [
  { id: 20, role: 'user', text: '昨晚麻将谁输最多？' },
  { id: 21, role: 'assistant', characterId: 'yu', text: '我输了三百灵石，谢督察长手气太好。' },
  { id: 22, role: 'assistant', characterId: 'xie', text: '运气而已，虞首座下次别点炮。' },
] }
const sources = (conversations: Conversation[]): CameoMemorySources => ({ conversations, memoryEntries: {}, characters, personaState: null, userName })
const withYu = () => {
  const base = updateCameo(addGroupCameos(groupStory(), ['yu']), 'yu', { background: '虞山行是谢聿衡在军校的旧同窗，如今是商会顾问' })
  return { ...base, messages: [...base.messages, { id: 4, role: 'user' as const, text: '@虞山行 你怎么在上海？' }, { id: 5, role: 'assistant' as const, characterId: 'yu', text: '“来查一桩旧案。”他看了谢聿衡一眼。' }], characterMemories: { yu: [{ id: 'm1', title: '雨夜重逢', content: '我在雾都巡捕房门口和她重逢，替她挡了雨', category: 'event' as const, status: 'confirmed' as const, enabled: true, createdAt: 1, updatedAt: 1 }] } } as Conversation
}

describe('v433 群剧情拉客串：加成员 + 客串标记', () => {
  it('拉进来 = 进成员 + 标记；渠道默认跟第一位原成员；原成员、导演不能拉', () => {
    const next = addGroupCameos(groupStory({ directorCharacterId: 'lu', participantIds: ['xie', 'su', 'lu'] }), ['yu', 'xie', 'lu'])
    expect(next.participantIds).toEqual(['xie', 'su', 'lu', 'yu'])
    expect(next.cameos?.map((item) => item.characterId)).toEqual(['yu'])
    expect(next.participantApiIds?.yu).toBe('ch-a')
    expect(next.participantModelNames?.yu).toBe('model-a')
    expect(groupOriginalMemberIds(next)).toEqual(['xie', 'su'])
    expect(presentGroupCameos(next, characters).map((item) => item.characterId)).toEqual(['yu'])
    expect(groupCameoOf(next, 'xie')).toBeUndefined()
    expect(anyCameoOf(next, 'yu')?.characterId).toBe('yu')
  })
  it('请出 = 离开成员、标记和背景留着；请回来放回去；移除只删标记', () => {
    let next = updateCameo(addGroupCameos(groupStory(), ['yu']), 'yu', { background: '旧同窗' })
    next = dismissGroupCameo(next, 'yu')
    expect(next.participantIds).toEqual(['xie', 'su'])
    expect(next.kind).toBe('group')
    expect(next.cameos?.[0]).toMatchObject({ characterId: 'yu', present: false, background: '旧同窗' })
    expect(next.participantApiIds?.yu).toBe('ch-a')
    expect(presentGroupCameos(next, characters)).toEqual([])
    next = addGroupCameos(next, ['yu'])
    expect(next.participantIds).toEqual(['xie', 'su', 'yu'])
    expect(next.cameos?.[0]).toMatchObject({ present: true, background: '旧同窗' })
    next = removeGroupCameo(next, 'yu')
    expect(next.cameos).toBeUndefined()
    expect(next.participantIds).toEqual(['xie', 'su'])
  })
  it(`同时最多 ${STORY_CAMEO_LIMIT} 位在场`, () => {
    const many = Array.from({ length: 6 }, (_, index) => `c${index}`)
    expect(presentGroupCameos(addGroupCameos(groupStory(), many), many.map((id) => card(id, `客${id}`))).length).toBe(STORY_CAMEO_LIMIT)
  })
  it('一对一长剧情的那套不受影响：群剧情不走单聊的 addCameos / presentCameos，小手机群不能拉', () => {
    expect(addCameos(groupStory(), ['yu']).cameos).toBeUndefined()
    expect(presentCameos(withYu(), characters)).toEqual([])
    expect(addGroupCameos(phoneGroup, ['lu'])).toBe(phoneGroup)
  })
  it('客串者借人不借戏：世界书合并原成员的，不带他原卡的世界书', () => {
    const world = groupCameoWorldCard(withYu(), characters)!
    expect(world.id).toBe('xie')
    expect(world.characterBook?.entries.map((item) => item.content)).toEqual(['法租界巡捕房在霞飞路。', '苏公馆在愚园路。'])
    expect(world.characterBook?.entries.map((item) => item.id)).toEqual([1, 2])
  })
})

describe('v433 没有客串者时群剧情请求逐字不变', () => {
  it('没有客串标记 → 不算有客串、什么都不加（即使别的戏里有客串、话题对得上）', () => {
    const singleWithYu = addCameos({ ...yuStory, id: 'lu-story', characterId: 'lu' }, ['xie'])
    for (const speaker of [xie, su]) {
      const conversation = groupStory()
      const nextMessages = [...conversation.messages, { id: 9, role: 'user' as const, text: '还记得那坛桂花酿吗？麻将输了多少？雾都那次客串呢？' }]
      expect(groupCameoActive({ ...conversation, messages: nextMessages }, characters)).toBe(false)
      expect(cameoRequestParts({ conversation, nextMessages, speaker, characters, userName, sources: sources([conversation, yuStory, phoneGroup, singleWithYu]) })).toEqual({ stable: '', tail: [], keys: [] })
    }
  })
  it('拉过又移除、他也没说过话 → 回到原样', () => {
    const conversation = removeGroupCameo(addGroupCameos(groupStory(), ['yu']), 'yu')
    expect(cameoRequestParts({ conversation, nextMessages: conversation.messages, speaker: xie, characters, userName, sources: sources([conversation, yuStory]) })).toEqual({ stable: '', tail: [], keys: [] })
  })
  it('App 接线：群剧情的改动都关在客串判断后面', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain("const groupCameoHere = !isPhone && canHostGroupCameos(conversation) && !(conversation.directorCharacterId && speaker.id === conversation.directorCharacterId) && groupCameoActive({ ...conversation, messages: nextMessages }, characters)")
    expect(app).toContain('const groupSelfCameo = groupCameoHere ? groupCameoOf(conversation, speaker.id) : undefined')
    expect(app).toContain('const selfCameo = cameoHere ? cameoOf(conversation, speaker.id) : groupSelfCameo')
    expect(app).toContain('const capturedCharacter = groupSelfCameo && groupCameoWorld ? cameoCharacterCard(speaker, groupCameoWorld, conversation) : selfCameo && cameoMain ? cameoCharacterCard(speaker, cameoMain, conversation) : {')
    expect(app).toContain('if (cameoHere || groupCameoHere) {')
    expect(app).toContain('.filter((id) => !groupCameoOf(targetConversation, id))')
    // 群剧情发言路径（selectGroupSpeakerIds 那段）没动：客串者就是成员，按群里现有规则开口。
    expect(app).toContain('const speakerIds = selectGroupSpeakerIds({ participantIds, mentionedIds, mode: groupReplyMode, directorCharacterId: conversation.directorCharacterId, lastSpeakerId, text })')
    // 一对一长剧情入口和开口路径保持不变。
    expect(app).toContain('if (cameoPlan) await runCameoTurn(conversation, baseMessages, cameoPlan, cameoList)\n    else await generateAssistant(conversation, baseMessages)')
    expect(app).toContain("{activeConversation && (canHostCameos(activeConversation) || canHostGroupCameos(activeConversation)) && (() => {")
  })
  it('入口在群聊设置面板「成员」卡片下方、幕后手记上方', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    const members = app.indexOf('<section className={`drawer-members-section')
    const entryAt = app.indexOf("{activeConversation && (canHostCameos(activeConversation) || canHostGroupCameos(activeConversation)) && (() => {")
    const notebook = app.indexOf('backstage-notebook-group')
    expect(members).toBeGreaterThan(0)
    expect(entryAt).toBeGreaterThan(members)
    expect(notebook).toBeGreaterThan(entryAt)
  })
})

describe('v433 群剧情客串：请求内容和记忆打通', () => {
  it('客串者那次：本剧世界来自原成员、背景用她写的、他自己以往的记忆按需召回（不含本群）', () => {
    const conversation = withYu()
    const nextMessages = [...conversation.messages, { id: 6, role: 'user' as const, text: '师兄还记得后山那坛桂花酿吗' }]
    const parts = cameoRequestParts({ conversation, nextMessages, speaker: yu, characters, userName, sources: sources([conversation, yuStory, phoneGroup]) })
    expect(parts.stable).toContain('【本剧客串｜你是来客串的虞山行】')
    expect(parts.stable).toContain('群剧情《谢聿衡(二)》')
    expect(parts.stable).toContain('民国上海')
    expect(parts.stable).toContain('军校的旧同窗')
    expect(parts.stable).toContain('苏苒')
    expect(parts.stable).not.toContain('剑宗首座')
    expect(parts.tail.join('\n')).toContain('桂花酿')
    expect(parts.tail.join('\n')).not.toContain('[不接话]')
    const blank = cameoRequestParts({ conversation: { ...conversation, cameos: [{ characterId: 'yu', present: true, joinedAt: 1 }] }, nextMessages: conversation.messages, speaker: yu, characters, userName, sources: sources([]) })
    expect(blank.stable).toContain(STORY_CAMEO_DEFAULT_NOTE)
  })
  it('原成员那次：客串名单 + 背景；只召回和客串者的交集', () => {
    const conversation = withYu()
    const nextMessages = [...conversation.messages, { id: 6, role: 'user' as const, text: '上次麻将群里谁输了灵石？后山桂花酿呢？' }]
    const xieParts = cameoRequestParts({ conversation, nextMessages, speaker: xie, characters, userName, sources: sources([conversation, yuStory, phoneGroup]) })
    expect(xieParts.stable).toContain('【本剧客串｜跨世界观】')
    expect(xieParts.stable).toContain('军校的旧同窗')
    expect(xieParts.stable).toContain('你仍然只演谢聿衡')
    expect(xieParts.tail.join('\n')).toContain('三百灵石')
    expect(xieParts.tail.join('\n')).not.toContain('桂花酿')
    // 苏苒和虞山行在别处没交集：只有名单，没有召回。
    const suParts = cameoRequestParts({ conversation, nextMessages, speaker: su, characters, userName, sources: sources([conversation, yuStory, phoneGroup]) })
    expect(suParts.stable).toContain('你仍然只演苏苒')
    expect(suParts.stable).not.toContain('交集｜按需召回')
    expect(suParts.tail).toEqual([])
  })
  it('请出后：原成员知道他来过、离场了', () => {
    const conversation = dismissGroupCameo(withYu(), 'yu')
    const parts = cameoRequestParts({ conversation, nextMessages: conversation.messages, speaker: xie, characters, userName, sources: sources([conversation]) })
    expect(parts.stable).toContain('虞山行之前来客串过，现在已经离场')
  })
  it('客串记忆记到他名下：待整理的是他在场那段；前世记忆里是〔长剧情·客串〕，只带他记得的和他在场的', () => {
    const conversation = withYu()
    expect(pendingCameoMessages(conversation, 'yu').map((message) => message.id)).toEqual([4, 5])
    expect(pendingCameoMessages(conversation, 'xie')).toEqual([])
    const past = collectPastLifeMemory({ character: yu, characters, conversations: [conversation, yuStory], memoryEntries: { 'xie-group-2': [{ id: 'L1', content: '谢聿衡和苏苒的婚约风波', createdAt: 1 }] } as never, userName })
    expect(past.text).toContain('〔长剧情·客串｜谢聿衡(二)')
    expect(past.text).toContain('去谢聿衡、苏苒的群剧情里客串')
    expect(past.text).toContain('替她挡了雨')
    expect(past.text).toContain('来查一桩旧案')
    expect(past.text).not.toContain('婚约风波')
  })
})
