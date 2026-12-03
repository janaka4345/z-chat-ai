import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { MergeBlockMessage } from '#/features/canvas/merge-block.tsx'
import { MergeDlqBanner } from '#/features/canvas/merge-back-section.tsx'
import type { MessageSummary } from '#/lib/api-client.ts'

const mergeBlockMessage: MessageSummary = {
  id: '00000000-0000-4000-8000-000000000099',
  branch_id: 1,
  role: 'assistant',
  content: '**Summary** from child branch.',
  kind: 'merge_block',
  metadata_json: {
    source_branch_id: 2,
    source_branch_path: 'root.a',
    merge_event_id: 7,
  },
  created_at: new Date().toISOString(),
}

describe('MergeBlockMessage', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders amber left border and merged label', () => {
    const { container } = render(<MergeBlockMessage message={mergeBlockMessage} />)
    expect(screen.getByText('Merged from branch')).toBeTruthy()
    const root = container.firstElementChild
    expect(root?.className).toContain('border-l-4')
    expect(root?.className).toContain('border-[#CA8A04]')
    expect(screen.getByText(/branch 2/)).toBeTruthy()
    expect(screen.getByText(/root\.a/)).toBeTruthy()
  })
})

describe('MergeDlqBanner', () => {
  afterEach(() => {
    cleanup()
  })

  it('shows terminal DLQ failure copy', () => {
    render(<MergeDlqBanner onDismiss={() => {}} />)
    expect(screen.getByText('Merge could not be completed')).toBeTruthy()
    expect(
      screen.getByText(
        'Automatic retries have stopped. Use Try again to enqueue a new merge, or keep working on other branches.',
      ),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeTruthy()
  })
})
