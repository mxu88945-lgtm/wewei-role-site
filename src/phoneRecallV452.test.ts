import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Message } from './conversationLifecycle'
import { phonePromptHistory } from './phoneGroup'
import { phoneUnanswered } from './phoneGroupTurn'
import { applyPhoneRecall, canRecallPhoneMessage, carryPhoneRecalls, PHONE_RECALL_NOTICE, PHONE_RECALL_QUOTE_TEXT, recallPhoneMessage } from './phoneRecall'

const T = 1_766_000_000_000
const image = { id: 'img1', dataUrl: 'data:image/png;base64,SECRETSCREENSHOT', width: 800, height: 1600, memo: '一张聊天截图' }
const base = (): Message[] => [
  { id: T, role: 'assistant', characterId: 'xie', text: '在吗' },
  { id: T + 1000, role: 'user', text: '看这个', images: [image], reactions: [{ by: 'xie', emoji: '😂' }] as Message['reactions'] },
  { id: T + 2000, role: 'user', text: '我跟别人说的悄悄话' },
  { id: T + 3000, role: 'assistant', characterId: 'su', text: '哈哈', quote: { messageId: String(T + 2000), author: '周惟惟', text: '我跟别人说的悄悄话' } },
]

describe('v452 小手机撤回', () => {
  it('only her own normal messages can be recalled', () => {
    const [ai, img] = base()
    expect(canRecallPhoneMessage(img)).toBe(true)
    expect(canRecallPhoneMessage(ai)).toBe(false)
    expect(canRecallPhoneMessage({ role: 'user', text: 'x', phoneNotice: true } as Message)).toBe(false)
    expect(canRecallPhoneMessage(recallPhoneMessage(img, '周惟惟'))).toBe(false)
  })

  it('removes text, image data, memo and reactions from the stored message; keeps id/time', () => {
    const out = applyPhoneRecall(base(), T + 1000, '周惟惟', T + 5000)
    const recalled = out[1]
    expect(recalled.id).toBe(T + 1000)
    expect(recalled.role).toBe('user')
    expect(recalled.phoneNotice).toBe(true)
    expect(recalled.text).toBe(PHONE_RECALL_NOTICE)
    expect(recalled.images).toBeUndefined()
    expect(recalled.reactions).toBeUndefined()
    expect(JSON.stringify(recalled)).not.toContain('SECRETSCREENSHOT')
    expect(JSON.stringify(recalled)).not.toContain('一张聊天截图')
    expect(JSON.stringify(recalled)).not.toContain('看这个')
    expect(out[0].text).toBe('在吗')
    expect(out[3].text).toBe('哈哈')
  })

  it('member replies stay; quote snapshots of the recalled message are scrubbed', () => {
    const out = applyPhoneRecall(base(), T + 2000, '周惟惟')
    expect(out[3].text).toBe('哈哈')
    expect(out[3].quote?.text).toBe(PHONE_RECALL_QUOTE_TEXT)
    expect(JSON.stringify(out)).not.toContain('悄悄话')
  })

  it('model history only sees 【周惟惟撤回了一条消息】', () => {
    const out = applyPhoneRecall(applyPhoneRecall(base(), T + 1000, '周惟惟'), T + 2000, '周惟惟')
    const history = phonePromptHistory(out, 24, T + 10_000)
    const wire = JSON.stringify(history)
    expect(history.filter((message) => message.text.includes('【周惟惟撤回了一条消息】'))).toHaveLength(2)
    expect(history.every((message) => !message.images?.length)).toBe(true)
    expect(wire).not.toContain('SECRETSCREENSHOT')
    expect(wire).not.toContain('看这个')
    expect(wire).not.toContain('悄悄话')
    expect(wire).not.toContain(PHONE_RECALL_NOTICE)
  })

  it('a recalled latest message no longer counts as waiting for a reply', () => {
    const messages: Message[] = [...base(), { id: T + 9000, role: 'user', text: '发错了' }]
    expect(phoneUnanswered(messages)).toHaveLength(1)
    expect(phoneUnanswered(applyPhoneRecall(messages, T + 9000, '周惟惟'))).toHaveLength(0)
  })

  it('a round holding the old list picks up the recall from storage', () => {
    const local = base()
    const live = applyPhoneRecall(base(), T + 2000, '周惟惟')
    const carried = carryPhoneRecalls(local, live)
    expect(carried[2].phoneRecall).toBeTruthy()
    expect(carried[3].quote?.text).toBe(PHONE_RECALL_QUOTE_TEXT)
    expect(carryPhoneRecalls(local, base())).toBe(local)
  })

  it('App wires 撤回 into the phone long-press menu and the 更多 sheet, images are long-pressable', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain("{ key: 'recall', label: '撤回', onSelect: () => recallPhoneMessage(target) }")
    expect(app).toContain('onClick={() => recallPhoneMessage(menuMessage)}>撤回</button>')
    expect(app).toContain('data-pwx-mid={activeConversation?.phone ? message.id : undefined}')
    expect(app).toContain('carryPhoneRecalls(carryReactions(pendingMessages, item.messages), item.messages)')
  })
})
