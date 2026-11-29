/** Scroll position used by the independent persona window while it is following the newest reply. */
export function resolvePersonaLatestScrollTop(stickToBottom: boolean, scrollHeight: number, clientHeight: number): number | null {
  if (!stickToBottom) return null
  return Math.max(0, scrollHeight - clientHeight)
}
