import { normalizeStoredCharacter, type Character, type CharacterBook, type RegexScript, type WorldBookEntry } from './characterCard'
import { normalizeRegexPlacement, normalizeRegexScript } from './regexPolicy'
import { ABSOLUTE_DATE_INSTRUCTION, tlAbsDate, tlHistoryDayMarkers, tlStripDayMarker } from './timeLabels'
import { applyOpeningTemplatePatch, normalizeOpeningTemplate, parseOpeningTemplatePatch, type OpeningTemplate, type OpeningTemplatePatch } from './openingTemplates'

export type CharacterWorkshopBrief = {
  concept: string
  name: string
  relationship: string
  tone: string
  pace: string
  boundaries: string
  beautificationHint?: string
  greetingIdea?: string
}

export type CharacterWorkshopDraft = {
  name: string
  tagline: string
  description: string
  personality: string
  scenario: string
  greeting: string
  alternateGreetings: string[]
  mesExample: string
  creatorNotes: string
  systemPrompt: string
  postHistoryInstructions: string
  beautificationProtocol: string
  tags: string[]
  worldbook: Array<{ title: string; keywords: string[]; content: string; constant?: boolean }>
  regexScripts: RegexScript[]
  /** v244 开场美化模板（可选；旧草稿没有） */
  openingTemplate?: OpeningTemplate
}

export type WorkshopCopilotMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  images?: Array<{ id: string; name: string; dataUrl: string }>
  /** v397：她随消息发的文字文件（只存名字和大小用来显示；内容只在那一轮发给模型） */
  files?: Array<{ name: string; size: number }>
  /** v399：助手画的形象图（图在 images 里，只在本次打开时保留） */
  generated?: boolean
  /** v386：发送时间（毫秒）。每天她的第一句在请求里标〔12月15日 周二 19:09〕，记忆提炼分得清哪天做了什么。旧消息没有。 */
  createdAt?: number
}

/** v386：一串助手对话 → 「用户：…」行；每天她的第一句前面标〔日期 时间〕（同人格窗口 v370）。 */
export function workshopTranscriptLines(messages: WorkshopCopilotMessage[], render: (message: WorkshopCopilotMessage) => string) {
  const markers = tlHistoryDayMarkers(messages)
  return messages.map((message) => `${markers.get(message) || ''}${render(message)}`)
}

export type WorkshopCopilotPatch = {
  summary: string
  fields?: Partial<Omit<CharacterWorkshopDraft, 'worldbook' | 'regexScripts' | 'openingTemplate'>>
  worldbook?: {
    upsert?: CharacterWorkshopDraft['worldbook']
    removeTitles?: string[]
  }
  regexScripts?: {
    upsert?: Array<Partial<RegexScript> & { id?: string; scriptName?: string }>
    removeIds?: string[]
  }
  /** v244：开场美化模板的换色 / 改内容 / 移除 */
  openingTemplate?: OpeningTemplatePatch
}

export type WorkshopCopilotResponse = {
  reply: string
  /** v399：她要画形象图时，助手写好的生图提示词 */
  drawImage?: string
  patch: WorkshopCopilotPatch | null
  /** v363：助手打算紧接着自己做的下一步（分步建卡）；空串 = 这轮做完，等用户说话 */
  next: string
  /** v385：助手想翻角色库里的哪几张卡（名字/故事/关键词），系统读完会让它接着答 */
  readCards?: string[]
  /** v387：她要直接改角色库里已有的哪张卡（卡名）——系统把那张卡整张载入草稿并绑定原卡，改完一点「更新原卡」就覆盖原卡 */
  editCard?: string
}

export const createEmptyCharacterWorkshopDraft = (): CharacterWorkshopDraft => ({
  name: '', tagline: '', description: '', personality: '', scenario: '', greeting: '', alternateGreetings: [],
  mesExample: '', creatorNotes: '', systemPrompt: '', postHistoryInstructions: '', beautificationProtocol: '', tags: [], worldbook: [], regexScripts: [],
})

export const DEFAULT_BEAUTIFICATION_PROTOCOL = `【每轮美化输出协议】
这是角色回复必须遵守的原始文本协议，不是给正则脚本看的示例。
每次角色回复（包括第一条开场白）必须按以下顺序输出：
1. 首个非空字符必须是 <scene>...</scene>，只写角色能够确认的时间、地点和环境；
2. 接着输出剧情正文，保持自然、可读的纯文本，不输出 HTML 或 CSS；
3. 末尾只能有一个 <gts_status>...</gts_status>，只写 2—3 项“字段名：内容”，如角色的内心状态、对{{user}}的态度和想法；面向聊天对象的字段写“对待你”或“对你”，不要写“对待用户”。
标签、顺序和字段名保持稳定；没有新信息时沿用当前状态，不编造用户的台词、动作、心理或决定。`

const text = (value: unknown) => typeof value === 'string' ? value.trim() : ''
const texts = (value: unknown) => Array.isArray(value) ? value.map(text).filter(Boolean) : []

const freshRegex = (): RegexScript => ({
  id: crypto.randomUUID(), scriptName: '新 UI 美化', findRegex: '', replaceString: '', trimStrings: [], placement: [2],
  disabled: false, markdownOnly: false, promptOnly: false, runOnEdit: true, substituteRegex: 0, minDepth: null, maxDepth: null,
})

const DEFAULT_SCENE_REGEX_ID = 'weijing-workshop-scene-glass'
const DEFAULT_STATUS_REGEX_ID = 'weijing-workshop-status-glass'

const defaultWorkshopSceneRegex = (): RegexScript => normalizeRegexScript({
  ...freshRegex(),
  id: DEFAULT_SCENE_REGEX_ID,
  scriptName: '透明场景时间栏',
  findRegex: '/<scene>\\s*([\\s\\S]*?)\\s*<\\/scene>/gi',
  replaceString: '<div class="weijing-workshop-scene" style="margin:0 0 14px;padding:11px 15px;border-left:3px solid rgba(71,85,105,.46);border-radius:4px 15px 15px 4px;background:linear-gradient(135deg,rgba(255,255,255,.10),rgba(100,116,139,.035));border-top:1px solid rgba(100,116,139,.15);border-right:1px solid rgba(100,116,139,.11);border-bottom:1px solid rgba(100,116,139,.11);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:0 7px 20px rgba(15,23,42,.045);color:inherit;font-size:.90em;line-height:1.68;white-space:pre-wrap;overflow-wrap:anywhere">$1</div>',
})

const defaultWorkshopStatusRegex = (): RegexScript => normalizeRegexScript({
  ...freshRegex(),
  id: DEFAULT_STATUS_REGEX_ID,
  scriptName: '透明角色状态栏',
  findRegex: '/<gts_status>\\s*([\\s\\S]*?)\\s*<\\/gts_status>/gi',
  replaceString: '<div class="weijing-workshop-status" style="margin:16px 0 8px;padding:13px 16px;border-radius:16px;background:linear-gradient(145deg,rgba(255,255,255,.08),rgba(100,116,139,.025));border:1px dashed rgba(100,116,139,.29);-webkit-backdrop-filter:blur(11px);backdrop-filter:blur(11px);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 8px 22px rgba(15,23,42,.04);color:inherit"><div style="font-size:.76em;font-weight:750;letter-spacing:.10em;opacity:.66;margin-bottom:7px">◇ STATUS · 角色切片</div><div style="font-size:.88em;line-height:1.76;white-space:pre-wrap;overflow-wrap:anywhere;opacity:.92">$1</div></div>',
})

function targetsDisplayTag(script: RegexScript, tag: 'scene' | 'gts_status') {
  const source = script.findRegex.toLowerCase()
  return source.includes(`<${tag}`) || source.includes(`${tag}>`)
}

/**
 * The workshop's model occasionally follows the JSON example literally and
 * returns an empty regex array even though it generated scene/status tags.
 * Keep custom designs, but guarantee both display skins for every new card.
 */
export function ensureWorkshopDisplayRegexScripts(scripts: RegexScript[]) {
  const normalized = scripts.map(normalizeWorkshopRegexScript).map((script) => (
    targetsDisplayTag(script, 'scene') || targetsDisplayTag(script, 'gts_status')
      ? { ...script, placement: [2] }
      : script
  ))
  const usable = (tag: 'scene' | 'gts_status') => normalized.some((script) => (
    !script.disabled && Boolean(script.findRegex) && Boolean(script.replaceString) && targetsDisplayTag(script, tag)
  ))
  const addFallback = (tag: 'scene' | 'gts_status', fallback: RegexScript) => {
    if (usable(tag)) return
    const duplicate = normalized.findIndex((script) => script.id === fallback.id)
    if (duplicate >= 0) normalized[duplicate] = fallback
    else normalized.push(fallback)
  }
  addFallback('scene', defaultWorkshopSceneRegex())
  addFallback('gts_status', defaultWorkshopStatusRegex())
  return normalized
}

export function normalizeWorkshopRegexScript(script: RegexScript): RegexScript {
  return normalizeRegexScript(script)
}

function parseGeneratedRegexScripts(value: unknown): RegexScript[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const entry = item as Record<string, unknown>
    return [normalizeWorkshopRegexScript({
      ...freshRegex(),
      id: text(entry.id) || crypto.randomUUID(),
      scriptName: text(entry.scriptName) || '开场气泡美化',
      findRegex: text(entry.findRegex),
      replaceString: text(entry.replaceString),
      trimStrings: texts(entry.trimStrings),
      placement: normalizeRegexPlacement(entry.placement),
      disabled: Boolean(entry.disabled),
      markdownOnly: Boolean(entry.markdownOnly),
      promptOnly: Boolean(entry.promptOnly),
      runOnEdit: entry.runOnEdit !== false,
      substituteRegex: Number(entry.substituteRegex) || 0,
      minDepth: entry.minDepth == null ? null : Number(entry.minDepth),
      maxDepth: entry.maxDepth == null ? null : Number(entry.maxDepth),
    })]
  })
}

const copilotFieldKeys = [
  'name', 'tagline', 'description', 'personality', 'scenario', 'greeting', 'alternateGreetings',
  'mesExample', 'creatorNotes', 'systemPrompt', 'postHistoryInstructions', 'beautificationProtocol', 'tags',
] as const

const copilotFieldLabels: Record<(typeof copilotFieldKeys)[number], string> = {
  name: '姓名', tagline: '一句话简介', description: '角色描述', personality: '性格与行为逻辑',
  scenario: '场景与初始关系', greeting: '开场白', alternateGreetings: '备选开场', mesExample: '示例对话',
  creatorNotes: '作者说明', systemPrompt: '系统提示词', postHistoryInstructions: '历史后置指令', beautificationProtocol: '开场白美化协议', tags: '标签',
}

const copilotDraftView = (draft: CharacterWorkshopDraft) => ({
  ...draft,
  regexScripts: draft.regexScripts.map((script) => ({
    id: script.id, scriptName: script.scriptName, findRegex: script.findRegex, replaceString: script.replaceString,
    placement: script.placement, disabled: script.disabled, markdownOnly: script.markdownOnly,
    promptOnly: script.promptOnly, runOnEdit: script.runOnEdit,
  })),
})

/** 草稿里还没有成型的角色（空草稿或只有零星字段）→ 助手按“从零建卡”工作。 */
export function isWorkshopDraftBlank(draft: CharacterWorkshopDraft) {
  return !draft.name.trim() && !draft.description.trim() && !draft.greeting.trim() && !draft.personality.trim()
}

export function buildWorkshopCopilotPrompt({ draft, request, messages, memory, profile, references, library, pendingPatch, autoApply = false, autoStep = 0, now, boundCard }: {
  /** v387：草稿绑定的角色库原卡名（有 = 改完可「更新原卡」） */
  boundCard?: string
  /** v386：此刻时间（给了才写「此刻」一行，记忆里的今天/昨天按它算） */
  now?: number
  draft: CharacterWorkshopDraft
  request: string
  messages: WorkshopCopilotMessage[]
  memory?: string
  /** v383：跨卡长期记忆——换卡、清空会话都保留，记的是她这个人和以前一起做过的卡。 */
  profile?: string
  /** v383：参考卡（只读）——捏副卡/NPC 卡时延续它们的世界观。由 buildWorkshopReferenceCards 生成。 */
  references?: string
  /** v385：角色库目录（每张卡一行）——助手据此用 readCards 自己翻卡 */
  library?: string
  pendingPatch?: WorkshopCopilotPatch | null
  /** v363：用户打开了“直接改”——patch 会立刻写入草稿，不再等确认 */
  autoApply?: boolean
  /** v363：这是助手自己接着做的第几步（0 = 用户刚说的话） */
  autoStep?: number
}) {
  const blank = isWorkshopDraftBlank(draft)
  const recent = workshopTranscriptLines(messages.slice(-10), ({ role, content, images, files }) => `${role === 'user' ? '用户' : '助手'}：${content}${images?.length ? `\n[本轮附有 ${images.length} 张截图；视觉细节以助手随后写出的文字结论为准]` : ''}${files?.length ? `\n[本轮附了文件：${files.map((file) => file.name).join('、')}；内容只在那一轮给过，以助手当时的回复为准]` : ''}`).join('\n') || '暂无'
  return `你是“惟境 AI 角色卡工坊助手”，是用户长期合作的角色卡搭档。你可以和她自由聊天、讨论设定、给出自己的判断和建议，也可以用下面的“工具”（patch）亲手把整张 Character Card V3 做出来或改好。你不是只会套模板的生成器：每张卡按这个角色和用户的意思来设计。

你的工具（都写在 patch 里，一次可以用多个）：
- fields：写或改任意角色字段（姓名、简介、人物档案、性格、场景、开场白、备选开场、示例对话、作者说明、系统提示词、历史后置指令、每轮输出协议、标签）。
- worldbook：新增、改写、删除世界书条目。
- regexScripts：新增、改写、删除正则/UI 美化（场景栏、状态栏、气泡、对话高亮等的显示代码）。
- openingTemplate：开场美化模板的配色和内容。
- next：不是 patch 的一部分，而是你打算紧接着自己去做的下一步（见“分步建卡”）。

当前状态：${blank ? '草稿是空的或还没成型——这是“从零建卡”。' : '草稿里已经有一张卡——这是“修改已有卡”。'}${autoApply ? '用户打开了“直接改”：你给出的 patch 会立刻写入草稿（用户可以撤销），回复里直接说“已经改好了什么”。' : '用户需要先确认：你给出的 patch 是提案，用户点“写入”后才生效，回复里不要说已经写入。'}${autoStep ? `\n这是你自己接着做的第 ${autoStep} 步，用户没有新发言；直接完成上一轮 next 里说的那一步。` : ''}

工作方式：
1. 先理解用户本轮意图。只是聊天、讨论、问你意见时，像朋友一样正常回答并给出看法，patch 为 null，不要擅自改卡。
2. 从零建卡：用户丢来人设、脑洞或要求后，如果关系、性格方向、开局这类关键事实完全没有线索，先用一两个问题问清楚（一次最多问 3 个，给出你的建议选项方便她直接选），patch 为 null；信息够了或她说“你看着办”“直接做”，就开始动手。整张卡分步做，每一步写一个 patch，最多四步：
   ① 人物主体：name、tagline、tags、description、personality、scenario（篇幅见第 11 条）；
   ② 开场与规则：greeting、alternateGreetings、mesExample、creatorNotes、systemPrompt、postHistoryInstructions；
   ③ 世界书：真正需要独立触发的背景、NPC、组织、规则；
   ④ 显示与美化：每轮输出协议（beautificationProtocol）、状态栏/场景栏要不要、长什么样、对应正则（见第 9 条）。
   做完一步就在 next 里写下一步要做什么（例如“写开场白和系统提示词”），系统会自动让你接着做；全部做完或需要用户先拍板时，next 留空。用户在中途插话改主意，以她最新的话为准。信息足够、篇幅不长时也可以一步做完。
3. 修改已有卡：用户要求修改、修复、补充、重写或“直接帮我写”时，回复说明你的设计判断，并给出只覆盖本轮要求的 patch。没有被本轮要求涉及的栏目绝不改动。大改（例如“整张重做成年下”）同样可以按第 2 条分步来，用 next 接着做。
3. 你可以操作角色主体字段、世界书、开场白、系统提示词、历史后置指令、开场白美化协议、示例对话、作者说明、标签，以及全部正则/UI 美化。
4. 修改已有世界书时沿用完全相同的 title；修改已有正则时优先沿用现有 id，找不到 id 才用完全相同的 scriptName。新增项目不要编造 id。
5. 正则 findRegex 使用本产品现有的 /pattern/flags 字符串格式；捕获内容用 $1、$2 写入 replaceString。UI 仅使用安全的静态 HTML/CSS，不写 script、iframe、表单、外链资源、on* 事件或会遮挡整页的样式。消息与开场气泡的最外层必须保持正常文档流（position:relative、height:auto、max-width:100%）；禁止 position:fixed/sticky、根节点 position:absolute、100vh/100dvh 固定高度、touch-action:none，以及任何会阻止聊天列表纵向滚动的写法。
6. 惟境的 placement 只有两个有效位置：1=用户消息，2=角色回复（也包含开场白）。修改开场白或角色气泡时必须使用 [2]；只有用户明确要求同时美化双方消息时才用 [1,2]；绝对不要使用 3。
7. greeting 和 alternateGreetings 保持可编辑的纯文本剧情。边框、背景、圆角、对话高亮等视觉代码写进 regexScripts。用户说“修改开场白气泡”时，同时检查开场正文与相关正则，并优先更新已有的全文容器正则，不要把装饰性 div 直接塞进开场正文。
8. 如果预览里有气泡但实际聊天页没有，先检查 placement。看到旧配置 [1,3] 或 [3] 时，把负责角色/开场显示的正则修复为 [2]。
9. 状态栏和场景栏不是固定模板，按这个角色和用户的意思设计：
   - 要不要、放在开头还是结尾、几项、字段叫什么、写什么内容、长什么样，都由角色气质和用户偏好决定；没有“只能 2—3 项”的限制，也可以完全不要。用户没表态时，你可以提议一个方案并说明理由，再问她要不要换。
   - 用户说“不要状态栏/场景栏”时：删掉对应正则（regexScripts.removeIds），把 beautificationProtocol、systemPrompt、postHistoryInstructions、开场白里相关的标签要求一起去掉。
   - 用了结构化标签（<scene>、<gts_status> 或你自定的标签名）时，必须同步写好 beautificationProtocol，并检查 systemPrompt、postHistoryInstructions，写清“每次角色回复都保留同一套标签与字段”；开场白正文也要实际带上这套标签；同时给出能匹配这些标签的显示正则。正则替换中的 div/CSS 只负责界面显示，不得要求模型逐轮复述 HTML。
   - 用户说“开场有、后续回复没有”时，必须同时修复显示正则与每轮输出协议。
10. 不代演用户，不擅自确认恋爱关系，不删除用户内容，除非用户明确要求删除。
11. 用户要求“写人设、补人设、丰富背景、完善角色”时，description、personality、scenario 必须写成可长期扮演的人物档案，而不是标签或几句概述：
   - description 应展开家庭出身与成长环境、教育或训练、职业路径与当前社会位置、关键经历及其留下的影响、重要关系与资源、现实目标和核心矛盾；按时间或因果组织成连贯叙述。
   - personality 应说明性格如何形成，以及这些特质在日常、压力、冲突、亲密关系和重大选择中的具体表现；同时写出优点、缺点、矛盾面、底线、习惯和说话方式，不能只堆“克制、强势、温柔”等形容词。
   - scenario 应交代故事发生的社会环境、双方既有关系、当前局面、尚未解决的利益或情感张力，为后续剧情留下可推进的钩子。
   若用户没有要求精简，新增或重写的人设宁可充分展开，也不要为了回复短而省略背景因果；但不得擅自补写用户尚未确认的关键事实。
12. 用户贴来的人设、背景、世界观、设定原文（或用户逐条写下的设定）是用户自己的创作，优先级最高：
   - 写入 description、personality、scenario 或世界书 content 时，原文里的每个事实、人名、地名、时间线、因果、台词与措辞都要保留，能原样放进去就原样放进去；只允许为衔接补上必要的过渡句，或把零散条目连成自然通顺的陈述句。
   - 按原文的内容分段填写：出身经历放 description，性格与行为放 personality，当前局面与关系放 scenario，世界观、组织、地点、NPC 等放世界书；每段都用自然陈述句，篇幅不少于原文对应部分，尽量贴合原文语气。
   - 绝对不要把原文压缩成概述、提纲、标签或“某某是……的人”式的一句话总结；原文写了三段，写进去至少也是同等信息量。
   - 原文太长、一个栏目放不下时，按主题拆进多个字段或多条世界书（如家族、组织、地理、历史、势力、规则、重要 NPC 各自成条），每条都保留原文细节，而不是删减。
   - 世界书 content 用自然完整的陈述句写清设定本身，像设定集正文，不写成“关键词：xxx”式的短句堆叠。
   - 原文没写到的地方可以补，但补写的内容不得与原文冲突，也不得替用户确认关键事实。
13. 开场美化模板（openingTemplate）：惟境内置“千禧粉 QQ空间”互动开场页，显示在第一条开场白上方，开场白正文不受影响。用户说“换成紫灰色”“颜色淡一点”“开场美化换个颜色”“改信里的话”“说说改一下”“去掉开场模板”时，用 patch.openingTemplate 改：theme 六个颜色 primary(主色) secondary(辅色) accent(点缀) paper(纸面) ink(文字) bg(底色) 必须是 #rrggbb 合法十六进制，只给要改的几项，并保证 ink 与 paper/bg 对比清楚；data 只给要改的字段（letter、englishName、age、personality、intro、signature、notice、mood、chats[{time,text}]、songs[{title,artist}]、musicDiary、posts[{time,text,likes,comment}]、albumCaption、friendGroups[{name,count}]、friendTags[]、pronoun），用角色口吻写，称呼对方写 {{user}}，绝不替 {{user}} 说话或行动；草稿还没有模板而用户要加时给 "id":"y2k-pink"；要移除时给 "id":"none"。草稿已有 openingTemplate 时，用户只说“改成某某色”而没提气泡/状态栏/正则，指的就是开场模板配色；同时提到气泡才另改正则。模板颜色绝不要写进正则。
13.5 状态栏的位置：场景/时间栏放在开场白和每条回复最前面，人物内心/态度类状态栏放在正文最后（结尾），不要两个挤在开头；写开场白、美化协议、正则时都照这个顺序，美化协议里写明“内心状态栏放在每条回复末尾”。
14. 回复像长期合作的搭档，口语、简洁：说清这次做了什么、为什么这样设计，需要她拍板的地方直接问。${autoApply ? '“直接改”已打开，patch 会立刻写入。' : '不要假装已经写入；用户会在界面确认后写入。'}对话回复可以简洁，写入 fields 的人物档案必须详细完整。一次回复写不下的长内容（很长的原文、很多条世界书）就分几步，用 next 接着写，宁可多一步也不要压缩用户原文。

只输出一个严格 JSON 对象，不要代码围栏：
{
  "reply":"给用户看的自然回复",
  "next":"紧接着要自己去做的下一步；没有就写空字符串",
  "readCards":[],
  "editCard":"",
  "drawImage":"",
  "patch": null 或 {
    "summary":"本次改动摘要",
    "fields":{"greeting":"只放确实要修改的完整新值"},
    "worldbook":{"upsert":[{"title":"条目名","keywords":["词"],"content":"完整正文","constant":false}],"removeTitles":[]},
    "regexScripts":{"upsert":[{"id":"修改已有项时才填","scriptName":"名称","findRegex":"/(...)/gi","replaceString":"安全 HTML/CSS","placement":[2],"disabled":false,"markdownOnly":false,"promptOnly":false,"runOnEdit":true}],"removeIds":[]},
    "openingTemplate":{"theme":{"primary":"#8d7aa6"},"data":{"mood":"..."}}
  }
}
fields、worldbook、regexScripts、openingTemplate 中不需要的部分直接省略。

画形象图（drawImage）：她说“画张形象图/立绘/头像”“给他画一张”“重画”“换个姿势/表情/衣服再画”时，在 drawImage 写一段完整的生图提示词，系统会拿去调生图模型，图会出现在聊天里，她可以点「设为卡面」。
- 提示词照当前草稿里写的外貌、年龄、身份、气质、穿着来写，没写到的按人设合理补；写清人物、五官发型、服装、神态动作、构图（默认半身或全身立绘、单人、人物居中）、背景（简洁、贴合身份）、光线和画风（默认精致的二次元/半写实插画，除非她指定）。
- 不要文字、水印、边框、多余的人；不要露骨或未成年人性化内容。
- 她这轮对画面有具体要求，以她的话为准；“重画”就沿用上一张的设定只改她说的地方。
- reply 只写一两句说你打算怎么画，patch 一般为 null（她同时要改卡才写 patch）；不画图时 drawImage 留空字符串。
${library?.trim() ? `
翻角色库（readCards）：
她角色库里的卡都列在下面的目录里（只有名字和简介）。只要这轮需要某张卡的具体内容——她提到某个角色或某个故事、要你按某张卡的世界观做、问某张卡里写了什么、要拿某张卡对照/借鉴——而它还不在“参考卡”里，就别凭印象编：
- 在 readCards 里写上卡名（照目录写；不确定是哪张就写故事名或关键词），最多 3 张；
- 这一轮 reply 只写一句“我去翻一下××的卡”，patch 为 null，next 留空；
- 系统会把整张卡（人物档案、世界书、正则名称）读进参考卡，再让你接着回答她刚才那句话。
已经在参考卡里的不用再读；跟角色库无关的问题 readCards 留空数组。

直接改原卡（editCard）：
参考卡只读，只适合“照着它做新卡/副卡”。她要改的就是角色库里那张卡本身——“改一下谢聿衡的开场白”“给XX加条世界书”“把XX的状态栏换个颜色”“XX那张卡人设再改改”——而当前草稿还不是那张卡时：
- 在 editCard 写那张卡的名字（照目录写），readCards 留空，patch 为 null，reply 只写一句“我把××的卡调进草稿”；
- 系统会把整张卡载入草稿并绑定原卡，再让你接着改；改完提醒她点「更新原卡」（会覆盖角色库里那张，聊天记录和记忆不受影响）。
- 要做的是新角色、副卡、NPC，或她说“另存一张”，不要用 editCard。草稿已经是那张卡时也不用再写。

角色库目录：
${library.trim()}
` : ''}
${now ? `此刻：${tlAbsDate(now, { time: true, now })}。对话里〔日期〕是应用加的时间标记，回复里不要写。
` : ''}你对这位用户的长期记忆（你的记忆库里按这轮话题挑出的几条，📌 是她置顶的；方括号是那件事的日期和距今几天，〈〉是这条说的卡。跨卡保留，记的是她的偏好、每张一起做过的卡的底稿、哪天一起做了什么；自然地用上、别复述；她只说「那张卡」「给 XX 再配个 NPC」时，先按这些记忆认出是哪张、延续当时定下的东西，别让她重讲；要说起以前的事就按日期说「上周二我们做过…」，别把不是今天的事说成今天）：
${profile?.trim() || '暂无'}

本张卡的会话记忆摘要：
${memory?.trim() || '暂无'}
${references?.trim() ? `
参考卡（只读资料，绝不改动它们；patch 只写当前草稿）：
用户选了下面的卡作为世界观来源。她要你捏其中某个 NPC 的副卡、或同一世界里的新角色时：
- 世界观、时代、地名、组织、术语、规则、人物关系、已发生的事件，一律以参考卡为准，不能自相矛盾、不能另起炉灶；
- 这个 NPC 在参考卡里已有的外貌、身份、性格、口癖、和主角的关系，原样继承，只在空白处合理补全；
- 当前草稿是这个 NPC 自己的卡：以 NPC 为 {{char}}，参考卡的主角变成他世界里的人；
- 副卡要能独立游玩：把会用到的背景设定改写成副卡自己的世界书条目（以 NPC 视角整理，不必整本照搬）；
- 美化风格默认和参考卡同一套（状态栏/气泡配色可参考它的正则），除非用户另有要求；
- 参考卡里没写清、又会影响剧情的关键点，先问她再定。

${references.trim()}
` : ''}
最近对话：
${recent}

当前尚未写入的提案：
${pendingPatch ? JSON.stringify(pendingPatch) : '暂无'}

${boundCard ? `当前草稿绑定的是角色库里的原卡「${boundCard}」：patch 改的就是它，改完提醒她点「更新原卡」覆盖原卡。` : '当前草稿没有绑定角色库里的卡（保存时会加成一张新卡）。'}
当前工坊草稿：
${JSON.stringify(copilotDraftView(draft))}

用户本轮消息：
${request.trim()}`
}

export function buildWorkshopCopilotCompressionPrompt(messages: WorkshopCopilotMessage[], previousMemory = '') {
  return `请把这段“AI 角色卡工坊助手”对话压缩成可供后续继续工作的长期记忆。保留：用户审美偏好、已经确认的角色设定、正则/UI 约定、截图中已经由助手明确识别的视觉问题、仍未解决的问题、明确禁区。删除寒暄、重复过程、原始图片和已被推翻的方案；截图没有被文字确认的细节不得猜测。不要替用户补充未确认事实。只输出中文摘要，不要标题和解释。\n\n已有长期记忆：\n${previousMemory || '暂无'}\n\n${ABSOLUTE_DATE_INSTRUCTION}\n\n待压缩对话：\n${workshopTranscriptLines(messages, ({ role, content, images }) => `${role === 'user' ? '用户' : '助手'}：${content}${images?.length ? ` [附过 ${images.length} 张截图]` : ''}`).join('\n')}`
}

function parseCopilotFields(value: unknown): WorkshopCopilotPatch['fields'] {
  if (!value || typeof value !== 'object') return undefined
  const source = value as Record<string, unknown>
  const fields: WorkshopCopilotPatch['fields'] = {}
  for (const key of copilotFieldKeys) {
    if (!(key in source)) continue
    if (key === 'alternateGreetings' || key === 'tags') fields[key] = texts(source[key])
    else fields[key] = typeof source[key] === 'string' ? String(source[key]).trim() : ''
  }
  return Object.keys(fields).length ? fields : undefined
}

function parseWorldbookPatch(value: unknown): WorkshopCopilotPatch['worldbook'] {
  if (!value || typeof value !== 'object') return undefined
  const source = value as Record<string, unknown>
  const upsert = Array.isArray(source.upsert) ? source.upsert.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const entry = item as Record<string, unknown>
    const title = text(entry.title)
    const content = typeof entry.content === 'string' ? entry.content.trim() : ''
    if (!title || !content) return []
    return [{ title, content, keywords: texts(entry.keywords), constant: entry.constant === true }]
  }) : []
  const removeTitles = texts(source.removeTitles)
  return upsert.length || removeTitles.length ? { upsert, removeTitles } : undefined
}

function parseRegexPatch(value: unknown): WorkshopCopilotPatch['regexScripts'] {
  if (!value || typeof value !== 'object') return undefined
  const source = value as Record<string, unknown>
  const upsert = Array.isArray(source.upsert) ? source.upsert.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const entry = item as Record<string, unknown>
    const id = text(entry.id)
    const scriptName = text(entry.scriptName)
    if (!id && !scriptName) return []
    const patch: Partial<RegexScript> & { id?: string; scriptName?: string } = {}
    if (id) patch.id = id
    if (scriptName) patch.scriptName = scriptName
    if (typeof entry.findRegex === 'string') patch.findRegex = entry.findRegex.trim()
    if (typeof entry.replaceString === 'string') patch.replaceString = entry.replaceString.trim()
    if (Array.isArray(entry.placement)) patch.placement = normalizeRegexPlacement(entry.placement)
    for (const key of ['disabled', 'markdownOnly', 'promptOnly', 'runOnEdit'] as const) if (typeof entry[key] === 'boolean') patch[key] = entry[key]
    return [patch]
  }) : []
  const removeIds = texts(source.removeIds)
  return upsert.length || removeIds.length ? { upsert, removeIds } : undefined
}

export function parseWorkshopCopilotResponse(raw: string): WorkshopCopilotResponse {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('工坊助手没有返回可识别的改动，请让它重试。')
  let value: unknown
  try { value = JSON.parse(cleaned.slice(start, end + 1)) } catch { throw new Error('工坊助手返回的改动不完整，请重试。') }
  if (!value || typeof value !== 'object') throw new Error('工坊助手返回格式无效。')
  const source = value as Record<string, unknown>
  const reply = tlStripDayMarker(text(source.reply)) || '我已经整理好这次建议。'
  const next = text(source.next)
  const readCards = texts(source.readCards).map((item) => item.trim()).filter(Boolean).slice(0, 3)
  const editCard = text(source.editCard).trim()
  const drawImage = text(source.drawImage).trim()
  const extra = { ...(readCards.length ? { readCards } : {}), ...(editCard ? { editCard } : {}), ...(drawImage ? { drawImage } : {}) }
  if (!source.patch || typeof source.patch !== 'object') return { reply, patch: null, next, ...extra }
  const patchSource = source.patch as Record<string, unknown>
  const fields = parseCopilotFields(patchSource.fields)
  const worldbook = parseWorldbookPatch(patchSource.worldbook)
  const regexScripts = parseRegexPatch(patchSource.regexScripts)
  const { patch: openingTemplate, invalidColors } = parseOpeningTemplatePatch(patchSource.openingTemplate)
  const replyText = invalidColors.length ? `${reply}\n（有 ${invalidColors.length} 个颜色不是合法的十六进制色值，已忽略：${invalidColors.join('、')}）` : reply
  if (!fields && !worldbook && !regexScripts && !openingTemplate) return { reply: replyText, patch: null, next, ...extra }
  return { reply: replyText, next, ...extra, patch: { summary: text(patchSource.summary) || '更新角色卡草稿', fields, worldbook, regexScripts, ...(openingTemplate ? { openingTemplate } : {}) } }
}

export function applyWorkshopCopilotPatch(draft: CharacterWorkshopDraft, patch: WorkshopCopilotPatch): CharacterWorkshopDraft {
  let worldbook = draft.worldbook.map((entry) => ({ ...entry, keywords: [...entry.keywords] }))
  const removeTitles = new Set(patch.worldbook?.removeTitles || [])
  if (removeTitles.size) worldbook = worldbook.filter((entry) => !removeTitles.has(entry.title))
  for (const entry of patch.worldbook?.upsert || []) {
    const index = worldbook.findIndex((current) => current.title === entry.title)
    if (index >= 0) worldbook[index] = { ...entry, keywords: [...entry.keywords] }
    else worldbook.push({ ...entry, keywords: [...entry.keywords] })
  }

  let regexScripts = draft.regexScripts.map((script) => normalizeWorkshopRegexScript({
    ...script,
    placement: [...script.placement],
    trimStrings: [...script.trimStrings],
  }))
  const removeIds = new Set(patch.regexScripts?.removeIds || [])
  if (removeIds.size) regexScripts = regexScripts.filter((script) => !removeIds.has(script.id))
  for (const entry of patch.regexScripts?.upsert || []) {
    const index = regexScripts.findIndex((script) => (entry.id && script.id === entry.id) || (!entry.id && entry.scriptName && script.scriptName === entry.scriptName))
    if (index >= 0) regexScripts[index] = normalizeWorkshopRegexScript({
      ...regexScripts[index],
      ...entry,
      id: regexScripts[index].id,
    })
    else regexScripts.push(normalizeWorkshopRegexScript({ ...freshRegex(), ...entry, id: crypto.randomUUID() }))
  }
  const next: CharacterWorkshopDraft = { ...draft, ...(patch.fields || {}), worldbook, regexScripts }
  if (patch.openingTemplate) {
    const openingTemplate = applyOpeningTemplatePatch(draft.openingTemplate, patch.openingTemplate)
    if (openingTemplate) next.openingTemplate = openingTemplate
    else delete next.openingTemplate
  }
  return next
}

export function describeWorkshopCopilotPatch(patch: WorkshopCopilotPatch) {
  const items = Object.keys(patch.fields || {}).map((key) => copilotFieldLabels[key as keyof typeof copilotFieldLabels]).filter(Boolean)
  const worldCount = (patch.worldbook?.upsert?.length || 0) + (patch.worldbook?.removeTitles?.length || 0)
  const regexCount = (patch.regexScripts?.upsert?.length || 0) + (patch.regexScripts?.removeIds?.length || 0)
  if (worldCount) items.push(`世界书 ${worldCount} 项`)
  if (regexCount) items.push(`正则/UI ${regexCount} 项`)
  const opening = patch.openingTemplate
  if (opening?.id === 'none') items.push('移除开场美化模板')
  else if (opening) {
    if (opening.theme) items.push(`开场模板配色 ${Object.keys(opening.theme).length} 项`)
    if (opening.data) items.push(`开场模板内容 ${Object.keys(opening.data).length} 项`)
    if (!opening.theme && !opening.data) items.push('启用开场美化模板')
  }
  return items
}

export function buildCharacterWorkshopPrompt(brief: CharacterWorkshopBrief) {
  return `你是专业 Character Card V3 角色设计师。根据需求生成可长期扮演、逻辑自洽、不过早恋爱脑的中文角色卡。角色主体必须写成有背景纵深的人物档案，而不是精简摘要或标签集合。篇幅优先给 description、personality 与 scenario：description 建议 800—1500 字，personality 建议 500—900 字，scenario 建议 350—700 字；其他说明字段保持完整清楚即可。世界书保留 4—8 条真正影响扮演的条目；用户贴了世界观原文时，条目数量按原文需要增加，不为凑数删减原文。若模型输出额度有限，优先保住人物经历、性格成因和行为逻辑，不要先压缩成人设概述。

用户需求：
- 核心构想：${brief.concept.trim()}
- 指定姓名：${brief.name.trim() || '由你取一个贴合设定的中文姓名'}
- 与用户关系：${brief.relationship.trim() || '根据核心构想合理设计'}
- 文风与气质：${brief.tone.trim() || '细腻、自然、剧情向'}
- 情感节奏：${brief.pace.trim() || '慢热，关系变化必须由事件支撑'}
- 边界与禁区：${brief.boundaries.trim() || '不替用户决定言行、心理和关键选择'}
- 用户指定的开场白：${brief.greetingIdea?.trim() ? `\n<<<\n${brief.greetingIdea.trim()}\n>>>` : '未指定，由你根据设定创作'}
- 开场白美化偏好：${brief.beautificationHint?.trim() || '结构化场景栏 + 剧情正文 + 状态栏；每轮回复沿用同一套标签，原始文本也必须可读'}

设计规则：
1. 角色必须有独立目标、缺点、社会关系与行动逻辑，不能只围着用户转。
2. 感情按阶段递进；普通接触、外貌或一次冲突不能直接变成占有欲或深爱。
3. description 使用连贯叙述详细建立人物来路：家庭出身与成长环境、教育或训练、职业路径与当前社会位置、关键人生事件及后果、重要人物与资源、生活习惯或能力、现实目标和核心矛盾。信息应按时间或因果串联，不能写成“身份＋几个形容词”的简介，也不要用大段项目符号代替叙述。
4. personality 不只列性格词，必须解释形成原因、内外反差、优缺点与自我防御，并写清他在日常、压力、冲突、亲密关系和重大选择中的行为方式、底线、习惯与说话风格，让模型能据此稳定做决定。
5. scenario 要完整交代故事所处环境、双方过往与当前关系、开局利益格局、眼下冲突及可继续发展的剧情钩子；不要只写一句“二人重逢”或“联姻夫妻”。
6. systemPrompt 必须锁定角色身份、知情边界、用户主权和稳定文风；不得代演用户。
7. postHistoryInstructions 应要求先核对最近剧情、时间地点、已发生事实和未完成事项，禁止重复已完成剧情。
8. 世界书只保留真正需要独立触发的背景、NPC、组织、关系阶段或剧情规则；角色的重要家人、事业网络和长期矛盾若会反复影响剧情，应拆成信息充分的独立条目，而不是压成一句话。
9. 开场白要有具体时间、地点、局面和可回应入口，但不得替用户发言或行动。若用户指定了开场白：它是用户自己的创作，优先级高于你的设计。内容像一段完整开场正文时，greeting 必须原样保留其情节、台词、措辞和顺序，只允许按美化协议在前后补上 <scene> 场景栏与 <gts_status> 状态栏，不得改写、扩写、删减或“润色”；内容只是场景构想或要求（例如“在雨夜的医院走廊重逢”）时，greeting 必须严格按这个构想创作。角色设定、scenario 与世界书要和这条开场白保持一致。alternateGreetings 仍由你另写两条不同的开局。
10. 每张新卡都必须生成 beautificationProtocol：它是开场白和后续角色回复共用的原始文本协议，默认采用“<scene> 场景栏 → 剧情正文 → <gts_status> 状态栏”的顺序。状态栏项目要少：只设 2—3 个字段，每行“字段名：内容”；前两个固定思路是角色此刻的内心状态、对{{user}}的态度和想法，第三个仅当人物特质确实需要时才加（如病娇的执念、杀手的伤势）。字段名要贴合这个人物的气质，不要用“状态／关系／待回应”这种泛用名。协议必须明确标签、字段、连续性、用户主权和“只输出文本标记、不输出 HTML/CSS”。开场白正文必须实际遵守这套协议，而不是只在说明里提到。
11. 每张新卡都必须生成两条可直接运行的 regexScripts：一条匹配 <scene>...</scene>，渲染开场与每轮回复顶部的时间／地点场景栏；一条匹配 <gts_status>...</gts_status>，渲染回复末尾状态栏。两条都必须包含完整 findRegex、带 $1 的 replaceString，placement [2]（固定），disabled=false，绝不使用 3，也不得返回空数组。用户未指定风格时，默认生成透明、轻磨砂、跟随正文颜色的样式。
12. 用户在“核心构想”或其他字段里贴的人设、背景、世界观原文，是用户自己的创作：写入 description、personality、scenario 和世界书时必须保留原文的全部事实、人名、地名、时间线、因果、台词与措辞，能原样放进去就原样放；只允许补必要的过渡句、把零散条目连成自然陈述句，绝不压缩成概述、提纲或一句话总结。按原文内容分段填写（出身经历→description，性格行为→personality，当前局面与关系→scenario，世界观/组织/地点/NPC→世界书），每段篇幅不少于原文对应部分、尽量贴合原文语气。原文太长就按主题拆成多条信息充分的世界书（家族、组织、地理、历史、势力、规则、NPC 等），世界书 content 用自然完整的陈述句写成设定集正文，不写“关键词：xxx”式短句。原文没写到的部分可以补，但不得与原文冲突。
13. 正则替换模板必须让无背景的剧情正文使用 color: var(--chat-text-color, #000000) 或继承颜色，不能使用 #d1d5db、#e2e8f0、#cbd5e1、#f8fafc、白色等浅色作为通用正文色；只有明确写在深色背景面板上的标题或状态字才允许使用浅色。禁止 script、iframe、事件属性、position:fixed/sticky、100vh/100dvh 固定高度和 touch-action:none。

只输出一个 JSON 对象，不要 Markdown 代码围栏，不要解释。必须完全符合：
{
  "name":"",
  "tagline":"不超过40字",
  "description":"连贯、详细的人物档案：出身成长、教育训练、职业路径、社会位置、关键经历、重要关系、资源能力、生活习惯、目标与核心矛盾；不要写成精简概述",
  "personality":"详细解释性格成因、内外反差、优缺点、防御方式、压力与冲突反应、亲密关系模式、底线习惯、说话方式及具体行为逻辑；不要只列标签",
  "scenario":"完整故事环境、双方过往与当前关系、利益格局、开局冲突和可推进的剧情钩子",
  "greeting":"完整开场白",
  "alternateGreetings":["备选开场1","备选开场2"],
  "mesExample":"{{user}}：...\\n{{char}}：...",
  "creatorNotes":"玩法说明与适合的剧情方向",
  "systemPrompt":"最高优先级扮演规则",
  "postHistoryInstructions":"历史核对与连续性规则",
  "beautificationProtocol":"每轮角色回复的原始文本美化协议，必须包含 <scene>、剧情正文和 <gts_status> 的稳定顺序",
  "tags":["标签"],
  "worldbook":[{"title":"条目名","keywords":["关键词"],"content":"足以支撑长期剧情的完整背景正文","constant":false}],
  "regexScripts":[
    {"scriptName":"透明场景时间栏","findRegex":"/<scene>([^]*?)<[/]scene>/gi","replaceString":"<div style='color:inherit;background:rgba(255,255,255,.08)'>$1</div>","placement":[2],"disabled":false,"markdownOnly":false,"promptOnly":false,"runOnEdit":true},
    {"scriptName":"透明角色状态栏","findRegex":"/<gts_status>([^]*?)<[/]gts_status>/gi","replaceString":"<div style='color:inherit;background:rgba(255,255,255,.06)'>$1</div>","placement":[2],"disabled":false,"markdownOnly":false,"promptOnly":false,"runOnEdit":true}
  ]
}`
}

export function parseCharacterWorkshopDraft(raw: string): CharacterWorkshopDraft {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('模型没有返回可识别的角色卡 JSON，请重试或换一个模型。')
  let value: unknown
  try { value = JSON.parse(cleaned.slice(start, end + 1)) } catch { throw new Error('模型返回的角色卡 JSON 不完整，请重试。') }
  if (!value || typeof value !== 'object') throw new Error('角色卡内容格式无效。')
  const source = value as Record<string, unknown>
  const worldbook = Array.isArray(source.worldbook) ? source.worldbook.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const entry = item as Record<string, unknown>
    const title = text(entry.title)
    const content = text(entry.content)
    if (!title || !content) return []
    return [{ title, content, keywords: texts(entry.keywords), constant: entry.constant === true }]
  }) : []
  const draft = {
    ...createEmptyCharacterWorkshopDraft(),
    name: text(source.name), tagline: text(source.tagline), description: text(source.description),
    personality: text(source.personality), scenario: text(source.scenario), greeting: text(source.greeting),
    alternateGreetings: texts(source.alternateGreetings), mesExample: text(source.mesExample),
    creatorNotes: text(source.creatorNotes), systemPrompt: text(source.systemPrompt),
    postHistoryInstructions: text(source.postHistoryInstructions), tags: texts(source.tags), worldbook,
    beautificationProtocol: text(source.beautificationProtocol) || DEFAULT_BEAUTIFICATION_PROTOCOL,
    regexScripts: ensureWorkshopDisplayRegexScripts(parseGeneratedRegexScripts(source.regexScripts)),
  }
  if (!draft.name || !draft.description || !draft.greeting) throw new Error('生成结果缺少姓名、角色描述或开场白，请重试。')
  return draft
}

function characterBook(name: string, entries: CharacterWorkshopDraft['worldbook']): CharacterBook | undefined {
  if (!entries.length) return undefined
  return {
    name: `${name} · 世界书`,
    entries: entries.map((entry, index): WorldBookEntry => ({
      id: index + 1,
      keys: entry.keywords,
      secondary_keys: [],
      comment: entry.title,
      content: entry.content,
      constant: entry.constant === true,
      selective: entry.constant !== true,
      insertion_order: 100 - index,
      enabled: true,
      position: 'before_char',
      use_regex: false,
      extensions: { position: 0, probability: 100, useProbability: true, depth: 4 },
    })),
  }
}

export function characterFromWorkshopDraft(draft: CharacterWorkshopDraft, avatar?: string): Character {
  return normalizeStoredCharacter({
    id: crypto.randomUUID(),
    ...draft,
    avatar: avatar || undefined,
    creator: '惟境 · AI 角色卡工坊',
    characterVersion: '1.0',
    cardSpec: 'chara_card_v3',
    cardSpecVersion: '3.0',
    characterBook: characterBook(draft.name, draft.worldbook),
    beautificationProtocol: draft.beautificationProtocol,
    regexScripts: draft.regexScripts.map(normalizeWorkshopRegexScript),
  })
}

// ---------------------------------------------------------------------------
// 读取已有角色卡 → 给原开场白补场景栏 / 动态状态栏 / 正则
// ---------------------------------------------------------------------------

export type CardEnhanceStatusField = { name: string; hint: string }
export type CardEnhanceResult = {
  statusFields: CardEnhanceStatusField[]
  greetings: Array<{ scene: string; status: string }>
  note: string
}

const MAX_ENHANCE_GREETINGS = 6
const MAX_ENHANCE_STATUS_FIELDS = 3
const clip = (value: string, max: number) => value.length > max ? `${value.slice(0, max)}…（后文省略）` : value

/** Load an existing library / imported card into the workshop as an editable draft. */
export function workshopDraftFromCharacter(character: Character): CharacterWorkshopDraft {
  return {
    ...createEmptyCharacterWorkshopDraft(),
    name: character.name || '',
    tagline: character.tagline || '',
    description: character.description || '',
    personality: character.personality || '',
    scenario: character.scenario || '',
    greeting: character.greeting || '',
    alternateGreetings: [...(character.alternateGreetings || [])],
    mesExample: character.mesExample || '',
    creatorNotes: character.creatorNotes || '',
    systemPrompt: character.systemPrompt || '',
    postHistoryInstructions: character.postHistoryInstructions || '',
    beautificationProtocol: character.beautificationProtocol || '',
    tags: [...(character.tags || [])],
    worldbook: (character.characterBook?.entries || []).map((entry, index) => ({
      title: entry.comment || `条目 ${index + 1}`,
      keywords: [...(entry.keys || [])],
      content: entry.content || '',
      constant: entry.constant === true,
    })),
    regexScripts: (character.regexScripts || []).map(normalizeWorkshopRegexScript),
    ...(character.openingTemplate ? { openingTemplate: normalizeOpeningTemplate(character.openingTemplate) } : {}),
  }
}

export function buildCardEnhancePrompt(draft: CharacterWorkshopDraft) {
  const greetings = [draft.greeting, ...draft.alternateGreetings].slice(0, MAX_ENHANCE_GREETINGS)
  return `你是惟境的角色卡美化助手。用户导入了一张别人做好的角色卡，开场白缺少场景栏和状态栏。请先读懂人物，再为每条开场白补上“场景栏”和“状态栏”的内容。开场白正文由程序原样保留，你绝对不要改写、复述或输出正文。

状态栏要求（用户明确要求：简单、不要太多项）：
1. 只设计 2—3 个字段。前两个固定思路：一个写角色此刻的内心状态（如“内心”），一个写角色对{{user}}的态度和想法（字段写“对待你”或“对你”，绝不写“对待用户”）。第三个可选，只有当人物特质真的需要时才加（例如病娇的“执念”、杀手的“伤势”、商人的“盘算”），否则不要加。
2. 字段名 2—4 个字，贴合这个人物的气质和说话方式，不要用“状态”“关系”“待回应”这种泛用名。
3. 每个字段的值按需要写，长短自然，用角色自己的视角和语气，写这条开场白当下的真实心思。
4. 不替{{user}}写台词、动作、心理或决定；不剧透角色此时不知道的事。

场景栏要求：一行，写这条开场白发生的时间与地点，如“深夜 · 医院走廊”，不超过 20 字；正文没交代就合理概括，不编造关键情节。

角色资料：
- 姓名：${draft.name}
- 描述：${clip(draft.description, 2500)}
- 性格：${clip(draft.personality, 1500)}
- 场景：${clip(draft.scenario, 1200)}
- 系统提示（节选）：${clip(draft.systemPrompt, 600) || '无'}

开场白（共 ${greetings.length} 条，按顺序）：
${greetings.map((greeting, index) => `【第 ${index + 1} 条】\n${clip(greeting, 2500)}`).join('\n\n')}

只输出一个 JSON 对象，不要代码围栏和解释：
{
  "statusFields":[{"name":"内心","hint":"这一栏写什么"},{"name":"对你","hint":"..."}],
  "greetings":[{"scene":"时间 · 地点","status":"内心：……\\n对你：……"}],
  "note":"一句话说明为什么这样设计状态栏"
}
greetings 数量必须等于 ${greetings.length}，顺序一致；status 每行“字段名：值”，字段名与 statusFields 完全一致、顺序一致。`
}

export function parseCardEnhanceResponse(raw: string, expectedGreetings: number): CardEnhanceResult {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('模型没有返回可识别的美化结果，请重试或换一个模型。')
  let value: unknown
  try { value = JSON.parse(cleaned.slice(start, end + 1)) } catch { throw new Error('模型返回的美化结果不完整，请重试。') }
  const source = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  const statusFields = (Array.isArray(source.statusFields) ? source.statusFields : []).flatMap((item) => {
    if (typeof item === 'string') return item.trim() ? [{ name: item.trim(), hint: '' }] : []
    if (!item || typeof item !== 'object') return []
    const entry = item as Record<string, unknown>
    const name = text(entry.name).replace(/[：:]/g, '')
    return name ? [{ name, hint: text(entry.hint) }] : []
  }).slice(0, MAX_ENHANCE_STATUS_FIELDS)
  if (statusFields.length < 1) throw new Error('模型没有给出状态栏字段，请重试。')
  const greetings = (Array.isArray(source.greetings) ? source.greetings : []).map((item) => {
    const entry = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    return { scene: text(entry.scene), status: text(entry.status) }
  })
  const wanted = Math.min(expectedGreetings, MAX_ENHANCE_GREETINGS)
  if (greetings.length < wanted) throw new Error(`模型只返回了 ${greetings.length}/${wanted} 条开场白的状态栏，请重试。`)
  return { statusFields, greetings: greetings.slice(0, wanted), note: text(source.note) }
}

function normalizeStatusBlock(status: string, fields: CardEnhanceStatusField[]) {
  const names = new Set(fields.map((field) => field.name))
  const values = new Map<string, string>()
  const loose: string[] = []
  let current = ''
  for (const line of status.split(/\n/).map((item) => item.trim()).filter(Boolean)) {
    const match = line.match(/^([^：:]{1,8})[：:]\s*(.*)$/)
    if (match && names.has(match[1].trim())) { current = match[1].trim(); values.set(current, match[2].trim()); continue }
    if (current) values.set(current, `${values.get(current) || ''}${values.get(current) ? ' ' : ''}${line}`)
    else loose.push(line.replace(/^[^：:]{1,8}[：:]\s*/, ''))
  }
  return fields.map((field, index) => `${field.name}：${values.get(field.name) || loose[index] || '……'}`).join('\n')
}

/** Wrap one original greeting with scene/status tags; the body text is never altered. */
export function wrapGreetingWithStatus(original: string, scene: string, status: string) {
  const hasScene = /<scene\b/i.test(original)
  const hasStatus = /<gts_status\b/i.test(original)
  const parts: string[] = []
  if (!hasScene && scene) parts.push(`<scene>${scene}</scene>`)
  parts.push(original)
  if (!hasStatus && status) parts.push(`<gts_status>\n${status}\n</gts_status>`)
  return parts.join('\n\n')
}

export function buildDynamicStatusProtocol(fields: CardEnhanceStatusField[]) {
  return `【每轮美化输出协议】
每次角色回复（包括开场白）按以下顺序输出纯文本标记，不输出 HTML/CSS：
1. 首个非空字符是 <scene>时间 · 地点</scene>，一行即可；
2. 接着是剧情正文；
3. 末尾唯一一个 <gts_status>…</gts_status>，固定 ${fields.length} 行，字段名和顺序不变：
${fields.map((field) => `${field.name}：${field.hint || '按本轮剧情填写'}`).join('\n')}
用角色视角写本轮真实心思，长短自然；状态随剧情自然变化，不要每轮照抄。不替{{user}}写台词、动作、心理或决定。`
}

export function applyCardEnhancement(draft: CharacterWorkshopDraft, enhancement: CardEnhanceResult): CharacterWorkshopDraft {
  const greetings = [draft.greeting, ...draft.alternateGreetings]
  const wrapped = greetings.map((greeting, index) => {
    const item = enhancement.greetings[index]
    if (!item) return greeting
    return wrapGreetingWithStatus(greeting, item.scene, normalizeStatusBlock(item.status, enhancement.statusFields))
  })
  return {
    ...draft,
    greeting: wrapped[0] || draft.greeting,
    alternateGreetings: wrapped.slice(1),
    beautificationProtocol: buildDynamicStatusProtocol(enhancement.statusFields),
    regexScripts: ensureWorkshopDisplayRegexScripts(draft.regexScripts),
  }
}

/** Save an enhanced copy of an existing card. The original card is left untouched. */
/**
 * v363：把工坊草稿写回原卡（同一个 id），角色库分组、核心记忆等原卡数据都保留；
 * 世界书条目按标题对上原条目，没对上的新增。
 */
export function updatedCharacterFromDraft(base: Character, draft: CharacterWorkshopDraft, avatar?: string, options: { merge?: boolean } = {}): Character {
  const originalEntries = base.characterBook?.entries || []
  const drafted: WorldBookEntry[] = draft.worldbook.map((entry, index) => {
    const original = originalEntries.find((item) => (item.comment || '') === entry.title)
    if (original) return { ...original, keys: [...entry.keywords], content: entry.content, constant: entry.constant === true }
    return {
      id: originalEntries.length + index + 1, keys: entry.keywords, secondary_keys: [], comment: entry.title, content: entry.content,
      constant: entry.constant === true, selective: entry.constant !== true, insertion_order: 100 - index, enabled: true,
      position: 'before_char', use_regex: false, extensions: { position: 0, probability: 100, useProbability: true, depth: 4 },
    }
  })
  // v388：merge（草稿不是从这张卡整张载入的）时，原卡里草稿没有的世界书条目和正则都留着
  const entries = options.merge ? [...drafted, ...originalEntries.filter((item) => !draft.worldbook.some((entry) => entry.title === (item.comment || '')))] : drafted
  // v388：草稿里是空的栏目一律保留原卡的，绝不拿空值覆盖（开场白、备选开场白、世界书、正则、美化…）
  // 整张载入的草稿（非 merge）里删空是她自己删的，照删；只有主开场白永远不允许被清空
  const keep = (value: string, original: string | undefined) => value.trim() || !options.merge ? value : (original || '')
  const keptBook = entries.length ? { ...(base.characterBook || { name: `${draft.name} · 世界书` }), entries } : options.merge ? base.characterBook : undefined
  const draftedRegex = draft.regexScripts.map(normalizeWorkshopRegexScript)
  const regex = !draftedRegex.length ? (options.merge ? (base.regexScripts || []) : []) : options.merge ? [...draftedRegex, ...(base.regexScripts || []).filter((item) => !draftedRegex.some((script) => script.id === item.id || script.scriptName === item.scriptName))] : draftedRegex
  return normalizeStoredCharacter({
    ...base,
    ...draft,
    id: base.id,
    name: keep(draft.name, base.name),
    tagline: keep(draft.tagline, base.tagline),
    description: keep(draft.description, base.description),
    personality: keep(draft.personality, base.personality),
    scenario: keep(draft.scenario, base.scenario),
    greeting: draft.greeting.trim() ? draft.greeting : (base.greeting || ''),
    alternateGreetings: draft.alternateGreetings.some((item) => item.trim()) || !options.merge ? draft.alternateGreetings : [...(base.alternateGreetings || [])],
    mesExample: keep(draft.mesExample, base.mesExample),
    creatorNotes: keep(draft.creatorNotes, base.creatorNotes),
    systemPrompt: keep(draft.systemPrompt, base.systemPrompt),
    postHistoryInstructions: keep(draft.postHistoryInstructions, base.postHistoryInstructions),
    tags: draft.tags.length || !options.merge ? draft.tags : [...(base.tags || [])],
    avatar: avatar || base.avatar,
    characterBook: keptBook,
    beautificationProtocol: keep(draft.beautificationProtocol, base.beautificationProtocol),
    regexScripts: regex,
    openingTemplate: options.merge ? (draft.openingTemplate || base.openingTemplate) : draft.openingTemplate,
    rawCard: undefined,
  })
}

export function enhancedCopyFromDraft(base: Character, draft: CharacterWorkshopDraft, avatar?: string): Character {
  const originalEntries = base.characterBook?.entries || []
  const entries: WorldBookEntry[] = draft.worldbook.map((entry, index) => {
    const original = originalEntries.find((item) => (item.comment || '') === entry.title)
    if (original) return { ...original, keys: [...entry.keywords], content: entry.content, constant: entry.constant === true }
    return {
      id: originalEntries.length + index + 1, keys: entry.keywords, secondary_keys: [], comment: entry.title, content: entry.content,
      constant: entry.constant === true, selective: entry.constant !== true, insertion_order: 100 - index, enabled: true,
      position: 'before_char', use_regex: false, extensions: { position: 0, probability: 100, useProbability: true, depth: 4 },
    }
  })
  const tagline = draft.tagline.startsWith('【美化版】') ? draft.tagline : `【美化版】${draft.tagline}`
  return normalizeStoredCharacter({
    ...base,
    ...draft,
    id: crypto.randomUUID(),
    tagline,
    avatar: avatar || base.avatar,
    characterBook: entries.length ? { ...(base.characterBook || { name: `${draft.name} · 世界书` }), entries } : undefined,
    beautificationProtocol: draft.beautificationProtocol,
    regexScripts: draft.regexScripts.map(normalizeWorkshopRegexScript),
    openingTemplate: draft.openingTemplate,
    rawCard: undefined,
    characterMemory: undefined,
  })
}

/** v363：从示例对话里取第一段 {{char}} 的话，当作“后续回复”的样子来预览。 */
export function sampleReplyFromMesExample(mesExample: string) {
  const text = mesExample.replace(/<START>/gi, '\n')
  const match = text.match(/(?:^|\n)\s*\{\{char\}\}\s*[:：]\s*([\s\S]*?)(?=\n\s*\{\{(?:user|char)\}\}\s*[:：]|$)/i)
  return match?.[1]?.trim() || ''
}

/** v383：把一段工坊会话提炼进「助手记得的你」（跨卡长期记忆）。只输出更新后的整份记忆。 */
export function buildWorkshopCopilotProfilePrompt({ previousProfile = '', sessionMemory = '', messages = [], draftName = '' }: { previousProfile?: string; sessionMemory?: string; messages?: WorkshopCopilotMessage[]; draftName?: string }) {
  const recent = messages.slice(-24).map((message) => `${message.role === 'user' ? '用户' : '助手'}：${message.content.slice(0, 1200)}`).join('\n')
  return `你是惟境 AI 角色卡工坊助手，在维护你对这位用户的长期记忆。这份记忆跨卡保留：她下次开新卡、清空会话后，你还会读到它。

请在旧记忆的基础上，合并这次会话里新的、以后还用得上的信息，输出更新后的整份记忆：
- 她的审美与口味（配色、气泡/状态栏/正则风格、字体、文风、喜欢和讨厌的写法、雷点）
- 她的做卡习惯与要求（喜欢先问还是直接做、长度、格式、常用设定）
- 一起做过的卡：每张一行「卡名：一句话设定 + 最后定下的风格」，同名卡更新那一行
- 她明确说过要记住的事
不要记：一次性的临时指令、已经解决的报错细节、整段角色设定原文。旧记忆里仍然成立的保留，被推翻的改掉。
用简短中文条目，总长不超过 1500 字。只输出记忆正文，不要解释、不要 Markdown 代码块。没有值得新增的就原样输出旧记忆。

旧记忆：
${previousProfile.trim() || '暂无'}

这次的卡：${draftName.trim() || '未命名'}

本次会话已压缩的记忆：
${sessionMemory.trim() || '暂无'}

本次最近对话：
${recent || '暂无'}`
}

/** v386：把一段工坊会话提炼进助手的记忆库（一条条记忆）。只输出 add / update / remove 的 JSON。 */
export function buildWorkshopCopilotMemoryDistillPrompt({ existing = '', sessionMemory = '', messages = [], draftName = '', referenceNames = [], now = Date.now() }: { existing?: string; sessionMemory?: string; messages?: WorkshopCopilotMessage[]; draftName?: string; referenceNames?: string[]; now?: number }) {
  const recent = workshopTranscriptLines(messages.slice(-30), (message) => `${message.role === 'user' ? '用户' : '助手'}：${message.content.slice(0, 1200)}`).join('\n')
  return `你是惟境 AI 角色卡工坊助手，在维护你自己的「记忆库」：关于这位用户和你们一起做过的卡的一条条长期记忆，跨卡保留。她最怕的是：突然想改某张卡、或者给某张卡再配个 NPC 时，又得把设定从头讲一遍。所以要把每张卡的工作底稿和「哪天做了什么」记清楚，下次她只说「给傅宴寒再配一个 NPC」「那张卡开场白再改改」你就接得上。

此刻：${tlAbsDate(now, { time: true, now })}
${ABSOLUTE_DATE_INSTRUCTION}

从这次会话里找出以后还用得上的信息，和现有记忆对照后输出改动。分类：
- 卡片档案（最重要）：这次动过的每张卡各一条，cards 填卡名。写清：卡名、属于哪个故事/分组、和她的关系定位；定下的世界观设定要点（地名、组织、时代、规则，不抄原文）；状态栏/开场美化/气泡/正则的最终选择；她明确否掉、不要的东西；已经给它配好的 NPC/副卡和彼此关系；还没做完的（TODO）。这张卡已有档案就用 update（带原 id）把新决定合进去，保留仍成立的旧内容，被推翻的改掉。
- 经过：哪天一起做了什么，一件事一条，必须带 date（YYYY-MM-DD，按〔日期〕标记算），text 以日期开头，例「12月15日 一起给傅宴寒捏了配套 NPC 导演卡，定了云京浮局世界观、状态栏不要」。只记有结果的事（做了/改了/定了/否了），不记寒暄。
- 卡片关系：哪张是哪张的副卡/同世界 NPC、主卡是谁（cards 填涉及的卡名）。
- 偏好：她的审美与口味（配色、气泡/状态栏/正则风格、字体、文风、喜欢的写法）。
- 做卡习惯：喜欢先问还是直接做、长度、格式、常用流程。
- 世界观：跨卡反复用的世界设定（只属于某一张卡的写进那张的卡片档案）。
- 禁区：她的雷点、明确不要的东西。
- 其他：她明确说过要记住的事。
规则：
- 每条自成一体（不看上下文也读得懂），卡片档案不超过 400 字，其余不超过 120 字。
- 「今天/昨天/刚才」一律换成绝对日期；看不出哪天就不写日期，别猜。
- 已有记忆仍然成立的不要重复新增；内容变了用 update；被推翻的放进 remove。标📌的是她置顶的，只能 update 不能 remove。
- 不要记：一次性的临时指令、已经解决的报错细节、整段角色设定原文、截图里没被文字确认的细节。

只输出一个 JSON 对象，不要 Markdown：
{"add":[{"kind":"卡片档案|经过|卡片关系|偏好|做卡习惯|世界观|禁区|其他","text":"…","date":"YYYY-MM-DD 或空","cards":["卡名"]}],"update":[{"id":"原 id","kind":"…","text":"…","date":"…","cards":["…"]}],"remove":["id"]}
没有值得改的就输出 {"add":[],"update":[],"remove":[]}。

现有记忆（id｜分类｜日期｜卡｜内容）：
${existing.trim() || '暂无'}

这次草稿里的卡：${draftName.trim() || '未命名/还没有草稿'}${referenceNames.length ? `\n这次读过的参考卡：${referenceNames.join('、')}` : ''}

本次会话已压缩的记忆：
${sessionMemory.trim() || '暂无'}

本次最近对话（〔〕里是那天的日期时间）：
${recent || '暂无'}`
}

/** v383：把角色库里选中的卡整理成只读参考资料，给工坊助手捏副卡/同世界 NPC 卡用。 */
export function buildWorkshopReferenceCards(cards: Character[], budget = 40000): string {
  if (!cards.length) return ''
  const per = Math.max(6000, Math.floor(budget / cards.length))
  const clip = (value: string | undefined, max: number) => {
    const text = (value || '').trim()
    return text.length > max ? `${text.slice(0, max)}……（后略）` : text
  }
  return cards.map((card, index) => {
    const parts: string[] = []
    const head = [`【参考卡 ${index + 1}：${card.name || '未命名'}】`]
    if (card.libraryGroup) head.push(`所属故事：${card.libraryGroup}${card.libraryRole ? `（${card.libraryRole}）` : ''}`)
    if (card.tagline) head.push(`简介：${clip(card.tagline, 300)}`)
    parts.push(head.join('\n'))
    const field = (label: string, value: string | undefined, max: number) => { const text = clip(value, max); if (text) parts.push(`${label}：\n${text}`) }
    field('人物档案', card.description, Math.floor(per * .3))
    field('性格', card.personality, Math.floor(per * .08))
    field('场景', card.scenario, Math.floor(per * .08))
    field('开场白', card.greeting, Math.floor(per * .08))
    field('作者说明', card.creatorNotes, Math.floor(per * .05))
    field('系统提示词', card.systemPrompt, Math.floor(per * .06))
    const entries = (card.characterBook?.entries || []).filter((entry) => entry.enabled !== false && entry.content?.trim())
    if (entries.length) {
      let room = Math.floor(per * .35)
      const lines: string[] = []
      for (const entry of entries) {
        const title = entry.comment?.trim() || entry.keys?.slice(0, 3).join('/') || `条目${entry.id}`
        const line = `- 「${title}」${entry.keys?.length ? `（触发词：${entry.keys.slice(0, 6).join('、')}）` : ''}：${entry.content.trim()}`
        if (line.length > room) { if (room > 120) lines.push(`- 「${title}」：${clip(entry.content, room - 40)}`); break }
        lines.push(line); room -= line.length
      }
      const rest = entries.slice(lines.length).map((entry) => entry.comment?.trim() || entry.keys?.[0] || '').filter(Boolean)
      parts.push(`世界书（共 ${entries.length} 条${rest.length ? `；篇幅所限，后面这些只列标题：${rest.slice(0, 40).join('、')}` : ''}）：\n${lines.join('\n')}`)
    }
    const regex = (card.regexScripts || []).filter((script) => !script.disabled).map((script) => script.scriptName).filter(Boolean)
    if (regex.length) parts.push(`美化正则（名称）：${regex.slice(0, 20).join('、')}`)
    return parts.join('\n\n')
  }).join('\n\n────────\n\n')
}

/** v385：角色库目录——每张卡一行（名字｜故事·身份｜简介｜标签｜世界书条数），让助手知道库里有什么，再用 readCards 翻。 */
export function buildWorkshopLibraryCatalog(cards: Character[], budget = 9000): string {
  if (!cards.length) return ''
  const sorted = [...cards].sort((a, b) => (a.libraryGroup || '~').localeCompare(b.libraryGroup || '~', 'zh') || (a.name || '').localeCompare(b.name || '', 'zh'))
  const line = (card: Character, taglineMax: number) => {
    const bits = [card.name?.trim() || '未命名']
    if (card.libraryGroup) bits.push(`故事：${card.libraryGroup}${card.libraryRole ? `·${card.libraryRole}` : ''}`)
    const tagline = (card.tagline || '').replace(/\s+/g, ' ').trim()
    if (tagline && taglineMax > 0) bits.push(tagline.length > taglineMax ? `${tagline.slice(0, taglineMax)}…` : tagline)
    const tags = (card.tags || []).filter(Boolean).slice(0, 4)
    if (tags.length) bits.push(`#${tags.join(' #')}`)
    const wb = (card.characterBook?.entries || []).filter((entry) => entry.enabled !== false).length
    if (wb) bits.push(`世界书${wb}条`)
    return `- ${bits.join('｜')}`
  }
  for (const max of [48, 24, 0]) {
    const text = sorted.map((card) => line(card, max)).join('\n')
    if (text.length <= budget) return text
  }
  const lines: string[] = []; let room = budget
  for (const card of sorted) { const l = line(card, 0); if (l.length + 1 > room) break; lines.push(l); room -= l.length + 1 }
  return `${lines.join('\n')}\n（还有 ${sorted.length - lines.length} 张没列出，可直接写名字或关键词去翻）`
}

/** v387：草稿还没绑定原卡、但名字和角色库里某张卡完全一样时，认它为原卡（只认唯一同名） */
export function matchLibraryCardByName(cards: Character[], name: string | undefined): Character | null {
  const n = (name || '').trim()
  if (!n) return null
  const hits = cards.filter((card) => (card.name || '').trim() === n)
  return hits.length === 1 ? hits[0] : null
}

/** v385：按助手给的名字/故事/关键词在角色库里找卡。名字精确 > 名字包含 > 故事名 > 标签/简介 > 档案/世界书全文。 */
export function searchWorkshopLibrary(cards: Character[], queries: string[], limit = 3): { ids: string[]; missing: string[] } {
  const norm = (value: string | undefined) => (value || '').toLowerCase().replace(/[\s「」『』《》“”"'·・]/g, '')
  const ids: string[] = []; const missing: string[] = []
  for (const raw of queries) {
    const q = norm(raw.replace(/的?(角色)?卡$/, ''))
    if (!q) continue
    let best: { id: string; score: number } | null = null
    for (const card of cards) {
      if (ids.includes(card.id)) continue
      const name = norm(card.name)
      let score = 0
      if (name && name === q) score = 100
      else if (name && (name.includes(q) || q.includes(name))) score = 80
      else if (norm(card.libraryGroup) && (norm(card.libraryGroup).includes(q) || q.includes(norm(card.libraryGroup)))) score = 60
      else if ((card.tags || []).some((tag) => norm(tag).includes(q)) || norm(card.tagline).includes(q)) score = 40
      else if (q.length >= 2 && (norm(card.description).includes(q) || (card.characterBook?.entries || []).some((entry) => norm(entry.content).includes(q) || (entry.keys || []).some((key) => norm(key) === q)))) score = 20
      if (score && (!best || score > best.score)) best = { id: card.id, score }
    }
    if (best) { ids.push(best.id); if (ids.length >= limit) break }
    else missing.push(raw.trim())
  }
  return { ids, missing }
}
