import { describe, expect, it } from 'vitest'
import { sampleReplyFromMesExample } from './characterWorkshop'

describe('workshop preview sample reply', () => {
  it('takes the first {{char}} turn from the example dialogue', () => {
    expect(sampleReplyFromMesExample('<START>\n{{user}}：你好\n{{char}}：<scene>夜</scene>\n他抬眼。\n<gts_status>心情：平</gts_status>\n{{user}}：嗯')).toBe('<scene>夜</scene>\n他抬眼。\n<gts_status>心情：平</gts_status>')
    expect(sampleReplyFromMesExample('')).toBe('')
  })
})
