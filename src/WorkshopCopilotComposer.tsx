import { forwardRef, memo, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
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
  /** v398：「＋」直接打开系统选择（图片和文字文件一起），不传就只选图片 */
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
  const textRef = useRef('')
  const areaRef = useRef<HTMLTextAreaElement | null>(null)
  const update = (value: string) => { textRef.current = value; setText(value) }
  useImperativeHandle(ref, () => ({
    getText: () => textRef.current,
    setText: update,
    focus: () => areaRef.current?.focus(),
  }), [])
  // v398：输入框跟顾祁砚一样，平时一行，字多了自己长高（最多约 5 行）
  useLayoutEffect(() => { const el = areaRef.current; if (!el) return; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 128)}px` }, [text])
  const send = () => onSend(textRef.current)
  // 手机上回车 = 换行（键盘显示「换行」），只有「发送」按钮发；电脑上 Enter 发、Shift+Enter 换行。
  const coarse = useMemo(isCoarsePointer, [])

  // v398：左边圆形「＋」直接弹系统的「照片图库 / 拍照 / 选取文件」，少一层；右边小圆箭头发送。
  return <div className="copilot-composer has-plus">
    <div className="copilot-plus-wrap">
      <button type="button" className="copilot-plus" aria-label={imageBusy ? '处理中' : '图片或文件'} disabled={disabled || imageBusy || (imageCount >= 3 && fileCount >= 3)} onClick={() => (onPickFile || onPickImage)()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>
    </div>
    <div className="copilot-input-wrap">
      <textarea ref={areaRef} rows={1} value={text} disabled={disabled} onFocus={onFocus} onChange={(event) => update(event.target.value)} onKeyDown={(event) => { if (copilotEnterSends({ key: event.key, shiftKey: event.shiftKey, isComposing: event.nativeEvent.isComposing, keyCode: event.keyCode }, coarse)) { event.preventDefault(); send() } }} placeholder={placeholder} enterKeyHint={coarse ? 'enter' : 'send'} />
    </div>
    {thinking ? <button type="button" className="copilot-send round stop" aria-label="停止" onClick={onStop}>■</button> : <button type="button" className="copilot-send round" aria-label="发送" disabled={imageBusy || (!text.trim() && !imageCount && !fileCount)} onClick={send}>↑</button>}
  </div>
}))

export default WorkshopCopilotComposer
