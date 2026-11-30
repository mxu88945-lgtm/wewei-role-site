export interface ViewportRectLike {
  top: number
  bottom: number
}

/**
 * Return the real scrollable tail needed to keep the last message above a
 * floating composer. The extra 12px is the same small breathing room used by
 * the persona window; the minimum keeps an empty/new chat usable before the
 * first layout pass has produced trustworthy rectangles.
 */
export function composerTailHeight(
  page: ViewportRectLike,
  composer: ViewportRectLike,
  minimum = 122,
): number {
  const gap = Math.ceil(page.bottom - composer.top) + 12
  return Math.max(minimum, Number.isFinite(gap) ? gap : minimum)
}
