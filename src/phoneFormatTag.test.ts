import { describe, expect, it } from 'vitest'
import { cleanPhoneOutput } from './phoneGroup'

describe('v440 群聊格式头', () => {
  it('去掉断成两行的「名字：[消息|名字」和「]：」', () => {
    expect(cleanPhoneOutput('沈衍：[消息|沈衍\n]：谢聿衡，你在这里倒是闭口不提了？\n沈衍：[消息|沈衍\n]：至于宋嘉嘉……')).toBe('谢聿衡，你在这里倒是闭口不提了？\n至于宋嘉嘉……')
  })
  it('去掉同一行的格式头', () => {
    expect(cleanPhoneOutput('沈衍：[消息|沈衍]：最后两分钟了。\n[消息|沈衍]：自己滚进来。')).toBe('最后两分钟了。\n自己滚进来。')
  })
  it('[消息|名字|内容] 只留内容', () => {
    expect(cleanPhoneOutput('[消息|沈衍|别转移话题。]')).toBe('别转移话题。')
  })
  it('普通台词不动', () => {
    expect(cleanPhoneOutput('注意：今晚下雨。\n[表情:哼]')).toBe('注意：今晚下雨。\n[表情:哼]')
  })
})
