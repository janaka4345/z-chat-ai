import { useEffect, useState } from 'react'

export type ShellLayoutMode = 'desktop' | 'tablet' | 'mobile'

export function useShellLayoutMode(): ShellLayoutMode {
  const [mode, setMode] = useState<ShellLayoutMode>(() =>
    resolveShellLayoutMode(),
  )

  useEffect(() => {
    const widthDesktop = window.matchMedia('(min-width: 1024px)')
    const widthTablet = window.matchMedia(
      '(min-width: 768px) and (max-width: 1023px)',
    )
    const minHeight = window.matchMedia('(min-height: 600px)')

    const update = () => {
      setMode(resolveShellLayoutMode())
    }

    widthDesktop.addEventListener('change', update)
    widthTablet.addEventListener('change', update)
    minHeight.addEventListener('change', update)
    update()

    return () => {
      widthDesktop.removeEventListener('change', update)
      widthTablet.removeEventListener('change', update)
      minHeight.removeEventListener('change', update)
    }
  }, [])

  return mode
}

function resolveShellLayoutMode(): ShellLayoutMode {
  if (window.matchMedia('(min-width: 1024px)').matches) {
    return 'desktop'
  }
  if (
    window.matchMedia('(min-width: 768px) and (max-width: 1023px)').matches &&
    window.matchMedia('(min-height: 600px)').matches
  ) {
    return 'tablet'
  }
  return 'mobile'
}
