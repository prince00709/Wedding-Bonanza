import { create } from 'zustand'
import { adminLogin, adminLogout, fetchAdminMe } from '../lib/api'

interface AuthUser {
  id: number
  name: string
  email: string
  role?: string
  permissions?: string[]
}

interface AuthState {
  token: string | null
  user: AuthUser | null
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  hydrate: () => void
  validateSession: () => Promise<boolean>
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  user: null,
  hydrate: () => {
    const token = localStorage.getItem('wb_admin_token')
    const raw = localStorage.getItem('wb_admin_user')
    set({
      token,
      user: raw ? (JSON.parse(raw) as AuthUser) : null,
    })
  },
  login: async (email, password) => {
    const data = await adminLogin(email, password)
    localStorage.setItem('wb_admin_token', data.token)
    localStorage.setItem('wb_admin_user', JSON.stringify(data.user))
    if (data.expires_at) {
      localStorage.setItem('wb_admin_token_expires_at', data.expires_at)
    }
    set({ token: data.token, user: data.user })
  },
  logout: async () => {
    try {
      await adminLogout()
    } catch {
      /* ignore network errors on logout */
    }
    localStorage.removeItem('wb_admin_token')
    localStorage.removeItem('wb_admin_user')
    localStorage.removeItem('wb_admin_token_expires_at')
    set({ token: null, user: null })
  },
  validateSession: async () => {
    const token = get().token || localStorage.getItem('wb_admin_token')
    if (!token) {
      set({ token: null, user: null })
      return false
    }

    const expiresAt = localStorage.getItem('wb_admin_token_expires_at')
    if (expiresAt && Number.isFinite(Date.parse(expiresAt)) && Date.parse(expiresAt) <= Date.now()) {
      localStorage.removeItem('wb_admin_token')
      localStorage.removeItem('wb_admin_user')
      localStorage.removeItem('wb_admin_token_expires_at')
      set({ token: null, user: null })
      return false
    }

    try {
      const user = await fetchAdminMe()
      localStorage.setItem('wb_admin_user', JSON.stringify(user))
      set({ token, user })
      return true
    } catch {
      localStorage.removeItem('wb_admin_token')
      localStorage.removeItem('wb_admin_user')
      localStorage.removeItem('wb_admin_token_expires_at')
      set({ token: null, user: null })
      return false
    }
  },
}))
