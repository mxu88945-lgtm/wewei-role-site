import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { THEATER_BACKGROUND_MAX, THEATER_LIVE_MAX_CAST, THEATER_MAX_CAST, insertStageMention, theaterMentionTargets, THEATER_SCENE_LABEL, THEATER_TITLE_MAX, guessTheaterScene, stageFailLabel, stageRegenTarget, theaterAudienceLabel, theaterStatusParts, type PhoneTheater, type StagePassage } from './phoneTheater'
import { THEATER_SCENE_ENV_MAX, THEATER_SCENE_FIELD_MAX, type TheaterScene } from './theaterScene'
import { PhoneVoiceCard } from './PhoneWechat'
import { swallowGhostClick } from './ghostClick'
import { STAGE_INPUT_EXPAND_LINES, stageInputHeight, stageInputLines } from './stageInputSize'

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

type Member = { id: string; name: string; avatar?: string }

/** iPhone 偶尔吞第一下：触屏 pointerup 直接执行，忽略随后的 click。 */
/** v459 closes=true：这下会把自己所在的层关掉——拦住冒泡，并吞掉 iOS 随后补的 click（不然落到底下群聊顶栏的按钮上，打开小手机聊天列表）。 */
function useOneTap() {
  const suppressUntil = useRef(0)
  return (action: () => void, options: { closes?: boolean } = {}) => ({
    onPointerUp: (event: React.PointerEvent) => {
      if (event.pointerType !== 'touch') return
      event.preventDefault()
      if (options.closes) { event.stopPropagation(); swallowGhostClick() }
      suppressUntil.current = Date.now() + 500
      action()
    },
    onClick: (event: React.MouseEvent) => {
      if (options.closes) event.stopPropagation()
      if (Date.now() < suppressUntil.current) return
      action()
    },
  })
}

/** v453「小剧场」开演面板：挑 1–3 个人、写番外背景（必填）、标题可不填。 */
export function PhoneTheaterSheet({ members, initial, fromWish, onStart, onClose }: {
  members: Member[]
  initial?: { castIds?: string[]; background?: string; title?: string; time?: string; place?: string }
  /** 从愿望板「演这个」来的：提示一句会连着那条愿望。 */
  fromWish?: boolean
  onStart: (draft: { castIds: string[]; background: string; title: string; time: string; place: string }) => string | void
  onClose: () => void
}) {
  const tap = useOneTap()
  const [cast, setCast] = useState<string[]>(() => (initial?.castIds || []).filter((id) => members.some((item) => item.id === id)).slice(0, THEATER_MAX_CAST))
  const [background, setBackground] = useState(initial?.background || '')
  const [title, setTitle] = useState(initial?.title || '')
  // v454 时间 / 地点：从愿望 / 预填背景里一眼能看出的先填上；看不出就空着（演员自己定）。
  const [time, setTime] = useState(() => initial?.time ?? guessTheaterScene(initial?.background || '').time)
  const [place, setPlace] = useState(() => initial?.place ?? guessTheaterScene(initial?.background || '').place)
  const [error, setError] = useState('')
  useEffect(() => { (window as Window & { __weijingApplyAppHeight?: () => void }).__weijingApplyAppHeight?.() }, [])
  const toggle = (id: string) => {
    setError('')
    setCast((current) => current.includes(id) ? current.filter((item) => item !== id) : current.length >= THEATER_MAX_CAST ? current : [...current, id])
  }
  const reveal = (event: React.FocusEvent<HTMLElement>) => { const target = event.currentTarget; window.setTimeout(() => target.scrollIntoView({ block: 'center' }), 320) }
  const start = () => {
    const message = onStart({ castIds: cast, background, title, time, place })
    if (message) setError(message)
  }
  const ready = cast.length > 0 && background.trim().length > 0
  return <div className="pwx-theater-layer" role="dialog" aria-modal="true" aria-label="小剧场">
    <button type="button" className="pwx-theater-backdrop" aria-label="关闭小剧场" onClick={onClose} />
    <div className="pwx-theater-sheet">
      <div className="pwx-theater-head"><button type="button" aria-label="取消" {...tap(onClose, { closes: true })}>取消</button><strong>🎭 小剧场</strong><button type="button" className="pwx-theater-go" disabled={!ready} {...tap(start)}>开演</button></div>
      <div className="pwx-theater-body">
        <div className="pwx-theater-label">谁上场 <small>{cast.length}/{THEATER_MAX_CAST} · 其他人在台下看</small></div>
        <div className="pwx-theater-cast">
          {members.map((member) => {
            const on = cast.includes(member.id)
            return <button key={member.id} type="button" className={on ? 'active' : ''} aria-pressed={on} disabled={!on && cast.length >= THEATER_MAX_CAST} {...tap(() => toggle(member.id))}>{member.avatar ? <img src={member.avatar} alt="" /> : <i>{member.name.slice(-1)}</i>}<span>{member.name}</span></button>
          })}
        </div>
        <div className="pwx-theater-label">番外背景 <small>必填 · {Array.from(background).length}/{THEATER_BACKGROUND_MAX}</small></div>
        <textarea rows={4} value={background} maxLength={THEATER_BACKGROUND_MAX} placeholder="比如：雪夜，客栈只剩一间房……" onFocus={reveal} onChange={(event) => { setError(''); setBackground(event.target.value) }} />
        <div className="pwx-theater-label">时间 · 地点 <small>可不填 · 空着就让他们按背景定</small></div>
        <div className="pwx-theater-scene">
          <input type="text" aria-label="时间" value={time} maxLength={THEATER_SCENE_FIELD_MAX} placeholder="🕰 比如：周末午后" onFocus={reveal} onChange={(event) => setTime(event.target.value)} />
          <input type="text" aria-label="地点" value={place} maxLength={THEATER_SCENE_FIELD_MAX} placeholder="📍 比如：雪山木屋" onFocus={reveal} onChange={(event) => setPlace(event.target.value)} />
        </div>
        <div className="pwx-theater-label">标题 <small>可不填</small></div>
        <input type="text" value={title} maxLength={THEATER_TITLE_MAX} placeholder="比如：雪夜客栈" onFocus={reveal} onChange={(event) => setTitle(event.target.value)} />
        {error && <p className="pwx-theater-error" role="alert">{error}</p>}
        <p className="pwx-theater-foot">{fromWish ? '这场连着愿望板上那条愿望，落幕时会标成「完成」。' : ''}开演后会打开小剧场窗口，像小说一样一段段演；只有上场的人说话，你写的就是你在戏里的台词和动作；台下的人偶尔飘弹幕。点 ✕ 回群里，点顶上的小剧场条再回来。</p>
      </div>
    </div>
  </div>
}

/** 聊天顶栏下面那条细横幅（v454：点了 = 回到小剧场窗口；背景、弹幕开关、落幕都在窗口里）。 */
export function PhoneTheaterBanner({ theater, castNames, onOpen }: {
  theater: PhoneTheater
  castNames: string[]
  onOpen: () => void
}) {
  const tap = useOneTap()
  const cast = castNames.join('、')
  return <button type="button" className="pwx-theater-banner" aria-label={`小剧场进行中：${cast}。点开回到小剧场`} {...tap(onOpen)}>
    <span className="pwx-theater-badge">🎭 小剧场</span>
    <span className="pwx-theater-line">{theater.title ? `${theater.title} · ` : ''}{cast} · 番外：{theater.background.replace(/\s+/g, ' ')}</span>
    <b aria-hidden="true">›</b>
  </button>
}

/**
 * v456 场景卡：跟正文剧情里那张开头场景卡同一个样子（左边一道竖线、上面一行间距很开的小字、下面「时间：/地点：/环境：」），
 * 换成米白页面的颜色。没有拼音工具，小字统一 THEATER · SCENE。
 */
export function TheaterSceneCard({ scene }: { scene: TheaterScene }) {
  return <section className="pwx-stage-scene-card" aria-label="场景">
    <div className="pwx-stage-scene-label">{THEATER_SCENE_LABEL}</div>
    {scene.time && <p><span>时间：</span>{scene.time}</p>}
    {scene.place && <p><span>地点：</span>{scene.place}</p>}
    {scene.env && <p><span>环境：</span>{scene.env}</p>}
  </section>
}

export type DanmakuItem = { id: string; name: string; text: string; lane: number; delay: number }

/** 飘在聊天区上面的弹幕（不拦点按）。一条飘完自己拿掉。 */
export function PhoneDanmakuLayer({ items, onDone }: { items: DanmakuItem[]; onDone: (id: string) => void }) {
  if (!items.length) return null
  return <div className="pwx-danmaku-layer" aria-hidden="true">
    {items.map((item) => <div key={item.id} className="pwx-danmaku" style={{ top: `${14 + item.lane * 34}px`, animationDelay: `${item.delay}ms` }} onAnimationEnd={() => onDone(item.id)}><b>{item.name}</b>{item.text}</div>)}
  </div>
}

/**
 * v454 小剧场窗口（照顾祁砚「一起看」）：全屏深色；顶栏 ✕ / 标题 / 弹幕 开关 / 落幕；下面一行场景栏；
 * 中间把戏排成小说（旁白段 + 对白段，同一个人连着的几条并成一段）；弹幕飘在正文上；底下一个小输入框 +「说」。
 * 落幕后的重看：没有输入框、没有落幕 / 弹幕按钮。
 */
export function PhoneTheaterStage({ theater, ended, passages, castNames, userName, multiCast, danmakuOn, danmaku, onDanmakuDone, onToggleDanmaku, onEnd, onClose, onSend, busy = false, error = '', onRegenerate, onDismissError, onSetScene, avatars = {}, userAvatar, onHelp, audienceCount, danmakuNote = '', danmakuDetail = '', onDismissDanmakuDetail, cast = [], audience = [], onAddCast, onRemoveCast }: {
  theater: PhoneTheater
  ended: boolean
  passages: StagePassage[]
  castNames: string[]
  userName: string
  multiCast: boolean
  danmakuOn: boolean
  danmaku: DanmakuItem[]
  onDanmakuDone: (id: string) => void
  onToggleDanmaku: () => void
  onEnd: () => void
  onClose: () => void
  /** v459 台下几个人（弹幕从他们那来）；undefined = 不显示（落幕重看）。 */
  audienceCount?: number
  /** v459 弹幕没请到时的一行小字，App 几秒后清掉。 */
  danmakuNote?: string
  /** v460 弹幕没请到的原因（渠道 · 模型：原因），点小字展开。 */
  danmakuDetail?: string
  onDismissDanmakuDetail?: () => void
  onSend: (text: string) => void
  /** v455 有人正在写（这时不给重新生成）。 */
  busy?: boolean
  /** v455 刚点的重新生成没成功时的原因（窗口里一行小字）。 */
  error?: string
  /** v455 重新生成某条（失败行 / 最后一段戏），走群里长按「重新生成」同一条路。 */
  onRegenerate?: (messageId: number) => void
  onDismissError?: () => void
  /** v455 点场景栏手动设时间 / 地点（落幕的不给）。v456 加环境。 */
  onSetScene?: (scene: { time: string; place: string; env: string }) => void
  /** v457 演员头像（speakerId → 图），名字旁边的小圆头像。 */
  avatars?: Record<string, string | undefined>
  /** v457 她在小手机里用的头像（群聊里她那一侧同一张）。 */
  userAvatar?: string
  /** v457 AI 帮答（照搬群里那套）：传她已经写下的方向，回一版草稿；只填进输入框，她改完再点「说」。失败 throw。 */
  onHelp?: (current: string) => Promise<string>
  /** v461 台上的人（@ 选人那排、加人面板「台上」）。 */
  cast?: Member[]
  /** v461 台下能拉上来的人（没被留置 / 禁言）。 */
  audience?: Member[]
  /** v461 中途加人：返回一句话 = 没加成（面板里显示）。 */
  onAddCast?: (id: string) => string | void
  /** v461 请下台：返回一句话 = 没成。 */
  onRemoveCast?: (id: string) => string | void
}) {
  const tap = useOneTap()
  const regenId = onRegenerate && !busy ? stageRegenTarget(passages, ended) : null
  const [line, setLine] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [sceneDraft, setSceneDraft] = useState<{ time: string; place: string; env: string } | null>(null)
  const [helping, setHelping] = useState(false)
  const [helpError, setHelpError] = useState('')
  const [voiceOf, setVoiceOf] = useState<{ name: string; voices: string[] } | null>(null)
  // v461 加人面板 / 打 @ 时弹出的选人小框
  const [castSheet, setCastSheet] = useState(false)
  const [castError, setCastError] = useState('')
  const [mentionOpen, setMentionOpen] = useState(false)
  const mentionList = theaterMentionTargets(cast)
  const pickMention = (name: string) => {
    setMentionOpen(false)
    setLine((current) => /[@＠]$/.test(current) ? `${current.slice(0, -1)}@${name} ` : insertStageMention(current, name))
    window.requestAnimationFrame(() => { const el = inputRef.current; if (!el) return; el.focus({ preventScroll: true }); const end = el.value.length; try { el.setSelectionRange(end, end) } catch { /* ignore */ } })
  }
  const onLineChange = (value: string) => {
    if (mentionList.length && /[@＠]$/.test(value) && value.length > line.length) setMentionOpen(true)
    else if (mentionOpen && !/[@＠]$/.test(value)) setMentionOpen(false)
    setLine(value)
  }
  const castAction = (fn: ((id: string) => string | void) | undefined, id: string) => {
    if (!fn) return
    const message = fn(id)
    setCastError(message || '')
    if (!message) setCastSheet(false)
  }
  const alive = useRef(true)
  useEffect(() => () => { alive.current = false }, [])
  const help = () => {
    if (!onHelp || helping) return
    setHelping(true)
    setHelpError('')
    onHelp(line).then((text) => {
      if (!alive.current) return
      // v458 草稿长：框跟着长到能看见，光标和滚动都回到草稿开头。
      draftTop.current = true
      setLine(text)
      window.requestAnimationFrame(() => {
        const el = inputRef.current
        if (!el) return
        el.focus({ preventScroll: true })
        try { el.setSelectionRange(0, 0) } catch { /* 有的浏览器不让 */ }
        el.scrollTop = 0
      })
    }, (reason: unknown) => {
      if (alive.current) setHelpError(reason instanceof Error ? reason.message : 'AI 帮答没写出来')
    }).finally(() => { if (alive.current) setHelping(false) })
  }
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const pinned = useRef(true)
  // v458 输入框自动长高（最少 1 行，最多键盘上方可见区域的 40% / 8 行，再多框里滚）+ ⤢ 大编辑。
  const draftTop = useRef(false)
  const lastInputH = useRef(0)
  const [inputLines, setInputLines] = useState(1)
  const [expanded, setExpanded] = useState(false)
  const sheetRef = useRef<HTMLTextAreaElement>(null)
  const [viewportH, setViewportH] = useState(() => typeof window === 'undefined' ? 800 : window.visualViewport?.height ?? window.innerHeight)
  useEffect(() => {
    const vv = window.visualViewport
    let frame = 0
    const measure = () => { frame = 0; const next = Math.round(vv?.height ?? window.innerHeight); setViewportH((current) => Math.round(current) === next ? current : next) }
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(measure) }
    vv?.addEventListener('resize', schedule)
    window.addEventListener('resize', schedule)
    return () => { if (frame) window.cancelAnimationFrame(frame); vv?.removeEventListener('resize', schedule); window.removeEventListener('resize', schedule) }
  }, [])
  const multi = inputLines > 1
  useIsoLayoutEffect(() => {
    const el = inputRef.current
    if (!el) return
    // 量高度时框会先缩回一行，故事区跟着瞬间变高、scrollTop 被夹住；量完按原样放回（贴底就贴底）。
    const box = scrollRef.current
    const wasPinned = pinned.current
    const storyTop = box?.scrollTop ?? 0
    el.style.height = 'auto'
    const natural = el.scrollHeight
    const size = stageInputHeight(natural, viewportH)
    el.style.height = `${size.height}px`
    el.style.overflowY = size.scroll ? 'auto' : 'hidden'
    const lines = line ? stageInputLines(natural) : 1
    setInputLines((current) => current === lines ? current : lines)
    if (draftTop.current) { draftTop.current = false; el.scrollTop = 0 }
    lastInputH.current = size.height
    // 框长高了，故事区变矮：原来贴着底就继续贴底，最后一段别被挡住；没贴底就停在原处。
    if (box) {
      pinned.current = wasPinned
      if (wasPinned) box.scrollTop = box.scrollHeight
      else if (box.scrollTop !== storyTop) box.scrollTop = storyTop
    }
  }, [line, viewportH, multi, expanded])
  useEffect(() => {
    if (!expanded) return
    const el = sheetRef.current
    if (!el) return
    el.focus({ preventScroll: true })
    const end = el.value.length
    try { el.setSelectionRange(end, end) } catch { /* ignore */ }
  }, [expanded])
  const closeSheet = () => {
    setExpanded(false)
    window.requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }))
  }
  useEffect(() => { (window as Window & { __weijingApplyAppHeight?: () => void }).__weijingApplyAppHeight?.() }, [])
  const last = passages[passages.length - 1]
  const tail = last ? `${last.key}:${last.paragraphs.length}:${last.paragraphs[last.paragraphs.length - 1]?.text.length || 0}:${last.typing}` : ''
  useEffect(() => {
    const box = scrollRef.current
    if (box && pinned.current) box.scrollTop = box.scrollHeight
  }, [tail, passages.length, error])
  useEffect(() => { const box = scrollRef.current; if (box) box.scrollTop = box.scrollHeight }, [])
  // v458 故事区变矮（输入框长高 / 键盘弹起）引起的滚动不算她在往上翻：原来贴底就继续贴底。
  const storyH = useRef(0)
  const onScroll = () => {
    const box = scrollRef.current
    if (!box) return
    if (box.clientHeight !== storyH.current) { storyH.current = box.clientHeight; if (pinned.current) box.scrollTop = box.scrollHeight; return }
    pinned.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80
  }
  useEffect(() => {
    const box = scrollRef.current
    if (!box || typeof ResizeObserver === 'undefined') return
    storyH.current = box.clientHeight
    const observer = new ResizeObserver(() => {
      if (box.clientHeight === storyH.current) return
      storyH.current = box.clientHeight
      if (pinned.current) box.scrollTop = box.scrollHeight
    })
    observer.observe(box)
    return () => observer.disconnect()
  }, [])
  const send = () => {
    const text = line.trim()
    if (!text) return
    setLine('')
    setExpanded(false)
    pinned.current = true
    onSend(text)
    if (window.matchMedia?.('(pointer: coarse)').matches) { inputRef.current?.blur(); sheetRef.current?.blur() }
  }
  const status = theaterStatusParts(theater)
  let prevName = ''
  return <div className="pwx-stage-layer" role="dialog" aria-modal="true" aria-label={`小剧场：${theater.title || '番外'}`}>
    <div className="pwx-stage">
      <div className="pwx-stage-top">
        <button type="button" className="pwx-stage-close" aria-label="收起小剧场，回到群聊" {...tap(onClose, { closes: true })}>✕</button>
        <strong className="pwx-stage-title">{theater.title || '小剧场'}</strong>
        {!ended && (danmakuNote || audienceCount !== undefined) && (danmakuDetail
          ? <button type="button" className="pwx-stage-audience warn pwx-stage-audience-btn" aria-label="看弹幕没请到的原因" {...tap(() => setDetailOpen((open) => !open))}>{danmakuNote || `${theaterAudienceLabel(audienceCount || 0)} !`}</button>
          : <span className={`pwx-stage-audience${danmakuNote ? ' warn' : ''}`} role={danmakuNote ? 'status' : undefined}>{danmakuNote || theaterAudienceLabel(audienceCount || 0)}</span>)}
        {!ended && <button type="button" className={`pwx-stage-pill${danmakuOn ? ' on' : ''}`} aria-pressed={danmakuOn} {...tap(onToggleDanmaku)}>弹幕 {danmakuOn ? '开' : '关'}</button>}
        {ended ? <span className="pwx-stage-ended">已落幕</span> : <button type="button" className="pwx-stage-end" {...tap(() => setConfirming(true))}>落幕</button>}
      </div>
      {!ended && detailOpen && danmakuDetail && <div className="pwx-stage-dm-detail" role="status"><strong>弹幕没请到</strong><p>{danmakuDetail}</p><button type="button" aria-label="关掉" {...tap(() => { setDetailOpen(false); onDismissDanmakuDetail?.() })}>×</button></div>}
      {onSetScene && !ended
        ? <button type="button" className={`pwx-stage-status pwx-stage-status-edit${status.length ? '' : ' empty'}`} aria-label="设定时间地点" {...tap(() => setSceneDraft({ time: theater.time || '', place: theater.place || '', env: theater.env || '' }))}>{status.length ? [...status, castNames.length ? `${castNames.join('、')} · ${userName}` : userName].join(' · ') : <>点此设定时间地点<span> · {castNames.length ? `${castNames.join('、')} · ${userName}` : userName}</span></>}</button>
        : <div className="pwx-stage-status">{[...status, castNames.length ? `${castNames.join('、')} · ${userName}` : userName].join(' · ')}</div>}
      {sceneDraft && <div className="pwx-stage-scene-edit" role="group" aria-label="设定时间地点">
        <input type="text" aria-label="时间" value={sceneDraft.time} maxLength={THEATER_SCENE_FIELD_MAX} placeholder="🕰 时间，比如：周末午后" onChange={(event) => setSceneDraft({ ...sceneDraft, time: event.target.value })} />
        <input type="text" aria-label="地点" value={sceneDraft.place} maxLength={THEATER_SCENE_FIELD_MAX} placeholder="📍 地点，比如：雪山木屋" onChange={(event) => setSceneDraft({ ...sceneDraft, place: event.target.value })} />
        <input type="text" className="env" aria-label="环境" value={sceneDraft.env} maxLength={THEATER_SCENE_ENV_MAX} placeholder="环境（可不填），比如：壁炉噼啪作响，窗外在落雪" onChange={(event) => setSceneDraft({ ...sceneDraft, env: event.target.value })} />
        <div><button type="button" {...tap(() => setSceneDraft(null))}>取消</button><button type="button" className="save" {...tap(() => { onSetScene?.(sceneDraft); setSceneDraft(null) })}>好</button></div>
      </div>}
      <div className="pwx-stage-body">
        <div className="pwx-stage-scroll" ref={scrollRef} onScroll={onScroll}>
          <div className="pwx-stage-page">
            <p className="pwx-stage-prologue"><span>番外</span>{theater.background}</p>
            {passages.map((passage) => {
              if (passage.kind === 'scene') { prevName = ''; return passage.scene ? <TheaterSceneCard key={passage.key} scene={passage.scene} /> : null }
              if (passage.kind === 'note') return <p key={passage.key} className="pwx-stage-note">{passage.paragraphs[0]?.text}</p>
              if (passage.kind === 'fail') {
                const failId = passage.ids[0]
                const canRetry = Boolean(onRegenerate) && !ended
                return <p key={passage.key} className="pwx-stage-fail">{canRetry
                  ? <button type="button" disabled={busy} aria-label={`${stageFailLabel(passage.name)}，点一下重新生成`} {...tap(() => { if (!busy) onRegenerate?.(failId) })}>{stageFailLabel(passage.name)}<span> · 重新生成</span></button>
                  : <span>{stageFailLabel(passage.name)}</span>}</p>
              }
              const me = passage.kind === 'me'
              // v455 一对一也写名字：换人就写（演员在左上，她的在右边）。
              const label = passage.name
              const ownCard = !me && passage.kind === 'cast' ? passage.scene : undefined
              const showLabel = Boolean(label) && (label !== prevName || Boolean(ownCard))
              prevName = label
              void multiCast
              const face = me ? userAvatar : passage.speakerId ? avatars[passage.speakerId] : undefined
              const voices = me ? [] : passage.voices || []
              const faceNode = face ? <img src={face} alt="" /> : <i>{label.slice(-1)}</i>
              return <section key={passage.key} className={`pwx-stage-passage${me ? ' me' : ''}`}>
                {showLabel && <div className="pwx-stage-who">
                  {me
                    ? <span className="pwx-stage-face" aria-hidden="true">{faceNode}</span>
                    : <button type="button" className={`pwx-stage-face${voices.length ? ' has-voice' : ''}`} aria-label={voices.length ? `看${label}这段的心声` : `${label}的头像`} {...tap(() => { if (voices.length) setVoiceOf({ name: label, voices }) })}>{faceNode}</button>}
                  <span className="pwx-stage-speaker">{label}</span>
                </div>}
                {ownCard && <TheaterSceneCard scene={ownCard} />}
                {passage.paragraphs.map((para, index) => <p key={index} className={para.kind === 'say' ? 'say' : 'narr'}>{para.text}</p>)}
                {passage.typing && <p className="pwx-stage-typing" aria-label={`${passage.name}正在写`}>……</p>}
                {regenId !== null && passage.ids[passage.ids.length - 1] === regenId && <div className="pwx-stage-regen-row"><button type="button" className="pwx-stage-regen" aria-label={`重新生成${passage.name}这段`} {...tap(() => onRegenerate?.(regenId))}>↻ 重新生成</button></div>}
              </section>
            })}
            {ended && <p className="pwx-stage-curtain">— 落幕 —</p>}
            {error && !ended && <p className="pwx-stage-error" role="alert"><span>{error}</span>{onDismissError && <button type="button" aria-label="关掉这条提示" {...tap(onDismissError)}>×</button>}</p>}
          </div>
        </div>
        {!ended && danmakuOn && <PhoneDanmakuLayer items={danmaku} onDone={onDanmakuDone} />}
      </div>
      {!ended && helpError && <p className="pwx-stage-help-error" role="alert"><span>AI 帮答：{helpError}</span><button type="button" aria-label="关掉这条提示" {...tap(() => setHelpError(''))}>×</button></p>}
      {!ended && mentionOpen && mentionList.length > 0 && <div className="pwx-stage-mention" role="listbox" aria-label="@ 谁来接">
        {mentionList.map((member) => <button key={member.id} type="button" role="option" aria-selected="false" {...tap(() => pickMention(member.name))}>{member.avatar ? <img src={member.avatar} alt="" /> : <i>{member.name.slice(-1)}</i>}<span>{member.name}</span></button>)}
        <button type="button" className="cancel" aria-label="不 @ 了" {...tap(() => setMentionOpen(false))}>×</button>
      </div>}
      {!ended && (mentionList.length > 0 || onAddCast) && <div className="pwx-stage-castbar" aria-label="点头像 @ 谁来接；＋ 加人">
        {mentionList.map((member) => <button key={member.id} type="button" className="pwx-stage-at" aria-label={`@${member.name}，让${member.name}来接`} {...tap(() => pickMention(member.name))}>{member.avatar ? <img src={member.avatar} alt="" /> : <i>{member.name.slice(-1)}</i>}<span>@{member.name}</span></button>)}
        {onAddCast && <button type="button" className="pwx-stage-addcast" aria-label="加人 / 请下台" {...tap(() => { setCastError(''); setCastSheet(true) })}>＋ 加人</button>}
      </div>}
      {!ended && <div className="pwx-stage-input">
        {onHelp && <button type="button" className={`pwx-stage-help${helping ? ' busy' : ''}`} disabled={helping} aria-label={helping ? 'AI 帮答正在起草' : 'AI 帮答：替你起草这一段，只填进输入框'} {...tap(help)}>✦</button>}
        <div className={`pwx-stage-field${multi ? ' multi' : ''}`}>
          <textarea ref={inputRef} rows={1} value={line} placeholder={helping ? 'AI 帮答正在起草…' : '你的台词或动作…'} onChange={(event) => onLineChange(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && !window.matchMedia?.('(pointer: coarse)').matches) { event.preventDefault(); send() } }} />
          {inputLines > STAGE_INPUT_EXPAND_LINES && <button type="button" className="pwx-stage-expand" aria-label="展开大编辑框" {...tap(() => setExpanded(true))}>⤢</button>}
        </div>
        <button type="button" className="pwx-stage-say" disabled={!line.trim()} {...tap(send)}>说</button>
      </div>}
      {!ended && expanded && <div className="pwx-stage-editor" role="dialog" aria-label="大编辑框">
        <div className="pwx-stage-editor-head">
          <button type="button" className="pwx-stage-editor-done" {...tap(closeSheet)}>完成</button>
          <strong>你的这一段</strong>
          <button type="button" className="pwx-stage-say" disabled={!line.trim()} {...tap(send)}>说</button>
        </div>
        <textarea ref={sheetRef} value={line} placeholder="你的台词或动作…" onChange={(event) => setLine(event.target.value)} />
      </div>}
      {voiceOf && <PhoneVoiceCard name={voiceOf.name} voice={voiceOf.voices.join('\n')} acts={[]} onClose={() => setVoiceOf(null)} />}
      {castSheet && !ended && <div className="pwx-stage-confirm pwx-stage-castsheet" role="dialog" aria-label="加人">
        <div className="pwx-stage-confirm-card">
          <strong>台上 {cast.length}/{THEATER_LIVE_MAX_CAST}</strong>
          <div className="pwx-stage-castlist">{cast.map((member) => <div key={member.id} className="pwx-stage-castrow">{member.avatar ? <img src={member.avatar} alt="" /> : <i>{member.name.slice(-1)}</i>}<span>{member.name}</span>{onRemoveCast && cast.length > 1 && <button type="button" aria-label={`请${member.name}下台`} {...tap(() => castAction(onRemoveCast, member.id))}>请下台</button>}</div>)}</div>
          <strong>台下 <small>{cast.length >= THEATER_LIVE_MAX_CAST ? '台上满了，先请一位下台' : '点一下拉上场'}</small></strong>
          <div className="pwx-stage-castlist">{audience.length ? audience.map((member) => <button key={member.id} type="button" className="pwx-stage-castrow add" disabled={cast.length >= THEATER_LIVE_MAX_CAST} aria-label={`让${member.name}上场`} {...tap(() => { if (cast.length < THEATER_LIVE_MAX_CAST) castAction(onAddCast, member.id) })}>{member.avatar ? <img src={member.avatar} alt="" /> : <i>{member.name.slice(-1)}</i>}<span>{member.name}</span><b>上场</b></button>) : <p className="pwx-stage-castempty">台下没人能拉（被禁言 / 移出群聊的不算）。</p>}</div>
          {castError && <p className="pwx-theater-error" role="alert">{castError}</p>}
          <div><button type="button" {...tap(() => setCastSheet(false))}>关掉</button></div>
        </div>
      </div>}
      {confirming && <div className="pwx-stage-confirm" role="alertdialog" aria-label="确认落幕">
        <div className="pwx-stage-confirm-card">
          <strong>落幕？</strong>
          <p>落幕后回到戏外日常{theater.wishId ? '，连着的愿望会标成「完成」' : ''}。这场戏还能在群里点开重看。</p>
          <div><button type="button" {...tap(() => setConfirming(false))}>再演会儿</button><button type="button" className="danger" {...tap(() => { setConfirming(false); onEnd() })}>落幕</button></div>
        </div>
      </div>}
    </div>
  </div>
}
