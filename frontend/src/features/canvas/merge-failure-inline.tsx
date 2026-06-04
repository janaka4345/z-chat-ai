import { useEffect, useState } from 'react'

import { Button } from '#/components/ui/button.tsx'
import type { MergeEventItem } from '#/lib/api-client.ts'

function secondsUntilRetry(nextRetryAt: string): number {
  const target = new Date(nextRetryAt).getTime()
  return Math.max(0, Math.ceil((target - Date.now()) / 1000))
}

export type MergeFailureInlineProps = {
  event: MergeEventItem
  onTryAgain?: () => void
  showTryAgain: boolean
}

export function MergeFailureInline({
  event,
  onTryAgain,
  showTryAgain,
}: MergeFailureInlineProps) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(() =>
    event.next_retry_at !== null ? secondsUntilRetry(event.next_retry_at) : null,
  )

  useEffect(() => {
    if (event.next_retry_at === null) {
      setSecondsLeft(null)
      return
    }
    const tick = () => setSecondsLeft(secondsUntilRetry(event.next_retry_at!))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [event.next_retry_at])

  const errorMessage =
    event.last_error !== null && event.last_error.length > 0
      ? event.last_error
      : 'The merge worker could not finish this attempt.'

  return (
    <div
      role="alert"
      className="flex flex-col gap-2 rounded-md border border-[#DC2626]/30 bg-[#FEF2F2] px-3 py-3"
    >
      <p className="text-[18px] font-semibold leading-[1.25] text-[#0F1419]">
        Merge didn&apos;t complete
      </p>
      <p className="text-[15px] leading-[1.5] text-[#5C6B7A]">{errorMessage}</p>
      {secondsLeft !== null && secondsLeft > 0 ? (
        <p className="text-[15px] leading-[1.5] text-[#5C6B7A]" aria-live="polite">
          Retrying in {secondsLeft}s…
        </p>
      ) : null}
      {showTryAgain && onTryAgain !== undefined ? (
        <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={onTryAgain}>
          Try again
        </Button>
      ) : null}
    </div>
  )
}
