import { describe, expect, it } from 'vitest'

import {
  buildBranchDisplaySegments,
  buildFullMessageList,
  FORK_DIVIDER_LABEL,
  getChildrenByForkMessage,
} from '#/features/canvas/chat/lib/branch-display.ts'
import {
  CHAT_TEST_BRANCHES,
  CHAT_TEST_MESSAGES,
  makeChatTestMessage,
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
  it('includes inherited messages through and including fork source message', () => {
    const segments = buildBranchDisplaySegments(
      2,
      CHAT_TEST_BRANCHES,
      CHAT_TEST_MESSAGES,
    )

    const messageSegments = segments.filter(
      (segment): segment is Extract<typeof segment, { kind: 'message' }> =>
        segment.kind === 'message',
    )
    const inheritedIds = messageSegments
      .filter((segment) => segment.inherited)
      .map((segment) => segment.message.id)

    expect(inheritedIds).toEqual(['1-1', '1-2'])
    expect(
      messageSegments.some(
        (segment) =>
          !segment.inherited && segment.message.id === '2-2',
      ),
    ).toBe(true)
  })

  it('inserts fork-divider between inherited prefix and local messages', () => {
    const segments = buildBranchDisplaySegments(
      2,
      CHAT_TEST_BRANCHES,
      CHAT_TEST_MESSAGES,
    )

    const dividerIndex = segments.findIndex(
      (segment) => segment.kind === 'fork-divider',
    )
    expect(dividerIndex).toBeGreaterThan(0)
    expect(segments[dividerIndex - 1]).toMatchObject({
      kind: 'message',
      inherited: true,
      message: { id: '1-2' },
    })
    expect(segments[dividerIndex + 1]).toMatchObject({
      kind: 'message',
      inherited: false,
      message: { id: '2-1' },
    })
  })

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

  it('shows only own messages on root without divider', () => {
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
    expect(segments.some((segment) => segment.kind === 'fork-divider')).toBe(
      false,
    )
  })

  it('passes merge_block messages through in the local segment list', () => {
    const mergeMessage = makeChatTestMessage(
      '2-merge',
      2,
      'assistant',
      'Merged insight from sibling branch',
    )
    mergeMessage.kind = 'merge_block'

    const segments = buildBranchDisplaySegments(2, CHAT_TEST_BRANCHES, [
      ...CHAT_TEST_MESSAGES,
      mergeMessage,
    ])

    expect(segments.at(-1)).toMatchObject({
      kind: 'message',
      inherited: false,
      message: { id: '2-merge', kind: 'merge_block' },
    })
  })
})

describe('fork divider copy', () => {
  it('matches UI-SPEC label for Continued from fork', () => {
    expect(FORK_DIVIDER_LABEL).toBe('Continued from fork')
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
