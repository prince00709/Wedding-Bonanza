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

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('wb_admin_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export async function fetchInvitation(slug: string) {
  const { data } = await api.get<ApiResponse<Invitation>>(`/invitations/${slug}`)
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
  const { data } = await api.post<ApiResponse<{ token: string; user: { id: number; name: string; email: string } }>>(
    '/admin/login',
    { email, password },
  )
  return data.data
}

export async function adminLogout() {
  await api.post('/admin/logout')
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
