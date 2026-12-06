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
  onFocus?: () => void
}

/**
 * v366：工坊助手输入框单独成组件，打字只重绘这一小块。
 * 以前输入框的文字放在整个工坊（CharacterWorkshop，草稿编辑区 + 世界书 + 正则 + 实时预览）的 state 里，
 * 每敲一个字整页都要重新渲染一遍，长草稿时 iPhone 上打字明显发卡。
 */
const WorkshopCopilotComposer = memo(forwardRef<WorkshopCopilotComposerHandle, Props>(function WorkshopCopilotComposer({ placeholder, disabled, thinking, imageBusy, imageCount, onSend, onStop, onPickImage, onFocus }, ref) {
  const [text, setText] = useState('')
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

  return <div className="copilot-composer">
    <div className="copilot-input-wrap">
      <textarea ref={areaRef} rows={3} value={text} disabled={disabled} onFocus={onFocus} onChange={(event) => update(event.target.value)} onKeyDown={(event) => { if (copilotEnterSends({ key: event.key, shiftKey: event.shiftKey, isComposing: event.nativeEvent.isComposing, keyCode: event.keyCode }, coarse)) { event.preventDefault(); send() } }} placeholder={placeholder} enterKeyHint={coarse ? 'enter' : 'send'} />
    </div>
    <div className="copilot-actions">
      <button type="button" className="copilot-image-button" disabled={disabled || imageBusy || imageCount >= 3} onClick={onPickImage}>{imageBusy ? '处理中' : '＋ 图片'}</button>
      {thinking ? <button type="button" className="copilot-send stop" onClick={onStop}>停止</button> : <button type="button" className="copilot-send" disabled={imageBusy || (!text.trim() && !imageCount)} onClick={send}>发送</button>}
    </div>
  </div>
}))

export default WorkshopCopilotComposer
