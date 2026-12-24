import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createBlankCharacter, type Character } from './characterCard'
import type { Conversation } from './conversationLifecycle'
import { addCameos, buildCameoSpeakerBlock, cameoActive, dismissCameo, followUpCameos, parseCameoMemories, pendingCameoMessages, planCameoTurn, presentCameos, stripCameoMentions, updateCameo, STORY_CAMEO_DEFAULT_NOTE } from './storyCameo'
import { cameoCrossPool, cameoRequestParts, cameoSelfPool, cameoStintPool, personaGroupBlocks, recallCameoMemory, workshopReferenceMemory, type CameoMemorySources } from './storyCameoMemory'
import { collectPastLifeMemory, type PersonaWindowState } from './personaWindow'

const card = (id: string, name: string, extra: Partial<Character> = {}): Character => ({ ...createBlankCharacter({ name, tagline: `${name}的简介`, description: `${name}，冷静克制。`, greeting: '', tags: '' }), id, ...extra })
const xie = card('xie', '谢聿衡', { scenario: '民国上海，谢聿衡是法租界巡捕房督察长。' })
const yu = card('yu', '虞山行', { scenario: '修仙界，虞山行是剑宗首座。' })
const lu = card('lu', '陆屿')
const characters = [xie, yu, lu]

const story = (over: Partial<Conversation> = {}): Conversation => ({
  id: 'xie-story', characterId: 'xie', title: '雾都旧梦', createdAt: 1, updatedAt: 2, kind: 'single',
  messages: [
    { id: 1, role: 'assistant', text: '雨夜，谢聿衡撑伞立在巡捕房门口。' },
    { id: 2, role: 'user', text: '我走过去，问他今晚是不是又不回家。' },
    { id: 3, role: 'assistant', characterId: 'xie', text: '“案子没结。”他把伞往你那边偏了偏。' },
  ],
  ...over,
})
// 虞山行自己的戏：他和她在剑宗后山埋过一坛桂花酿。
const yuStory: Conversation = { id: 'yu-story', characterId: 'yu', title: '剑冢', createdAt: 1, updatedAt: 5, kind: 'single', messages: [
  { id: 10, role: 'user', text: '师兄，后山那坛桂花酿什么时候挖出来？' },
  { id: 11, role: 'assistant', characterId: 'yu', text: '等你筑基那日，我们在后山老槐树下挖出桂花酿，一人一半。' },
] }
// 小手机群：谢聿衡和虞山行都在，聊过一次打麻将输了的事。
const phoneGroup: Conversation = { id: 'phone-1', characterId: 'xie', title: '深夜麻将群', createdAt: 1, updatedAt: 6, kind: 'group', participantIds: ['xie', 'yu'], phone: { bindings: {} }, messages: [
  { id: 20, role: 'user', text: '昨晚麻将谁输最多？' },
  { id: 21, role: 'assistant', characterId: 'yu', text: '我输了三百灵石，谢督察长手气太好。' },
  { id: 22, role: 'assistant', characterId: 'xie', text: '运气而已，虞首座下次别点炮。' },
] }
// 陆屿的戏，和两人都无关。
const luStory: Conversation = { id: 'lu-story', characterId: 'lu', title: '海港', createdAt: 1, updatedAt: 3, kind: 'single', messages: [{ id: 30, role: 'user', text: '灯塔下的约定' }, { id: 31, role: 'assistant', characterId: 'lu', text: '灯塔下见。' }] }

const sources = (conversations: Conversation[], personaState: PersonaWindowState | null = null): CameoMemorySources => ({ conversations, memoryEntries: {}, characters, personaState, userName: '周惟惟' })

describe('v432 拉客串：谁开口', () => {
  const cameos = [{ characterId: 'yu', character: yu }]
  const main = { id: 'xie', name: '谢聿衡' }
  it('没有客串者 = null（照旧只请主角）', () => {
    expect(planCameoTurn({ text: '你好', main, cameos: [] })).toBeNull()
  })
  it('@ 只请被 @ 的；@所有人 = 主角 + 客串者', () => {
    expect(planCameoTurn({ text: '@虞山行 你怎么来了', main, cameos })).toEqual([{ id: 'yu', main: false, mentioned: true, allowSkip: false }])
    expect(planCameoTurn({ text: '@所有人 吃饭', main, cameos })!.map((step) => step.id)).toEqual(['xie', 'yu'])
  })
  it('自然接话：主角先回，她叫到名字的客串者跟上；@ 点名模式不 @ 只有主角', () => {
    expect(planCameoTurn({ text: '虞山行也在啊', main, cameos })!.map((step) => step.id)).toEqual(['xie', 'yu'])
    expect(planCameoTurn({ text: '今天下雨', main, cameos })!.map((step) => step.id)).toEqual(['xie'])
    expect(planCameoTurn({ text: '虞山行也在啊', main, cameos, mode: 'mention' })!.map((step) => step.id)).toEqual(['xie'])
  })
  it('主角这段叫到的客串者接着说，可以 [不接话]', () => {
    expect(followUpCameos('他回头看了虞山行一眼。', cameos, ['xie'])).toEqual([{ id: 'yu', main: false, mentioned: false, allowSkip: true }])
    expect(followUpCameos('他回头看了虞山行一眼。', cameos, ['xie', 'yu'])).toEqual([])
  })
  it('她气泡里不留 @名字', () => {
    expect(stripCameoMentions('@虞山行 你怎么来了', ['谢聿衡', '虞山行'])).toBe('你怎么来了')
  })
})

describe('v432 拉客串：状态', () => {
  it('拉进来、写背景、请出（设置留着）', () => {
    let conversation = addCameos(story(), ['yu', 'xie'])
    expect(presentCameos(conversation, characters).map((item) => item.characterId)).toEqual(['yu'])
    conversation = updateCameo(conversation, 'yu', { background: '他是谢聿衡在军校的旧同窗' })
    conversation = dismissCameo(conversation, 'yu')
    expect(presentCameos(conversation, characters)).toEqual([])
    expect(conversation.cameos?.[0]).toMatchObject({ characterId: 'yu', present: false, background: '他是谢聿衡在军校的旧同窗' })
    expect(cameoActive(conversation, characters)).toBe(false)
  })
  it('小手机/群戏不能拉客串', () => {
    expect(addCameos(phoneGroup, ['lu']).cameos).toBeUndefined()
  })
  it('客串者那次请求：本剧世界来自主角卡、背景用她写的，没写给默认说明', () => {
    const self = { characterId: 'yu', present: true, joinedAt: 1, character: yu }
    const written = buildCameoSpeakerBlock({ main: xie, self: { ...self, background: '他是谢聿衡在军校的旧同窗，如今在对立阵营' }, others: [], userName: '周惟惟', pastLife: true })
    expect(written).toContain('民国上海')
    expect(written).toContain('军校的旧同窗')
    expect(written).toContain('按需召回')
    expect(buildCameoSpeakerBlock({ main: xie, self, others: [], userName: '周惟惟' })).toContain(STORY_CAMEO_DEFAULT_NOTE)
  })
  it('客串记忆 JSON 解析', () => {
    expect(parseCameoMemories('```json\n{"memories":[{"title":"雨夜","content":"我在巡捕房门口替她挡了一刀"}]}\n```')).toEqual([{ title: '雨夜', content: '我在巡捕房门口替她挡了一刀' }])
    expect(parseCameoMemories('不是 JSON')).toEqual([])
  })
})

describe('v432 没有客串者时长剧情请求逐字不变', () => {
  it('cameoRequestParts：没客串者、他也没去别人戏里客串过 → 什么都不加', () => {
    const all = [story(), yuStory, phoneGroup, luStory]
    for (const conversation of [story(), yuStory, luStory]) {
      const speaker = characters.find((item) => item.id === conversation.characterId)!
      const parts = cameoRequestParts({ conversation, nextMessages: [...conversation.messages, { id: 99, role: 'user', text: '还记得那坛桂花酿吗？麻将输了多少？' }], speaker, characters, userName: '周惟惟', sources: sources(all) })
      expect(parts).toEqual({ stable: '', tail: [], keys: [] })
    }
  })
  it('别的戏里有客串，但和这本戏的主角无关 → 这本戏还是什么都不加', () => {
    const xieWithYu = { ...addCameos(story(), ['yu']) }
    const parts = cameoRequestParts({ conversation: luStory, nextMessages: [...luStory.messages, { id: 99, role: 'user', text: '还记得雾都旧梦吗' }], speaker: lu, characters, userName: '周惟惟', sources: sources([xieWithYu, luStory]) })
    expect(parts).toEqual({ stable: '', tail: [], keys: [] })
  })
  it('App 接线：每处改动都关在 cameo 判断后面', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain("const capturedTemporaryPlot = selfCameo ? undefined : captureTemporaryPlot(conversation, Boolean(requestOptions.explicitlyMentioned), speaker.id)")
    expect(app).toContain("if (cameoMulti && cameoMain && message.role === 'assistant') {")
    expect(app).toContain("speakerName: (message) => message.role === 'user' ? identity.name : cameoMulti && cameoMain ?")
    expect(app).toContain('if (parts.stable) {')
    expect(app).toContain("if (cameoTail.length) promptMessages.push({ role: 'system', content: cameoTail.join('\\n\\n') })")
    expect(app).toContain("const sentText = cameoPlan ? stripCameoMentions(")
    expect(app).toContain('if (cameoPlan) await runCameoTurn(conversation, baseMessages, cameoPlan, cameoList)\n    else await generateAssistant(conversation, baseMessages)')
    expect(app).toContain("const statusProtocol = !isDirector && !isPhone && !selfCameo ? getStatusProtocol(capturedCharacter) : { tag: '', fields: [] }")
  })
})

describe('v432 记忆打通', () => {
  const xieWithYu = (): Conversation => {
    const base = updateCameo(addCameos(story(), ['yu']), 'yu', { background: '谢聿衡在军校的旧同窗' })
    return { ...base, messages: [...base.messages, { id: 4, role: 'user', text: '虞山行，你怎么在上海？' }, { id: 5, role: 'assistant', characterId: 'yu', text: '“来查一桩旧案。”他收了伞，看了谢聿衡一眼。' }], characterMemories: { yu: [{ id: 'm1', title: '雨夜重逢', content: '我在雾都巡捕房门口和她重逢，替她挡了雨', category: 'event', status: 'confirmed', enabled: true, createdAt: 1, updatedAt: 1 }] } }
  }
  it('客串者自己的过往：他的剧本 + 小手机群都在池子里，这本戏本身不在；聊到才附，有上限', () => {
    const pool = cameoSelfPool(yu, sources([xieWithYu(), yuStory, phoneGroup, luStory]), 'xie-story')
    const text = pool.map((chunk) => chunk.text).join('\n')
    expect(text).toContain('桂花酿')
    expect(text).toContain('三百灵石')
    expect(text).not.toContain('灯塔')
    expect(text).not.toContain('雨夜重逢')
    const hit = recallCameoMemory(pool, { messages: [{ id: 1, role: 'user', text: '师兄还记得后山那坛桂花酿吗' }], name: '虞山行', userName: '周惟惟', kind: 'self' })!
    expect(hit.text).toContain('【虞山行的过往记忆·按需召回')
    expect(hit.text).toContain('桂花酿')
    expect(hit.text.length).toBeLessThanOrEqual(1200)
    const miss = recallCameoMemory(pool, { messages: [{ id: 1, role: 'user', text: '今天天气不错' }], name: '虞山行', userName: '周惟惟', kind: 'self' })!
    expect(miss.text).toBe('')
  })
  it('主角的交集：只有两人都在的会话（麻将群），没有主角别的戏', () => {
    const cross = cameoCrossPool(xie, [yu], sources([xieWithYu(), yuStory, phoneGroup, luStory]), 'xie-story')
    const text = cross.chunks.map((chunk) => chunk.text).join('\n')
    expect(cross.names).toEqual(['虞山行'])
    expect(text).toContain('三百灵石')
    expect(text).not.toContain('桂花酿')
    const hit = recallCameoMemory(cross.chunks, { messages: [{ id: 1, role: 'user', text: '上次麻将群里谁输了灵石？' }], name: '谢聿衡', userName: '周惟惟', kind: 'cross' })!
    expect(hit.text).toContain('三百灵石')
  })
  it('客串时记下的事在他自己名下：前世记忆里有〔长剧情·客串〕，他自己的戏聊到时能想起', () => {
    const past = collectPastLifeMemory({ character: yu, characters, conversations: [xieWithYu(), yuStory], memoryEntries: {}, userName: '周惟惟' })
    expect(past.text).toContain('〔长剧情·客串｜雾都旧梦')
    expect(past.text).toContain('替她挡了雨')
    expect(past.text).toContain('谢聿衡在军校的旧同窗')
    const stint = cameoStintPool(yu, sources([xieWithYu(), yuStory]), 'yu-story')
    expect(stint.length).toBeGreaterThan(0)
    const parts = cameoRequestParts({ conversation: yuStory, nextMessages: [...yuStory.messages, { id: 12, role: 'user', text: '你去雾都巡捕房那次，还记得吗' }], speaker: yu, characters, userName: '周惟惟', sources: sources([xieWithYu(), yuStory]) })
    expect(parts.stable).toBe('')
    expect(parts.tail.join('\n')).toContain('替她挡了雨')
  })
  it('有客串者时：主角请求带客串名单，客串者请求带他的背景 + 轮到他', () => {
    const conversation = xieWithYu()
    const all = sources([conversation, yuStory, phoneGroup])
    const mainParts = cameoRequestParts({ conversation, nextMessages: conversation.messages, speaker: xie, characters, userName: '周惟惟', sources: all })
    expect(mainParts.stable).toContain('【本剧客串｜跨世界观】')
    expect(mainParts.stable).toContain('军校的旧同窗')
    expect(mainParts.stable).toContain('和客串者的交集')
    const yuParts = cameoRequestParts({ conversation, nextMessages: conversation.messages, speaker: yu, characters, userName: '周惟惟', sources: all, allowSkip: true })
    expect(yuParts.stable).toContain('【本剧客串｜你是来客串的虞山行】')
    expect(yuParts.tail.join('\n')).toContain('[不接话]')
    expect(pendingCameoMessages(conversation, 'yu').map((message) => message.id)).toEqual([4, 5])
  })
  it('独立窗口临时群聊：他去谢聿衡窗口做客的记忆，双方都能想起', () => {
    const state = { version: 2, activeId: '', personas: [{ id: 'persona-xie', characterId: 'xie', createdAt: 1, updatedAt: 1, enabled: true, activeThreadId: 't', memories: [], threads: [{ id: 't', title: '窗', createdAt: 1, updatedAt: 1, messages: [
      { id: 1, role: 'user', text: '介绍一下，这是虞山行', present: ['guest-yu'] },
      { id: 2, role: 'assistant', speakerId: 'guest-yu', speakerName: '虞山行', text: '久仰谢督察长，听说你怕猫。', present: ['guest-yu'] },
    ] }], guests: [{ id: 'guest-yu', source: 'card', characterId: 'yu', name: '虞山行', memories: [{ id: 'g1', title: '初见', content: '谢聿衡怕猫这件事是她告诉我的', createdAt: 1 }], createdAt: 1, updatedAt: 1 }] }] } as unknown as PersonaWindowState
    const asGuest = personaGroupBlocks(state, ['yu'], '虞山行', '周惟惟', characters).map((block) => block.text).join('\n')
    expect(asGuest).toContain('去谢聿衡的窗口做客')
    expect(asGuest).toContain('怕猫这件事是她告诉我的')
    const asHost = personaGroupBlocks(state, ['xie'], '谢聿衡', '周惟惟', characters, ['yu']).map((block) => block.text).join('\n')
    expect(asHost).toContain('虞山行来我的窗口做客')
    expect(cameoCrossPool(xie, [yu], sources([], state), 'x').names).toEqual(['虞山行'])
  })
  it('AI 工坊参考卡：以往记录目录 + 相关片段', () => {
    const out = workshopReferenceMemory([yu], sources([yuStory, phoneGroup]), '按虞山行以往的剧本经历，帮我写他去谢聿衡世界客串的卡')
    expect(out).toContain('【参考卡角色的以往记忆')
    expect(out).toContain('〔虞山行〕以往记录')
    expect(out).toContain('剑冢')
    expect(workshopReferenceMemory([lu], sources([]), '你好')).toBe('')
  })
})
