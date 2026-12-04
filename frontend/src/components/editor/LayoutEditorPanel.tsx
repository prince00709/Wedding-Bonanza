import { useEffect, useState } from 'react'
import {
  BREAKPOINT_LABEL,
  DEFAULT_LAYOUT,
  layoutHasCustom,
  useLayoutEditorStore,
  type LayoutBreakpoint,
  type LayoutItemId,
} from '../../store/layoutEditorStore'

const ITEM_ORDER: LayoutItemId[] = [
  'arch',
  'couple',
  'details',
  'florals',
  'garland',
  'flowerLeft',
  'flowerRight',
  'scroll',
  'birds',
]

const BP_TABS: LayoutBreakpoint[] = ['desktop', 'tablet', 'mobile']

export function LayoutEditorFab() {
  const enabled = useLayoutEditorStore((s) => s.enabled)
  const toggle = useLayoutEditorStore((s) => s.toggle)

  return (
    <button
      type="button"
      className={`layout-editor-fab ${enabled ? 'is-active' : ''}`}
      onClick={toggle}
      title={enabled ? 'Close layout editor' : 'Open layout editor'}
    >
      {enabled ? '✕' : '✎'}
      <span>{enabled ? 'Close' : 'Edit'}</span>
    </button>
  )
}

export function LayoutEditorPanel() {
  const enabled = useLayoutEditorStore((s) => s.enabled)
  const items = useLayoutEditorStore((s) => s.items)
  const selectedId = useLayoutEditorStore((s) => s.selectedId)
  const swapPickId = useLayoutEditorStore((s) => s.swapPickId)
  const select = useLayoutEditorStore((s) => s.select)
  const updateItem = useLayoutEditorStore((s) => s.updateItem)
  const nudge = useLayoutEditorStore((s) => s.nudge)
  const beginSwapPick = useLayoutEditorStore((s) => s.beginSwapPick)
  const swap = useLayoutEditorStore((s) => s.swap)
  const resetItem = useLayoutEditorStore((s) => s.resetItem)
  const resetAll = useLayoutEditorStore((s) => s.resetAll)
  const save = useLayoutEditorStore((s) => s.save)
  const exportJson = useLayoutEditorStore((s) => s.exportJson)
  const disable = useLayoutEditorStore((s) => s.disable)
  const lastSavedAt = useLayoutEditorStore((s) => s.lastSavedAt)
  const breakpoint = useLayoutEditorStore((s) => s.breakpoint)
  const buckets = useLayoutEditorStore((s) => s.buckets)
  const setBreakpoint = useLayoutEditorStore((s) => s.setBreakpoint)
  const resetBreakpoint = useLayoutEditorStore((s) => s.resetBreakpoint)
  const copyDesktopToAll = useLayoutEditorStore((s) => s.copyDesktopToAll)
  const viewport = useLayoutEditorStore((s) => s.viewport)

  const [copied, setCopied] = useState(false)
  const [savedFlash, setSavedFlash] = useState(false)

  const selected = selectedId ? items[selectedId] : null
  const liveBpHint =
    viewport.w < 600 ? 'mobile' : viewport.w < 1024 ? 'tablet' : 'desktop'

  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (!selectedId) return
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const step = e.shiftKey ? 2 : 0.5
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        nudge(selectedId, -step, 0)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        nudge(selectedId, step, 0)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        nudge(selectedId, 0, -step)
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        nudge(selectedId, 0, step)
      } else if (e.key === 'Escape') {
        select(null)
      } else if (e.key === 's' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        save()
        setSavedFlash(true)
        window.setTimeout(() => setSavedFlash(false), 1200)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled, selectedId, nudge, select, save])

  if (!enabled) return null

  return (
    <aside className="layout-editor-panel" aria-label="Layout editor">
      <header className="layout-editor-panel__head">
        <div>
          <p className="layout-editor-panel__eyebrow">Layout Studio</p>
          <h2>Content Panel</h2>
        </div>
        <button type="button" className="layout-editor-panel__icon-btn" onClick={disable} aria-label="Close">
          ✕
        </button>
      </header>

      <p className="layout-editor-panel__hint">
        Pick a screen tab — tablet/phone open a real device frame so you edit what guests see.
        {swapPickId ? ' · click another item to swap' : ''}
        {lastSavedAt ? ' · saved' : ''}
      </p>

      <div className="layout-editor-panel__bps" role="tablist" aria-label="Screen size">
        {BP_TABS.map((bp) => (
          <button
            key={bp}
            type="button"
            role="tab"
            aria-selected={breakpoint === bp}
            className={[
              'layout-editor-panel__bp',
              breakpoint === bp ? 'is-active' : '',
              layoutHasCustom(bp, buckets) ? 'has-custom' : '',
              liveBpHint === bp ? 'is-live' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => setBreakpoint(bp)}
          >
            {BREAKPOINT_LABEL[bp]}
            {layoutHasCustom(bp, buckets) ? ' •' : ''}
          </button>
        ))}
      </div>

      <p className="layout-editor-panel__hint">
        Editing <strong>{BREAKPOINT_LABEL[breakpoint]}</strong>
        {breakpoint === 'desktop'
          ? liveBpHint === 'desktop'
            ? ' · full desktop canvas'
            : ' · switch to Tablet/Phone tabs for device frames'
          : ' · device frame active (same as real tablet/phone)'}
      </p>

      <ul className="layout-editor-panel__list">
        {ITEM_ORDER.map((id) => {
          const item = items[id]
          return (
            <li key={id}>
              <button
                type="button"
                className={[
                  'layout-editor-panel__row',
                  selectedId === id ? 'is-active' : '',
                  swapPickId === id ? 'is-swap' : '',
                  !item.visible ? 'is-dim' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => select(id)}
              >
                <span>{item.label}</span>
                <span className="layout-editor-panel__meta">
                  {Math.round(item.scale * 100)}% · {item.x.toFixed(0)},{item.y.toFixed(0)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {selected && selectedId && (
        <div className="layout-editor-panel__controls">
          <h3>{selected.label}</h3>

          <label>
            Size
            <input
              type="range"
              min={0.3}
              max={2.5}
              step={0.01}
              value={selected.scale}
              onChange={(e) => updateItem(selectedId, { scale: Number(e.target.value) })}
            />
            <em>{Math.round(selected.scale * 100)}%</em>
          </label>

          <label>
            X position
            <input
              type="range"
              min={-80}
              max={80}
              step={0.5}
              value={selected.x}
              onChange={(e) => updateItem(selectedId, { x: Number(e.target.value) })}
            />
            <em>{selected.x.toFixed(1)}%</em>
          </label>

          <label>
            Y position
            <input
              type="range"
              min={-80}
              max={80}
              step={0.5}
              value={selected.y}
              onChange={(e) => updateItem(selectedId, { y: Number(e.target.value) })}
            />
            <em>{selected.y.toFixed(1)}%</em>
          </label>

          <label>
            Rotate
            <input
              type="range"
              min={-45}
              max={45}
              step={1}
              value={selected.rotate}
              onChange={(e) => updateItem(selectedId, { rotate: Number(e.target.value) })}
            />
            <em>{selected.rotate}°</em>
          </label>

          <label>
            Layer (z)
            <input
              type="range"
              min={-5}
              max={20}
              step={1}
              value={selected.z}
              onChange={(e) => updateItem(selectedId, { z: Number(e.target.value) })}
            />
            <em>{selected.z}</em>
          </label>

          <div className="layout-editor-panel__toggles">
            <button
              type="button"
              className={selected.flipX ? 'is-on' : ''}
              onClick={() => updateItem(selectedId, { flipX: !selected.flipX })}
            >
              Flip X
            </button>
            <button
              type="button"
              className={!selected.visible ? 'is-on' : ''}
              onClick={() => updateItem(selectedId, { visible: !selected.visible })}
            >
              {selected.visible ? 'Hide' : 'Show'}
            </button>
            <button type="button" onClick={() => beginSwapPick(selectedId)}>
              {swapPickId === selectedId ? 'Cancel swap' : 'Swap…'}
            </button>
            <button type="button" onClick={() => resetItem(selectedId)}>
              Reset item
            </button>
          </div>

          {(selectedId === 'flowerLeft' || selectedId === 'flowerRight') && (
            <button
              type="button"
              className="layout-editor-panel__full"
              onClick={() => swap('flowerLeft', 'flowerRight')}
            >
              Swap left ↔ right flowers
            </button>
          )}

          {selectedId === 'garland' && (
            <p className="layout-editor-panel__hint" style={{ margin: 0 }}>
              Screenshot floral vine — drag / scale / flip like the side flowers.
            </p>
          )}
        </div>
      )}

      <footer className="layout-editor-panel__foot">
        <button
          type="button"
          className="layout-editor-panel__primary"
          onClick={() => {
            save()
            setSavedFlash(true)
            window.setTimeout(() => setSavedFlash(false), 1200)
          }}
        >
          {savedFlash ? 'Saved ✓' : 'Save layout'}
        </button>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(exportJson())
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1200)
            } catch {
              /* ignore */
            }
          }}
        >
          {copied ? 'Copied ✓' : 'Copy JSON'}
        </button>
        <button
          type="button"
          className="layout-editor-panel__primary"
          onClick={() => {
            if (
              window.confirm(
                'Copy Desktop layout onto Tablet + Phone exactly? Existing tablet/phone edits will be replaced.',
              )
            ) {
              copyDesktopToAll()
              setSavedFlash(true)
              window.setTimeout(() => setSavedFlash(false), 1200)
            }
          }}
        >
          Desktop → all screens
        </button>
        <button
          type="button"
          onClick={() => {
            if (window.confirm(`Reset ${BREAKPOINT_LABEL[breakpoint]} layout only?`)) resetBreakpoint()
          }}
        >
          Reset this screen
        </button>
        <button
          type="button"
          className="layout-editor-panel__danger"
          onClick={() => {
            if (window.confirm('Reset ALL screen sizes (desktop + tablet + phone)?')) resetAll()
          }}
        >
          Reset all screens
        </button>
      </footer>

      <p className="layout-editor-panel__defaults">
        Desktop / tablet / phone saved separately · {viewport.w}×{viewport.h}
        {layoutHasCustom(breakpoint, buckets) ? ' · custom on this screen' : ' · defaults on this screen'}
        {Object.values(DEFAULT_LAYOUT).length ? '' : ''}
      </p>
    </aside>
  )
}
