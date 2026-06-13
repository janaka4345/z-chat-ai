import { useEffect, useState } from 'react'

import { MOBILE_CHAT_BREAKPOINT_PX } from '#/features/canvas/constants.ts'

/** True when viewport width is below the mobile chat layout breakpoint (<768px, D-19). */
export function useMobileChatLayout(): boolean {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const query = window.matchMedia(
      `(max-width: ${MOBILE_CHAT_BREAKPOINT_PX - 1}px)`,
    )

    const update = () => {
      setIsMobile(query.matches)
    }

    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return isMobile
}

/** Active chat node width on mobile: min(360px, calc(100vw - 32px)) per UI-SPEC Q29. */
export function computeActiveMobileNodeWidth(viewportWidth: number): number {
  return Math.min(360, Math.max(0, viewportWidth - 32))
}
