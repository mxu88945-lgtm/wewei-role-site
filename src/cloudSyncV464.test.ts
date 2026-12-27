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

import { ChunkWriter, jsonPieces } from './cloudSync'
import { stripSecrets } from './backupStore'

describe('v464b 流式序列化', () => {
  const sample = { a: 1, u: undefined, f: () => 1, d: new Date(0), list: [1, undefined, 'x', { apiKey: 'sk-1', deep: { deeper: { deepest: [{ apiKey: 'sk-2', n: null }] } } }], s: '惟"\n\\', apiKey: 'sk-top', nested: { apiKey: 5 } }
  it('matches JSON.stringify exactly', () => {
    expect([...jsonPieces(sample, false)].join('')).toBe(JSON.stringify(sample))
    expect([...jsonPieces([], false)].join('')).toBe('[]')
    expect([...jsonPieces({}, false)].join('')).toBe('{}')
    expect([...jsonPieces('plain', false)].join('')).toBe('"plain"')
  })
  it('redacts apiKey strings at any depth like stripSecrets', () => {
    expect([...jsonPieces(sample, true)].join('')).toBe(JSON.stringify(stripSecrets(JSON.parse(JSON.stringify(sample)))))
  })
  it('ChunkWriter output reassembles, including empty keys', async () => {
    const bodies: string[] = []
    const writer = new ChunkWriter(async (_i, body) => { bodies.push(body) }, 7)
    writer.touch('weijing.empty')
    for (const [key, piece] of [['weijing.a', 'abc'], ['weijing.a', 'defghij'], ['weijing.b', '惟境惟境惟境惟境惟境']] as const) { writer.touch(key); await writer.write(key, piece) }
    await writer.flush()
    expect(assembleChunks(bodies)).toEqual({ 'weijing.empty': '', 'weijing.a': 'abcdefghij', 'weijing.b': '惟境惟境惟境惟境惟境' })
  })
})
