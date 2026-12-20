import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

/**
 * v421/v422 小手机：按住说话（照微信）。用手机自带听写（webkitSpeechRecognition），
 * 照顾祁砚主聊天的做法：continuous=false + interimResults，iPhone 一停顿系统就收段，按住没松手就接着开下一段。
 * 松手把字放进输入框（不自动发），手指滑到左上「取消」再松手就丢掉。
 */
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number
  start: () => void; stop: () => void; abort: () => void
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
}

export type PhoneDictationState = { active: boolean; cancel: boolean; text: string }

const TAP_MS = 220
const MAX_MS = 60000

export function dictationCtor(): (new () => Recognition) | null {
  const w = typeof window === 'undefined' ? null : (window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition })
  return w?.SpeechRecognition || w?.webkitSpeechRecognition || null
}

/** 把听写结果接到草稿后面：中文直接接上，英文数字之间补个空格。 */
export function joinDictation(draft: string, heard: string): string {
  const text = heard.trim()
  if (!text) return draft
  if (!draft) return text
  return /[A-Za-z0-9]$/.test(draft) && /^[A-Za-z0-9]/.test(text) ? `${draft} ${text}` : draft + text
}

/** 手指在不在「取消」区：往上抬过 50px 且在屏幕左半边。 */
export function isDictationCancel(startY: number, x: number, y: number, width: number): boolean {
  return startY - y > 50 && x < width * 0.5
}

export function usePhoneDictation({ onText, onTap, onFail }: { onText: (text: string) => void; onTap: () => void; onFail: (message: string) => void }) {
  const [state, setState] = useState<PhoneDictationState>({ active: false, cancel: false, text: '' })
  const rec = useRef<Recognition | null>(null)
  const holding = useRef(false)
  const startY = useRef(0)
  const startAt = useRef(0)
  const committed = useRef('')
  const segment = useRef('')
  const cancelRef = useRef(false)
  const done = useRef(true)
  const maxTimer = useRef(0)
  const cb = useRef({ onText, onTap, onFail })
  useEffect(() => { cb.current = { onText, onTap, onFail } })

  const heard = () => committed.current + segment.current

  const finish = useCallback((keep: boolean) => {
    if (done.current) return
    done.current = true
    holding.current = false
    window.clearTimeout(maxTimer.current)
    const r = rec.current
    rec.current = null
    if (r) { try { r.abort() } catch { /* ignore */ } }
    const text = heard().trim()
    setState({ active: false, cancel: false, text: '' })
    if (keep && text) cb.current.onText(text)
  }, [])

  const fail = useCallback((message: string) => {
    const had = heard().trim()
    finish(!cancelRef.current)
    if (!had) cb.current.onFail(message)
  }, [finish])

  const startSegment = useCallback((): boolean => {
    const Ctor = dictationCtor()
    if (!Ctor) return false
    const r = new Ctor()
    r.lang = 'zh-CN'; r.continuous = false; r.interimResults = true; r.maxAlternatives = 1
    segment.current = ''
    r.onresult = (e) => {
      if (rec.current !== r) return
      let spoken = ''
      for (let i = 0; i < e.results.length; i += 1) spoken += e.results[i][0]?.transcript || ''
      segment.current = spoken
      setState((s) => s.active ? { ...s, text: heard() } : s)
    }
    r.onerror = (e) => {
      if (rec.current !== r) return
      if (e.error === 'no-speech' || e.error === 'aborted') return
      fail(e.error === 'not-allowed' || e.error === 'service-not-allowed'
        ? '没拿到麦克风或听写权限。设置 → Safari / 这个 App → 麦克风 打开后再试'
        : e.error === 'network' ? '听写连不上网，等下再试' : '没听清，再按住说一次')
    }
    r.onend = () => {
      if (rec.current !== r) return
      committed.current = joinDictation(committed.current, segment.current)
      segment.current = ''
      // 还按着：iPhone 一停顿就收段，接着开下一段；开不了就把已有的字收下
      if (holding.current && !done.current) {
        try { if (startSegment()) return } catch { /* 系统不让自动续 */ }
      }
      finish(!cancelRef.current)
    }
    rec.current = r
    r.start()
    return true
  }, [fail, finish])

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.preventDefault()
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* 有的浏览器不给 */ }
    startY.current = event.clientY
    startAt.current = Date.now()
    committed.current = ''; segment.current = ''; cancelRef.current = false; done.current = false; holding.current = true
    let ok = false
    try { ok = startSegment() } catch { ok = false }
    if (!ok) {
      done.current = true; holding.current = false; rec.current = null
      cb.current.onFail('这台手机用不了按住说话，点左边的键盘按钮，用键盘上的麦克风说')
      return
    }
    setState({ active: true, cancel: false, text: '' })
    window.clearTimeout(maxTimer.current)
    maxTimer.current = window.setTimeout(() => { if (!done.current) { holding.current = false; try { rec.current?.stop() } catch { finish(true) } } }, MAX_MS)
  }, [startSegment, finish])

  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    if (done.current) return
    const cancel = isDictationCancel(startY.current, event.clientX, event.clientY, window.innerWidth || 390)
    if (cancel !== cancelRef.current) { cancelRef.current = cancel; setState((s) => ({ ...s, cancel })) }
  }, [])

  const onPointerUp = useCallback(() => {
    if (done.current) return
    holding.current = false
    if (Date.now() - startAt.current < TAP_MS) { cancelRef.current = true; finish(false); cb.current.onFail('按住不放再说话哦'); return }
    if (cancelRef.current) { finish(false); return }
    const r = rec.current
    if (!r) { finish(true); return }
    // 松手后系统还会补最后几个字：stop 等 onend，最多等 1.2 秒
    try { r.stop() } catch { finish(true); return }
    window.setTimeout(() => finish(true), 1200)
  }, [finish])

  const onPointerCancel = useCallback(() => { if (!done.current) { cancelRef.current = true; finish(false) } }, [finish])

  useEffect(() => () => { window.clearTimeout(maxTimer.current); try { rec.current?.abort() } catch { /* ignore */ } }, [])

  return { state, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault() } }
}
