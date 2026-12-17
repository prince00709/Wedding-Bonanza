import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon, type IconName } from '../ui/Icon'
import { Portal, usePresence } from '../ui/overlay'
import { getData } from '../lib/http'
import { useDebounced } from '../lib/hooks'
import { NAV_GROUPS, usePermissions } from './nav'

interface Hit {
  title: string
  subtitle?: string
  link: string
  thumb?: string | null
}

interface Group {
  type: string
  label: string
  items: Hit[]
}

const TYPE_ICON: Record<string, IconName> = {
  invitations: 'invite',
  orders: 'cart',
  customers: 'user',
  themes: 'themes',
  support: 'chat',
  media: 'media',
  pages: 'chevronRight',
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { mounted, visible } = usePresence(open, 160)
  const [q, setQ] = useState('')
  const [groups, setGroups] = useState<Group[]>([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { can } = usePermissions()
  const term = useDebounced(q.trim(), 220)

  useEffect(() => {
    if (open) {
      setQ('')
      setActive(0)
      window.setTimeout(() => input.current?.focus(), 30)
    }
  }, [open])

  useEffect(() => {
    if (term.length < 2) {
      setGroups([])
      return
    }
    const controller = new AbortController()
    setLoading(true)
    getData<Group[]>('/admin/search', { q: term }, controller.signal)
      .then((data) => setGroups(data))
      .catch(() => {
        if (!controller.signal.aborted) setGroups([])
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [term])

  const pages: Group = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const items = NAV_GROUPS.flatMap((g) => g.items)
      .filter((i) => !i.perm || can(...i.perm))
      .filter((i) => !needle || i.label.toLowerCase().includes(needle))
      .map((i) => ({ title: i.label, subtitle: 'Go to page', link: i.to }))
    return { type: 'pages', label: 'Pages', items }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  const all = [...(pages.items.length ? [pages] : []), ...groups]
  const flat = all.flatMap((g) => g.items.map((item) => ({ ...item, type: g.type })))

  useEffect(() => setActive(0), [term, pages.items.length])

  const go = (link: string) => {
    onClose()
    navigate(link)
  }

  useEffect(() => {
    listRef.current?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  if (!mounted) return null
  let index = -1

  return (
    <Portal>
      <div className={`a-overlay a-overlay--palette${visible ? ' is-open' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="a-palette" role="dialog" aria-modal="true" aria-label="Search the studio">
          <div className="a-palette__input">
            <Icon name="search" />
            <input
              ref={input}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search orders, customers, invitations, media…"
              role="combobox"
              aria-expanded={flat.length > 0}
              aria-controls="a-palette-list"
              aria-activedescendant={flat.length ? `a-hit-${active}` : undefined}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setActive((a) => Math.min(flat.length - 1, a + 1))
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setActive((a) => Math.max(0, a - 1))
                } else if (e.key === 'Enter' && flat[active]) {
                  e.preventDefault()
                  go(flat[active].link)
                } else if (e.key === 'Escape') {
                  onClose()
                }
              }}
            />
            {loading && <span className="a-spinner" aria-hidden />}
            <kbd>Esc</kbd>
          </div>
          <div className="a-palette__list" id="a-palette-list" role="listbox" ref={listRef}>
            {all.map((group) => (
              <div key={group.type} className="a-palette__group" role="group" aria-label={group.label}>
                <p>{group.label}</p>
                {group.items.map((item) => {
                  index += 1
                  const i = index
                  return (
                    <button
                      key={`${group.type}-${item.link}-${item.title}`}
                      id={`a-hit-${i}`}
                      type="button"
                      role="option"
                      aria-selected={i === active}
                      className={i === active ? 'is-active' : ''}
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(item.link)}
                    >
                      {item.thumb ? <img src={item.thumb} alt="" /> : <Icon name={TYPE_ICON[group.type] ?? 'chevronRight'} />}
                      <span>
                        <strong>{item.title}</strong>
                        {item.subtitle && <small>{item.subtitle}</small>}
                      </span>
                      {i === active && <Icon name="chevronRight" className="a-palette__go" />}
                    </button>
                  )
                })}
              </div>
            ))}
            {term.length >= 2 && !loading && groups.length === 0 && (
              <p className="a-palette__empty">
                No records match “{term}”. Try an order number (WB-…), an email or a ticket number (T-…).
              </p>
            )}
          </div>
          <footer className="a-palette__foot">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> to move
            </span>
            <span>
              <kbd>Enter</kbd> to open
            </span>
          </footer>
        </div>
      </div>
    </Portal>
  )
}
