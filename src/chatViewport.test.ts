import { describe, expect, it } from 'vitest'
import { composerTailHeight } from './chatViewport'

describe('chat composer tail geometry', () => {
  it('uses the real page-to-composer distance rather than composer height alone', () => {
    expect(composerTailHeight({ top: 0, bottom: 844 }, { top: 700, bottom: 780 })).toBe(156)
  })

  it('keeps a usable minimum before iOS has produced final rectangles', () => {
    expect(composerTailHeight({ top: 0, bottom: 844 }, { top: 800, bottom: 840 })).toBe(122)
  })

  it('does not allow invalid geometry to collapse the tail', () => {
    expect(composerTailHeight({ top: 0, bottom: Number.NaN }, { top: 700, bottom: 780 })).toBe(122)
  })
})
