import { useEffect, type ReactNode } from 'react'
import { PREVIEW_VIEWPORTS, useLayoutEditorStore } from '../../store/layoutEditorStore'

type Props = {
  children: ReactNode
}

/**
 * While editing tablet/phone, shrink the invite into a real device-sized frame
 * so media-query CSS and drag % match what guests see on those devices.
 */
export function DevicePreviewFrame({ children }: Props) {
  const enabled = useLayoutEditorStore((s) => s.enabled)
  const breakpoint = useLayoutEditorStore((s) => s.breakpoint)

  useEffect(() => {
    if (!enabled) {
      delete document.documentElement.dataset.previewBp
      return
    }
    document.documentElement.dataset.previewBp = breakpoint
    return () => {
      delete document.documentElement.dataset.previewBp
    }
  }, [enabled, breakpoint])

  if (!enabled || breakpoint === 'desktop') {
    return <>{children}</>
  }

  const size = PREVIEW_VIEWPORTS[breakpoint]

  return (
    <div className="layout-device-shell" data-preview-shell={breakpoint}>
      <div className="layout-device-chrome">
        <p className="layout-device-chrome__label">
          Editing {breakpoint === 'mobile' ? 'Phone' : 'Tablet'} preview · {size.label}
        </p>
        <div
          className={`layout-device-frame layout-device-frame--${breakpoint}`}
          style={{ width: size.w, height: `min(${size.h}px, calc(100dvh - 72px))` }}
        >
          <div className="layout-device-frame__inner">{children}</div>
        </div>
      </div>
    </div>
  )
}
