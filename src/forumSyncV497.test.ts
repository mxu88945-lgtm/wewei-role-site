import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FORUM_USER, buildFloorsPrompt, forumOpName, forumShareText, forumThreadLine, type ForumThread } from './forum'
import { buildForumLiveNote, forumAltChoices, forumFreshThreadIds, forumMemoryChunks, forumNoticeTargets, forumPostNoticeText, renderForumRecall, FORUM_LIVE_MAX_CHARS } from './forumSync'
import { mergeMuteLines } from './phoneMute'
import { chunkScoringUnits } from './personaPastLifeRecall'

const H = 3600000
const now = Date.UTC(2026, 11, 31, 6, 0, 0)
const names: Record<string, string> = { user: '周惟惟', qf: '秦放', sy: '沈衍', xy: '谢聿衡', out: '路人甲' }
const nameOf = (id: string) => names[id] || '已离开的角色'

const thread = (patch: Partial<ForumThread> & { id: string }): ForumThread => ({ board: '日常', title: '标题', authorId: FORUM_USER, body: '正文', createdAt: now - H, updatedAt: now - H, floors: [], likes: [], ...patch })
const floor = (authorId: string, text: string, createdAt = now - H / 2, extra: Partial<ForumThread['floors'][number]> = {}) => ({ id: `${authorId}-${text}`, authorId, text, createdAt, ...extra })

describe('v497 论坛最近 24 小时动态', () => {
  it('她的帖 + 谁评论了什么，说话人自己的评论标（你）', () => {
    const note = buildForumLiveNote({ threads: [thread({ id: 't1', title: '今天谁偷吃了我的蛋糕', body: '冰箱里的蛋糕没了', floors: [floor('qf', '不是我，我发誓'), floor('sy', '秦放嘴角还有奶油')] })], memberIds: ['qf', 'sy'], speakerId: 'qf', nameOf, now })
    expect(note).toContain('【论坛最近 24 小时】')
    expect(note).toContain('《今天谁偷吃了我的蛋糕》楼主 周惟惟')
    expect(note).toContain('秦放（你）：不是我，我发誓')
    expect(note).toContain('沈衍：秦放嘴角还有奶油')
  })

  it('超过 24 小时的帖子不带；24 小时内帖子里超过 24 小时的评论也不带', () => {
    const note = buildForumLiveNote({ threads: [
      thread({ id: 'old', title: '昨天前的帖', createdAt: now - 25 * H, updatedAt: now - H, floors: [floor('qf', '新评论')] }),
      thread({ id: 'new', title: '新帖', createdAt: now - 23 * H, floors: [floor('sy', '老评论不会有', now - 30 * H), floor('sy', '刚评论')] }),
    ], memberIds: ['qf', 'sy'], speakerId: 'qf', nameOf, now })
    expect(note).not.toContain('昨天前的帖')
    expect(note).toContain('新帖')
    expect(note).toContain('刚评论')
    expect(buildForumLiveNote({ threads: [thread({ id: 'x', createdAt: now - 25 * H })], memberIds: [], speakerId: 'qf', nameOf, now })).toBe('')
  })

  it('最多 3 帖、每帖最多 4 条评论，总长控制在几百字', () => {
    const many = Array.from({ length: 6 }, (_, i) => thread({ id: `t${i}`, title: `第${i}个帖子`.repeat(3), body: '很长的正文'.repeat(40), createdAt: now - (i + 1) * H, floors: Array.from({ length: 9 }, (_, j) => floor(j % 2 ? 'qf' : 'sy', `评论${i}-${j}`.repeat(10), now - H / (j + 2))) }))
    const note = buildForumLiveNote({ threads: many, memberIds: ['qf', 'sy'], speakerId: 'xy', nameOf, now })
    expect(note.length).toBeLessThanOrEqual(FORUM_LIVE_MAX_CHARS + 1)
    expect((note.match(/^· /gm) || []).length).toBeLessThanOrEqual(3)
    for (const block of note.split('\n· ').slice(1)) expect(block.split('\n').length - 1).toBeLessThanOrEqual(4)
  })

  it('她的帖优先于别人的帖；说话人自己的评论哪怕早也留下', () => {
    const threads = [
      thread({ id: 'c1', authorId: 'sy', title: '沈衍的帖1', createdAt: now - H / 4 }),
      thread({ id: 'c2', authorId: 'sy', title: '沈衍的帖2', createdAt: now - H / 4 }),
      thread({ id: 'c3', authorId: 'sy', title: '沈衍的帖3', createdAt: now - H / 4 }),
      thread({ id: 'mine', title: '我的帖', createdAt: now - 10 * H, floors: [floor('qf', '我最早的评论', now - 9 * H), ...Array.from({ length: 6 }, (_, j) => floor('sy', `沈衍${j}`, now - H + j))] }),
    ]
    const note = buildForumLiveNote({ threads, memberIds: ['qf', 'sy'], speakerId: 'qf', nameOf, now })
    expect(note).toContain('我的帖')
    expect(note).toContain('秦放（你）：我最早的评论')
  })

  it('身份发的帖用身份名，不出现周惟惟；她匿名发的只写匿名', () => {
    const note = buildForumLiveNote({ threads: [
      thread({ id: 'alt', title: '求推荐火锅', altId: 'a1', altName: '刘雯' }),
      thread({ id: 'anon', title: '匿名吐槽', anonymous: true }),
    ], memberIds: ['qf'], speakerId: 'qf', nameOf, now })
    expect(note).toContain('楼主 刘雯')
    expect(note).toContain('楼主 匿名')
    expect(note).not.toContain('周惟惟')
  })

  it('🆕：群里最后一次正经回复之后的新帖灰字', () => {
    const messages = [
      { role: 'assistant', text: '早' },
      { role: 'assistant', text: '📢', phoneNotice: true, phoneForumPost: { threadId: 'old' } },
      { role: 'assistant', text: '秦放回话了' },
      { role: 'user', text: '在吗' },
      { role: 'assistant', text: '📢', phoneNotice: true, phoneForumPost: { threadId: 't1' } },
      { role: 'assistant', text: '⚠️ 没连上', phoneNotice: true },
    ]
    const fresh = forumFreshThreadIds(messages)
    expect([...fresh]).toEqual(['t1'])
    const note = buildForumLiveNote({ threads: [thread({ id: 't1', title: '新帖子' }), thread({ id: 'old', title: '旧一点的' })], memberIds: [], speakerId: 'qf', nameOf, now, fresh })
    expect(note).toMatch(/🆕新帖（刚发，群里还没人接） 《新帖子》/)
    expect(note).not.toMatch(/🆕[^\n]*旧一点的/)
  })
})

describe('v497 新帖提醒', () => {
  const conversations = [
    { id: 'g1', phone: { alts: [{ id: 'a1', name: '刘雯' }] } },
    { id: 'g2', phone: {} },
    { id: 'g3', phone: { forumSyncOff: true } },
    { id: 'dm', phone: { dm: true } },
    { id: 'story' },
  ]
  it('本人发 → 所有开着同步的群；身份发 → 有这个身份的群；角色发 → 不提醒', () => {
    expect(forumNoticeTargets(conversations, { authorId: FORUM_USER })).toEqual(['g1', 'g2'])
    expect(forumNoticeTargets(conversations, { authorId: FORUM_USER, altId: 'a1', altName: '刘雯' })).toEqual(['g1'])
    expect(forumNoticeTargets(conversations, { authorId: 'qf' })).toEqual([])
  })
  it('灰字文案：本人 / 身份 / 匿名', () => {
    expect(forumPostNoticeText(thread({ id: 'x', title: '今天吃什么' }), '周惟惟')).toBe('📢 周惟惟 在论坛发了新帖《今天吃什么》')
    expect(forumPostNoticeText(thread({ id: 'x', title: '火锅', altName: '刘雯' }), '周惟惟')).toBe('📢 刘雯 在论坛发了新帖《火锅》')
    expect(forumPostNoticeText(thread({ id: 'x', title: '吐槽', anonymous: true }), '周惟惟')).toBe('📢 有人匿名 在论坛发了新帖《吐槽》')
  })
  it('一轮进行中插的灰字不会被这一轮覆盖掉', () => {
    const local = [{ id: 1, role: 'assistant' }]
    const live = [{ id: 1, role: 'assistant' }, { id: 2, role: 'assistant', phoneForumPost: { threadId: 't' } }]
    expect(mergeMuteLines(local, live).map((m) => m.id)).toEqual([1, 2])
  })
  it('身份选项：所有群的身份按名字去重，私聊不算', () => {
    expect(forumAltChoices([{ id: 'g1', phone: { alts: [{ id: 'a1', name: '刘雯' }] } }, { id: 'g2', phone: { alts: [{ id: 'a2', name: '刘雯' }, { id: 'a3', name: '阿哲' }] } }, { id: 'dm', phone: { dm: true, alts: [{ id: 'a4', name: 'X' }] } }]).map((a) => a.name)).toEqual(['刘雯', '阿哲'])
  })
})

describe('v497 身份帖在论坛里也不露出本人', () => {
  const alt = thread({ id: 'alt', title: '求推荐火锅', body: '成都哪家好', altId: 'a1', altName: '刘雯', floors: [floor('user', '我自己顶一下')] })
  it('楼主名 / 帖子列表行 / 分享卡 / 盖楼提示词都是身份名', () => {
    expect(forumOpName(alt, nameOf)).toBe('刘雯')
    expect(forumThreadLine(alt, nameOf)).toContain('刘雯')
    expect(forumShareText(alt, 1, nameOf)).toContain('刘雯')
    const prompt = buildFloorsPrompt({ thread: alt, nameOf, briefs: [], candidateNames: ['秦放'], mentionedNames: [], userName: '周惟惟', recent: [], trigger: '刚发' })
    const user = String(prompt[1].content)
    expect(user).toContain('1楼 刘雯（楼主）')
    expect(user).toContain('另一位真人网友，不是周惟惟')
  })
  it('App 发帖后通知群聊，Forum 发帖可选其他身份', () => {
    const forumTsx = readFileSync('src/Forum.tsx', 'utf8')
    expect(forumTsx).toContain('onUserPost?.(thread)')
    expect(forumTsx).toContain('（我的其他身份）')
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('onUserPost={noticeForumPost}')
    expect(app).toContain('aria-label="论坛动态同步"')
    expect(app).not.toContain('buildForumRecapNote(')
  })
})

describe('v497 超过 24 小时的旧帖进语义召回', () => {
  const threads = [
    thread({ id: 'old', title: '雪山那次谁迷路了', body: '我们去雪山，结果有人走丢', createdAt: now - 72 * H, updatedAt: now - 70 * H, floors: [floor('qf', '是沈衍，地图拿反了', now - 71 * H), floor('sy', '明明是你带错路', now - 70 * H)] }),
    thread({ id: 'fresh', title: '今天的帖', createdAt: now - H }),
    thread({ id: 'altold', title: '火锅', body: '成都哪家好', altName: '刘雯', createdAt: now - 48 * H }),
  ]
  it('只把超过 24 小时的帖做成小段，key 稳定，身份名不露本人', () => {
    const chunks = forumMemoryChunks(threads, nameOf, now)
    expect(chunks.map((c) => c.key).sort()).toEqual(['forum:altold', 'forum:old'])
    const old = chunks.find((c) => c.key === 'forum:old')!
    expect(old.text).toContain('秦放：是沈衍，地图拿反了')
    expect(chunkScoringUnits(old).length).toBeGreaterThan(0)
    expect(chunks.find((c) => c.key === 'forum:altold')!.text).not.toContain('周惟惟')
  })
  it('分数够高才想起来，最多 2 帖，说话人自己的评论标（你）', () => {
    const text = renderForumRecall(threads, new Map([['forum:old', 0.71], ['forum:altold', 0.4], ['core-x', 0.9]]), { speakerId: 'qf', nameOf, now })
    expect(text).toContain('【想起来的旧论坛帖】')
    expect(text).toContain('《雪山那次谁迷路了》')
    expect(text).toContain('秦放（你）：是沈衍，地图拿反了')
    expect(text).not.toContain('火锅')
    expect(renderForumRecall(threads, new Map([['forum:old', 0.3]]), { speakerId: 'qf', nameOf, now })).toBe('')
    // 24 小时内的帖子即使分高也不从召回出（它在动态段里）
    expect(renderForumRecall(threads, new Map([['forum:fresh', 0.99]]), { speakerId: 'qf', nameOf, now })).toBe('')
  })
  it('召回挂在现有语义查询上：同一次查询、同一个超时，不另开请求', () => {
    const runtime = readFileSync('src/semanticRuntime.ts', 'utf8')
    expect(runtime).toContain('extraChunks')
    const app = readFileSync('src/App.tsx', 'utf8')
    // v510：extraChunks 里并列了表格旧账那组，论坛这组写法改成数组展开。
    expect(app).toContain('extraChunks: [')
    expect(app).toContain('{ namespace: FORUM_MEMORY_NAMESPACE, items: forumMemoryChunks(forumThreadsRef.current, forumNameOf) }')
    expect(app).toContain('renderForumRecall(forumThreadsRef.current, semanticRaw.chunkScores')
  })
})
