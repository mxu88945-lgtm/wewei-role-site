import { forwardRef, memo, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { copilotEnterSends, isCoarsePointer } from './workshopCopilotLayout'

export type WorkshopCopilotComposerHandle = {
  getText: () => string
  setText: (text: string) => void
  focus: () => void
}

type Props = {
  placeholder: string
  disabled: boolean
  thinking: boolean
  imageBusy: boolean
  imageCount: number
  onSend: (text: string) => void
  onStop: () => void
  onPickImage: () => void
  /** v397：「＋」菜单里的「文件」（txt / md / json 角色卡等文字文件），不传就只有图片 */
  onPickFile?: () => void
  /** v397：待发送的文件数（算进「能不能发送」） */
  fileCount?: number
  onFocus?: () => void
}

/**
 * v366：工坊助手输入框单独成组件，打字只重绘这一小块。
 * 以前输入框的文字放在整个工坊（CharacterWorkshop，草稿编辑区 + 世界书 + 正则 + 实时预览）的 state 里，
 * 每敲一个字整页都要重新渲染一遍，长草稿时 iPhone 上打字明显发卡。
 */
const WorkshopCopilotComposer = memo(forwardRef<WorkshopCopilotComposerHandle, Props>(function WorkshopCopilotComposer({ placeholder, disabled, thinking, imageBusy, imageCount, onSend, onStop, onPickImage, onPickFile, fileCount = 0, onFocus }, ref) {
  const [text, setText] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const textRef = useRef('')
  const areaRef = useRef<HTMLTextAreaElement | null>(null)
  const update = (value: string) => { textRef.current = value; setText(value) }
  useImperativeHandle(ref, () => ({
    getText: () => textRef.current,
    setText: update,
    focus: () => areaRef.current?.focus(),
  }), [])
  const send = () => onSend(textRef.current)
  // 手机上回车 = 换行（键盘显示「换行」），只有「发送」按钮发；电脑上 Enter 发、Shift+Enter 换行。
  const coarse = useMemo(isCoarsePointer, [])

  const pick = (action?: () => void) => { setMenuOpen(false); action?.() }
  // v397：跟其他窗口一样——左边圆形「＋」（点开：图片 / 文件），右边小圆箭头发送。
  return <div className="copilot-composer has-plus">
    <div className="copilot-plus-wrap">
      {menuOpen && <button type="button" className="copilot-plus-scrim" aria-label="收起菜单" onClick={() => setMenuOpen(false)} />}
      <button type="button" className={`copilot-plus${menuOpen ? ' open' : ''}`} aria-label={imageBusy ? '处理中' : '更多：图片或文件'} aria-expanded={menuOpen} disabled={disabled || imageBusy} onClick={() => setMenuOpen((open) => !open)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>
      {menuOpen && <div className="copilot-plus-menu" role="menu">
        <button type="button" role="menuitem" disabled={imageCount >= 3} onClick={() => pick(onPickImage)}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="m4.5 17 4.8-4.6 3.4 3.1 2.6-2.3 4.2 3.8" /></svg>图片{imageCount ? ` · ${imageCount}/3` : ''}</button>
        {onPickFile && <button type="button" role="menuitem" disabled={fileCount >= 3} onClick={() => pick(onPickFile)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>文件{fileCount ? ` · ${fileCount}/3` : ''}</button>}
      </div>}
    </div>
    <div className="copilot-input-wrap">
      <textarea ref={areaRef} rows={3} value={text} disabled={disabled} onFocus={onFocus} onChange={(event) => update(event.target.value)} onKeyDown={(event) => { if (copilotEnterSends({ key: event.key, shiftKey: event.shiftKey, isComposing: event.nativeEvent.isComposing, keyCode: event.keyCode }, coarse)) { event.preventDefault(); send() } }} placeholder={placeholder} enterKeyHint={coarse ? 'enter' : 'send'} />
    </div>
    {thinking ? <button type="button" className="copilot-send round stop" aria-label="停止" onClick={onStop}>■</button> : <button type="button" className="copilot-send round" aria-label="发送" disabled={imageBusy || (!text.trim() && !imageCount && !fileCount)} onClick={send}>↑</button>}
  </div>
}))

export default WorkshopCopilotComposer
