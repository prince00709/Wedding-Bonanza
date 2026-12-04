import { create } from 'zustand'
import { adminLogin, adminLogout } from '../lib/api'

interface AuthUser {
  id: number
  name: string
  email: string
}

interface AuthState {
  token: string | null
  user: AuthUser | null
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  hydrate: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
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
    set({ token: null, user: null })
  },
}))
