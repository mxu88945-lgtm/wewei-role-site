import { useEffect, useRef, useState } from 'react'
import { compressPhoneAltAvatar, newPhoneAltId, phoneAltNameError, PHONE_ALT_BIO_MAX, PHONE_ALT_MAX, PHONE_ALT_NAME_MAX, type PhoneAlt, type PhoneAltGender } from './phoneAlts'

/** v489 输入框左边的小头像：点开选「本人」或某个其他身份，之后发言都用它。群里没有其他身份时不出现。 */
export function PhoneAltSwitch({ alts, current, selfName, selfAvatar, onPick }: {
  alts: PhoneAlt[]
  current?: PhoneAlt
  selfName: string
  selfAvatar?: string
  onPick: (id: string | undefined) => void
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => { if (box.current && !box.current.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])
  if (!alts.length) return null
  const face = (name: string, avatar?: string) => avatar ? <img src={avatar} alt="" /> : <i>{name.slice(-1)}</i>
  const pick = (id: string | undefined) => { setOpen(false); onPick(id) }
  return <div className={`pwx-alt-switch${current ? ' is-alt' : ''}`} ref={box}>
    <button type="button" className="pwx-alt-face" aria-haspopup="menu" aria-expanded={open} aria-label={`现在以「${current ? current.name : `${selfName}（本人）`}」的身份说话，点一下切换`} onClick={() => setOpen((value) => !value)}>{current ? face(current.name, current.avatar) : face(selfName, selfAvatar)}</button>
    {open && <div className="pwx-alt-menu" role="menu" aria-label="用哪个身份说话">
      <small>用哪个身份说话</small>
      <button type="button" role="menuitemradio" aria-checked={!current} className={!current ? 'active' : ''} onClick={() => pick(undefined)}>{face(selfName, selfAvatar)}<span>{selfName}<em>本人</em></span></button>
      {alts.map((alt) => <button key={alt.id} type="button" role="menuitemradio" aria-checked={current?.id === alt.id} className={current?.id === alt.id ? 'active' : ''} onClick={() => pick(alt.id)}>{face(alt.name, alt.avatar)}<span>{alt.name}{alt.gender && <em>{alt.gender}</em>}{alt.bio && <small>{alt.bio}</small>}</span></button>)}
    </div>}
  </div>
}

type Draft = { id?: string; name: string; avatar?: string; bio: string; gender?: PhoneAltGender }

/** v489 聊天信息里的「我的其他身份」：新建 / 编辑 / 删除。删了不删历史消息。 */
export function PhoneAltSection({ alts, selfName, takenNames, speakingAs, onSave, onRemove, onSpeakAs }: {
  alts: PhoneAlt[]
  selfName: string
  /** 她本人 + 群友的名字（不能重名）。 */
  takenNames: string[]
  speakingAs?: string
  onSave: (alt: PhoneAlt) => void
  onRemove: (id: string) => void
  onSpeakAs: (id: string | undefined) => void
}) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const startNew = () => { setError(''); setDraft({ name: '', bio: '' }) }
  const startEdit = (alt: PhoneAlt) => { setError(''); setDraft({ id: alt.id, name: alt.name, avatar: alt.avatar, bio: alt.bio || '', gender: alt.gender }) }
  const save = () => {
    if (!draft) return
    const taken = [...takenNames, ...alts.filter((alt) => alt.id !== draft.id).map((alt) => alt.name)]
    const problem = phoneAltNameError(draft.name, taken)
    if (problem) { setError(problem); return }
    onSave({ id: draft.id || newPhoneAltId(), name: draft.name.trim(), ...(draft.avatar ? { avatar: draft.avatar } : {}), ...(draft.bio.trim() ? { bio: draft.bio.trim() } : {}), ...(draft.gender ? { gender: draft.gender } : {}) })
    setDraft(null)
  }
  const pickFile = async (picked: File | undefined) => {
    if (!picked || !draft) return
    setBusy(true)
    try { const avatar = await compressPhoneAltAvatar(picked); setDraft((current) => current ? { ...current, avatar } : current) }
    catch (reason) { setError(reason instanceof Error ? reason.message : '这张图用不了') }
    finally { setBusy(false); if (file.current) file.current.value = '' }
  }
  return <section className="wx-info-group pwx-alt-group">
    <div className="wx-info-title"><span>我的其他身份</span><small>以真人群友身份入群，大家不知道是你</small></div>
    {alts.length === 0 && <p className="pwx-held-empty">还没有。新建一个后，输入框左边会出现小头像，点它切换用谁说话。</p>}
    {alts.map((alt) => <div key={alt.id} className="pwx-held-row pwx-alt-row">
      {alt.avatar ? <img src={alt.avatar} alt="" /> : <i>{alt.name.slice(-1)}</i>}
      <div><span>{alt.name}{alt.gender && <em className="pwx-alt-tag">{alt.gender}</em>}{speakingAs === alt.id && <em className="pwx-alt-tag on">正在用</em>}</span><small>{alt.bio || '没写简介'}</small></div>
      <button type="button" onClick={() => onSpeakAs(speakingAs === alt.id ? undefined : alt.id)}>{speakingAs === alt.id ? '换回本人' : '用它说话'}</button>
      <button type="button" onClick={() => startEdit(alt)}>编辑</button>
      <button type="button" className="danger" onClick={() => { if (window.confirm(`删掉「${alt.name}」？他以前发过的消息会留着。`)) onRemove(alt.id) }}>删除</button>
    </div>)}
    {alts.length < PHONE_ALT_MAX && <button type="button" className="pwx-alt-add" onClick={startNew}><span>＋ 新建一个身份</span><b>›</b></button>}
    {draft && <div className="pwx-voice-layer pwx-mute-layer" role="dialog" aria-modal="true" aria-label={draft.id ? '编辑身份' : '新建身份'} onClick={() => setDraft(null)}>
      <div className="pwx-voice-card pwx-mute-card pwx-alt-card" onClick={(event) => event.stopPropagation()}>
        <strong className="pwx-mute-title">{draft.id ? '编辑身份' : '新建身份'}</strong>
        <div className="pwx-alt-avatar-row">
          <button type="button" className="pwx-alt-avatar" aria-label="选头像" disabled={busy} onClick={() => file.current?.click()}>{draft.avatar ? <img src={draft.avatar} alt="" /> : <i>{busy ? '…' : draft.name.trim().slice(-1) || '＋'}</i>}</button>
          <div><small>头像（可不选）</small>{draft.avatar && <button type="button" className="pwx-alt-link" onClick={() => setDraft({ ...draft, avatar: undefined })}>去掉头像</button>}</div>
          <input ref={file} type="file" accept="image/*" hidden onChange={(event) => void pickFile(event.target.files?.[0])} />
        </div>
        <label className="pwx-alt-field"><span>名字（必填）</span><input value={draft.name} maxLength={PHONE_ALT_NAME_MAX} placeholder="例如：林子" onChange={(event) => { setError(''); setDraft({ ...draft, name: event.target.value }) }} /></label>
        <div className="pwx-alt-field"><span>性别</span><div className="wx-info-chips pwx-mute-chips">
          {([undefined, '男', '女'] as const).map((value) => <button key={value || 'none'} type="button" className={draft.gender === value ? 'active' : ''} onClick={() => setDraft({ ...draft, gender: value })}>{value || '不填'}</button>)}
        </div></div>
        <label className="pwx-alt-field"><span>简介（可不填）</span><textarea rows={2} maxLength={PHONE_ALT_BIO_MAX} value={draft.bio} placeholder={`TA 是谁、和你什么关系，例如：${selfName || '我'}的大学室友`} onChange={(event) => setDraft({ ...draft, bio: event.target.value })} /></label>
        {error && <small className="pwx-alt-error" role="alert">{error}</small>}
        <small className="pwx-mute-hint">群里大家会把 TA 当成另一个真人，不知道是你。简介会告诉大家 TA 是谁。</small>
        <div className="pwx-mute-actions"><button type="button" onClick={() => setDraft(null)}>取消</button><button type="button" className="primary" disabled={busy} onClick={save}>保存</button></div>
      </div>
    </div>}
  </section>
}
