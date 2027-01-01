import { useRef, useState } from 'react'
import { PhoneEmojiPanel } from './PhoneWechat'
import { useStickerAnim } from './stickerAnims'
import { NOTO_CREDIT, NOTO_HOSTS, PHONE_NOTO, notoByCode, notoChar, notoUrl, type MessageSticker, type PhoneStickerItem } from './phoneStickers'

/**
 * v413 小手机表情包（照顾祁砚 😊 面板）：
 * - 😊 键下面三个页签：♡ 她存的表情（第一格 ＋ 从相册/文件添加，第二格「粘贴」读剪贴板；点一张直接发；长按改名/删除）、
 *   动 = 内置会动的表情（面板里只画系统字形、不下载，发出去才加载动图）、😊 = 系统 emoji 插进输入框（v412 原样）。
 * - 粘贴一张图 → 弹「发送粘贴的图片」：当表情发（默认）/ 当照片发 + 同时存进表情库。
 */
export type StickerTab = 'fav' | 'noto' | 'emoji'
const PRESS_MS = 520

export function PhoneStickerPanel({ stickers, loaded, onSend, onSendNoto, onAddFiles, onEdit, onPaste, onPickEmoji, onBackspace }: {
  stickers: PhoneStickerItem[]
  loaded: boolean
  onSend: (item: PhoneStickerItem) => void
  onSendNoto: (code: string) => void
  onAddFiles: (files: File[]) => void
  onEdit: (item: PhoneStickerItem) => void
  onPaste: () => void
  onPickEmoji: (emoji: string) => void
  onBackspace: () => void
}) {
  const [tab, setTab] = useState<StickerTab>('fav')
  const fileRef = useRef<HTMLInputElement>(null)
  const pressTimer = useRef(0)
  const pressFired = useRef(false)
  const pressStart = useRef<{ x: number; y: number } | null>(null)
  const cancelPress = () => { window.clearTimeout(pressTimer.current); pressTimer.current = 0; pressStart.current = null }
  const tabs: Array<[StickerTab, string, string]> = [['fav', '♡', '我存的表情'], ['noto', '动', '会动的表情'], ['emoji', '😊', '系统表情']]
  return <div className="pwx-sticker-panel" role="group" aria-label="表情">
    <div className="pwx-sticker-body">
      {tab === 'emoji' && <PhoneEmojiPanel onPick={onPickEmoji} onBackspace={onBackspace} />}
      {tab === 'noto' && <div className="pwx-sticker-grid pwx-noto-grid">
        {PHONE_NOTO.map((item) => <button key={item[0]} type="button" aria-label={item[1]} onPointerDown={(event) => event.preventDefault()} onClick={() => onSendNoto(item[0])}><span>{notoChar(item[0])}</span></button>)}
        <p className="pwx-sticker-tip">点一下发出去就会动。{NOTO_CREDIT}</p>
      </div>}
      {tab === 'fav' && <div className="pwx-sticker-grid">
        <button type="button" className="pwx-sticker-add" aria-label="添加表情" onPointerDown={(event) => event.preventDefault()} onClick={() => fileRef.current?.click()}><span className="pwx-plus">＋</span></button>
        <button type="button" className="pwx-sticker-add pwx-sticker-paste" aria-label="粘贴剪贴板里的表情" onPointerDown={(event) => event.preventDefault()} onClick={onPaste}>粘贴</button>
        {stickers.map((item) => <button key={item.id} type="button" className="pwx-sticker-cell" aria-label={item.name}
          onPointerDown={(event) => {
            event.preventDefault()
            cancelPress(); pressFired.current = false; pressStart.current = { x: event.clientX, y: event.clientY }
            pressTimer.current = window.setTimeout(() => { pressTimer.current = 0; pressFired.current = true; onEdit(item) }, PRESS_MS)
          }}
          onPointerMove={(event) => { const from = pressStart.current; if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > 10) cancelPress() }}
          onPointerUp={cancelPress} onPointerCancel={cancelPress} onPointerLeave={cancelPress}
          onContextMenu={(event) => { event.preventDefault(); cancelPress(); if (!pressFired.current) { pressFired.current = true; onEdit(item) } }}
          onClick={() => { if (pressFired.current) { pressFired.current = false; return } onSend(item) }}>
          <img src={item.dataUrl} alt="" loading="lazy" decoding="async" />
        </button>)}
        {!stickers.length && <p className="pwx-sticker-tip">{loaded ? '点 ＋ 从相册选表情图，或在微信里复制一张表情、回来点「粘贴」（也可以直接粘贴到输入框）。动图会一直动。长按一张可以改名或删除，他按名字用。' : '表情库还没读出来……'}</p>}
      </div>}
    </div>
    <div className="pwx-sticker-tabs" role="tablist">
      {tabs.map(([key, label, name]) => <button key={key} type="button" role="tab" aria-selected={tab === key} aria-label={name} className={tab === key ? 'on' : ''} onPointerDown={(event) => event.preventDefault()} onClick={() => setTab(key)}>{label}</button>)}
    </div>
    <input ref={fileRef} type="file" multiple hidden onChange={(event) => { const files = Array.from(event.currentTarget.files || []); event.currentTarget.value = ''; if (files.length) onAddFiles(files) }} />
  </div>
}

/** 粘贴了图：当表情发 / 当照片发，可同时存进表情库。 */
export function PhonePasteSheet({ urls, onSend, onClose }: { urls: string[]; onSend: (as: 'sticker' | 'photo', save: boolean) => void; onClose: () => void }) {
  const [as, setAs] = useState<'sticker' | 'photo'>('sticker')
  const [save, setSave] = useState(false)
  return <div className="pwx-paste-layer" role="dialog" aria-modal="true" aria-label="发送粘贴的图片" onClick={onClose}>
    <div className="pwx-paste-sheet" onClick={(event) => event.stopPropagation()}>
      <div className="pwx-paste-title">发送粘贴的图片</div>
      <div className="pwx-paste-prev">{urls.map((url, index) => <img key={index} src={url} alt="" />)}</div>
      <div className="pwx-paste-as">
        <button type="button" className={as === 'sticker' ? 'on' : ''} onClick={() => setAs('sticker')}>当表情发</button>
        <button type="button" className={as === 'photo' ? 'on' : ''} onClick={() => setAs('photo')}>当照片发</button>
      </div>
      <label className="pwx-paste-save"><input type="checkbox" checked={save} onChange={(event) => setSave(event.target.checked)} /> 同时存进我的表情</label>
      <div className="pwx-paste-actions">
        <button type="button" onClick={onClose}>取消</button>
        <button type="button" className="go" onClick={() => onSend(as, save)}>发送</button>
      </div>
    </div>
  </div>
}

/** 聊天里的一张表情（不带气泡）。animate=false 时内置表情只画系统字形（省内存）。 */
export function PhoneStickerView({ sticker, stickers, still, animate = true }: { sticker: MessageSticker; stickers: PhoneStickerItem[]; still?: string; animate?: boolean }) {
  const [host, setHost] = useState(0)
  const fav = sticker.favId ? stickers.find((item) => item.id === sticker.favId) : undefined
  const refAnim = useStickerAnim(sticker.animRef)   // v500：粘贴表情的原动图单独存，读到前先显示静图
  const src = fav?.dataUrl || sticker.anim || refAnim || still
  if (src) return <img className="pwx-sticker-img" src={src} alt={sticker.name || '表情'} decoding="async" draggable={false} />
  const noto = notoByCode(sticker.noto)
  if (noto) {
    if (!animate || host >= NOTO_HOSTS.length) return <span className="pwx-sticker-glyph" role="img" aria-label={noto[1]}>{notoChar(noto[0])}</span>
    return <img className="pwx-sticker-img pwx-noto" src={notoUrl(noto[0], host)} alt={notoChar(noto[0])} decoding="async" draggable={false} onError={() => setHost((value) => value + 1)} />
  }
  return <span className="pwx-sticker-text">🙂 {sticker.name}</span>
}
