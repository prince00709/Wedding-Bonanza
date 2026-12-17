import { useEffect, useRef, useState, type ReactNode } from 'react'
import { create } from 'zustand'
import { Icon } from './Icon'
import { Modal } from './overlay'

type Tone = 'ok' | 'bad' | 'info'

interface ToastItem {
  id: number
  tone: Tone
  title: string
  body?: string
}

interface ToastState {
  items: ToastItem[]
  push: (t: Omit<ToastItem, 'id'>) => void
  dismiss: (id: number) => void
}

let seq = 0

const useToasts = create<ToastState>((set) => ({
  items: [],
  push: (t) => set((s) => ({ items: [...s.items.slice(-3), { ...t, id: ++seq }] })),
  dismiss: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
}))

export const toast = {
  success: (title: string, body?: string) => useToasts.getState().push({ tone: 'ok', title, body }),
  error: (title: string, body?: string) => useToasts.getState().push({ tone: 'bad', title, body }),
  info: (title: string, body?: string) => useToasts.getState().push({ tone: 'info', title, body }),
}

function ToastCard({ item }: { item: ToastItem }) {
  const dismiss = useToasts((s) => s.dismiss)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused) return
    const id = window.setTimeout(() => dismiss(item.id), item.tone === 'bad' ? 7000 : 4200)
    return () => window.clearTimeout(id)
  }, [paused, item, dismiss])

  return (
    <div
      className={`a-toast a-toast--${item.tone}`}
      role={item.tone === 'bad' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <Icon name={item.tone === 'ok' ? 'check' : item.tone === 'bad' ? 'alert' : 'info'} />
      <div>
        <strong>{item.title}</strong>
        {item.body && <p>{item.body}</p>}
      </div>
      <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label="Dismiss" onClick={() => dismiss(item.id)}>
        <Icon name="x" />
      </button>
    </div>
  )
}

interface ConfirmOptions {
  title: string
  body?: ReactNode
  confirmLabel?: string
  tone?: 'danger' | 'default'
  /** When set, the user must type this to enable the confirm button. */
  typeToConfirm?: string
}

interface ConfirmState {
  open: ConfirmOptions | null
  resolve: ((ok: boolean) => void) | null
  ask: (o: ConfirmOptions) => Promise<boolean>
  close: (ok: boolean) => void
}

const useConfirmStore = create<ConfirmState>((set, get) => ({
  open: null,
  resolve: null,
  ask: (o) =>
    new Promise<boolean>((resolve) => {
      get().resolve?.(false)
      set({ open: o, resolve })
    }),
  close: (ok) => {
    get().resolve?.(ok)
    set({ open: null, resolve: null })
  },
}))

export const confirm = (o: ConfirmOptions) => useConfirmStore.getState().ask(o)

function ConfirmDialog() {
  const { open, close } = useConfirmStore()
  const [typed, setTyped] = useState('')
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => setTyped(''), [open])

  const blocked = Boolean(open?.typeToConfirm && typed.trim() !== open.typeToConfirm)

  return (
    <Modal open={Boolean(open)} onClose={() => close(false)} title={open?.title ?? ''} size="sm" initialFocus={open?.typeToConfirm ? undefined : confirmRef}>
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!blocked) close(true)
          }}
        >
          {open.body && <div className="a-confirm__body">{open.body}</div>}
          {open.typeToConfirm && (
            <label className="a-field">
              <span className="a-field__label">
                Type <code>{open.typeToConfirm}</code> to confirm
              </span>
              <input className="a-input" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus autoComplete="off" />
            </label>
          )}
          <div className="a-modal__foot">
            <button type="button" className="a-btn a-btn--secondary" onClick={() => close(false)}>
              Cancel
            </button>
            <button ref={confirmRef} type="submit" className={`a-btn ${open.tone === 'danger' ? 'a-btn--danger' : 'a-btn--primary'}`} disabled={blocked}>
              {open.confirmLabel ?? 'Confirm'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export function FeedbackHost() {
  const items = useToasts((s) => s.items)
  return (
    <>
      <div className="a-toasts" aria-live="polite">
        {items.map((item) => (
          <ToastCard key={item.id} item={item} />
        ))}
      </div>
      <ConfirmDialog />
    </>
  )
}
