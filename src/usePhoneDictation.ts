import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

/** v421 小手机：按住说话。手机自带听写（webkitSpeechRecognition），松手把字放进输入框，上滑取消；用不了就提示改用键盘上的麦克风。 */
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean
  start: () => void; stop: () => void; abort: () => void
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
}

export type PhoneDictationState = { active: boolean; cancel: boolean; text: string }

export const DICTATION_CANCEL_PX = 60
const TAP_MS = 260

export function dictationCtor(): (new () => Recognition) | null {
  const w = typeof window === 'undefined' ? null : (window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition })
  return w?.SpeechRecognition || w?.webkitSpeechRecognition || null
}

/** 把听写结果接到草稿后面：中间不硬塞空格，中文直接接上。 */
export function joinDictation(draft: string, heard: string): string {
  const text = heard.trim()
  if (!text) return draft
  if (!draft) return text
  return /[\sA-Za-z0-9]$/.test(draft) && /^[A-Za-z0-9]/.test(text) ? `${draft} ${text}` : draft + text
}

export function usePhoneDictation({ onText, onTap, onFail }: { onText: (text: string) => void; onTap: () => void; onFail: (message: string) => void }) {
  const [state, setState] = useState<PhoneDictationState>({ active: false, cancel: false, text: '' })
  const rec = useRef<Recognition | null>(null)
  const startY = useRef(0)
  const startAt = useRef(0)
  const finalText = useRef('')
  const liveText = useRef('')
  const cancelRef = useRef(false)
  const done = useRef(false)
  const failed = useRef(false)
  const cb = useRef({ onText, onTap, onFail })
  cb.current = { onText, onTap, onFail }

  const finish = useCallback((keep: boolean) => {
    if (done.current) return
    done.current = true
    const heard = (finalText.current + liveText.current).trim()
    setState({ active: false, cancel: false, text: '' })
    if (keep && heard && !failed.current) cb.current.onText(heard)
  }, [])

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    event.preventDefault()
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* 有的浏览器不给 */ }
    startY.current = event.clientY
    startAt.current = Date.now()
    finalText.current = ''; liveText.current = ''; cancelRef.current = false; done.current = false; failed.current = false
    const Ctor = dictationCtor()
    if (!Ctor) { rec.current = null; failed.current = true; return }
    try {
      const r = new Ctor()
      r.lang = 'zh-CN'; r.continuous = true; r.interimResults = true
      r.onresult = (e) => {
        let fin = ''; let live = ''
        for (let i = 0; i < e.results.length; i += 1) { const item = e.results[i]; const t = item[0]?.transcript || ''; if (item.isFinal) fin += t; else live += t }
        finalText.current = fin; liveText.current = live
        setState((s) => s.active ? { ...s, text: fin + live } : s)
      }
      r.onerror = (e) => {
        if (e.error === 'aborted' || e.error === 'no-speech') return
        failed.current = true
        rec.current = null
        setState({ active: false, cancel: false, text: '' })
        done.current = true
        cb.current.onFail(e.error === 'not-allowed' || e.error === 'service-not-allowed'
          ? '这里用不了按住说话（麦克风或听写没开）。点一下这个按钮，用键盘上的麦克风说'
          : '没听清，再按住说一次')
      }
      r.onend = () => { if (rec.current === r) { rec.current = null; finish(!cancelRef.current) } }
      rec.current = r
      r.start()
      setState({ active: true, cancel: false, text: '' })
    } catch {
      rec.current = null; failed.current = true
    }
  }, [finish])

  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!rec.current) return
    const cancel = startY.current - event.clientY > DICTATION_CANCEL_PX
    if (cancel !== cancelRef.current) { cancelRef.current = cancel; setState((s) => ({ ...s, cancel })) }
  }, [])

  const onPointerUp = useCallback(() => {
    const short = Date.now() - startAt.current < TAP_MS
    const r = rec.current
    if (!r) {
      if (failed.current && !done.current) {
        done.current = true
        if (short) cb.current.onTap()
        else cb.current.onFail('这里用不了按住说话。点一下这个按钮，用键盘上的麦克风说')
      }
      return
    }
    if (short) { cancelRef.current = true; rec.current = null; try { r.abort() } catch { /* ignore */ } finish(false); cb.current.onTap(); return }
    try { if (cancelRef.current) r.abort(); else r.stop() } catch { rec.current = null; finish(!cancelRef.current) }
    // 有的系统 stop 之后迟迟不回 onend，2.5 秒兜底收尾
    window.setTimeout(() => { if (!done.current) { if (rec.current === r) rec.current = null; finish(!cancelRef.current) } }, 2500)
  }, [finish])

  const onPointerCancel = useCallback(() => {
    const r = rec.current
    if (!r) return
    cancelRef.current = true; rec.current = null
    try { r.abort() } catch { /* ignore */ }
    finish(false)
  }, [finish])

  useEffect(() => () => { try { rec.current?.abort() } catch { /* ignore */ } }, [])

  return { state, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault() } }
}
