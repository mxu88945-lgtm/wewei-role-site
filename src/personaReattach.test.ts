import { describe, expect, it } from 'vitest'
import { reattachPersona, type PersonaWindowState } from './personaWindow'

const thread = (id: string, n: number) => ({ id, title: id, createdAt: 1, updatedAt: 1, messages: Array.from({ length: n }, (_, i) => ({ id: i + 1, role: 'user', text: 'x' })) })
describe('v389 删卡后人格窗口接回新卡', () => {
  it('moves orphan to new card, merges non-empty threads and drops empty shell', () => {
    const state = { version: 2, activeId: 'persona-new', personas: [
      { id: 'persona-old', characterId: 'old', enabled: true, threads: [thread('t1', 5)], activeThreadId: 't1', memories: [{ id: 'm1' }], createdAt: 1, updatedAt: 1 },
      { id: 'persona-new', characterId: 'new', enabled: true, threads: [thread('t2', 0)], activeThreadId: 't2', memories: [], createdAt: 2, updatedAt: 2 },
    ] } as unknown as PersonaWindowState
    const next = reattachPersona(state, 'persona-old', 'new')
    expect(next.personas).toHaveLength(1)
    expect(next.personas[0].id).toBe('persona-old')
    expect(next.personas[0].characterId).toBe('new')
    expect(next.personas[0].threads.map((t) => t.id)).toEqual(['t1'])
    expect(next.activeId).toBe('persona-old')
  })
})
