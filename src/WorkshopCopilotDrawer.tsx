import { fetchApiModels } from './chatApi'
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { MAX_COPILOT_NAME } from './workshopCopilotIdentity'
import { loadCopilotPersona, saveCopilotPersona } from './workshopCopilotMemory'
import { WORKSHOP_IMAGE_SIZES, switchWorkshopImageGenKind, type WorkshopImageGenConfig } from './workshopImageGen'

// v395：AI 工坊窗口 ••• 改成右侧抽屉，样式与人格窗口的「窗口与设置」同一套（persona-* 类）。
type Tap = (action: () => void) => { onPointerUp: (event: PointerEvent) => void; onClick: () => void }
export type WorkshopDrawerPanel = 'home' | 'identity' | 'persona' | 'imagegen' | 'refs' | 'quick' | 'model' | 'session' | 'preview'
type IconName = 'brush' | 'auto' | 'memory' | 'refs' | 'quick' | 'compress' | 'model' | 'session' | 'preview' | 'clear' | 'person'
const ICONS: Record<IconName, string> = {
  brush: 'M4 5h16v14H4V5Zm0 11 4.5-4.5 3.5 3.5 2.5-2.5L20 18M15 9.5a1.5 1.5 0 1 0 0-.01',
  auto: 'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z',
  memory: 'm12 3 8 9-8 9-8-9 8-9Z',
  refs: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15Z',
  quick: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10Z',
  compress: 'M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7',
  model: 'M8 3v3m8-3v3M8 18v3m8-3v3M3 8h3m-3 8h3m12-8h3m-3 8h3M6 6h12v12H6V6Zm4 4h4v4h-4v-4Z',
  session: 'M3 11a9 9 0 1 1 3 8M3 5v6h6m3-4v5l3 2',
  preview: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  clear: 'M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14',
  person: 'M20 21v-1a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
}
const TITLES: Record<Exclude<WorkshopDrawerPanel, 'home'>, string> = { identity: '头像与名字', persona: '人设', imagegen: '生图模型', refs: '参考卡', quick: '快捷说法', model: '模型与渠道', session: '已压缩的会话记忆', preview: '草稿预览' }

function Icon({ name }: { name: IconName }) {
  return <span className="persona-settings-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[name]} /></svg></span>
}

function Row({ icon, title, description, value, disabled, danger, chevron = true, onSelect, tap }: { icon: IconName; title: string; description: string; value?: string; disabled?: boolean; danger?: boolean; chevron?: boolean; onSelect: () => void; tap: Tap }) {
  return <button type="button" className={`persona-settings-row${danger ? ' ww-drawer-danger' : ''}`} disabled={disabled} {...tap(() => { if (!disabled) onSelect() })}>
    <Icon name={icon} /><span className="persona-settings-copy"><strong>{title}</strong><small>{description}</small></span>
    {value && <span className="persona-settings-value" title={value}>{value}</span>}{chevron && <span className="persona-settings-chevron" aria-hidden="true">›</span>}
  </button>
}

export function CopilotAvatar({ avatar, size = '' }: { avatar: string; size?: string }) {
  return <span className={`persona-avatar ww-copilot-avatar ${size}`}>{avatar ? <img src={avatar} alt="" /> : '✦'}</span>
}

export default function WorkshopCopilotDrawer({ open, panel, onPanel, onClose, tap, name, avatar, customName, onRename, onAvatarFile, onResetAvatar, autoApply, onToggleAutoApply, memoryCount, memoryHint, onMemory, refLabel, refPicker, quickPrompts, compressing, canCompress, onCompress, sessionMemory, preview, modelLabel, apiPicker, imageGen, imageGenLabel, onImageGen, canClear, onClear, hint }: {
  open: boolean; panel: WorkshopDrawerPanel; onPanel: (panel: WorkshopDrawerPanel) => void; onClose: () => void; tap: Tap
  name: string; avatar: string; customName: string; onRename: (name: string) => void; onAvatarFile: (file: File) => void; onResetAvatar: () => void
  autoApply: boolean; onToggleAutoApply: () => void
  memoryCount: number; memoryHint: string; onMemory: () => void
  refLabel: string; refPicker: ReactNode; quickPrompts: ReactNode
  compressing: boolean; canCompress: boolean; onCompress: () => void
  sessionMemory: string; preview: ReactNode
  modelLabel: string; apiPicker: ReactNode
  imageGen: WorkshopImageGenConfig; imageGenLabel: string; onImageGen: (next: WorkshopImageGenConfig) => void
  canClear: boolean; onClear: () => void; hint: string
}) {
  const asideRef = useRef<HTMLElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [clearArmed, setClearArmed] = useState(false)
  const [draftName, setDraftName] = useState(customName)
  // v398：人设从记忆库里搬出来，抽屉里单独一项；返回或关掉时自动保存。
  const [persona, setPersona] = useState(loadCopilotPersona)
  const [personaDraft, setPersonaDraft] = useState(persona)
  useEffect(() => { if (panel === 'persona') setPersonaDraft(persona) }, [panel, persona])
  useEffect(() => { if (panel === 'identity') setDraftName(customName) }, [panel, customName])
  useEffect(() => { if (!open) setClearArmed(false) }, [open])
  useEffect(() => {
    if (!open) return
    ;(window as Window & { __weijingApplyAppHeight?: () => void }).__weijingApplyAppHeight?.()
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); onClose() } }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])
  if (!open) return null
  const scrollField = (target: HTMLElement) => window.setTimeout(() => target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 320)
  const commitPersona = () => { if (personaDraft !== persona) { saveCopilotPersona(personaDraft); setPersona(personaDraft) } }
  const leave = () => { if (panel === 'identity') commitName(); if (panel === 'persona') commitPersona() }
  const commitName = () => { const next = draftName.replace(/\s+/g, ' ').trim().slice(0, MAX_COPILOT_NAME); if (next !== customName) onRename(next) }

  return <div className="drawer-layer persona-drawer-layer ww-drawer-layer" role="presentation">
    <button type="button" className="drawer-backdrop" aria-label="关闭侧栏" {...tap(onClose)} />
    <aside ref={asideRef} className="app-drawer persona-drawer right-drawer ww-drawer" role="dialog" aria-modal="true" aria-label="工坊助手设置">
      <header className={`persona-settings-header ${panel === 'home' ? 'is-home' : ''}`}>
        {panel !== 'home' && <button type="button" className="persona-settings-back" aria-label="返回设置" {...tap(() => { leave(); onPanel('home') })}>‹</button>}
        {panel === 'home' && <button type="button" className="ww-drawer-avatar-button" aria-label="改头像和名字" {...tap(() => onPanel('identity'))}><CopilotAvatar avatar={avatar} size="large" /></button>}
        <div><small>{panel === 'home' ? 'AI 工坊' : name}</small><h2>{panel === 'home' ? name : TITLES[panel]}</h2>{panel === 'home' && <p>陪你一起捏卡、改卡，想到什么就说。</p>}</div>
        <button type="button" className="persona-settings-close" aria-label="关闭" {...tap(() => { leave(); onClose() })}>×</button>
      </header>
      <div className="right-drawer-scroll">
        {panel === 'home' && <div className="persona-settings-home">
          <p className="persona-settings-caption">一起做卡</p>
          <section className="persona-settings-group" aria-label="一起做卡">
            <div className="persona-settings-row persona-settings-toggle">
              <Icon name="auto" /><span className="persona-settings-copy"><strong>直接改</strong><small>{autoApply ? '改完立刻写进草稿，不满意点「撤销上一步」' : '每次先给你看，点「写入整个工坊」才生效'}</small></span>
              <button type="button" className={`switch ${autoApply ? 'on' : ''}`} aria-label="直接改" aria-pressed={autoApply} {...tap(onToggleAutoApply)}><span /></button>
            </div>
            <Row icon="person" title="人设" description="它的性格、说话方式和做卡习惯，每轮都带上" value={persona.trim() ? `${persona.trim().length} 字` : '没写'} onSelect={() => onPanel('persona')} tap={tap} />
            <Row icon="memory" title="记忆库" description={memoryHint} value={`${memoryCount} 条`} onSelect={onMemory} tap={tap} />
            <Row icon="refs" title="参考卡" description="从角色库选 1–3 张给它读，只读不改" value={refLabel || '没选'} onSelect={() => onPanel('refs')} tap={tap} />
            <Row icon="quick" title="快捷说法" description="点一下就替你说出口" onSelect={() => onPanel('quick')} tap={tap} />
            <Row icon="model" title="模型与渠道" description="和工坊页「生成所用渠道」是同一个设置" value={modelLabel} onSelect={() => onPanel('model')} tap={tap} />
            <Row icon="brush" title="生图模型" description="说「画张形象图」它就照卡画，能设为卡面" value={imageGenLabel} onSelect={() => onPanel('imagegen')} tap={tap} />
          </section>
          <p className="persona-settings-caption">会话</p>
          <section className="persona-settings-group" aria-label="会话">
            <Row icon="compress" title="压缩上下文" description="聊太长时把早先的对话压成摘要，原记录不删" value={compressing ? '压缩中…' : ''} chevron={false} disabled={!canCompress} onSelect={onCompress} tap={tap} />
            {sessionMemory && <Row icon="session" title="已压缩的会话记忆" description="这张卡之前聊过的摘要" onSelect={() => onPanel('session')} tap={tap} />}
            {preview && <Row icon="preview" title="草稿预览" description="开场白和气泡现在的样子" onSelect={() => onPanel('preview')} tap={tap} />}
            <Row icon="clear" danger title={clearArmed ? '再点一次，确认清空' : '清空会话'} description="清掉这段聊天，记忆库里记得的你不删" chevron={false} disabled={!canClear} onSelect={() => { if (!clearArmed) { setClearArmed(true); return } setClearArmed(false); onClear() }} tap={tap} />
          </section>
          <p className="persona-settings-footer">{hint}</p>
        </div>}
        {panel === 'identity' && <div className="ww-drawer-identity">
          <button type="button" className="ww-drawer-avatar-pick" {...tap(() => fileRef.current?.click())}><CopilotAvatar avatar={avatar} size="large" /><span>换头像</span></button>
          <input ref={fileRef} className="copilot-image-input" type="file" accept="image/*" onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) onAvatarFile(file); event.currentTarget.value = '' }} />
          {avatar && <button type="button" className="ww-drawer-link" {...tap(onResetAvatar)}>换回默认 ✦</button>}
          <label className="ww-drawer-field"><span>名字</span>
            <input type="text" value={draftName} maxLength={MAX_COPILOT_NAME} placeholder="工坊助手" onFocus={(event) => scrollField(event.currentTarget)} onChange={(event) => setDraftName(event.target.value)} onBlur={commitName} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() } }} />
          </label>
          <small className="ww-drawer-note">名字会告诉它，它以后就用这个名字自称。留空就叫「工坊助手」。</small>
        </div>}
        {panel === 'persona' && <div className="ww-drawer-persona">
          <textarea rows={14} value={personaDraft} placeholder="比如：你叫……，是我长期合作的角色卡搭档，说话直接，审美偏清爽……" onFocus={(event) => scrollField(event.currentTarget)} onChange={(event) => setPersonaDraft(event.target.value)} onBlur={commitPersona} />
          <small className="ww-drawer-note">{personaDraft.trim() ? `${personaDraft.trim().length} 字 · ` : ''}写好返回就自动保存。头像和名字在顶上点头像改。</small>
        </div>}
        {panel === 'imagegen' && <div className="ww-drawer-imagegen">
          <div className="ww-drawer-seg" role="radiogroup" aria-label="接口类型">
            {([['images', '专门生图接口', 'gpt-image、dall-e 这类'], ['chat', '聊天里出图', 'gemini image 这类']] as const).map(([kind, label, sub]) => <button type="button" key={kind} role="radio" aria-checked={imageGen.kind === kind} className={imageGen.kind === kind ? 'active' : ''} {...tap(() => onImageGen(switchWorkshopImageGenKind(imageGen, kind)))}><b>{label}</b><small>{sub}</small></button>)}
          </div>
          <label className="ww-drawer-field"><span>接口地址 Base URL</span><input type="url" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={imageGen.baseUrl} placeholder="https://…/v1" onFocus={(event) => scrollField(event.currentTarget)} onChange={(event) => onImageGen({ ...imageGen, baseUrl: event.target.value })} /></label>
          <label className="ww-drawer-field"><span>密钥</span><input type="password" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={imageGen.apiKey} placeholder="sk-…" onFocus={(event) => scrollField(event.currentTarget)} onChange={(event) => onImageGen({ ...imageGen, apiKey: event.target.value })} /></label>
<ImageModelField key={imageGen.kind} config={imageGen} onChange={onImageGen} onFocusField={scrollField} tap={tap} />
          <div className="ww-drawer-field"><span>画幅</span><div className="ww-drawer-chips">{WORKSHOP_IMAGE_SIZES.map((size) => <button type="button" key={size.value} className={imageGen.size === size.value ? 'active' : ''} aria-pressed={imageGen.size === size.value} {...tap(() => onImageGen({ ...imageGen, size: size.value }))}>{size.label}</button>)}</div></div>
          <small className="ww-drawer-note">填好就能用：聊天里说「给他画张形象图」，它会照卡里的外貌写提示词去画。图下面可以「设为卡面」或直接「下载角色卡 PNG」（带元数据）。密钥只存在这台手机上。</small>
        </div>}
        {panel === 'refs' && refPicker}
        {panel === 'quick' && <div className="ww-drawer-quick">{quickPrompts}</div>}
        {panel === 'model' && <div className="ww-drawer-model">{apiPicker}</div>}
        {panel === 'session' && <div className="ww-drawer-session"><p>{sessionMemory}</p></div>}
        {panel === 'preview' && preview}
      </div>
    </aside>
  </div>
}

// v399.1：生图模型也能「获取模型」，能画图的排前面
const IMAGE_MODEL_PATTERN = /image|dall|imagen|flux|seedream|kolors|banana|midjourney|mj[-_]|stable|sdxl|\bsd\d|cogview|wanx|hidream|recraft|ideogram|qwen-image/i
function ImageModelField({ config, onChange, onFocusField, tap }: { config: WorkshopImageGenConfig; onChange: (next: WorkshopImageGenConfig) => void; onFocusField: (element: HTMLElement) => void; tap: Tap }) {
  const [models, setModels] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [onlyImage, setOnlyImage] = useState(true)
  const load = async () => {
    setLoading(true); setError('')
    try {
      const list = (await fetchApiModels({ baseUrl: config.baseUrl, apiKey: config.apiKey, protocol: 'openai' })).map((model) => model.id)
      setModels(list)
      if (!list.length) setError('这个接口没返回模型列表，手动填模型名也行。')
      setOnlyImage(list.some((id) => IMAGE_MODEL_PATTERN.test(id)))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '获取失败，手动填模型名也行。')
    } finally { setLoading(false) }
  }
  const imageCount = models.filter((id) => IMAGE_MODEL_PATTERN.test(id)).length
  const shown = onlyImage && imageCount ? models.filter((id) => IMAGE_MODEL_PATTERN.test(id)) : models
  return <div className="ww-drawer-field">
    <span className="ww-drawer-field-head">模型名<button type="button" className="ww-drawer-fetch" disabled={loading || !config.baseUrl.trim() || !config.apiKey.trim()} {...tap(() => { void load() })}>{loading ? '获取中…' : models.length ? '重新获取' : '获取模型'}</button></span>
    <input type="text" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={config.model} placeholder={config.kind === 'chat' ? 'gemini-2.5-flash-image' : 'gpt-image-1'} onFocus={(event) => onFocusField(event.currentTarget)} onChange={(event) => onChange({ ...config, model: event.target.value })} />
    {error && <small className="ww-drawer-note">{error}</small>}
    {!!models.length && <>
      {!!imageCount && imageCount < models.length && <div className="ww-drawer-chips"><button type="button" className={onlyImage ? 'active' : ''} {...tap(() => setOnlyImage(true))}>能画图的 {imageCount}</button><button type="button" className={onlyImage ? '' : 'active'} {...tap(() => setOnlyImage(false))}>全部 {models.length}</button></div>}
      <div className="ww-drawer-model-list">{shown.map((id) => <button type="button" key={id} className={config.model === id ? 'active' : ''} aria-pressed={config.model === id} {...tap(() => onChange({ ...config, model: id }))}>{config.model === id ? '✓ ' : ''}{id}</button>)}</div>
    </>}
  </div>
}
