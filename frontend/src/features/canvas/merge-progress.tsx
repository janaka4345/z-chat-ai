import { Loader2Icon } from 'lucide-react'

export function MergeProgress() {
  return (
    <p
      className="flex items-center gap-2 text-[15px] leading-[1.5] text-[#5C6B7A]"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <Loader2Icon className="size-4 shrink-0 animate-spin text-[#CA8A04]" aria-hidden />
      Merging insights…
    </p>
  )
}
