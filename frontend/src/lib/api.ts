import axios from 'axios'
import type { ApiResponse, Invitation } from '../types/invitation'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api'

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

export const CUSTOMER_TOKEN = 'wb_customer_token'
export const CUSTOMER_USER = 'wb_customer_user'

/** The invitation studio is shared: admins edit any invitation, customers edit their own via /account. */
let studioScope: 'admin' | 'account' = 'admin'
export function setStudioScope(scope: 'admin' | 'account') {
  studioScope = scope
}

const isCustomerUrl = (url: string) => url.startsWith('/account') || url.startsWith('/checkout')

api.interceptors.request.use((config) => {
  let url = String(config.url || '')
  if (studioScope === 'account') {
    url = url.replace(/^\/admin\/invitations\//, '/account/invitations/').replace(/^\/admin\/upload$/, '/account/upload')
    config.url = url
  }
  const token = isCustomerUrl(url) ? localStorage.getItem(CUSTOMER_TOKEN) : localStorage.getItem('wb_admin_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && typeof window !== 'undefined') {
      const url = String(error?.config?.url || '')
      if (url.startsWith('/admin/') && !url.includes('/admin/login')) {
        localStorage.removeItem('wb_admin_token')
        localStorage.removeItem('wb_admin_user')
        localStorage.removeItem('wb_admin_token_expires_at')
        if (!window.location.pathname.startsWith('/admin/login')) {
          window.location.assign('/admin/login')
        }
      } else if (url.startsWith('/account/') && !/\/account\/(login|register|password)/.test(url)) {
        localStorage.removeItem(CUSTOMER_TOKEN)
        localStorage.removeItem(CUSTOMER_USER)
        if (!window.location.pathname.startsWith('/account/login')) {
          const next = encodeURIComponent(window.location.pathname + window.location.search)
          window.location.assign(`/account/login?next=${next}`)
        }
      }
    }
    return Promise.reject(error)
  },
)

/** First validation message from a Laravel error response. */
export function apiError(error: unknown, fallback = 'Something went wrong. Please try again.') {
  const data = (error as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data
  const first = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined
  return first || data?.message || fallback
}
export async function fetchInvitation(slug: string, opts?: { preview?: boolean; token?: string }) {
  const params: Record<string, string> = {}
  if (opts?.preview) params.preview = '1'
  if (opts?.token) params.token = opts.token
  const { data } = await api.get<ApiResponse<Invitation>>(`/invitations/${slug}`, { params })
  return data.data
}

export async function fetchSite() {
  const { data } = await api.get('/site')
  return data.data
}

/** The unpublished draft, for the admin preview frame. */
export async function fetchSitePreview() {
  const { data } = await api.get('/admin/site/preview')
  return data.data
}

export async function fetchLoginAppearancePublic() {
  const { data } = await api.get('/login-appearance')
  return data.data as { status: string; config: Record<string, unknown> }
}

export async function submitRsvp(
  slug: string,
  payload: {
    guest_name: string
    email: string
    phone?: string
    attendance: string
    guest_count?: number
    meal_preference?: string
    message?: string
  },
) {
  const { data } = await api.post(`/invitations/${slug}/rsvp`, payload)
  return data
}

export async function adminLogin(email: string, password: string) {
  const { data } = await api.post<
    ApiResponse<{ token: string; expires_at?: string; user: { id: number; name: string; email: string; role?: string } }>
  >('/admin/login', { email, password })
  return data.data
}

export async function adminLogout() {
  await api.post('/admin/logout')
}

export async function fetchAdminMe() {
  const { data } = await api.get<ApiResponse<{ id: number; name: string; email: string; role?: string }>>('/admin/me')
  return data.data
}

export async function forgotAdminPassword(email: string) {
  const { data } = await api.post<ApiResponse<null>>('/admin/password/forgot', { email })
  return data
}

export async function resetAdminPassword(payload: {
  email: string
  token: string
  password: string
  password_confirmation: string
}) {
  const { data } = await api.post<ApiResponse<null>>('/admin/password/reset', payload)
  return data
}

