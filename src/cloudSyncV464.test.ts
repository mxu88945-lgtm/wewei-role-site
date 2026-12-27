import { describe, expect, it } from 'vitest'
import { assembleChunks, chunkBodies, planChunks } from './cloudSync'

describe('v464 云备份分块', () => {
  it('small keys share a chunk, big keys split, and everything comes back byte-for-byte', () => {
    const data = { 'weijing.a': 'x'.repeat(10), 'weijing.big': '惟'.repeat(25) + '"\n\\', 'weijing.c': '{"k":1}' }
    const plan = planChunks(data, 12)
    expect(plan.every((chunk) => chunk.size <= 12)).toBe(true)
    expect(plan.length).toBeGreaterThan(2)
    const bodies = chunkBodies(data, plan)
    expect(assembleChunks(bodies)).toEqual(data)
    expect(assembleChunks([...bodies].reverse())).toEqual(data)
  })
  it('empty values survive', () => {
    const data = { 'weijing.empty': '', 'weijing.one': '1' }
    expect(assembleChunks(chunkBodies(data, planChunks(data, 5)))).toEqual(data)
  })
})
