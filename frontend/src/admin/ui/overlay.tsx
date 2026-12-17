import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'
import { Icon, type IconName } from './Icon'

/** Keeps an element mounted for its exit transition. */
export function usePresence(open: boolean, ms = 200) {
  const [mounted, setMounted] = useState(open)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (open) {
      setMounted(true)
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)))
      return () => cancelAnimationFrame(id)
    }
    setVisible(false)
    const id = window.setTimeout(() => setMounted(false), ms)
    return () => window.clearTimeout(id)
  }, [open, ms])
  return { mounted, visible }
}

export function Portal({ children }: { children: ReactNode }) {
  return createPortal(<div className="studio-portal">{children}</div>, document.body)
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

let openLayers = 0

function useLayer(open: boolean, onClose: () => void, panel: RefObject<HTMLElement | null>, initialFocus?: RefObject<HTMLElement | null>) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    openLayers += 1
    document.documentElement.classList.add('a-scroll-lock')
    const layer = openLayers

    const focusTimer = window.setTimeout(() => {
      const target = initialFocus?.current ?? panel.current?.querySelector<HTMLElement>('[autofocus]') ?? panel.current?.querySelector<HTMLElement>(FOCUSABLE) ?? panel.current
      target?.focus()
    }, 30)

    const onKey = (e: KeyboardEvent) => {
      if (layer !== openLayers) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeRef.current()
      }
      if (e.key === 'Tab' && panel.current) {
        const nodes = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null)
        if (!nodes.length) return
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKey)
      openLayers -= 1
      if (openLayers === 0) document.documentElement.classList.remove('a-scroll-lock')
      previous?.focus?.()
    }
  }, [open, panel, initialFocus])
}

interface ModalProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full'
  initialFocus?: RefObject<HTMLElement | null>
}

export function Modal({ open, onClose, title, description, children, footer, size = 'md', initialFocus }: ModalProps) {
  const { mounted, visible } = usePresence(open, 180)
  const panel = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useLayer(open, onClose, panel, initialFocus)
  if (!mounted) return null

  return (
    <Portal>
      <div className={`a-overlay${visible ? ' is-open' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div ref={panel} className={`a-modal a-modal--${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
          <header className="a-modal__head">
            <div>
              <h2 id={titleId}>{title}</h2>
              {description && <p>{description}</p>}
            </div>
            <button type="button" className="a-iconbtn" aria-label="Close" onClick={onClose}>
              <Icon name="x" />
            </button>
          </header>
          <div className="a-modal__body">{children}</div>
          {footer && <div className="a-modal__foot">{footer}</div>}
        </div>
      </div>
    </Portal>
  )
}

interface DrawerProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  children: ReactNode
  footer?: ReactNode
  width?: 'md' | 'lg' | 'xl'
}

export function Drawer({ open, onClose, title, subtitle, actions, children, footer, width = 'md' }: DrawerProps) {
  const { mounted, visible } = usePresence(open, 220)
  const panel = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useLayer(open, onClose, panel)
  if (!mounted) return null

  return (
    <Portal>
      <div className={`a-overlay a-overlay--drawer${visible ? ' is-open' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <aside ref={panel} className={`a-drawer a-drawer--${width}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
          <header className="a-drawer__head">
            <div className="a-drawer__title">
              <h2 id={titleId}>{title}</h2>
              {subtitle && <div className="a-drawer__sub">{subtitle}</div>}
            </div>
            {actions && <div className="a-drawer__actions">{actions}</div>}
            <button type="button" className="a-iconbtn" aria-label="Close" onClick={onClose}>
              <Icon name="x" />
            </button>
          </header>
          <div className="a-drawer__body">{children}</div>
          {footer && <div className="a-drawer__foot">{footer}</div>}
        </aside>
      </div>
    </Portal>
  )
}

type Placement = 'bottom-start' | 'bottom-end'

/** Anchored floating panel, positioned with fixed coordinates so it escapes overflow containers. */
export function Popover({
  anchor,
  open,
  onClose,
  children,
  placement = 'bottom-end',
  className = '',
  label,
  role = 'dialog',
}: {
  anchor: RefObject<HTMLElement | null>
  open: boolean
  onClose: () => void
  children: ReactNode
  placement?: Placement
  className?: string
  label?: string
  role?: 'dialog' | 'menu'
}) {
  const { mounted, visible } = usePresence(open, 140)
  const panel = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number; origin: string }>()

  const place = useCallback(() => {
    const a = anchor.current?.getBoundingClientRect()
    const p = panel.current
    if (!a || !p) return
    const w = p.offsetWidth
    const h = p.offsetHeight
    const gap = 6
    let left = placement === 'bottom-end' ? a.right - w : a.left
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8))
    const below = window.innerHeight - a.bottom - gap - 8
    const above = a.top - gap - 8
    const flip = h > below && above > below
    const top = flip ? Math.max(8, a.top - gap - Math.min(h, above)) : a.bottom + gap
    setPos({ top, left, maxHeight: flip ? above : below, origin: `${placement === 'bottom-end' ? 'right' : 'left'} ${flip ? 'bottom' : 'top'}` })
  }, [anchor, placement])

  useLayoutEffect(() => {
    if (!mounted) return
    place()
  }, [mounted, place])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (panel.current?.contains(t) || anchor.current?.contains(t)) return
      onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        anchor.current?.focus()
      }
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, onClose, anchor, place])

  if (!mounted) return null
  return (
    <Portal>
      <div
        ref={panel}
        className={`a-popover${visible && pos ? ' is-open' : ''} ${className}`}
        role={role}
        aria-label={label}
        style={pos ? { top: pos.top, left: pos.left, maxHeight: pos.maxHeight, transformOrigin: pos.origin } : { top: -9999, left: -9999 }}
      >
        {children}
      </div>
    </Portal>
  )
}

export interface MenuItem {
  label: string
  icon?: IconName
  onSelect: () => void
  tone?: 'danger'
  disabled?: boolean
  hint?: string
  separatorBefore?: boolean
}

/** Overflow menu ("⋯") with arrow-key navigation. */
export function Menu({ items, label = 'More actions', trigger, triggerClassName, placement }: { items: (MenuItem | false | null | undefined)[]; label?: string; trigger?: ReactNode; triggerClassName?: string; placement?: Placement }) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const list = items.filter(Boolean) as MenuItem[]

  useEffect(() => {
    if (!open) return
    const id = window.setTimeout(() => document.querySelector<HTMLElement>('.a-popover.is-open [role="menuitem"]:not([disabled])')?.focus(), 40)
    return () => window.clearTimeout(id)
  }, [open])

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const nodes = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])')]
    const i = nodes.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      nodes[(i + 1) % nodes.length]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      nodes[(i - 1 + nodes.length) % nodes.length]?.focus()
    } else if (e.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <>
      <button
        ref={anchor}
        type="button"
        className={triggerClassName ?? (trigger ? 'a-btn a-btn--secondary' : 'a-iconbtn')}
        aria-label={trigger ? undefined : label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation()
          setOpen((o) => !o)
        }}
      >
        {trigger ?? <Icon name="more" />}
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} placement={placement} role="menu" label={label} className="a-menu">
        <div onKeyDown={onKeyDown} onClick={(e) => e.stopPropagation()}>
          {list.map((item) => (
            <div key={item.label}>
              {item.separatorBefore && <hr className="a-menu__sep" />}
              <button
                type="button"
                role="menuitem"
                className={`a-menu__item${item.tone === 'danger' ? ' is-danger' : ''}`}
                disabled={item.disabled}
                title={item.disabled ? item.hint : undefined}
                onClick={() => {
                  setOpen(false)
                  item.onSelect()
                }}
              >
                {item.icon && <Icon name={item.icon} />}
                <span>{item.label}</span>
              </button>
            </div>
          ))}
        </div>
      </Popover>
    </>
  )
}
