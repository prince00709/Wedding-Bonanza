import { useEffect } from 'react'
import { create } from 'zustand'
import type { IconName } from '../ui/Icon'
import { useAuthStore } from '../../store/authStore'

export interface NavItem {
  to: string
  label: string
  icon: IconName
  end?: boolean
  /** Visible when the user holds any of these permissions. */
  perm?: string[]
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Create',
    items: [
      { to: '/admin', label: 'Overview', icon: 'home', end: true },
      { to: '/admin/invitations', label: 'Invitations', icon: 'invite', perm: ['invitations'] },
      { to: '/admin/themes', label: 'Themes', icon: 'themes', perm: ['catalog', 'content', 'invitations'] },
      { to: '/admin/media', label: 'Media library', icon: 'media', perm: ['content', 'catalog', 'invitations', 'support'] },
    ],
  },
  {
    label: 'Sell',
    items: [
      { to: '/admin/orders', label: 'Orders', icon: 'cart', perm: ['sales'] },
      { to: '/admin/customers', label: 'Customers', icon: 'users', perm: ['customers'] },
      { to: '/admin/designs', label: 'Designs & pricing', icon: 'price', perm: ['catalog'] },
      { to: '/admin/coupons', label: 'Coupons', icon: 'tag', perm: ['sales'] },
      { to: '/admin/support', label: 'Support inbox', icon: 'chat', perm: ['support'] },
    ],
  },
  {
    label: 'Publish',
    items: [
      { to: '/admin/marketing', label: 'Marketing site', icon: 'site', perm: ['content'] },
      { to: '/admin/login-appearance', label: 'Login page', icon: 'login', perm: ['content'] },
    ],
  },
  {
    label: 'System',
    items: [{ to: '/admin/settings', label: 'Settings', icon: 'settings' }],
  },
]

export function usePermissions() {
  const user = useAuthStore((s) => s.user)
  const perms = user?.permissions ?? []
  return {
    perms,
    can: (...any: string[]) => any.some((p) => perms.includes(p)),
  }
}

export function sectionFor(pathname: string): NavItem | undefined {
  for (const g of NAV_GROUPS) {
    for (const item of g.items) {
      if (item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`)) return item
    }
  }
  return undefined
}

interface CrumbState {
  detail: string | null
  set: (label: string | null) => void
}

export const useCrumbStore = create<CrumbState>((set) => ({ detail: null, set: (detail) => set({ detail }) }))

/** Adds a trailing breadcrumb (e.g. the invitation title) while the page is mounted. */
export function useBreadcrumb(label: string | null | undefined) {
  const set = useCrumbStore((s) => s.set)
  useEffect(() => {
    set(label || null)
    return () => set(null)
  }, [label, set])
}
