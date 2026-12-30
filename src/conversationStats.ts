export type ConversationStatMessage = { role: string }

export function countConversationStats(messages: ReadonlyArray<ConversationStatMessage>) {
  // v488 每次 App 重画都会数一遍（小手机群 5000+ 条）：以前每条消息新建一个对象，改成一个循环。
  let rounds = 0
  let replies = 0
  for (const message of messages) {
    if (message.role === 'user') rounds += 1
    else if (message.role === 'assistant') replies += 1
  }
  return { rounds, replies, total: messages.length }
}
