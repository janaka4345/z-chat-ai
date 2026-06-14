export type BubbleClamp = 'visible' | 'above' | 'below'

export function clampBubbleToScrollport(
  bubbleEl: HTMLElement,
  scrollEl: HTMLElement,
): BubbleClamp {
  const bubbleRect = bubbleEl.getBoundingClientRect()
  const scrollRect = scrollEl.getBoundingClientRect()

  if (bubbleRect.bottom <= scrollRect.top) {
    return 'above'
  }
  if (bubbleRect.top >= scrollRect.bottom) {
    return 'below'
  }
  return 'visible'
}

export function forkHandleTopPercent(clamp: BubbleClamp): string {
  switch (clamp) {
    case 'visible':
      return '50%'
    case 'above':
      return '0%'
    case 'below':
      return '100%'
  }
}
