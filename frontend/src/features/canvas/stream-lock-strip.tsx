export function StreamLockStrip({ visible }: { visible: boolean }) {
  if (!visible) {
    return null
  }

  return (
    <p
      className="rounded-md bg-[#F4F5F7] px-3 py-2 text-center text-[13px] font-normal leading-[1.4] text-[#5C6B7A]"
      role="status"
      aria-live="polite"
    >
      Response in progress
    </p>
  )
}
