import { describe, expect, it } from 'vitest'

import {
  clampBubbleToScrollport,
  forkHandleTopPercent,
} from '#/features/canvas/chat/lib/fork-handle-clamp.ts'

function mockRect(top: number, bottom: number): DOMRect {
  return {
    top,
    bottom,
    left: 0,
    right: 100,
    width: 100,
    height: bottom - top,
    x: 0,
    y: top,
    toJSON: () => ({}),
  } as DOMRect
}

function mockElement(rect: DOMRect): HTMLElement {
  return {
    getBoundingClientRect: () => rect,
  } as HTMLElement
}

describe('clampBubbleToScrollport', () => {
  it('returns visible when bubble is fully inside scrollport', () => {
    const scrollEl = mockElement(mockRect(100, 400))
    const bubbleEl = mockElement(mockRect(150, 250))

    expect(clampBubbleToScrollport(bubbleEl, scrollEl)).toBe('visible')
    expect(forkHandleTopPercent('visible')).toBe('50%')
  })

  it('returns above when bubble is scrolled above scrollport top', () => {
    const scrollEl = mockElement(mockRect(200, 500))
    const bubbleEl = mockElement(mockRect(50, 150))

    expect(clampBubbleToScrollport(bubbleEl, scrollEl)).toBe('above')
    expect(forkHandleTopPercent('above')).toBe('0%')
  })

  it('returns below when bubble is scrolled below scrollport bottom', () => {
    const scrollEl = mockElement(mockRect(100, 300))
    const bubbleEl = mockElement(mockRect(350, 450))

    expect(clampBubbleToScrollport(bubbleEl, scrollEl)).toBe('below')
    expect(forkHandleTopPercent('below')).toBe('100%')
  })
})
