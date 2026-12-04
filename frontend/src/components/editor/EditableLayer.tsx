import { useCallback, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import {
  adaptItemForViewport,
  layoutStyle,
  useLayoutEditorStore,
  type LayoutItemId,
} from '../../store/layoutEditorStore'

type Props = {
  id: LayoutItemId
  className?: string
  groupPassThrough?: boolean
  children: ReactNode
}

export function EditableLayer({ id, className, groupPassThrough = false, children }: Props) {
  const editorOn = useLayoutEditorStore((s) => s.enabled)
  const selectedId = useLayoutEditorStore((s) => s.selectedId)
  const swapPickId = useLayoutEditorStore((s) => s.swapPickId)
  const select = useLayoutEditorStore((s) => s.select)
  const updateItem = useLayoutEditorStore((s) => s.updateItem)
  const beginSwapPick = useLayoutEditorStore((s) => s.beginSwapPick)
  const rawItem = useLayoutEditorStore((s) => s.items[id])
  const meta = useLayoutEditorStore((s) => s.meta[s.breakpoint])
  const viewW = useLayoutEditorStore((s) => s.viewport.w)
  const viewH = useLayoutEditorStore((s) => s.viewport.h)

  const item = !rawItem
    ? null
    : editorOn
      ? rawItem
      : adaptItemForViewport(rawItem, meta, viewW, viewH)

  const drag = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
    parentW: number
    parentH: number
  } | null>(null)

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!editorOn || !rawItem?.visible) return

      const target = e.target as HTMLElement
      if (target.closest('[data-edit-id]') !== e.currentTarget) return

      if (groupPassThrough && selectedId !== id && !swapPickId) return

      e.preventDefault()
      e.stopPropagation()

      if (swapPickId) {
        beginSwapPick(id)
        return
      }

      select(id)

      // Prefer device preview frame size so % matches tablet/phone canvas
      const frame = e.currentTarget.closest('.layout-device-frame__inner') as HTMLElement | null
      const hero = e.currentTarget.closest('.palace-hero') as HTMLElement | null
      const box = (frame || hero)?.getBoundingClientRect()
      const pw = box?.width || window.innerWidth
      const ph = box?.height || window.innerHeight

      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originX: rawItem.x,
        originY: rawItem.y,
        parentW: pw,
        parentH: ph,
      }
    },
    [editorOn, rawItem, id, select, swapPickId, beginSwapPick, selectedId, groupPassThrough],
  )

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const d = drag.current
      if (!d || d.pointerId !== e.pointerId) return
      e.preventDefault()
      const dx = ((e.clientX - d.startX) / d.parentW) * 100
      const dy = ((e.clientY - d.startY) / d.parentH) * 100
      updateItem(id, {
        x: Math.round((d.originX + dx) * 10) / 10,
        y: Math.round((d.originY + dy) * 10) / 10,
      })
    },
    [id, updateItem],
  )

  const endDrag = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId === e.pointerId) drag.current = null
  }, [])

  if (!item || !rawItem) return <>{children}</>

  const selected = selectedId === id
  const swapTarget = swapPickId === id

  return (
    <div
      className={[
        'editable-layer',
        className,
        editorOn ? 'is-editable' : '',
        selected ? 'is-selected' : '',
        swapTarget ? 'is-swap-pick' : '',
        groupPassThrough ? 'is-group-pass' : '',
        !item.visible ? 'is-hidden-item' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-edit-id={id}
      style={layoutStyle(editorOn ? rawItem : item)}
      onPointerDown={editorOn ? onPointerDown : undefined}
      onPointerMove={editorOn ? onPointerMove : undefined}
      onPointerUp={editorOn ? endDrag : undefined}
      onPointerCancel={editorOn ? endDrag : undefined}
    >
      {children}
      {editorOn && (
        <span className="editable-layer__tag" aria-hidden>
          {rawItem.label}
        </span>
      )}
    </div>
  )
}
