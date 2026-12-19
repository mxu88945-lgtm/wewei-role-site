import { useRef, useState } from 'react'
import { PHONE_WALL_DIM_MAX, PHONE_WALL_GREY, resolvePhoneWall, type PhoneWall, type PhoneWallpapers, type PhoneWallScope } from './phoneWallpaper'

/** v415 小手机「聊天背景」页：当前聊天 / 所有小手机聊天两页签；从相册选、恢复默认、调暗。浮层用 div，不用 header。 */
export function PhoneWallpaperPage({ walls, conversationId, ready, status, onPick, onSet, onDim, onClose }: {
  walls: PhoneWallpapers
  conversationId: string
  ready: boolean
  status: string
  onPick: (scope: PhoneWallScope, file: File) => void
  onSet: (scope: PhoneWallScope, wall: PhoneWall | undefined) => void
  onDim: (scope: PhoneWallScope, dim: number) => void
  onClose: () => void
}) {
  const [scope, setScope] = useState<PhoneWallScope>('chat')
  const fileRef = useRef<HTMLInputElement>(null)
  const shown = resolvePhoneWall(walls, conversationId)
  const own = scope === 'chat' ? walls.chats[conversationId] : walls.all
  // 预览：当前聊天页签看这个聊天实际的样子；所有聊天页签看默认那份。
  const preview = scope === 'chat' ? shown.wall : walls.all || null
  const image = preview?.image || ''
  const dim = preview?.dim || 0
  const followNote = scope === 'chat'
    ? shown.from === 'chat' ? (own?.image ? '这个聊天用自己的背景' : '这个聊天固定用微信浅灰') : shown.from === 'all' ? '现在跟着「所有小手机聊天」的背景' : '现在是默认的微信浅灰'
    : walls.all?.image ? '没单独设过背景的小手机聊天都用这张' : '没单独设过背景的小手机聊天都是微信浅灰'
  return <div className="wx-info-layer pwx-wall-page" role="dialog" aria-modal="true" aria-label="聊天背景">
    <div className="wx-info-header" role="toolbar"><button aria-label="返回" onClick={onClose}>‹</button><strong>聊天背景</strong><span /></div>
    <div className="wx-info-scroll">
      <div className="pwx-wall-tabs" role="tablist">
        <button role="tab" aria-selected={scope === 'chat'} className={scope === 'chat' ? 'active' : ''} onClick={() => setScope('chat')}>当前聊天</button>
        <button role="tab" aria-selected={scope === 'all'} className={scope === 'all' ? 'active' : ''} onClick={() => setScope('all')}>所有小手机聊天</button>
      </div>
      <div className={`pwx-wall-preview${image ? ' has-image' : ''}`} aria-label="背景预览" style={{ backgroundColor: PHONE_WALL_GREY, backgroundImage: image ? `url(${JSON.stringify(image)})` : undefined }}>
        {image && dim > 0 && <i style={{ opacity: dim }} />}
        <small className="pwx-wall-preview-time">18:53</small>
        <div className="pwx-wall-preview-row"><b /><div><em>名字</em><p>这是聊天背景的样子</p></div></div>
        <div className="pwx-wall-preview-row me"><b /><div><p>好看</p></div></div>
      </div>
      <p className="pwx-wall-note">{followNote}</p>
      <section className="wx-info-group">
        <button className="pwx-wall-pick" disabled={!ready} onClick={() => fileRef.current?.click()}><span>从相册选择</span><b>›</b></button>
        {scope === 'chat' ? <>
          <button disabled={!ready} onClick={() => onSet('chat', undefined)}><span>跟随所有小手机聊天</span>{!own && <b className="pwx-wall-check">✓</b>}</button>
          <button disabled={!ready} onClick={() => onSet('chat', { image: '', dim: 0, ts: Date.now() })}><span>微信默认浅灰</span>{own && !own.image && <b className="pwx-wall-check">✓</b>}</button>
        </> : <button disabled={!ready} onClick={() => onSet('all', undefined)}><span>恢复默认（微信浅灰）</span>{!walls.all?.image && <b className="pwx-wall-check">✓</b>}</button>}
      </section>
      {own?.image && <section className="wx-info-group pwx-wall-dim">
        <label><span>调暗背景</span><output>{Math.round(own.dim * 100)}%</output></label>
        <input type="range" aria-label="调暗背景" min={0} max={Math.round(PHONE_WALL_DIM_MAX * 100)} step={1} value={Math.round(own.dim * 100)} disabled={!ready} onChange={(event) => onDim(scope, Number(event.target.value) / 100)} />
        <small>图太亮、字看不清时往右拉。</small>
      </section>}
      {!ready && <p className="pwx-wall-note" role="status">背景还在读取，稍等一下再改。</p>}
      {status && <p className="pwx-wall-note" role="status">{status}</p>}
      <input ref={fileRef} type="file" hidden aria-label="从相册选择聊天背景" onChange={(event) => { const input = event.currentTarget; const file = input.files?.[0]; input.value = ''; if (file) onPick(scope, file) }} />
      <p className="pwx-wall-note">只换小手机聊天的背景；应用主题、普通聊天的壁纸不受影响。</p>
    </div>
  </div>
}
