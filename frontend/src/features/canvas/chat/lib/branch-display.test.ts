import { describe, expect, it } from 'vitest'

import {
  buildBranchDisplaySegments,
  buildFullMessageList,
  getChildrenByForkMessage,
} from '#/features/canvas/chat/lib/branch-display.ts'
import {
  CHAT_TEST_BRANCHES,
  CHAT_TEST_MESSAGES,
} from '#/features/canvas/chat/lib/test-fixtures.ts'

describe('getChildrenByForkMessage', () => {
  it('groups siblings by fork_source_message_id', () => {
    const map = getChildrenByForkMessage(CHAT_TEST_BRANCHES)

    expect(map.get('1-2')).toEqual(expect.arrayContaining([2, 3]))
    expect(map.get('2-2')).toEqual([4])
    expect(map.get('1-4')).toEqual([5])
  })
})

describe('buildBranchDisplaySegments', () => {
  it('includes inherited prefix, divider, and own messages for child branches', () => {
    const segments = buildBranchDisplaySegments(
      2,
      CHAT_TEST_BRANCHES,
      CHAT_TEST_MESSAGES,
    )

    expect(segments[0]).toMatchObject({
      kind: 'message',
      message: { id: '1-1' },
      inherited: true,
    })
    expect(segments.some((segment) => segment.kind === 'fork-divider')).toBe(
      true,
    )
    expect(segments.at(-1)).toMatchObject({
      kind: 'message',
      message: { id: '2-2' },
      inherited: false,
    })
  })

  it('shows only own messages on root', () => {
    const segments = buildBranchDisplaySegments(
      1,
      CHAT_TEST_BRANCHES,
      CHAT_TEST_MESSAGES,
    )

    expect(segments.every((segment) => segment.kind === 'message')).toBe(true)
    expect(
      segments.every(
        (segment) => segment.kind === 'message' && segment.inherited === false,
      ),
    ).toBe(true)
  })
})

describe('buildFullMessageList', () => {
  it('flattens inherited and own messages for nested branches', () => {
    const full = buildFullMessageList(4, CHAT_TEST_BRANCHES, CHAT_TEST_MESSAGES)
    const ids = full.map((message) => message.id)

    expect(ids).toContain('1-2')
    expect(ids).toContain('2-2')
    expect(ids).toContain('4-1')
  })
})
