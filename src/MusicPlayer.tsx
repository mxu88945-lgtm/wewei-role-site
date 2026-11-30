/**
 * 一起听歌（v186，移植自伯恩）。
 * - 「＋」更多 → 听歌：打开歌单面板，从「文件」导入 mp3（可连同同名 .lrc），没歌词自动去 lrclib 按时长找最接近的版本。
 * - 有歌在放（或放到一半暂停）时右上角出一个小胶囊：当前歌词 + 上一首/播放/下一首；点唱片收起/展开。
 * - 播完自动下一首，按歌单顺序循环。
 * - 正在放的歌、当前几句歌词、歌单同步进 musicStore，发请求时注入【一起听歌】。
 * - v241：「换词/+词」先选「粘贴歌词」或「从文件选」；网上找不到时直接把歌词贴进来。没时间轴的歌词静态列出来。
 * 不用 backdrop-filter（压在消息区上会卡）。
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { fetchLyricCandidates, isTimed, lyricIndexAt, parseLyrics, shiftLyrics, type LyricLine } from './lyrics'
import { isNoLyricsHint, LYRIC_PASTE_PLACEHOLDER, lyricPasteAction, staticLyricTexts } from './lyricPaste'
import { findTrackByTitle, musicDel, musicGet, musicSet, musicTrackId, useMusicStore, type MusicCommand, type MusicTrack } from './musicStore'
import './music.css'
import NeteasePanel from './NeteasePanel'
import { isNeTrackId, neSongIdOf, neteaseLyric, neteaseReady, neteaseSearch, neteaseSongUrl, neTrackId, neTrackName, type NeteaseSong } from './neteaseMusic'
import { isSafeMode } from './safeMode'
import { useVisibleViewportBox } from './useVisibleViewportBox'

function fmt(sec: number): string {
  if (!isFinite(sec) || sec <= 0) return '0:00'
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`
}
const Prev = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 5.5v13" /><path d="M18 5.8v12.4L8.5 12z" /></svg>
const Next = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 5.5v13" /><path d="M6 5.8v12.4L15.5 12z" /></svg>
const Play = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.8v12.4L18 12z" /></svg>
const Close = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>
const Pause = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5.5v13M15 5.5v13" /></svg>

const offsetKey = (id: string) => `weijing-lyric-offset:${id}`
const getOffset = (id: string) => Number(localStorage.getItem(offsetKey(id)) || 0) || 0

export default function MusicPlayer({ hideFloat = false }: { hideFloat?: boolean } = {}) {
  const { tracks, activeId, mini, sheetOpen, lyrics } = useMusicStore()
  const { setSheetOpen, setMini, addTracks, removeTracks, renameTrack, setActive, setHasLyrics, setNow, setLyrics } = useMusicStore.getState()
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState(0)
  const [dur, setDur] = useState(0)
  const [err, setErr] = useState('')
  const [hint, setHint] = useState('')
  const [offsetView, setOffsetView] = useState(0)
  // v217 歌单「管理」：多选删除（只选一首时可改名）
  const [managing, setManaging] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(() => new Set())
  // v324 网易云页
  const [neOpen, setNeOpen] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const urlRef = useRef('')
  const loadedRef = useRef('')
  const fileRef = useRef<HTMLInputElement>(null)
  const importWantRef = useRef<{ title: string; artist: string } | null>(null)
  const lyricFileRef = useRef<HTMLInputElement>(null)
  const lyricForRef = useRef('')
  const triedRef = useRef(new Set<string>())
  const candRef = useRef(new Map<string, { list: string[]; idx: number }>())
  // v241：歌单行「换词/+词」先弹一个小选择；「粘贴歌词」打开粘贴面板
  const [lyricChoice, setLyricChoice] = useState<MusicTrack | null>(null)
  const [paste, setPaste] = useState<{ id: string; name: string; text: string; had: boolean } | null>(null)
  const [pasteBusy, setPasteBusy] = useState(false)
  const pasteRef = useRef<HTMLTextAreaElement>(null)
  const stateRef = useRef({ tracks, activeId })
  stateRef.current = { tracks, activeId }
  const active = tracks.find((t) => t.id === activeId) ?? tracks[0]

  function ensureAudio(): HTMLAudioElement {
    let a = audioRef.current
    if (a) return a
    a = new Audio()
    const el = a
    let last = 0
    const publish = () => {
      const t = stateRef.current.tracks.find((x) => x.id === loadedRef.current)
      setNow(t ? { name: t.name, playing: !el.paused, pos: el.currentTime, dur: isFinite(el.duration) ? el.duration : 0 } : null)
    }
    el.addEventListener('timeupdate', () => {
      setPos(el.currentTime)
      if (isFinite(el.duration)) setDur(el.duration)
      const n = Date.now()
      if (n - last > 1000) { last = n; publish() }
    })
    el.addEventListener('play', () => { setPlaying(true); publish(); useMusicStore.getState().setAutoplayBlocked('') })
    el.addEventListener('pause', () => { setPlaying(false); publish() })
    el.addEventListener('ended', () => { void step(1, true) })
    el.addEventListener('error', () => {
      if (!el.src) return
      // v324 网易云播放地址过期：清掉，下次点播放会重新取
      if (isNeTrackId(loadedRef.current)) { loadedRef.current = ''; setErr('网易云链接过期了，再点一下播放') } else setErr('这首歌读不出来，可能格式不支持')
    })
    audioRef.current = el
    return el
  }

  function waitDuration(): Promise<number> {
    const a = audioRef.current
    if (!a) return Promise.resolve(0)
    if (isFinite(a.duration) && a.duration > 0) return Promise.resolve(a.duration)
    return new Promise((resolve) => {
      const done = () => { a.removeEventListener('loadedmetadata', done); resolve(isFinite(a.duration) ? a.duration : 0) }
      a.addEventListener('loadedmetadata', done)
      setTimeout(done, 4000)
    })
  }

  async function loadLyrics(id: string) {
    if (isSafeMode()) { setLyrics([]); setHint(''); return } // v245 安全模式不加载歌词
    const raw = await musicGet<string>(`lyric:${id}`).catch(() => null)
    setLyrics(raw ? shiftLyrics(parseLyrics(raw), getOffset(id)) : [])
    setOffsetView(getOffset(id))
    setHint('')
    if (!raw) void autoLyrics(id)
  }

  async function autoLyrics(id: string) {
    if (triedRef.current.has(id)) return
    triedRef.current.add(id)
    const t = stateRef.current.tracks.find((x) => x.id === id)
    if (!t) return
    setHint('正在找歌词…')
    if (isNeTrackId(id)) {
      try {
        const lrc = await neteaseLyric(neSongIdOf(id))
        if (lrc && parseLyrics(lrc).length) {
          await musicSet(`lyric:${id}`, lrc)
          setHasLyrics(id, true)
          if (loadedRef.current === id) { setLyrics(shiftLyrics(parseLyrics(lrc), getOffset(id))); setHint('') }
          return
        }
      } catch { /* 落回 lrclib */ }
    }
    try {
      const list = await fetchLyricCandidates(t.name, await waitDuration())
      candRef.current.set(id, { list, idx: 0 })
      const text = list[0] || ''
      if (!text || !parseLyrics(text).length) { if (loadedRef.current === id) setHint('没找到歌词，可以点「粘贴歌词」自己贴进来'); return }
      await musicSet(`lyric:${id}`, text)
      setHasLyrics(id, true)
      if (loadedRef.current === id) { setLyrics(shiftLyrics(parseLyrics(text), getOffset(id))); setHint('') }
    } catch {
      if (loadedRef.current === id) setHint('歌词没找到（网络不通）')
    }
  }

  async function nextVersion(id: string) {
    const t = stateRef.current.tracks.find((x) => x.id === id)
    if (!t) return
    let c = candRef.current.get(id)
    setHint('正在找别的版本…')
    try {
      if (!c) { c = { list: await fetchLyricCandidates(t.name, await waitDuration()), idx: -1 }; candRef.current.set(id, c) }
      if (!c.list.length) { setHint('网上没找到这首的歌词'); return }
      c.idx = (c.idx + 1) % c.list.length
      await musicSet(`lyric:${id}`, c.list[c.idx])
      setHasLyrics(id, true)
      try { localStorage.removeItem(offsetKey(id)) } catch { /* ignore */ }
      await loadLyrics(id)
      setHint(`第 ${c.idx + 1}/${c.list.length} 版歌词`)
      setTimeout(() => setHint(''), 2500)
    } catch { setHint('网络不通，没找到') }
  }

  function nudge(id: string, delta: number) {
    const next = Math.round((getOffset(id) + delta) * 10) / 10
    try { localStorage.setItem(offsetKey(id), String(next)) } catch { /* ignore */ }
    void loadLyrics(id)
  }

  async function loadTrack(id: string): Promise<HTMLAudioElement | null> {
    const a = ensureAudio()
    if (loadedRef.current === id && a.src) return a
    if (isNeTrackId(id)) {
      // v324 网易云：每次现取播放地址（大约 20 分钟失效）
      let url = ''
      try { url = await neteaseSongUrl(neSongIdOf(id)) } catch (e) { setErr((e as Error).message || '这首暂时放不了'); return null }
      if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = '' }
      a.src = url
      loadedRef.current = id
      setPos(0); setDur(0)
      void loadLyrics(id)
      return a
    }
    const blob = await musicGet<Blob>(`music:${id}`).catch(() => null)
    if (!blob) { setErr('这首歌的文件不见了，删掉重新导入一下～'); return null }
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = URL.createObjectURL(blob)
    a.src = urlRef.current
    loadedRef.current = id
    setPos(0); setDur(0)
    void loadLyrics(id)
    return a
  }

  /** v324：网易云的歌加进歌单（已在歌单的不重复加），返回歌单 id */
  function addNeSongs(songs: NeteaseSong[]): string[] {
    const have = new Set(stateRef.current.tracks.map((t) => t.id))
    const fresh: MusicTrack[] = []
    for (const song of songs) {
      const id = neTrackId(song.songId)
      if (have.has(id)) continue
      have.add(id)
      fresh.push({ id, name: neTrackName(song), title: song.name, artist: song.artist, cover: song.cover })
    }
    if (fresh.length) { addTracks(fresh); stateRef.current = { ...stateRef.current, tracks: [...stateRef.current.tracks, ...fresh] } }
    return songs.map((song) => neTrackId(song.songId))
  }

  async function pickFromNetease(title: string) {
    try {
      const song = (await neteaseSearch(title))[0]
      if (!song) return
      const [id] = addNeSongs([song])
      await playTrack(id, true)
    } catch { /* 搜不到就算了 */ }
  }

  async function playTrack(id: string, auto = false) {
    setErr('')
    // v204：自动切歌时 play()（或读文件）3 秒都没落地，也当被拦下，卡片显示「点播放」。
    let settled = false
    const guard = auto ? window.setTimeout(() => { if (!settled) useMusicStore.getState().setAutoplayBlocked(id) }, 3000) : 0
    try {
      const a = await loadTrack(id)
      if (!a) return
      if (stateRef.current.activeId !== id) setActive(id)
      try { await a.play(); useMusicStore.getState().setAutoplayBlocked('') } catch (e) {
        // v202：自动切歌被 iOS 拦下（没有手势）：不报错，剧情卡上显示「点播放」，她点一下就出声。
        if (auto) useMusicStore.getState().setAutoplayBlocked(id)
        else setErr(`播放失败：${(e as Error).message}`)
      }
    } finally {
      settled = true
      if (guard) window.clearTimeout(guard)
    }
  }

  async function toggle() {
    if (!active) { importWantRef.current = null; fileRef.current?.click(); return }
    const a = ensureAudio()
    if (loadedRef.current === active.id && a.src) {
      if (a.paused) void a.play().catch((e) => setErr(`播放失败：${(e as Error).message}`))
      else a.pause()
      return
    }
    await playTrack(active.id)
  }

  // v344：浮窗 ✕——停歌、清掉进度，唱片收起；下次点歌再出来。
  function closePlayer() {
    const a = audioRef.current
    loadedRef.current = ''
    if (a) { a.pause(); a.removeAttribute('src'); a.load() }
    if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = '' }
    setPos(0); setDur(0); setPlaying(false); setErr(''); setNow(null)
  }

  async function step(dir: 1 | -1, fromEnded = false) {
    const { tracks: ts, activeId: cur } = stateRef.current
    if (!ts.length) return
    if (fromEnded && ts.length === 1) { const a = ensureAudio(); a.currentTime = 0; void a.play().catch(() => {}); return }
    const i = Math.max(0, ts.findIndex((t) => t.id === (loadedRef.current || cur)))
    await playTrack(ts[(i + dir + ts.length) % ts.length].id)
  }

  async function attachLyrics(id: string, file: File) {
    try {
      const text = await file.text()
      if (!parseLyrics(text).length) { setErr('这个歌词文件是空的'); return }
      await musicSet(`lyric:${id}`, text)
      setHasLyrics(id, true)
      if (loadedRef.current === id) await loadLyrics(id)
    } catch (e) { setErr(`歌词保存失败：${(e as Error).message}`) }
  }

  function pickLyricFile(id: string) {
    setLyricChoice(null)
    lyricForRef.current = id
    lyricFileRef.current?.click()
  }

  async function openPaste(t: MusicTrack) {
    setLyricChoice(null)
    const saved = await musicGet<string>(`lyric:${t.id}`).catch(() => null)
    const text = typeof saved === 'string' ? saved : ''
    setPaste({ id: t.id, name: t.name, text, had: Boolean(text.trim()) })
  }

  async function savePaste(raw: string) {
    if (!paste || pasteBusy) return
    const { id } = paste
    const action = lyricPasteAction(raw)
    setPasteBusy(true)
    try {
      if (action.kind === 'clear') {
        await musicDel(`lyric:${id}`)
        setHasLyrics(id, false)
        triedRef.current.add(id) // 她亲手清掉的，别马上又去网上找
        if (loadedRef.current === id) { setLyrics([]); setHint('') }
      } else {
        await musicSet(`lyric:${id}`, action.text)
        setHasLyrics(id, true)
        triedRef.current.add(id)
        if (!paste.had) { try { localStorage.removeItem(offsetKey(id)) } catch { /* ignore */ } }
        if (loadedRef.current === id) await loadLyrics(id)
      }
      setErr('')
      setPaste(null)
    } catch (e) { setErr(`歌词保存失败：${(e as Error).message}`) } finally { setPasteBusy(false) }
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return
    setErr('')
    const all = Array.from(files)
    const base = (n: string) => n.replace(/\.[^.]+$/, '')
    const lrcs = all.filter((f) => /\.(lrc|txt)$/i.test(f.name))
    const metas: MusicTrack[] = []
    try {
      for (const f of all) {
        if (/\.(lrc|txt)$/i.test(f.name) || /^(image|video)\//.test(f.type)) continue
        const id = musicTrackId()
        await musicSet(`music:${id}`, f)
        const lrc = lrcs.find((l) => base(l.name) === base(f.name))
        if (lrc) await musicSet(`lyric:${id}`, await lrc.text())
        metas.push({ id, name: base(f.name), hasLyrics: Boolean(lrc) })
      }
      if (!metas.length && lrcs.length && active) { await attachLyrics(active.id, lrcs[0]); return }
      if (!metas.length) { setErr('没有选到音乐文件'); return }
      addTracks(metas)
      // v202：从剧情卡「点这里导入《X》」来的：导入的歌名对得上就直接放。
      const want = importWantRef.current
      importWantRef.current = null
      const hit = want ? findTrackByTitle(metas, want.title, want.artist) : null
      if (hit) await playTrack(hit.id, true)
    } catch (e) { setErr(`保存失败：${(e as Error).message}`) }
  }

  /** 删歌（单删和批量删共用）：音频、歌词、歌词偏移一起清；正在放的被删就干净停下。 */
  function dropTracks(ids: string[]) {
    if (!ids.length) return
    for (const id of ids) {
      void musicDel(`music:${id}`); void musicDel(`lyric:${id}`)
      try { localStorage.removeItem(offsetKey(id)) } catch { /* ignore */ }
      candRef.current.delete(id); triedRef.current.delete(id)
    }
    if (ids.includes(loadedRef.current)) {
      const a = ensureAudio()
      loadedRef.current = ''
      a.pause(); a.removeAttribute('src'); a.load()
      if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = '' }
      setPlaying(false); setPos(0); setDur(0); setNow(null); setLyrics([]); setHint(''); setErr('')
    }
    removeTracks(ids)
  }

  function del(t: MusicTrack) {
    if (!window.confirm(`删除「${t.name}」？`)) return
    dropTracks([t.id])
  }

  function exitManage() { setManaging(false); setPicked(new Set()) }
  function togglePick(id: string) {
    setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n })
  }
  function delPicked() {
    const ids = tracks.filter((t) => picked.has(t.id)).map((t) => t.id)
    if (!ids.length || !window.confirm(`删除选中的 ${ids.length} 首？`)) return
    dropTracks(ids)
    setPicked(new Set())
    if (ids.length >= tracks.length) setManaging(false)
  }
  function renamePicked() {
    const t = tracks.find((x) => picked.has(x.id))
    if (!t) return
    const name = window.prompt('改个名字', t.name)
    if (name == null || !name.trim() || name.trim() === t.name) return
    renameTrack(t.id, name)
    candRef.current.delete(t.id) // 歌名变了，网上歌词候选按新名字重找
    triedRef.current.delete(t.id)
  }

  useEffect(() => () => { audioRef.current?.pause(); if (urlRef.current) URL.revokeObjectURL(urlRef.current) }, [])

  // v198 剧情美化卡的唱片机：订阅外部指令，在点击的同一调用栈里执行（iOS 才肯出声）。
  const commandRef = useRef<(command: MusicCommand) => void>(() => {})
  commandRef.current = (command) => {
    if (command.kind === 'play') void playTrack(command.id, Boolean(command.auto))
    else if (command.kind === 'toggle') void toggle()
    else void step(command.dir)
  }
  useEffect(() => useMusicStore.subscribe((state, prev) => {
    if (state.command && state.command !== prev.command) commandRef.current(state.command)
    // v202：剧情卡上点「导入《X》」——同一调用栈里点文件框，iOS 才肯弹出选择器。
    if (state.importRequest && state.importRequest !== prev.importRequest) {
      importWantRef.current = { title: state.importRequest.title, artist: state.importRequest.artist }
      fileRef.current?.click()
    }
    if (state.neteasePick && state.neteasePick !== prev.neteasePick) void pickFromNetease(state.neteasePick.title)
  }), [])

  // v217：锁屏 / 控制中心显示歌名，能直接暂停、切上下首（另外两个 app 都有）。
  const sessionName = loadedRef.current ? tracks.find((t) => t.id === loadedRef.current)?.name ?? '' : ''
  useEffect(() => {
    const ms = typeof navigator !== 'undefined' ? navigator.mediaSession : undefined
    if (!ms) return
    try {
      ms.metadata = sessionName && typeof MediaMetadata !== 'undefined' ? new MediaMetadata({ title: sessionName, artist: '一起听歌 · 惟境' }) : null
      ms.playbackState = !sessionName ? 'none' : playing ? 'playing' : 'paused'
    } catch { /* 老系统不支持就算了 */ }
  }, [sessionName, playing])
  useEffect(() => {
    const ms = typeof navigator !== 'undefined' ? navigator.mediaSession : undefined
    if (!ms) return
    const set = (action: MediaSessionAction, fn: (() => void) | null) => { try { ms.setActionHandler(action, fn) } catch { /* ignore */ } }
    set('play', () => { const a = audioRef.current; if (a?.src) void a.play().catch(() => {}); else commandRef.current({ kind: 'toggle', nonce: 0 }) })
    set('pause', () => audioRef.current?.pause())
    set('previoustrack', () => commandRef.current({ kind: 'step', dir: -1, nonce: 0 }))
    set('nexttrack', () => commandRef.current({ kind: 'step', dir: 1, nonce: 0 }))
    return () => { for (const a of ['play', 'pause', 'previoustrack', 'nexttrack'] as MediaSessionAction[]) set(a, null) }
  }, [])

  useEffect(() => { if (!sheetOpen) { setManaging(false); setPicked(new Set()); setLyricChoice(null); setPaste(null) } }, [sheetOpen])
  const kbBox = useVisibleViewportBox(sheetOpen)

  // v241 粘贴面板：挂载时立刻写入可见高度（键盘弹起时贴在键盘上方）
  const pasteOpen = Boolean(paste)
  useEffect(() => {
    if (pasteOpen) (window as Window & { __weijingApplyAppHeight?: () => void }).__weijingApplyAppHeight?.()
  }, [pasteOpen])

  const loaded = Boolean(active && loadedRef.current === active.id)
  const timed = isTimed(lyrics)
  const li = loaded ? lyricIndexAt(lyrics, pos) : -1
  const curLine: LyricLine | undefined = timed && li >= 0 ? lyrics[li] : undefined
  const nextLine: LyricLine | undefined = timed ? lyrics[li + 1] : undefined
  // v200：只在换句时写进 store，剧情美化卡的唱片机条据此显示当前这句歌词。
  const staticLines = loaded ? staticLyricTexts(lyrics) : []
  const publishedLine = timed ? li : -1
  useEffect(() => { useMusicStore.getState().setLyricIndex(publishedLine) }, [publishedLine])
  const inputs = <>
    {/* 不设 accept：iOS 上混入 .lrc 会把 mp3 全部置灰 */}
    <input ref={fileRef} type="file" multiple hidden onChange={(e) => { void onFiles(e.target.files); e.target.value = '' }} />
    <input ref={lyricFileRef} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f && lyricForRef.current) void attachLyrics(lyricForRef.current, f); e.target.value = '' }} />
  </>
  const disc = <span className="wj-music-disc" style={{ animationPlayState: playing ? 'running' : 'paused' }} aria-hidden="true" />

  if (sheetOpen) return createPortal(<div className={`wj-music-layer${kbBox ? ' keyboard' : ''}`} style={kbBox ? { top: kbBox.top, height: kbBox.height, bottom: 'auto' } : undefined} onFocusCapture={(e) => { const t = e.target as HTMLElement; if (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range') window.setTimeout(() => t.scrollIntoView({ block: 'nearest' }), 350) }} role="dialog" aria-modal="true" aria-label="一起听歌">
    <button type="button" className="wj-music-backdrop" aria-label="关闭听歌" onClick={() => setSheetOpen(false)} />
    <section className="wj-music-sheet">
      {inputs}
      <div className="wj-music-head"><strong>♪ 一起听歌</strong><button type="button" className={`wj-ne-tab${neOpen ? ' on' : ''}`} onClick={() => { setNeOpen(!neOpen); setManaging(false) }}>{neOpen ? '我的歌单' : '网易云'}</button><button type="button" aria-label="关闭" onClick={() => setSheetOpen(false)}>×</button></div>
      <div className="wj-music-now">
        {disc}
        <div className="wj-music-info">
          <b>{active ? active.name : '还没有歌'}</b>
          <small>{!active ? '导入几首喜欢的歌，他也能陪你听' : hint && loaded ? hint : curLine ? curLine.text : timed && loaded ? nextLine?.text ?? '♪' : loaded && lyrics.length ? '有歌词（纯文本）' : `${fmt(pos)} / ${fmt(dur)}`}</small>
        </div>
      </div>
      {active && <input className="wj-music-seek" type="range" min={0} max={Math.max(1, dur)} step={0.1} value={Math.min(pos, dur || 0)} aria-label="进度" onChange={(e) => { const a = ensureAudio(); if (a.src) a.currentTime = Number(e.target.value) }} />}
      <div className="wj-music-controls">
        <button type="button" aria-label="上一首" disabled={tracks.length < 2} onClick={() => void step(-1)}><Prev /></button>
        <button type="button" className="main" aria-label={playing ? '暂停' : '播放'} onClick={() => void toggle()}>{playing ? <Pause /> : <Play />}</button>
        <button type="button" aria-label="下一首" disabled={tracks.length < 2} onClick={() => void step(1)}><Next /></button>
      </div>
      {active && loaded && <div className="wj-music-lyric-tools">
        {timed && <><button type="button" onClick={() => nudge(active.id, -0.5)}>提前 0.5s</button><span>{offsetView > 0 ? '+' : ''}{offsetView.toFixed(1)}s</span><button type="button" onClick={() => nudge(active.id, 0.5)}>延后 0.5s</button></>}
        {isNoLyricsHint(hint) && <button type="button" className="push" onClick={() => void openPaste(active)}>粘贴歌词</button>}
        <button type="button" className={isNoLyricsHint(hint) ? '' : 'push'} onClick={() => void nextVersion(active.id)}>换一版歌词</button>
      </div>}
      {staticLines.length > 0 && !hint && <div className="wj-music-static-lyrics" aria-label="歌词">{staticLines.map((line, i) => <p key={i}>{line}</p>)}</div>}
      {err && <p className="wj-music-error">{err}</p>}
      {neOpen && <NeteasePanel onAdd={(songs) => { addNeSongs(songs) }} onPlay={(song, rest) => { const [id] = addNeSongs([song]); void rest; void playTrack(id) }} />}
      {!neOpen && tracks.length > 0 && <div className="wj-music-list-head">
        {managing ? <>
          <button type="button" onClick={() => setPicked(picked.size === tracks.length ? new Set() : new Set(tracks.map((t) => t.id)))}>{picked.size === tracks.length ? '取消全选' : '全选'}</button>
          {picked.size === 1 && <button type="button" onClick={renamePicked}>改名</button>}
          <button type="button" className="danger push" disabled={!picked.size} onClick={delPicked}>删除选中（{picked.size}）</button>
          <button type="button" className="strong" onClick={exitManage}>完成</button>
        </> : <>
          <span>歌单 · {tracks.length} 首</span>
          <button type="button" className="push" onClick={() => setManaging(true)}>管理</button>
        </>}
      </div>}
      {!neOpen && <div className={`wj-music-list${managing ? ' managing' : ''}`}>
        {tracks.map((t) => managing
          ? <button key={t.id} type="button" role="checkbox" aria-checked={picked.has(t.id)} className={`wj-music-pick${picked.has(t.id) ? ' on' : ''}${t.id === active?.id ? ' current' : ''}`} onClick={() => togglePick(t.id)}>
            <span className="box" aria-hidden="true">{picked.has(t.id) ? '✓' : ''}</span>
            <span className="name">{t.name}</span>
          </button>
          : <div key={t.id} className={t.id === active?.id ? 'current' : ''}>
            <button type="button" className="name" onClick={() => void playTrack(t.id)}>{t.name}</button>
            <button type="button" className="mini" onClick={() => setLyricChoice(t)}>{t.hasLyrics ? '换词' : '+词'}</button>
            <button type="button" className="mini danger" aria-label="删除" onClick={() => del(t)}>×</button>
          </div>)}
        {!tracks.length && <p className="wj-music-empty">歌只存在这台手机里 ♡ 原唱的歌词最准。{neteaseReady() ? '' : ' 也可以点右上「网易云」连上网易云。'}</p>}
      </div>}
      {!managing && !neOpen &&       <button type="button" className="wj-music-add" onClick={() => { importWantRef.current = null; fileRef.current?.click() }}>＋ 导入音乐（可连同同名 .lrc 一起选）</button>}
    </section>
    {lyricChoice && createPortal(<div className="wj-lyric-choice-layer" role="dialog" aria-modal="true" aria-label="加歌词">
      <button type="button" className="wj-music-backdrop" aria-label="关闭" onClick={() => setLyricChoice(null)} />
      <div className="wj-lyric-choice">
        <small>{lyricChoice.name}</small>
        <button type="button" onClick={() => void openPaste(lyricChoice)}>粘贴歌词</button>
        <button type="button" onClick={() => pickLyricFile(lyricChoice.id)}>从文件选</button>
        <button type="button" className="cancel" onClick={() => setLyricChoice(null)}>取消</button>
      </div>
    </div>, document.body)}
    {paste && createPortal(<div className="wj-lyric-paste-layer" role="dialog" aria-modal="true" aria-label="粘贴歌词">
      <button type="button" className="wj-music-backdrop" aria-label="取消" onClick={() => setPaste(null)} />
      <form className="wj-lyric-paste" onSubmit={(e) => { e.preventDefault(); void savePaste(pasteRef.current?.value ?? '') }}>
        <div className="wj-lyric-paste-title">
          <strong>{paste.name}</strong>
          {paste.had && <button type="button" onClick={() => { if (pasteRef.current) pasteRef.current.value = ''; pasteRef.current?.focus() }}>清空</button>}
        </div>
        <textarea ref={pasteRef} defaultValue={paste.text} placeholder={LYRIC_PASTE_PLACEHOLDER} aria-label="歌词" spellCheck={false} autoCapitalize="off" autoCorrect="off"
          onFocus={(e) => { const el = e.currentTarget; window.setTimeout(() => el.scrollIntoView({ block: 'center' }), 320) }} />
        <div className="wj-lyric-paste-actions">
          <button type="button" onClick={() => setPaste(null)}>取消</button>
          <button type="submit" className="strong" disabled={pasteBusy}>{pasteBusy ? '保存中…' : '保存'}</button>
        </div>
      </form>
    </div>, document.body)}
  </div>, document.body)

  // v200：剧情美化卡开着时聊天页不显示小浮窗（卡上有自己的唱片机）。只是不渲染按钮，
  // 组件和 audio 元素（ensureAudio 里 new Audio()，不在 DOM 里）都还在，歌不会停。
  if (hideFloat || !active || !loaded || (!playing && pos <= 0)) return inputs
  return createPortal(<div className={`wj-music-float${mini ? ' collapsed' : ''}`} role="group" aria-label="音乐小浮窗">
    {inputs}
    <button type="button" className="disc-btn" aria-label={mini ? '展开' : '收起'} onClick={() => setMini(!mini)}>{disc}</button>
    {!mini && <>
      <button type="button" className="text" onClick={() => setSheetOpen(true)}>{curLine?.text || active.name}</button>
      <button type="button" aria-label="上一首" disabled={tracks.length < 2} onClick={() => void step(-1)}><Prev /></button>
      <button type="button" aria-label={playing ? '暂停' : '播放'} onClick={() => void toggle()}>{playing ? <Pause /> : <Play />}</button>
      <button type="button" aria-label="下一首" disabled={tracks.length < 2} onClick={() => void step(1)}><Next /></button>
      <button type="button" className="close" aria-label="关闭播放器" onClick={closePlayer}><Close /></button>
    </>}
  </div>, document.body)
}
