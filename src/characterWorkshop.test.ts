import { describe, expect, it } from 'vitest'
import {
  applyWorkshopCopilotPatch, buildCharacterWorkshopPrompt, buildWorkshopCopilotPrompt,
  characterFromWorkshopDraft, parseCharacterWorkshopDraft, parseWorkshopCopilotResponse,
  createEmptyCharacterWorkshopDraft, isWorkshopDraftBlank, updatedCharacterFromDraft,
} from './characterWorkshop'
import { embedCharacterCardMetadata, readEmbeddedCharacterCard } from './characterCard'

describe('character workshop', () => {
  it('parses fenced JSON and worldbook entries', () => {
    const draft = parseCharacterWorkshopDraft('```json\n{"name":"沈砚","tagline":"冷静调查员","description":"有自己的案件目标。","personality":"克制","scenario":"旧案重启","greeting":"门被敲响。","alternateGreetings":[],"mesExample":"","creatorNotes":"","systemPrompt":"不代演用户","postHistoryInstructions":"核对历史","tags":["慢热"],"worldbook":[{"title":"旧案","keywords":["旧案"],"content":"三年前未结案。"}]}\n```')
    expect(draft.name).toBe('沈砚')
    expect(draft.worldbook[0].keywords).toEqual(['旧案'])
    expect(draft.beautificationProtocol).toContain('<scene>')
    expect(draft.beautificationProtocol).toContain('<gts_status>')
  })

  it('builds a V3 character from a generated draft', () => {
    const draft = parseCharacterWorkshopDraft('{"name":"沈砚","description":"调查员","greeting":"你来了。","worldbook":[]}')
    const character = characterFromWorkshopDraft(draft)
    expect(character.cardSpec).toBe('chara_card_v3')
    expect(character.creator).toContain('AI 角色卡工坊')
    expect(character.beautificationProtocol).toContain('<scene>')
    expect(character.regexScripts).toHaveLength(2)
    expect(character.regexScripts.some((script) => script.findRegex.includes('<scene>'))).toBe(true)
    expect(character.regexScripts.some((script) => script.findRegex.includes('<gts_status>'))).toBe(true)
    expect(character.regexScripts.every((script) => script.placement.includes(2))).toBe(true)
  })

  it('includes user constraints in the prompt', () => {
    const prompt = buildCharacterWorkshopPrompt({ concept: '年下珠宝设计师', name: '', relationship: '海外旧识', tone: '明朗', pace: '极慢热', boundaries: '不代演用户' })
    expect(prompt).toContain('年下珠宝设计师')
    expect(prompt).toContain('极慢热')
    expect(prompt).toContain('placement [2]')
    expect(prompt).toContain('绝不使用 3')
    expect(prompt).toContain('beautificationProtocol')
    expect(prompt).toContain('开场白美化偏好')
    expect(prompt).toContain('两条可直接运行的 regexScripts')
    expect(prompt).toContain('也不得返回空数组')
    expect(prompt).toContain('description 建议 800—1500 字')
    expect(prompt).toContain('家庭出身与成长环境')
    expect(prompt).toContain('不能写成“身份＋几个形容词”的简介')
    expect(prompt).toContain('亲密关系和重大选择中的行为方式')
    expect(prompt).toContain('不要写成精简概述')
    expect(prompt).toContain('能原样放进去就原样放')
  })

  it('tells the copilot to keep pasted persona and world text instead of summarising it', () => {
    const prompt = buildWorkshopCopilotPrompt({ draft: parseCharacterWorkshopDraft('{"name":"沈砚","description":"调查员","greeting":"你来了。"}'), request: '把这段世界观写进去', messages: [] })
    expect(prompt).toContain('能原样放进去就原样放进去')
    expect(prompt).toContain('绝对不要把原文压缩成概述')
    expect(prompt).toContain('自然完整的陈述句')
  })

  it('keeps generated opening UI and repairs the legacy placement 3', () => {
    const draft = parseCharacterWorkshopDraft(JSON.stringify({
      name: '苏星宇',
      description: '建筑系学生',
      greeting: '姐姐，你回来啦？',
      regexScripts: [{
        scriptName: '开场白容器',
        findRegex: '/^([\\s\\S]+)$/',
        replaceString: '<div class="opening">$1</div>',
        placement: [1, 3],
        markdownOnly: true,
      }],
    }))
    expect(draft.regexScripts).toHaveLength(3)
    expect(draft.regexScripts[0].placement).toEqual([2])
    expect(draft.regexScripts[0].runOnEdit).toBe(true)
    expect(draft.regexScripts.some((script) => script.findRegex.includes('<scene>'))).toBe(true)
    expect(draft.regexScripts.some((script) => script.findRegex.includes('<gts_status>'))).toBe(true)
  })

  it('keeps a custom scene design and only fills the missing status design', () => {
    const draft = parseCharacterWorkshopDraft(JSON.stringify({
      name: '沈砚',
      description: '调查员',
      greeting: '<scene>时间：深夜｜地点：旧宅</scene>\n\n门开了。\n\n<gts_status>状态：警觉</gts_status>',
      regexScripts: [{
        id: 'custom-scene',
        scriptName: '自定义场景栏',
        findRegex: '/<scene>([\\s\\S]*?)<\\/scene>/gi',
        replaceString: '<section class="custom-scene">$1</section>',
        placement: [2],
      }],
    }))

    expect(draft.regexScripts).toHaveLength(2)
    expect(draft.regexScripts.filter((script) => script.findRegex.includes('<scene>'))).toHaveLength(1)
    expect(draft.regexScripts.some((script) => script.id === 'custom-scene')).toBe(true)
    expect(draft.regexScripts.some((script) => script.findRegex.includes('<gts_status>'))).toBe(true)
  })

  it('writes a complete V3 card into PNG metadata and reads it back', async () => {
    const draft = parseCharacterWorkshopDraft('{"name":"沈砚","description":"调查员","greeting":"你来了。","systemPrompt":"不代演用户","worldbook":[{"title":"旧案","keywords":["旧案"],"content":"三年前未结案。"}]}')
    const character = characterFromWorkshopDraft(draft)
    const base64Png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const source = Uint8Array.from(atob(base64Png), (value) => value.charCodeAt(0))
    const embedded = embedCharacterCardMetadata(source, character)
    const raw = await readEmbeddedCharacterCard(embedded.buffer as ArrayBuffer)

    expect(raw.spec).toBe('chara_card_v3')
    expect(raw.data?.name).toBe('沈砚')
    expect(raw.data?.system_prompt).toBe('不代演用户')
    expect(raw.data?.extensions?.beautification_protocol).toContain('<scene>')
    expect(raw.data?.extensions?.regex_scripts).toHaveLength(2)
    expect(raw.data?.character_book?.entries[0].content).toBe('三年前未结案。')
    const bytes = new TextDecoder('latin1').decode(embedded)
    expect(bytes).toContain('chara\0')
    expect(bytes).toContain('ccv3\0')
  })

  it('parses a copilot proposal and only changes requested workshop areas', () => {
    const draft = parseCharacterWorkshopDraft('{"name":"陆景澄","description":"珠宝设计师","personality":"主动","scenario":"海外旧识","greeting":"姐姐。","worldbook":[{"title":"关系阶段","keywords":["阶段"],"content":"暧昧试探。"}]}')
    draft.regexScripts = [{
      id: 'status-1', scriptName: '旧状态栏', findRegex: '/<status>([\\s\\S]*?)<\\/status>/gi', replaceString: '<div>$1</div>',
      trimStrings: [], placement: [1, 2], disabled: false, markdownOnly: true, promptOnly: false, runOnEdit: true,
      substituteRegex: 0, minDepth: null, maxDepth: null,
    }]
    const response = parseWorkshopCopilotResponse(JSON.stringify({
      reply: '我把状态栏改成冷灰玻璃感，其他栏目不动。',
      patch: {
        summary: '更新状态栏美化',
        regexScripts: { upsert: [{ id: 'status-1', scriptName: '冷灰状态栏', replaceString: '<div class="glass">$1</div>' }] },
      },
    }))
    expect(response.patch).not.toBeNull()
    const next = applyWorkshopCopilotPatch(draft, response.patch!)
    expect(next.regexScripts[0].scriptName).toBe('冷灰状态栏')
    expect(next.regexScripts[0].findRegex).toBe(draft.regexScripts[0].findRegex)
    expect(next.greeting).toBe('姐姐。')
    expect(next.worldbook).toEqual(draft.worldbook)
  })

  it('gives the copilot compressed memory, recent chat and the current draft', () => {
    const draft = parseCharacterWorkshopDraft('{"name":"陆景澄","description":"珠宝设计师","greeting":"姐姐。"}')
    const prompt = buildWorkshopCopilotPrompt({
      draft,
      request: '气泡再冷一点',
      memory: '用户偏爱冷灰玻璃感。',
      messages: [{ id: '1', role: 'assistant', content: '上一版用了暖金色。', images: [{ id: 'shot', name: '效果图.jpg', dataUrl: 'data:image/jpeg;base64,thumb' }] }],
      pendingPatch: null,
    })
    expect(prompt).toContain('用户偏爱冷灰玻璃感')
    expect(prompt).toContain('上一版用了暖金色')
    expect(prompt).toContain('本轮附有 1 张截图')
    expect(prompt).toContain('气泡再冷一点')
    expect(prompt).toContain('陆景澄')
    expect(prompt).toContain('2=角色回复（也包含开场白）')
    expect(prompt).toContain('绝对不要使用 3')
    expect(prompt).toContain('禁止 position:fixed/sticky')
    expect(prompt).toContain('阻止聊天列表纵向滚动')
    expect(prompt).toContain('每次角色回复都保留同一套标签与字段')
    expect(prompt).toContain('开场有、后续回复没有')
    expect(prompt).toContain('写成可长期扮演的人物档案')
    expect(prompt).toContain('成长环境、教育或训练、职业路径')
    expect(prompt).toContain('写入 fields 的人物档案必须详细完整')
  })

  it('repairs placement 3 in copilot bubble proposals before applying them', () => {
    const draft = parseCharacterWorkshopDraft('{"name":"苏星宇","description":"建筑系学生","greeting":"姐姐。"}')
    const response = parseWorkshopCopilotResponse(JSON.stringify({
      reply: '已经修好开场气泡的运行位置。',
      patch: {
        summary: '修复开场气泡',
        regexScripts: {
          upsert: [{
            scriptName: '开场白容器',
            findRegex: '/^([\\s\\S]+)$/',
            replaceString: '<div>$1</div>',
            placement: [1, 3],
          }],
        },
      },
    }))
    const next = applyWorkshopCopilotPatch(draft, response.patch!)
    expect(next.regexScripts[0].placement).toEqual([2])
  })
  it('carries a user-written greeting into the generation prompt verbatim', () => {
    const prompt = buildCharacterWorkshopPrompt({ concept: '年下珠宝设计师', name: '', relationship: '海外旧识', tone: '明朗', pace: '极慢热', boundaries: '不代演用户', greetingIdea: '雨夜，他撑伞站在画廊门口。' })
    expect(prompt).toContain('雨夜，他撑伞站在画廊门口。')
    expect(prompt).toContain('原样保留')
    const empty = buildCharacterWorkshopPrompt({ concept: 'x', name: '', relationship: '', tone: '', pace: '', boundaries: '' })
    expect(empty).toContain('未指定，由你根据设定创作')
  })
})

import { applyCardEnhancement, buildCardEnhancePrompt, enhancedCopyFromDraft, parseCardEnhanceResponse, workshopDraftFromCharacter, wrapGreetingWithStatus } from './characterWorkshop'
import { normalizeStoredCharacter as normalizeForEnhance } from './characterCard'

describe('读取已有角色卡并补状态栏', () => {
  const base = normalizeForEnhance({
    id: 'orig', name: '沈砚', description: '冷静的律师', personality: '克制', scenario: '律所',
    greeting: '他抬眼看你。\n「来了？」', alternateGreetings: ['雨很大。'], creator: '别人',
    regexScripts: [], characterBook: { name: 'wb', entries: [{ id: 1, keys: ['律所'], secondary_keys: ['x'], comment: '律所', content: '老律所', constant: false, selective: true, insertion_order: 9, enabled: true, position: 'after_char', use_regex: false, extensions: { position: 1, probability: 100, useProbability: true, depth: 4 } }] },
  })

  it('keeps every original greeting body byte-for-byte and adds 2-3 dynamic fields', () => {
    const draft = workshopDraftFromCharacter(base)
    expect(buildCardEnhancePrompt(draft)).toContain('2—3 个字段')
    const enhancement = parseCardEnhanceResponse(JSON.stringify({
      statusFields: [{ name: '心绪', hint: '此刻内心' }, { name: '对你', hint: '态度和想法' }, { name: '案卷', hint: '' }, { name: '多余', hint: '' }],
      greetings: [{ scene: '傍晚 · 律所', status: '心绪：平静\n其实有点紧张\n对你：想听你解释' }, { scene: '雨夜', status: '心绪：烦\n对你：担心' }],
      note: '律师',
    }), 2)
    expect(enhancement.statusFields).toHaveLength(3)
    const next = applyCardEnhancement(draft, enhancement)
    expect(next.greeting).toContain(base.greeting)
    expect(next.greeting.startsWith('<scene>傍晚 · 律所</scene>')).toBe(true)
    expect(next.greeting).toContain('心绪：平静 其实有点紧张\n对你：想听你解释\n案卷：……')
    expect(next.alternateGreetings[0]).toContain('雨很大。')
    expect(next.beautificationProtocol).toContain('心绪：此刻内心')
    expect(next.regexScripts.some((script) => script.findRegex.includes('gts_status'))).toBe(true)
  })

  it('does not double-wrap a greeting that already has tags', () => {
    expect(wrapGreetingWithStatus('<scene>x</scene>正文<gts_status>a：b</gts_status>', 'y', 'c：d')).toBe('<scene>x</scene>正文<gts_status>a：b</gts_status>')
  })

  it('saves as a new card and preserves original worldbook details', () => {
    const copy = enhancedCopyFromDraft(base, workshopDraftFromCharacter(base))
    expect(copy.id).not.toBe('orig')
    expect(copy.name).toBe('沈砚')
    expect(copy.creator).toBe('别人')
    expect(copy.tagline.startsWith('【美化版】')).toBe(true)
    expect(copy.characterBook?.entries[0].secondary_keys).toEqual(['x'])
    expect(copy.characterBook?.entries[0].position).toBe('after_char')
  })
})

describe('workshop copilot v363', () => {
  it('reads the next step the copilot wants to take on its own', () => {
    const response = parseWorkshopCopilotResponse(JSON.stringify({ reply: '人物档案写好了', next: '写开场白和系统提示词', patch: { summary: '人物主体', fields: { name: '沈砚', description: '调查员' } } }))
    expect(response.next).toBe('写开场白和系统提示词')
    expect(response.patch?.fields?.name).toBe('沈砚')
    expect(parseWorkshopCopilotResponse('{"reply":"你想要什么关系？","patch":null}').next).toBe('')
  })

  it('builds from scratch step by step and lets the status bar be designed per character', () => {
    const prompt = buildWorkshopCopilotPrompt({ draft: createEmptyCharacterWorkshopDraft(), request: '我有个新人设', messages: [], autoApply: true })
    expect(prompt).toContain('从零建卡')
    expect(prompt).toContain('分步做')
    expect(prompt).toContain('"next"')
    expect(prompt).toContain('没有“只能 2—3 项”的限制，也可以完全不要')
    expect(prompt).toContain('“直接改”')
    expect(prompt).not.toContain('最小范围 patch')
  })

  it('treats a loaded card as an edit, not a fresh build', () => {
    const draft = parseCharacterWorkshopDraft('{"name":"沈砚","description":"调查员","greeting":"你来了。"}')
    expect(isWorkshopDraftBlank(draft)).toBe(false)
    expect(isWorkshopDraftBlank(createEmptyCharacterWorkshopDraft())).toBe(true)
    expect(buildWorkshopCopilotPrompt({ draft, request: '改一下', messages: [] })).toContain('修改已有卡')
  })

  it('writes the draft back to the original card keeping its id', () => {
    const base = characterFromWorkshopDraft(parseCharacterWorkshopDraft('{"name":"沈砚","description":"调查员","greeting":"你来了。","worldbook":[{"title":"旧案","keywords":["旧案"],"content":"三年前。"}]}'))
    const draft = { ...workshopDraftFromCharacter(base), description: '改过的档案', regexScripts: [] }
    const updated = updatedCharacterFromDraft(base, draft)
    expect(updated.id).toBe(base.id)
    expect(updated.description).toBe('改过的档案')
    expect(updated.tagline.startsWith('【美化版】')).toBe(false)
    expect(updated.regexScripts).toHaveLength(0)
  })
})
