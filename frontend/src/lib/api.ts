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
export function getStudioScope() {
  return studioScope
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

export async function fetchThemes() {
  const { data } = await api.get('/admin/themes')
  return data.data
}

export async function fetchTheme(id: number) {
  const { data } = await api.get(`/admin/themes/${id}`)
  return data.data
}

export async function createTheme(payload: Record<string, unknown>) {
  const { data } = await api.post('/admin/themes', payload)
  return data.data
}

export async function updateThemeCatalog(id: number, payload: Record<string, unknown>) {
  const { data } = await api.put(`/admin/themes/${id}`, payload)
  return data.data
}

export async function cloneTheme(id: number, payload: { name: string; slug?: string }) {
  const { data } = await api.post(`/admin/themes/${id}/clone`, payload)
  return data.data
}

export async function deleteTheme(id: number) {
  await api.delete(`/admin/themes/${id}`)
}

export async function fetchMedia(params?: Record<string, string | number>) {
  const { data } = await api.get('/admin/media', { params })
  return data.data
}

export async function uploadMedia(file: File, extra?: Record<string, string>) {
  const form = new FormData()
  form.append('file', file)
  Object.entries(extra || {}).forEach(([k, v]) => form.append(k, v))
  const { data } = await api.post('/admin/media', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data.data
}

export async function updateMedia(id: number, payload: Record<string, unknown>) {
  const { data } = await api.put(`/admin/media/${id}`, payload)
  return data.data
}

export async function replaceMedia(id: number, file: File) {
  const form = new FormData()
  form.append('file', file)
  const { data } = await api.post(`/admin/media/${id}/replace`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data.data
}

export async function deleteMedia(id: number) {
  await api.delete(`/admin/media/${id}`)
}

export async function fetchSiteAdmin() {
  const { data } = await api.get('/admin/site')
  return data.data
}

export async function updateSiteSettings(payload: Record<string, unknown>) {
  const { data } = await api.put('/admin/site/settings', payload)
  return data.data
}

export async function syncSiteSections(sections: unknown[]) {
  const { data } = await api.put('/admin/site/sections', { sections })
  return data.data
}

export async function publishSite(label?: string) {
  const { data } = await api.post('/admin/site/publish', { label })
  return data.data
}

export async function rollbackSite(snapshotId: number) {
  const { data } = await api.post('/admin/site/rollback', { snapshot_id: snapshotId })
  return data.data
}

export async function fetchLoginAppearancePublic() {
  const { data } = await api.get('/login-appearance')
  return data.data as { status: string; config: Record<string, unknown> }
}

export async function fetchLoginAppearanceAdmin() {
  const { data } = await api.get('/admin/login-appearance')
  return data.data as {
    appearance: { id: number; status: string; config: Record<string, unknown>; updated_at?: string }
    snapshots: Array<{ id: number; label: string; created_at: string }>
    defaults: Record<string, unknown>
  }
}

export async function updateLoginAppearance(payload: { config: Record<string, unknown>; status?: string }) {
  const { data } = await api.put('/admin/login-appearance', payload)
  return data.data
}

export async function publishLoginAppearance(label?: string) {
  const { data } = await api.post('/admin/login-appearance/publish', { label })
  return data.data
}

export async function rollbackLoginAppearance(snapshotId: number) {
  const { data } = await api.post('/admin/login-appearance/rollback', { snapshot_id: snapshotId })
  return data.data
}

export async function resetLoginAppearance() {
  const { data } = await api.post('/admin/login-appearance/reset')
  return data.data
}

export async function assignCatalogTheme(invitationId: number, themeId: number, resetSections = true) {
  const { data } = await api.put(`/admin/invitations/${invitationId}/catalog-theme`, {
    theme_id: themeId,
    reset_sections: resetSections,
  })
  return data.data
}

export async function syncInvitationSections(invitationId: number, sections: unknown[]) {
  const { data } = await api.put(`/admin/invitations/${invitationId}/sections`, { sections })
  return data.data
}

export async function updateInvitationOverrides(invitationId: number, payload: Record<string, unknown>) {
  const { data } = await api.put(`/admin/invitations/${invitationId}/overrides`, payload)
  return data.data
}

export async function issuePreviewToken(invitationId: number) {
  const { data } = await api.post(`/admin/invitations/${invitationId}/preview-token`)
  return data.data as { token: string; url: string; expires_at: string }
}

export async function publishInvitation(invitationId: number, label?: string) {
  const { data } = await api.post(`/admin/invitations/${invitationId}/publish`, { label })
  return data.data
}

export async function fetchSnapshots(invitationId: number) {
  const { data } = await api.get(`/admin/invitations/${invitationId}/snapshots`)
  return data.data
}

export async function rollbackInvitation(invitationId: number, snapshotId: number, republish = false) {
  const { data } = await api.post(`/admin/invitations/${invitationId}/rollback`, {
    snapshot_id: snapshotId,
    republish,
  })
  return data.data
}

export async function fetchAuditLogs(params?: Record<string, string>) {
  const { data } = await api.get('/admin/audit-logs', { params })
  return data.data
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

export async function fetchDashboard() {
  const { data } = await api.get('/admin/dashboard')
  return data.data
}

export async function fetchInvitations() {
  const { data } = await api.get('/admin/invitations')
  return data.data
}

export async function fetchInvitationAdmin(id: number) {
  const { data } = await api.get(`/admin/invitations/${id}`)
  return data.data
}

export async function createInvitation(payload: Record<string, unknown>) {
  const { data } = await api.post('/admin/invitations', payload)
  return data.data
}

export async function updateInvitation(id: number, payload: Record<string, unknown>) {
  const { data } = await api.put(`/admin/invitations/${id}`, payload)
  return data.data
}

export async function deleteInvitation(id: number) {
  await api.delete(`/admin/invitations/${id}`)
}

export async function updateCouple(id: number, payload: Record<string, unknown>) {
  const { data } = await api.put(`/admin/invitations/${id}/couple`, payload)
  return data.data
}

export async function updateTheme(id: number, payload: Record<string, unknown>) {
  const { data } = await api.put(`/admin/invitations/${id}/theme`, payload)
  return data.data
}

export async function fetchRsvps(id: number) {
  const { data } = await api.get(`/admin/invitations/${id}/rsvps`)
  return data.data
}

export async function createNested(
  invitationId: number,
  resource: 'family' | 'events' | 'venues' | 'gallery' | 'contacts',
  payload: Record<string, unknown>,
) {
  const { data } = await api.post(`/admin/invitations/${invitationId}/${resource}`, payload)
  return data.data
}

export async function updateNested(
  invitationId: number,
  resource: 'family' | 'events' | 'venues' | 'gallery' | 'contacts',
  itemId: number,
  payload: Record<string, unknown>,
) {
  const { data } = await api.put(`/admin/invitations/${invitationId}/${resource}/${itemId}`, payload)
  return data.data
}

export async function deleteNested(
  invitationId: number,
  resource: 'family' | 'events' | 'venues' | 'gallery' | 'contacts',
  itemId: number,
) {
  await api.delete(`/admin/invitations/${invitationId}/${resource}/${itemId}`)
}

export async function uploadFile(file: File) {
  const form = new FormData()
  form.append('file', file)
  const { data } = await api.post('/admin/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data.data as { path: string; url: string }
}
