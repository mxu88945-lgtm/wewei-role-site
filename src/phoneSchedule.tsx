/* eslint-disable react-refresh/only-export-components */
import React, { useEffect, useMemo, useState } from 'react'

export type ScheduleItem = { start: string; end?: string; title: string; place?: string; busy?: boolean; note?: string }
export type DaySchedule = { charId: string; date: string; items: ScheduleItem[]; createdAt: number; edited?: boolean }
export type ScheduleCharacter = { id: string; name: string; description?: string; avatar?: string }
export const SCHEDULES_KEY = 'weijing.schedules'
const locks = new Map<string, Promise<DaySchedule>>()
const pad = (n: number) => String(n).padStart(2, '0')
export const beijingDate = (now = Date.now()) => { const d = new Date(now + 8 * 3600000); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` }
export const beijingTime = (now = Date.now()) => { const d = new Date(now + 8 * 3600000); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` }
export const weekdayText = (date: string) => ['日', '一', '二', '三', '四', '五', '六'][new Date(`${date}T00:00:00+08:00`).getDay()]
const validTime = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
export const validateScheduleItems = (raw: unknown): ScheduleItem[] => {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>(); const out: ScheduleItem[] = []
  for (const value of raw) {
    if (!value || typeof value !== 'object') continue
    const x = value as Record<string, unknown>; const start = x.start; const end = x.end; const title = x.title
    if (!validTime(start) || (end !== undefined && !validTime(end)) || typeof title !== 'string' || !title.trim()) continue
    const item: ScheduleItem = { start, title: title.trim().slice(0, 40) }
    if (end) item.end = end; if (x.place) item.place = String(x.place).slice(0, 30); if (x.busy !== undefined) item.busy = Boolean(x.busy); if (x.note) item.note = String(x.note).slice(0, 80)
    const key = `${item.start}|${item.title}`; if (!seen.has(key)) { seen.add(key); out.push(item) }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start)).slice(0, 12)
}
export const fallbackSchedule = (date: string, charId: string, now = Date.now()): DaySchedule => ({ charId, date, createdAt: now, items: [
  { start: '07:30', end: '08:30', title: '起床和晨间整理' }, { start: '09:00', end: '12:00', title: '忙正事', busy: true }, { start: '12:30', end: '13:30', title: '午饭和休息' }, { start: '14:00', end: '18:00', title: '处理手头的事', busy: true }, { start: '19:00', end: '20:30', title: '晚饭和自由时间' }, { start: '23:00', title: '准备睡觉' },
] })
export const readSchedules = (storage: Storage = localStorage): DaySchedule[] => { try { const all = JSON.parse(storage.getItem(SCHEDULES_KEY) || '[]'); return Array.isArray(all) ? all.filter((x) => x && typeof x.charId === 'string' && typeof x.date === 'string').map((x) => ({ ...x, items: validateScheduleItems(x.items) })).sort((a, b) => b.date.localeCompare(a.date)) : [] } catch { return [] } }
export const writeSchedules = (items: DaySchedule[], storage: Storage = localStorage) => { const keep = items.filter((x) => x.date >= beijingDate(Date.now() - 6 * 86400000)); storage.setItem(SCHEDULES_KEY, JSON.stringify(keep)) }
export const findSchedule = (charId: string, date: string, storage: Storage = localStorage) => readSchedules(storage).find((x) => x.charId === charId && x.date === date)
export const schedulePrompt = (char: ScheduleCharacter, date: string, recent: string, yesterday: string) => `只输出 JSON 数组，不要 Markdown。请为角色「${char.name}」安排今天 ${date}（星期${weekdayText(date)}）的 6-10 项日程。人设前600字：${(char.description || '').slice(0, 600)}\n最近聊天摘要（最多10条）：${recent.slice(0, 1800)}\n昨天日程标题：${yesterday.slice(0, 300)}\n每项格式：{"start":"HH:MM","end":"HH:MM","title":"…","place":"…","busy":true,"note":"…"}。安排要像这个角色真实的一天，时间合理且不要每天完全一样。`
export const parseGeneratedSchedule = (text: string, charId: string, date: string, now = Date.now()): DaySchedule | null => { try { const clean = text.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim(); const parsed = JSON.parse(clean); const items = validateScheduleItems(parsed); return items.length >= 3 ? { charId, date, items, createdAt: now } : null } catch { return null } }
export const getOrCreateSchedule = async (char: ScheduleCharacter, api: { baseUrl: string; apiKey: string; modelName: string }, recent: string, fetcher: typeof fetch = fetch, storage: Storage = localStorage): Promise<DaySchedule> => { const date = beijingDate(); const old = findSchedule(char.id, date, storage); if (old) return old; const key = `${char.id}|${date}`; const running = locks.get(key); if (running) return running; const task = (async () => { const yesterday = findSchedule(char.id, beijingDate(Date.now() - 86400000), storage)?.items.map((x) => x.title).join('、') || ''; try { const res = await fetcher(`${api.baseUrl.replace(/\/$/, '')}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${api.apiKey}` }, body: JSON.stringify({ model: api.modelName, temperature: .85, messages: [{ role: 'user', content: schedulePrompt(char, date, recent, yesterday) }] }) }); const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> }; const result = parseGeneratedSchedule(data.choices?.[0]?.message?.content || '', char.id, date) || fallbackSchedule(date, char.id); const all = readSchedules(storage).filter((x) => !(x.charId === char.id && x.date === date)); writeSchedules([...all, result], storage); return result } catch { const result = fallbackSchedule(date, char.id); writeSchedules([...readSchedules(storage).filter((x) => !(x.charId === char.id && x.date === date)), result], storage); return result } finally { locks.delete(key) } })(); locks.set(key, task); return task }
export const scheduleContextLine = (schedule: DaySchedule, now = Date.now()): string => { const time = beijingTime(now); const current = [...schedule.items].reverse().find((x) => x.start <= time && (!x.end || time < x.end)); const next = schedule.items.find((x) => x.start > time); if (!current && !next) return ''; return `【你的日程】现在${time}，${current ? `你正在${current.title}${current.busy ? '（忙）' : ''}` : '你暂时没有安排'}${next ? `；下一项${next.start}${next.title}` : ''}。`.slice(0, 80) }
export const stripScheduleTags = (text: string) => text.replace(/【你的日程】[^\n]*/g, '').replace(/【日程：[^】]*】/g, '').trim()
export const parseScheduleEdit = (text: string) => { const match = text.match(/【日程：([^】]+)】/); if (!match) return null; const m = match[1].trim().match(/^(\d{1,2}:\d{2})\s+(.+)$/); if (!m || !validTime(m[1])) return null; return { start: m[1].padStart(5, '0'), title: m[2].trim().slice(0, 40), busy: true } as ScheduleItem }

export function PhoneSchedule({ characters, api, onClose }: { characters: ScheduleCharacter[]; api: { baseUrl: string; apiKey: string; modelName: string }; onClose: () => void }) {
  const [charId, setCharId] = useState(characters[0]?.id || ''); const [date, setDate] = useState(beijingDate()); const [tick, setTick] = useState(0); const selected = characters.find((c) => c.id === charId); const schedule = useMemo(() => findSchedule(charId, date), [charId, date, tick])
  useEffect(() => { if (selected && date === beijingDate() && !schedule) void getOrCreateSchedule(selected, api, '').then(() => setTick((x) => x + 1)); }, [selected, date, schedule, api]); useEffect(() => { if (!schedule) return; const t = window.setInterval(() => setTick((x) => x + 1), 60000); return () => window.clearInterval(t) }, [schedule])
  const shift = (n: number) => { const d = new Date(`${date}T00:00:00+08:00`); d.setDate(d.getDate() + n); setDate(d.toISOString().slice(0, 10)) }
  return <section className="content-stack phone-schedule-page"><header className="phone-subhead"><button onClick={onClose}>‹</button><strong>📅 角色日程</strong><button onClick={() => { if (window.confirm('重新生成今天的日程？你手动改过的条目会保留。')) setTick((x) => x + 1) }}>重新生成</button></header><div className="phone-schedule-avatars">{characters.map((c) => <button key={c.id} className={c.id === charId ? 'active' : ''} onClick={() => setCharId(c.id)}>{c.avatar ? <img src={c.avatar} alt="" /> : c.name.slice(-1)}</button>)}</div><nav className="phone-schedule-days"><button onClick={() => shift(-1)}>‹</button><strong>{date} · 星期{weekdayText(date)}</strong><button onClick={() => shift(1)}>›</button></nav>{schedule ? <ol className="phone-schedule-timeline">{schedule.items.map((item) => <li key={`${item.start}-${item.title}`} className={item.start <= beijingTime() && (!item.end || beijingTime() < item.end) ? 'current' : item.start < beijingTime() ? 'past' : ''}><time>{item.start}</time><div><b>{item.title}</b>{item.place && <small>{item.place}</small>}</div></li>)}</ol> : <div className="privacy-note">这一天还没生成日程。回到角色聊天，或重新打开今天的日程，会按需生成。</div>}</section>
}
