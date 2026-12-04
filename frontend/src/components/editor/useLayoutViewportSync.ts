import { useEffect } from 'react'
import { useLayoutEditorStore } from '../../store/layoutEditorStore'

/** Keep layout breakpoint in sync with the real viewport (desktop/tablet/phone). */
export function useLayoutViewportSync() {
  const syncViewport = useLayoutEditorStore((s) => s.syncViewport)

  useEffect(() => {
    let frame = 0
    const sync = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        syncViewport(window.innerWidth, window.innerHeight)
      })
    }
    sync()
    window.addEventListener('resize', sync)
    window.addEventListener('orientationchange', sync)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', sync)
      window.removeEventListener('orientationchange', sync)
    }
  }, [syncViewport])
}
