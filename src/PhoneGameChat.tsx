import { useEffect, useRef, useState } from 'react'
import './phone-bigtwo.css'

export type GameChatLine = { id: number; name: string; text: string; mine?: boolean }

/** v478 牌桌/卧底面板里的群聊小窗：不用收起也能看到大家在说什么。点一下收起/展开。 */
export function PhoneGameChat({ lines }: { lines: GameChatLine[] }) {
  const [open, setOpen] = useState(true)
  const listRef = useRef<HTMLDivElement>(null)
  const last = lines[lines.length - 1]?.id
  useEffect(() => { const list = listRef.current; if (list) list.scrollTop = list.scrollHeight }, [last, open])
  if (!lines.length) return null
  return <section className={`game-chat${open ? '' : ' closed'}`} aria-label="群聊">
    <button type="button" className="game-chat-toggle" onClick={() => setOpen((value) => !value)}>💬 群聊{open ? '' : ` · ${lines[lines.length - 1].name}：${lines[lines.length - 1].text.slice(0, 18)}`}<i aria-hidden="true">{open ? '收起' : '展开'}</i></button>
    {open && <div ref={listRef} className="game-chat-list">{lines.map((line) => <p key={line.id} className={line.mine ? 'mine' : ''}><b>{line.name}</b>{line.text}</p>)}</div>}
  </section>
}
