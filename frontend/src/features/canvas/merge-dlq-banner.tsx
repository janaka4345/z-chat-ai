import { Button } from '#/components/ui/button.tsx'
import { cn } from '#/lib/utils.ts'

export type MergeDlqBannerProps = {
  onDismiss: () => void
  onTryAgain?: () => void
  className?: string
}

export function MergeDlqBanner({
  onDismiss,
  onTryAgain,
  className,
}: MergeDlqBannerProps) {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-col gap-2 rounded-md border border-[#CA8A04]/40 border-l-4 border-l-[#CA8A04] bg-[#FFFBEB] px-3 py-3',
        className,
      )}
    >
      <p className="text-[18px] font-semibold leading-[1.25] text-[#0F1419]">
        Merge could not be completed
      </p>
      <p className="text-[15px] leading-[1.5] text-[#5C6B7A]">
        Automatic retries have stopped. Use Try again to enqueue a new merge,
        or keep working on other branches.
      </p>
      <div className="flex flex-wrap gap-2">
        {onTryAgain !== undefined ? (
          <Button type="button" variant="outline" className="min-h-11" onClick={onTryAgain}>
            Try again
          </Button>
        ) : null}
        <Button type="button" variant="ghost" className="min-h-11" onClick={onDismiss}>
          Dismiss
        </Button>
      </div>
    </div>
  )
}
