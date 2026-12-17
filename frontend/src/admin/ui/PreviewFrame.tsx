import { useEffect, useRef, useState, type RefObject } from 'react'
import { Icon } from './Icon'
import { Segmented, Skeleton } from './kit'

export type PreviewDevice = 'desktop' | 'tablet' | 'mobile'

const DEVICE_ITEMS = [
  { value: 'desktop' as const, label: 'Desktop', icon: 'desktop' as const },
  { value: 'tablet' as const, label: 'Tablet', icon: 'tablet' as const },
  { value: 'mobile' as const, label: 'Mobile', icon: 'mobile' as const },
]

/**
 * A same-origin page in an iframe at a real device width, scaled down to fit the pane,
 * so the previewed page's own media queries respond as they would on that device.
 */
export function PreviewFrame({
  frame,
  src,
  title,
  hint,
  widths = { desktop: 1440, tablet: 834, mobile: 390 },
  heights = { desktop: 900, tablet: 1112, mobile: 844 },
}: {
  frame: RefObject<HTMLIFrameElement | null>
  src: string
  title: string
  hint?: string
  widths?: Record<PreviewDevice, number>
  heights?: Record<PreviewDevice, number>
}) {
  const box = useRef<HTMLDivElement>(null)
  const [device, setDevice] = useState<PreviewDevice>('desktop')
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const width = widths[device]
  const height = heights[device]
  const scale = size.w && size.h ? Math.min(1, (size.w - 24) / width, (size.h - 24) / height) : 0.5

  return (
    <section className="a-site__preview" aria-label={title}>
      <div className="a-site__bar">
        <Segmented<PreviewDevice> label="Preview size" value={device} onChange={setDevice} items={DEVICE_ITEMS} />
        <span className="a-muted a-site__hint">
          {hint ? `${hint} · ` : ''}
          {width} × {height}
        </span>
        <button
          type="button"
          className="a-iconbtn"
          aria-label="Reload preview"
          title="Reload preview"
          onClick={() => {
            setLoaded(false)
            frame.current?.contentWindow?.location.reload()
          }}
        >
          <Icon name="refresh" />
        </button>
      </div>
      <div ref={box} className={`a-site__stage is-${device}`}>
        {!loaded && <Skeleton className="a-site__skel" />}
        <iframe ref={frame} title={title} src={src} onLoad={() => setLoaded(true)} style={{ width, height, transform: `scale(${scale})`, opacity: loaded ? 1 : 0 }} />
      </div>
    </section>
  )
}
