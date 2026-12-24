import { useMemo, useState, type ReactNode } from 'react'
import type { Character } from './characterCard'
import type { Conversation } from './conversationLifecycle'
import { normalizeStoryCameos, pendingCameoMessages, STORY_CAMEO_BACKGROUND_MAX, STORY_CAMEO_LIMIT, type StoryCameo, type StoryCameoReplyMode } from './storyCameo'
import './story-cameo.css'

/**
 * v432 长剧情「拉客串」面板：从角色库挑人、给每位写跨世界观的背景和关系、选开口方式、请出/请回。
 * 只管设置，不发请求；客串者开口在主聊天里。
 */
export default function StoryCameoPage({ conversation, main, characters, userName, renderApi, onAdd, onUpdate, onDismiss, onRestore, onRemove, onMode, onExtract, group }: {
  conversation: Conversation
  main: Character
  characters: Character[]
  userName: string
  renderApi: (cameo: StoryCameo) => ReactNode
  onAdd: (ids: string[]) => void
  onUpdate: (id: string, patch: Partial<StoryCameo>) => void
  onDismiss: (id: string) => void
  onRestore: (id: string) => void
  onRemove: (id: string) => void
  onMode: (mode: StoryCameoReplyMode) => void
  onExtract: (id: string) => Promise<number>
  /** v433 群剧情：客串者是群里的临时成员（开口按群里的规则），原成员不能被拉成客串。 */
  group?: { title: string; memberNames: string[] }
}) {
  const cameos = normalizeStoryCameos(conversation.cameos)
  const members = useMemo(() => conversation.participantIds || [], [conversation.participantIds])
  const inPlay = (item: StoryCameo) => item.present && (!group || members.includes(item.characterId))
  const present = cameos.filter(inPlay)
  const away = cameos.filter((item) => !inPlay(item))
  const hostLabel = group ? `《${group.title || group.memberNames.join('、')}》` : main.name
  const hostNames = group ? group.memberNames.join('、') : main.name
  const [picking, setPicking] = useState(!cameos.length)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const mode: StoryCameoReplyMode = conversation.cameoReplyMode === 'mention' ? 'mention' : 'natural'
  const card = (id: string) => characters.find((item) => item.id === id)
  const candidates = useMemo(() => {
    const q = query.trim().toLocaleLowerCase()
    return characters.filter((item) => item.id !== main.id && !item.directorTemplateConfig && !present.some((cameo) => cameo.characterId === item.id) && !(group && members.includes(item.id)))
      .filter((item) => !q || `${item.name}${item.tagline || ''}${item.libraryGroup || ''}`.toLocaleLowerCase().includes(q))
  }, [characters, main.id, present, query, group, members])
  const full = present.length >= STORY_CAMEO_LIMIT
  const memoryCount = (id: string) => (conversation.characterMemories?.[id] || []).filter((entry) => entry.enabled !== false).length
  const extract = async (id: string, name: string) => {
    setBusy(id); setNotice('')
    const count = await onExtract(id)
    setBusy('')
    setNotice(count > 0 ? `已给${name}记下 ${count} 条客串记忆。` : count < 0 ? '整理失败了，检查一下记忆接口（长期记忆 → 记忆接口）。' : `${name}这段没有新的值得记的事，或者还没开口。`)
  }

  return <section className="content-stack form-stack story-cameo-page">
    {group ? <div className="privacy-note"><strong>拉客串 · 跨世界观</strong><span>把别的世界观的角色临时拉进群剧情{hostLabel}。他会作为群里的临时成员出现在「成员」里，开口跟群里其他人一样（被 @、轮到他、自然接话都按这个群现在的回复方式）。他带着自己以往剧本、群聊、独立窗口的记忆来；{hostNames}各自只记得和他在别处的交集。只在聊到相关的人和事时才附上片段，不整份塞。</span></div> : <div className="privacy-note"><strong>拉客串 · 跨世界观</strong><span>把别的世界观的角色临时拉进{main.name}的这本戏（比如当男二）。他们各自单独回复，带着自己以往剧本、群聊、独立窗口的记忆来；{main.name}也记得和他们在别处的交集。只在聊到相关的人和事时才附上片段，不整份塞。</span></div>}

    {!group && <><div className="cameo-mode" role="group" aria-label="客串开口方式">
      <span>开口方式</span>
      <button type="button" aria-pressed={mode === 'natural'} onClick={() => onMode('natural')}>自然接话</button>
      <button type="button" aria-pressed={mode === 'mention'} onClick={() => onMode('mention')}>@ 点名</button>
    </div>
    <small className="cameo-hint">{mode === 'natural' ? `${main.name}先回；你这句或${main.name}这段里叫到谁的名字，谁就接着说（没话可以不接）。@ 谁就只让谁回。` : `只有你 @ 的人回复（@所有人 = 都回）；不 @ 就只有${main.name}回。`}</small></>}

    {present.map((cameo) => {
      const character = card(cameo.characterId)
      if (!character) return null
      const pending = pendingCameoMessages(conversation, cameo.characterId).length
      const mem = memoryCount(cameo.characterId)
      return <article className="cameo-card" key={cameo.characterId}>
        <div className="cameo-head">
          <Avatar character={character} />
          <div><strong>{character.name}</strong><small>{[character.libraryGroup, character.tagline].filter(Boolean).join(' · ') || '角色库'}</small></div>
          <button type="button" className="cameo-out" onClick={() => onDismiss(cameo.characterId)}>请出</button>
        </div>
        <label>跨世界观的背景和关系
          <textarea rows={5} maxLength={STORY_CAMEO_BACKGROUND_MAX} value={cameo.background || ''} onChange={(event) => onUpdate(cameo.characterId, { background: event.target.value })} placeholder={`他在这本戏里是谁、和${hostNames}、和${userName}是什么关系。例：${character.name}是${main.name}在军校的旧同窗，如今在对立阵营；认识${userName}三年，一直没说破。\n留空 = 按他原卡的性格自己融进本剧世界观。`} />
        </label>
        <div className="cameo-api">{renderApi(cameo)}</div>
        <div className="cameo-memory">
          <small>{mem ? `已记到他名下 ${mem} 条` : '还没记下客串记忆'}{pending ? ` · ${pending} 条待整理` : ''}（攒够 30 条、或请出时自动整理）</small>
          <button type="button" disabled={busy === cameo.characterId || !pending} onClick={() => void extract(cameo.characterId, character.name)}>{busy === cameo.characterId ? '整理中…' : '现在整理'}</button>
        </div>
      </article>
    })}
    {notice && <div className="privacy-note" role="status">{notice}</div>}

    {away.length > 0 && <div className="cameo-away"><span>请出过的</span>{away.map((cameo) => { const character = card(cameo.characterId); return character ? <div key={cameo.characterId}><span>{character.name}</span><button type="button" disabled={full} onClick={() => onRestore(cameo.characterId)}>请回来</button><button type="button" className="danger" onClick={() => { if (window.confirm(`不再保留${character.name}的客串设置？他说过的话和记下的事都还在。`)) onRemove(cameo.characterId) }}>移除</button></div> : null })}</div>}

    {picking ? <div className="cameo-picker">
      <div className="cameo-picker-top"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜角色名、故事" />{cameos.length > 0 && <button type="button" onClick={() => setPicking(false)}>收起</button>}</div>
      {full && <small className="cameo-hint">同时最多 {STORY_CAMEO_LIMIT} 位客串，先请出一位再拉。</small>}
      <div className="cameo-picker-list">
        {candidates.slice(0, 60).map((character) => <button type="button" key={character.id} disabled={full} onClick={() => { onAdd([character.id]); setQuery('') }}><Avatar character={character} /><span><strong>{character.name}</strong><small>{[character.libraryGroup, character.tagline].filter(Boolean).join(' · ') || '未填写简介'}</small></span><i>＋</i></button>)}
        {!candidates.length && <small className="cameo-hint">没有可以拉的角色了。</small>}
      </div>
    </div> : <button type="button" className="cameo-add" disabled={full} onClick={() => setPicking(true)}>＋ 从角色库拉客串</button>}
  </section>
}

function Avatar({ character }: { character: Pick<Character, 'name' | 'avatar'> }) {
  return character.avatar && /^(?:data:image\/|https?:|blob:|\/)/.test(character.avatar) ? <img className="cameo-avatar" src={character.avatar} alt="" /> : <span className="cameo-avatar">{character.avatar || character.name.slice(0, 1)}</span>
}
