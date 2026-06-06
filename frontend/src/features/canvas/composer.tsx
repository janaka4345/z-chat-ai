import { useCallback, useState, type KeyboardEvent } from 'react'

import { Button } from '#/components/ui/button.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { cn } from '#/lib/utils.ts'

export type ComposerProps = {
  onSend: (content: string) => void | Promise<void>
  disabled?: boolean
  isStreaming?: boolean
  className?: string
}

export function Composer({
  onSend,
  disabled = false,
  isStreaming = false,
  className,
}: ComposerProps) {
  const [value, setValue] = useState('')
  const [isSending, setIsSending] = useState(false)

  const submit = useCallback(async () => {
    const trimmed = value.trim()
    if (trimmed.length === 0 || disabled || isSending) {
      return
    }
    setIsSending(true)
    try {
      await onSend(trimmed)
      setValue('')
    } finally {
      setIsSending(false)
    }
  }, [value, disabled, isSending, onSend])

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void submit()
    }
  }

  const inputDisabled = disabled || isStreaming || isSending

  return (
    <div
      className={cn('flex flex-col gap-2 border-t border-[#E2E5EA] pt-3', className)}
      data-slot="composer"
    >
      <Textarea
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Message this branch…"
        disabled={inputDisabled}
        aria-label="Message this branch"
        className="min-h-[72px] resize-none text-[15px] leading-[1.5]"
      />
      <div className="flex justify-end">
        <Button
          type="button"
          aria-label="Send message"
          disabled={inputDisabled || value.trim().length === 0}
          className="min-h-11 bg-[#0D9488] text-white hover:bg-[#0F766E]"
          onClick={() => void submit()}
        >
          Send
        </Button>
      </div>
    </div>
  )
}
