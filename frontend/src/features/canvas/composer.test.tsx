import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Composer } from '#/features/canvas/composer.tsx'

describe('Composer', () => {
  afterEach(() => {
    cleanup()
  })

  it('sends on Enter without Shift', () => {
    const onSend = vi.fn()
    render(<Composer onSend={onSend} />)

    const textarea = screen.getByLabelText('Message this branch')
    fireEvent.change(textarea, { target: { value: 'Hello branch' } })
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false })

    expect(onSend).toHaveBeenCalledWith('Hello branch')
  })

  it('inserts newline on Shift+Enter without sending', () => {
    const onSend = vi.fn()
    render(<Composer onSend={onSend} />)

    const textarea = screen.getByLabelText('Message this branch')
    fireEvent.change(textarea, { target: { value: 'Line one' } })
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true })

    expect(onSend).not.toHaveBeenCalled()
  })

  it('exposes Send control with accessible name', () => {
    render(<Composer onSend={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Send message' })).toBeTruthy()
  })

  it('does not render attach, emoji, or avatar controls', () => {
    const { container } = render(<Composer onSend={vi.fn()} />)
    const html = container.innerHTML
    expect(html).not.toMatch(/attach|emoji|avatar/i)
  })
})
